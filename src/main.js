import { lightSteps } from './assembly-notes.js'
import { formats, spacing, compareSheets } from './nesting.js'
import { tuning } from './tuning.js'
import { detailEditor } from './detail-editor.js'
import { canSwing, defaultSwing, dragAngle, poseParts } from './motion.js'
import { edgeEditor } from './edge-editor.js'
import { exportPack } from './export-pack.js'
import { dungeonEditor } from './board-editor.js'
import { rooms } from './rooms.js'
import { countMagnets, connections } from './board.js'
import { canPivot } from './axles.js'
import { pivotEditor } from './pivot-editor.js'
import { fav } from './gallery.js'
import { catalogue } from './examples.js'
import { arrangeInside } from './housing.js'
import { symbolEditor } from './symbol-editor.js'
import { adaptLabels, token, tokenName, fitLines } from './glyphs.js'
import './style.css'
import { guide } from './guide.js'
import { dialEditor, shellOptions } from './dial-editor.js'
import { arrangements } from './sculpt.js'
import { example } from './examples.js'
import { library } from './gallery.js'
import { initiative } from './initiative.js'
import { recipe, kitRange, isRack, team } from './kits.js'
import { camera } from './preview.js'
import { preview, vectorPreview } from './preview.js'
import { studio, engraving } from './studio.js'
import { dragDelta, place, handlePoints } from './drag.js'
import { counterSize, weight, readings, scales } from './counter.js'
import notices from '../THIRD_PARTY.txt?raw'
import license from '../LICENSE?raw'
import {
  Box,
  ListOrdered,
  Dices,
  Layers,
  Settings2,
  SlidersHorizontal,
  ChevronDown,
  CircleHelp,
  Undo2,
  Redo2,
  Download,
  Upload,
  FolderOpen,
  Save,
  FilePlus2,
  Plus,
  Minus,
  X,
  Eye,
  EyeOff,
  Check,
  CloudCheck,
  ShieldCheck,
  TriangleAlert,
  MousePointer2,
  Hand,
  Ruler,
  UnfoldHorizontal,
  Maximize2,
  RotateCcw,
  RotateCw,
  LayoutGrid,
  Pencil,
  Trash2,
  Copy,
  Circle,
  Square,
  RectangleHorizontal,
  Pentagon,
  Magnet,
  FileBox,
  FileCode,
  FileJson,
  FileDown,
  PanelLeft,
  PanelRight,
  Cuboid,
  BookOpen,
  Waypoints,
  Grid2X2,
  Axis3d,
} from 'lucide'
import {
  compute,
  partsOf,
  preset,
  panel,
  snap,
  names,
  layout,
  cutPath,
  basis,
  round,
  bounds,
  area,
  gauge,
} from './model.js'
import { prepare, render, viewDefault } from './render.js'
import { stl } from './mesh.js'
import { pathData, strokeData, svg, dxf, readVector } from './io.js'
import { parseProject } from './project.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#canvas'),
  flat = $('#flat'),
  dialog = $('#dialog'),
  tree = $('#tree'),
  inspector = $('#inspector')
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const icon = (i) =>
  i
    ? `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i
        .map(
          ([tag, attrs]) =>
            `<${tag} ${Object.entries(attrs)
              .map(([k, v]) => k + '="' + v + '"')
              .join(' ')}/>`,
        )
        .join('')}</svg>`
    : ''
const btn = (action, i, label = '', cls = '', title = '', disabled = false) =>
  `<button type="button" data-do="${action}" class="${cls} ${label ? '' : 'icon'}" title="${esc(title || label.replace(/<[^>]*>/g, ''))}" ${disabled ? 'disabled' : ''}>${icon(i)}${label}</button>`
const tool = (a, i, t, on = false) => btn(a, i, '', on ? 'active' : '', t)
const entry = (a, i, title, desc = '') =>
  btn(a, i, `<div>${title}${desc ? '<small>' + desc + '</small>' : ''}</div>`, 'entry', title)
const field = (label, key, val, min = 0, max = 2000, step = 0.1, unit = 'мм') =>
  `<label class="field"><span>${label}</span><div class="input"><input data-key="${key}" type="number" min="${min}" max="${max}" step="${step}" value="${round(val)}"><small>${unit}</small></div></label>`
const toggle = (label, key, val) =>
  `<label class="toggle"><span>${label}</span><input data-key="${key}" type="checkbox" ${val ? 'checked' : ''}></label>`
const block = (title, inner) =>
  `<div class="block">${title ? '<div class="sectionTitle">' + title + '</div>' : ''}${inner}</div>`
const head = (s, right = '') => `<div class="heading">${s}${right}</div>`
const seg = (items) =>
  `<div class="segments">${items.map(([a, s, on]) => btn(a, null, s, on ? 'on' : '')).join('')}</div>`
const textField = (key, v) =>
  `<input aria-label="Название" data-key="${key}" type="text" maxlength="64" value="${esc(v)}">`
const sep = '<div class="sep"></div>',
  space = '<div class="spacer"></div>'
const uid = () => crypto.randomUUID?.() || 'p' + Date.now() + Math.random().toString(36).slice(2)
const key = 'plyform:v1'
let p = preset(),
  saved = true
try {
  if (localStorage.getItem(key)) p = parseProject(localStorage.getItem(key))
} catch {
  saved = false
}
let parts = [],
  items = [],
  active = null,
  mode = 'model',
  view = initialView(),
  scene,
  interaction = 'select',
  cut = -1,
  sheet = 0,
  sheets = [],
  layoutError = '',
  zoom2 = 1,
  offset2 = [0, 0],
  draft = [],
  drag,
  magnetic = true,
  moveFrame,
  timer,
  exploding = false
const undo = [],
  redo = []
const selected = () => parts.find((q) => q.id === active)
const currentCut = () => selected()?.cuts[cut]
const override = (id) => (p.changes[id] ??= {})
function notify(msg) {
  const el = $('#toast')
  el.textContent = msg
  el.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => (el.hidden = true), 4100)
}
function modal(title, html) {
  dialog.innerHTML = block('', head(title, tool('close', X, 'Закрыть')) + html)
  if (!dialog.open) dialog.showModal()
}
function persist() {
  const before = saved
  try {
    localStorage.setItem(key, JSON.stringify(p))
    saved = true
  } catch {
    saved = false
  }
  if (before !== saved) header()
}
function change(fn, keepFrame = false) {
  if (!keepFrame) delete view.frame
  const old = JSON.stringify(p)
  const previous = { active, mode, cut }
  try {
    fn()
    const next = JSON.stringify(p)
    if (next === old) {
      ui()
      return
    }
    parseProject(next)
    update()
    undo.push(old)
    if (undo.length > 60) undo.shift()
    redo.length = 0
    header()
    persist()
  } catch (e) {
    p = JSON.parse(old)
    active = previous.active
    mode = previous.mode
    cut = previous.cut
    update()
    notify(e.message)
  }
}
function history(from, to) {
  if (!from.length) return
  delete view.frame
  to.push(JSON.stringify(p))
  const was = p.type
  p = JSON.parse(from.pop())
  if (was !== p.type) {
    resetView()
    mode = 'model'
    active = null
  }
  cut = -1
  draft = []
  update()
  persist()
}
function initialView() {
  if (p.type === 'dungeon')
    return { ...viewDefault(), az: 0.38, el: 0.93, dimensions: false, zoom: 1.15 }
  if (p.type === 'kit') return { ...viewDefault(), ...camera(partsOf(p)) }
  return p.type === 'counter' ? { ...viewDefault(), az: 0.07, el: 1.24 } : viewDefault()
}
function resetView() {
  view = initialView()
  exploding = false
  zoom2 = 1
  offset2 = [0, 0]
  draft = []
  interaction = 'select'
}
function select(id, next = mode) {
  active = id
  mode = next
  cut = -1
  draft = []
  interaction = 'select'
  zoom2 = 1
  offset2 = [0, 0]
  if (mode === 'shape' && !active) mode = 'model'
  tree.classList.remove('open')
  inspector.scrollTop = 0
  ui()
}
function update() {
  parts = compute(p)
  if (!selected()) {
    active = null
    cut = -1
    if (mode === 'shape') mode = 'model'
  }
  if (!currentCut()) cut = -1
  items = prepare(parts, p)
  layoutError = ''
  try {
    sheets = layout(parts, p.sheetW, p.sheetH, p)
    sheet = Math.max(0, Math.min(sheets.length - 1, sheet))
  } catch (e) {
    sheets = []
    sheet = 0
    layoutError = e.message
  }
  ui()
}
function header() {
  $('#header').innerHTML =
    `<button class="brand" data-do="home" title="Главная страница"><svg viewBox="0 0 38 38"><rect x="1" y="1" width="36" height="36" rx="10" fill="#f16127"/><path fill="white" d="m6 14 13-7 13 7-13 7z"/><path d="m7 19 12 6.5L31 19M7 24l12 6.5L31 24" fill="none" stroke="white" stroke-width="2.2" stroke-linejoin="round"/></svg><span>Plyform</span></button>${sep}
  ${btn('tree', PanelLeft, '', 'mobile tree', 'Детали')}
  <button id="fileMenu" data-do="file"><span id="title">${esc(p.name)}</span>${icon(ChevronDown)}</button>${sep}
  <div class="row">${btn('undo', Undo2, '', '', 'Отменить · Ctrl+Z', !undo.length)}${btn('redo', Redo2, '', 'optional', 'Повторить · Ctrl+Y', !redo.length)}</div>
  <small class="row saved" title="Хранится в этом браузере">${icon(saved ? CloudCheck : TriangleAlert)}${saved ? 'Сохранено локально' : 'Сохраните в файл'}</small>
  ${space}${btn('help', CircleHelp, '', 'desktop', 'Справка')}
  ${btn('projects', FolderOpen, '<span class="caption">Проекты</span>', 'bordered', 'Управление проектами')}
  ${btn('library', LayoutGrid, '<span class="caption">Библиотека</span>', 'bordered', 'Библиотека проектов')}
  ${btn('import', Upload, '<span class="caption">Импорт</span>', 'bordered', 'Импорт SVG, DXF или проекта')}
  ${btn('export', Download, '<span class="caption">Экспорт</span>', 'primary', 'Экспорт')}
  ${btn('settings', SlidersHorizontal, '', 'mobile', 'Параметры')}`
}
function pieceIcon(q) {
  const shapes = ['M6 3 18 9v12L6 15Z', 'M2 12 12 6l10 6-10 6Z', 'M5 9 19 3v12L5 21Z']
  return `<svg class="partIcon" viewBox="0 0 24 24"><path d="${shapes[q.axis]}" transform="translate(1,1)" fill="#b27c48" stroke="#82562e" stroke-linejoin="round"/><path d="${shapes[q.axis]}" stroke="#9e6938" fill="#f5d4a6" stroke-linejoin="round"/></svg>`
}
function sidebar() {
  tree.innerHTML = `<div class="block">
  ${head('<div class="row">Детали <span class="count">' + parts.length + '</span></div>', btn('tree', X, '', 'mobile tree', 'Закрыть'))}
  ${favoritePanel()}
  <div><div class="item root ${active ? '' : 'active'}">${btn('root', Box, 'Вся сборка', 'pick')}</div>
  <div class="treeList">${parts
    .map(
      (q) => `<div class="item ${active === q.id ? 'active' : ''} ${q.hidden ? 'mute' : ''}">
    ${btn('part:' + q.id, null, pieceIcon(q) + '<span>' + esc(q.name) + '</span>', 'pick', q.name + ' · ' + q.w + ' × ' + q.h + ' мм')}
    ${q.warnings.length ? '<span class="warn">!</span>' : ''}${tool('eye:' + q.id, q.hidden ? EyeOff : Eye, q.hidden ? 'Показать' : 'Скрыть только в 3D')}</div>`,
    )
    .join('')}</div></div>
  ${btn('add', Plus, 'Добавить деталь', 'full add')}
</div>
  <div class="block group">${btn('file', FolderOpen, 'Проект') + btn('help', BookOpen, 'Как работать')}</div>`
}
const globalFields = () =>
  block(
    'Материал',
    `<div class="row"><div class="wood"></div>Берёзовая фанера</div>
${seg([
  ['thick:3', '3 мм', p.t === 3],
  ['thick:4', '4 мм', p.t === 4],
])}
${field('Толщина', 't', p.t, 1, 12, 0.05)}${field('Ширина реза', 'kerf', p.kerf, 0, 0.8, 0.01)}`,
  )
const quality = () =>
  block(
    'Соединения',
    toggle('Шипы и пазы', 'joints', p.joints) +
      (p.joints ? field('Ширина шипа', 'pitch', p.pitch, 3, 80, 0.5) : '') +
      field('Допуск на стык', 'fit', p.fit, 0, 0.8, 0.01) +
      field('Мин. перемычка', 'weak', p.weak, 0.5, 12, 0.1),
  )
const themes = [
  ['dragon', 'Дракон'],
  ['crystals', 'Кристаллы'],
  ['compass', 'Компас'],
  ['plain', 'Минимализм'],
]
function themeCard([design, title]) {
  const [q] = compute({ ...preset('counter'), design })
  const thumb = `<svg viewBox="-1 -1 ${q.w + 2} ${q.h + 2}" aria-hidden="true">
    <path d="${pathData(q.paths)}" fill="#edc48d" fill-rule="evenodd" stroke="#85502a" stroke-width=".8"/>
    <path d="${strokeData(q.engrave)}" stroke="#62350e" stroke-width=".43" fill="none" stroke-linejoin="round"/></svg>`
  return btn('counter:' + design, null, thumb + title, 'themeCard', title)
}
function dialMark(t) {
  return typeof t === 'string'
    ? esc(t)
    : `<svg width="20" height="20"><path fill="none" stroke="white" d="${strokeData(fitLines(t.lines, 10, 10, 18, 18))}"/></svg>`
}
function counterSettings() {
  const { w, h } = counterSize(p)
  const stack = round(3 * p.t + p.gap)
  return (
    block(
      'Счётчик',
      btn('dialEditor', Grid2X2, 'Корпус, диски и окошки', 'full primary') +
        btn('symbols', Pencil, 'Шкалы и значки', 'full bordered') +
        (p.housing
          ? '<small>Свой контур · раскладка в редакторе корпуса</small>'
          : `<label>Раскладка<select data-key="arrangement" aria-label="Раскладка">${Object.entries(
              arrangements,
            )
              .filter(([id]) => id !== 'custom' || p.arrangement === 'custom')
              .map(
                ([id, title]) =>
                  `<option value="${id}" ${(p.arrangement || 'line') === id ? 'selected' : ''}>${title}</option>`,
              )
              .join('')}</select></label>`) +
        (p.arrangement === 'grid' ? field('Рядов', 'bands', p.bands || 2, 2, 4, 1, '') : '') +
        '<small>Количество дисков</small>' +
        seg(
          Array.from({ length: 7 }, (_, i) => ['digits:' + (i + 1), String(i + 1), p.digits === i + 1]),
        ) +
        '<small>Позиций на каждом диске · от 2 до 10</small><div class="radices">' +
        scales(p)
          .map(
            (n, i) =>
              `<label>№${i + 1}<input aria-label="Цифр на диске ${i + 1}" data-key="scale.${i}" type="number" min="2" max="10" step="1" value="${n}"></label>`,
          )
          .join('') +
        '</div>' +
        field(
          !p.glyphs && scales(p).every((n) => n === 10) ? 'Показание' : 'Шаг от нуля',
          'value',
          p.value,
          0,
          weight(p) - 1,
          1,
          '',
        ) +
        '<small>На дисках · ' +
        esc(
          readings(p)
            .map((n, i) => tokenName(token(p, i, n)))
            .join('  '),
        ) +
        '　/　комбинаций · ' +
        weight(p) +
        '</small>' +
        `<select aria-label="Рисунок" data-key="design">${themes.map(([key, title]) => `<option value="${key}" ${p.design === key ? 'selected' : ''}>${title}</option>`).join('')}</select>
        ${p.housing ? '' : '<select aria-label="Форма корпуса" data-key="shell">' + shellOptions(p) + '</select>'}
     <label>Надпись<input aria-label="Надпись" data-key="caption" maxlength="20" placeholder="Без надписи" value="${esc(p.caption)}"></label>` +
        btn('assembly', BookOpen, 'Схема сборки · PDF', 'bordered full'),
    ) +
    block(
      'Механизм',
      (p.autoSize
        ? '<small>Автоподбор Ø · ' +
          counterSize(p)
            .factors.map((f) => round(50 * f))
            .join(' / ') +
          ' мм</small>'
        : field('Диаметр дисков', 'diameter', p.diameter, 44, 76, 1)) +
        field('Диаметр оси', 'axle', p.axle, 2, 5, 0.1) +
        field('Осевой зазор', 'gap', p.gap, 0.2, 2, 0.1) +
        toggle('Насечки на ободе', 'grip', p.grip) +
        `<small>Панель ${round(w)} × ${round(h)} мм<br>Толщина сборки ${stack} мм</small>`,
    ) +
    precisionSettings('counter') +
    globalFields()
  )
}
function precisionSettings(kind) {
  if (!Object.hasOwn(tuning, kind)) return ''
  return block(
    'Точная настройка',
    tuning[kind]
      .map(([k, title, def, min, max, step, unit]) => {
        const value =
          p.tune?.[k] ??
          (k === 'tagFit'
            ? Math.max(def, p.fit)
            : k === 'toothDepth'
              ? def * (counterSize(p).factors?.[0] ?? counterSize(p).k)
              : def)
        return typeof def === 'number'
          ? field(title, 'tune.' + k, value, min, max, step, unit)
          : `<label>${title}<input data-key="tune.${k}" maxlength="200" value="${esc(value)}" placeholder="${min}"></label>`
      })
      .join('') +
      (kind === 'counter'
        ? '<small>Деления указаны в процентах радиуса. Одинаковые значения скроют их.</small>'
        : '<small>Введите метки через запятую. Пустое место сохранит номер позиции.</small>') +
      btn('resetTune', RotateCcw, 'Сбросить настройку', 'bordered full'),
  )
}
function lightControls(kind) {
  if (!['vault', 'tower', 'socket', 'fold', 'dungeon'].includes(kind)) return ''
  const supportsPins =
    kind === 'dungeon' || kind === 'tower' || (kind === 'fold' && !(p.single ?? p.kit === 'folio'))
  const guide = lightSteps(p, kind)
  return (
    toggle('Облегчённая сборка', 'light', !!p.light) +
    (supportsPins
      ? toggle('Штифты', 'autoPins', !!p.autoPins) +
        (p.autoPins
          ? field('Отверстие Ø', 'pinD', p.pinD ?? (kind === 'dungeon' ? 2.5 : 3), 1.5, 3.5, 0.05)
          : '')
      : '') +
    (guide ? '<small>' + esc(guide.join(' ')) + '</small>' : '')
  )
}
function layoutControls() {
  const { turn, gap, margin } = spacing(p)
  const net = parts.reduce((a, q) => a + q.paths.reduce((sum, path) => sum + area(path), 0), 0)
  const made = sheets[sheet] || []
  return (
    seg(
      Object.entries(formats).map(([k, [w, h]]) => [
        'stock:' + k,
        k,
        (w === p.sheetW && h === p.sheetH) || (w === p.sheetH && h === p.sheetW),
      ]),
    ) +
    btn('chooseStock', LayoutGrid, 'Подобрать формат', 'bordered full') +
    field('Ширина', 'sheetW', p.sheetW, 50, 5000, 1) +
    field('Высота', 'sheetH', p.sheetH, 50, 5000, 1) +
    btn('swapStock', RotateCcw, 'Повернуть лист', 'bordered full') +
    field('Поля', 'sheetMargin', margin, 0, 100) +
    field('Между деталями', 'sheetGap', gap, 0.1, 100) +
    toggle('Поворот на 90°', 'sheetTurn', turn) +
    (layoutError
      ? `<span class="warn">${esc(layoutError)}</span>`
      : `<b>Лист ${sheet + 1} из ${sheets.length} · ${made.length} дет.</b>
 <small>Детали занимают ${Math.round(net / 100)} см² · ${Math.round((net * 100) / (sheets.length * p.sheetW * p.sheetH))}% всех листов. Повернуто на листе · ${made.filter((v) => v.rotation).length}.</small>`) +
    '<small>Раскладка обновляется автоматически. Чтобы сохранить направление волокон, отключите поворот деталей.</small>' +
    btn('export', Download, 'Экспорт раскроя', 'full primary')
  )
}
function properties() {
  const q = selected(),
    c = currentCut()
  let html = ''
  if (mode === 'sheet') {
    html += block('Автокомпоновка', layoutControls())
    if (q) html += block('Выбрано', head(esc(q.name)) + btn('edit', Pencil, 'К контуру', 'bordered'))
    html += globalFields()
  } else if (p.type === 'counter' && (!q || q.counter)) {
    if (q) html += block('', head(esc(q.name)) + btn('root', Box, 'Вся сборка', 'bordered full'))
    html += counterSettings()
  } else if (p.type === 'dungeon' && (!q || q.module)) {
    const b = p.board
    const gates = parts.filter((q) => q.gate)
    html +=
      block(
        'Модульное поле',
        (q ? head(esc(q.name), btn('root', Box, 'К полю', 'bordered')) : '') +
          btn('dungeon', Grid2X2, 'Редактировать поле', 'primary full') +
          lightControls('dungeon') +
          `<small>Модуль ${2 * b.cell} × ${2 * b.cell} мм · ${b.tiles.length} шт.<br>Уровней · ${1 + Math.max(...b.tiles.map((c) => c.l))} · стыков · ${connections(b)}<br>${b.magnets ? 'Магниты · ' + countMagnets(b) + ' шт. для всех граней, блок ' + b.block + ' × ' + (p.t >= 3 ? 3 : 2) + ' × ' + b.depth + ' мм. Метки N и S показывают наружный полюс.' : 'Без магнитов'}</small>` +
          (gates.length
            ? btn(
                'doors',
                UnfoldHorizontal,
                gates.some((q) => !q.hidden) ? 'Снять двери в 3D' : 'Вернуть двери в 3D',
                'full bordered',
              )
            : '') +
          btn('assembly', BookOpen, 'Схема сборки · PDF', 'full bordered'),
      ) +
      globalFields() +
      quality()
  } else if (!q && p.type === 'kit') {
    const k = recipe(p.kit),
      [min, max] = kitRange(k)
    const title =
      {
        screen: 'Ширина створки',
        fold: 'Ширина створки',
        tower: 'Длина таблички',
        clock: 'Диаметр колеса',
        ring: 'Внутренний Ø',
        coin: 'Диаметр',
        socket: 'Гнездо Ø',
        vault: 'Гнездо Ø',
      }[k.kind] || 'Ширина'
    html +=
      block(
        k.name,
        btn('assembly', BookOpen, 'Схема сборки · PDF', 'full bordered') +
          lightControls(k.kind) +
          field(title, 'unit', p.unit, min, max) +
          (k.kind === 'vault'
            ? field('Глубина', 'depth', p.depth, p.light ? Math.ceil(p.t + 4) : 3, 50, 1) +
              (p.light
                ? '<small>Одна кассета · стоек ' +
                  parts.filter((q) => q.id.startsWith('post')).length +
                  '</small>'
                : '<small>Рамок · ' +
                  Math.ceil(p.depth / p.t) +
                  '　Глубина · ' +
                  round(Math.ceil(p.depth / p.t) * p.t) +
                  ' мм</small>')
            : '') +
          (k.kind === 'fold'
            ? toggle('Цельный лист', 'single', p.single ?? p.kit === 'folio') +
              field('Створки', 'panels', p.panels ?? 3, 2, 5, 1, 'шт') +
              field('Высота', 'screenHeight', p.screenHeight ?? 165, 85, 275, 1) +
              field('Ширина гиба', 'band', p.band ?? 46, 32, 80, 1) +
              field('Шаг прорезей', 'flexStep', p.flexStep ?? 3.6, 3, 7, 0.1) +
              field('Сгиб', 'opening', p.opening ?? 54, 0, 145, 1, '°') +
              toggle('Флажки инициативы', 'flags', p.flags !== false)
            : '') +
          (k.kind === 'clock'
            ? toggle('12 часов', 'twelve', p.hours === 12) +
              field('Ось', 'bore', p.bore ?? 3, 2, 6, 0.1) +
              field('Позиция', 'hour', p.hour ?? 0, 0, (p.hours || 24) - 1, 1, '') +
              '<small>Ноль соответствует верхней отметке. Тяните обод по горизонтали. Д — день, Н — ночь.</small>'
            : isRack(p)
              ? btn('initiative', ListOrdered, 'Состав и очередь', 'primary full')
              : !['vault', 'socket'].includes(k.kind) || ['blade', 'pocket', 'wand'].includes(k.id)
                ? field(k.kind === 'vault' ? 'Гнёзда' : 'Количество', 'count', p.count, 1, 16, 1, 'шт')
                : '') +
          (!['scenery', 'rack', 'tower'].includes(k.kind)
            ? `<label>Надпись<input data-key="caption" maxlength="100" value="${esc(p.caption)}"></label>`
            : '') +
          '<small>' +
          k.tip +
          '</small>',
      ) +
      precisionSettings(k.kind) +
      globalFields() +
      quality()
  } else if (!q) {
    const regular = !['blank', 'bend', 'hinge'].includes(p.type)
    if (regular)
      html += block(
        'Габариты сборки',
        field('Ширина', 'w', p.w, 60, 2000, 1) +
          field('Глубина', 'd', p.d, 50, 2000, 1) +
          field('Высота', 'h', p.h, 40, 2000, 1),
      )
    else if (p.type === 'hinge')
      html += block(
        'Осевая петля',
        field('Ширина', 'w', p.w, 70, 1000, 1) +
          field('Длина створки', 'd', p.d, 55, 1000, 1) +
          field('Отверстие Ø', 'bore', p.bore, 1, 12, 0.1) +
          field('Угол', 'angle', p.angle, 0, 180, 1, '°') +
          '<small>Вставьте сквозную ось через четыре проушины. Ось приобретается отдельно. Угол влияет только на 3D и STL.</small>',
      )
    else
      html += block(
        '',
        btn('add', Plus, 'Новая панель', 'bordered full') +
          btn('edit', Pencil, 'Редактировать контур', 'bordered full'),
      )
    html += globalFields()
    if (regular)
      html += block(
        'Конструкция',
        field('Перегородки', 'cols', p.cols, 0, 10, 1, 'шт') +
          field(p.type === 'shelf' ? 'Полки' : 'Разделители', 'rows', p.rows, 0, 10, 1, 'шт') +
          (p.type === 'shelf'
            ? ''
            : toggle('Ручки', 'handle', p.handle) +
              toggle('Крышка', 'lid', p.lid) +
              (p.lid
                ? toggle('Накладная без шипов', 'overlay', !!p.overlay) +
                  (p.overlay
                    ? field('Свес крышки', 'overhang', p.overhang ?? 2, 0, 40) +
                      field('Зазор над стенкой', 'lidGap', p.lidGap ?? 0, 0, 10)
                    : '')
                : '')),
      )
    html += quality()
  } else {
    html += block(
      '',
      `<div class="row">${pieceIcon(q)}${textField('q.name', q.name)}${tool('duplicate', Copy, 'Дублировать') + tool('remove', Trash2, 'Удалить деталь')}</div>` +
        (mode === 'model'
          ? btn('edit', Pencil, 'Редактировать контур', 'full bordered') +
            btn('attach', Magnet, 'Пристыковать панель', 'full primary')
          : btn('model', Box, 'К сборке', 'bordered full')),
    )
    if (mode === 'shape') {
      html += block(
        'Вырезы · ' + q.cuts.length,
        `<div class="row">${tool('hole:circle', Circle, 'Круг', interaction === 'circle') + tool('hole:rect', Square, 'Прямоугольник', interaction === 'rect') + tool('hole:slot', RectangleHorizontal, 'Скруглённый паз', interaction === 'slot') + tool('hole:path', Pentagon, 'Многоугольник', interaction === 'path')}</div>` +
          (interaction !== 'select' && interaction !== 'pan'
            ? `<small>${interaction === 'path' ? 'Щёлкайте по вершинам. Enter замкнёт контур.' : 'Щёлкните в центре выреза. Затем задайте точный размер.'}</small>`
            : '') +
          (interaction === 'path' ? btn('finish', Check, 'Замкнуть', 'bordered') : '') +
          (c
            ? c.dowel !== undefined
              ? btn('dowel:' + c.dowel, Axis3d, 'Настроить штифт', 'bordered')
              : c.auto
                ? q.kitPart || q.fine
                  ? btn('fine', Settings2, 'Размеры и вырезы', 'bordered')
                  : p.type === 'hinge'
                    ? field('Отверстие Ø', 'bore', p.bore, 1, 12)
                    : toggle('Ручки', 'handle', p.handle)
                : (c.kind === 'path'
                    ? '<small>Перетаскивайте многоугольник мышью.</small>'
                    : field('Центр X', 'c.x', c.x, -5000, 5000) +
                      field('Центр Y', 'c.y', c.y, -5000, 5000) +
                      field(c.kind === 'circle' ? 'Диаметр' : 'Ширина', 'c.w', c.w, 0.5, 5000) +
                      (c.kind === 'circle' ? '' : field('Высота', 'c.h', c.h, 0.5, 5000))) +
                  btn('deleteCut', Trash2, 'Удалить вырез', 'bordered warn')
            : '') +
          q.cuts
            .map((v, i) =>
              btn(
                'cut:' + i,
                null,
                { circle: 'Круг', slot: 'Паз', rect: 'Прямоугольник', path: 'Многоугольник' }[v.kind] +
                  ' ' +
                  (i + 1),
                cut === i ? 'active' : 'bordered',
              ),
            )
            .join(''),
      )
    }
    html += block(
      'Размер детали',
      field('Ширина', 'q.w', q.w, 1, 5000) +
        field('Высота', 'q.h', q.h, 1, 5000) +
        (q.outline ? '' : field('Скругление', 'q.r', q.r, 0, Math.min(q.w, q.h) / 2)) +
        `<small>Внутренних контуров · ${q.cnt}<br>Вырезов под стыки · ${q.notches.length}</small>`,
    )
    if (mode === 'model')
      html += block(
        'Положение',
        seg(names.map((_, i) => ['axis:' + i, ['YZ', 'XZ', 'XY'][i], q.axis === i])) +
          q.pos.map((v, i) => field('XYZ'[i], 'pos.' + i, v, -5000, 5000)).join('') +
          btn('resetPart', RotateCcw, 'Сбросить изменения', 'bordered'),
      )
    html += block(
      'Гибка',
      toggle('Гибкая петля', 'bend', !!q.bend) +
        (q.bend
          ? field('Угол', 'b.angle', q.bend.angle, 5, 180, 1, '°') +
            field('Радиус', 'b.radius', q.bend.radius, 3, 500) +
            field('Шаг прорезей', 'b.step', q.bend.step, 1, 15) +
            field('Перемычка', 'b.bridge', q.bend.bridge, 1, 10) +
            '<small>Проверьте гиб на образце. Стыки с этой панелью вручную.</small>'
          : ''),
    )
    if (q.warnings.length)
      html += block('Проверка', q.warnings.map((s) => `<div class="warn">${s}</div>`).join(''))
    html += block('', btn('root', Settings2, 'Параметры сборки', 'bordered full'))
  }
  if (mode === 'model' && canPivot(q) && !q.journal) {
    const pins = (p.dowels || [])
      .map((m, i) =>
        m.part === q.id || m.base === q.id
          ? btn('dowel:' + i, Axis3d, 'Штифт ' + (i + 1) + ' · Ø ' + m.diameter + ' мм', 'bordered full')
          : '',
      )
      .join('')
    const pairs = (p.magnetPairs || [])
      .map((m, i) =>
        m.part === q.id || m.base === q.id
          ? btn(
              'socket:' + i,
              Magnet,
              'Ø ' + m.diameter + ' мм · ' + (m.base ? 'Пара' : 'Гнездо') + ' ' + (i + 1),
              'bordered full',
            )
          : '',
      )
      .join('')
    html =
      block(
        'Соединения',
        (q.swing
          ? '<small>Перед установкой штифта снимите ось открытия.</small>'
          : btn('dowel:-1', Axis3d, 'Добавить штифт', 'bordered full')) +
          pins +
          btn('socket:-1', Magnet, 'Добавить магнит', 'bordered full') +
          pairs,
      ) + html
  }
  if (mode === 'model' && canPivot(q) && !p.axles?.some((a) => a.base === q.id))
    html =
      block(
        'Вращение',
        btn('pivot', Axis3d, q.journal ? 'Настроить ось' : 'Добавить ось', 'bordered full') +
          (q.journal
            ? '<small>Потяните деталь влево или вправо · ' + q.journal.angle + '°</small>'
            : ''),
      ) + html
  if (mode === 'model' && (canSwing(q) || (!q && parts.some(canSwing)))) {
    const current = q || parts.find((x) => x.swing)
    html =
      block(
        'Движение',
        btn(
          'swings',
          Axis3d,
          current?.swing ? 'Оси и открывание' : 'Добавить ось открытия',
          'bordered full',
        ) +
          (current?.swing
            ? `<small>${esc(current.name)} · ${current.swing.angle}°<br>Потяните за деталь в 3D.</small>` +
              seg([
                ['swingShut:' + current.id, 'Закрыть', current.swing.angle === 0],
                ['swingOpen:' + current.id, 'Открыть', current.swing.angle !== 0],
              ])
            : ''),
      ) + html
  }
  if (mode !== 'sheet' && (q || parts.length))
    html =
      block(
        '',
        btn('fine', Settings2, 'Размеры и вырезы', 'full bordered') +
          btn('art', Pencil, 'Гравировка', 'full bordered', 'Текст и рисунок на детали') +
          (q
            ? ''
            : '<small>На детали «' + esc(parts[0].name) + '». Для другой выберите её в сборке.</small>'),
      ) + html
  inspector.innerHTML =
    block(
      '',
      head(
        mode === 'sheet'
          ? 'Раскрой'
          : p.type === 'counter' && (!q || q.counter)
            ? 'Генератор'
            : q
              ? 'Деталь'
              : 'Параметры',
        btn('settings', X, '', 'mobile', 'Закрыть') + '<small class="optional">мм</small>',
      ),
    ) + html
}

function controls() {
  const model = mode === 'model',
    shape = mode === 'shape'
  $('#switcher').innerHTML = `<div class="float">${[
    ['model', Box, 'Сборка'],
    ['shape', Waypoints, 'Контур'],
    ['sheet', LayoutGrid, 'Раскрой'],
  ]
    .map(([a, i, s]) => btn(a, i, s, mode === a ? 'on' : ''))
    .join('')}</div>`
  $('#tools').innerHTML =
    `<div class="float">${tool('select', MousePointer2, 'Выбор · V', interaction === 'select') + tool('pan', Hand, 'Перемещение · H', interaction === 'pan') + sep}
   ${
     model
       ? (p.type === 'counter'
           ? tool('assembly', BookOpen, 'Схема сборки')
           : tool('magnet', Magnet, 'Привязка к краям и центрам · Alt отключает', magnetic)) +
         (parts.some(canSwing) ? tool('swings', Axis3d, 'Оси и открывание') : '') +
         tool('dims', Ruler, 'Размеры', view.dimensions) +
         tool('explode', UnfoldHorizontal, 'Разнести детали', exploding) +
         tool('rotate', RotateCw, 'Повернуть на 90°') +
         sep +
         tool('add', Plus, 'Добавить деталь')
       : shape && selected()?.counter
         ? tool('assembly', BookOpen, 'Схема сборки')
         : shape
           ? tool('hole:circle', Circle, 'Круг', interaction === 'circle') +
             tool('hole:rect', Square, 'Прямоугольник', interaction === 'rect') +
             tool('hole:slot', RectangleHorizontal, 'Паз', interaction === 'slot') +
             tool('hole:path', Pentagon, 'Многоугольник', interaction === 'path') +
             tool('outline', Waypoints, 'Нарисовать внешний контур', interaction === 'outline')
           : tool('export', Download, 'Экспорт листа')
   }
   </div>`
  const az = view.az,
    el = view.el
  const axes = [
    [Math.cos(az), Math.sin(az) * Math.sin(el), '#e0623b', 'X'],
    [0, -Math.cos(el), '#45926d', 'Y'],
    [-Math.sin(az), Math.cos(az) * Math.sin(el), '#5386c5', 'Z'],
  ]
  $('#hud').innerHTML =
    `<div class="float zoom">${tool('out', Minus, 'Уменьшить')}<span id="percent">${Math.round((model ? view.zoom : zoom2) * 100)}%</span>${tool('in', Plus, 'Увеличить') + sep + tool('fit', Maximize2, 'Вписать · F')}</div>
   ${model ? `<svg class="axis" width="82" height="82" viewBox="-41 -41 82 82">${axes.map(([x, y, c, s]) => `<path d="M0 0L${x * 25} ${y * 25}" stroke="${c}" stroke-width="2.3" stroke-linecap="round"/><text x="${x * 34}" y="${y * 34 + 4}" fill="${c}" text-anchor="middle">${s}</text>`).join('')}<circle r="3.5" fill="#656e77"/></svg>` : ''}
   ${model && exploding ? `<label class="float spread">Разнос<input id="spread" type="range" value="${view.spread * 100}" min="0" max="120"></label>` : ''}
   ${
     model && !exploding && p.type === 'counter'
       ? `<div class="float dialpad">${tool('step:-1', Minus, 'Уменьшить показание')}${readings(p)
           .map((d, i) =>
             btn('wheel:' + i, null, dialMark(token(p, i, d)), 'numeral', 'Повернуть диск ' + (i + 1)),
           )
           .join('')}${tool('step:1', Plus, 'Увеличить показание')}</div>`
       : ''
   }
   ${model && !exploding && p.kit === 'daywheel' ? `<div class="float dialpad turnControl">${btn('hour:-1', null, '‹', '', 'Назад')}<b>Час ${p.hour || p.hours || 24}</b>${btn('hour:1', null, '›', '', 'Вперёд')}</div>` : ''}
   ${model && !exploding && isRack(p) && p.flags !== false ? `<div class="float dialpad turnControl">${btn('advance:-1', null, '‹', '', 'Предыдущий ход')}<b>Ход ${(p.turn || 0) + 1} · ${esc(team(p)[p.turn || 0].name)}</b>${btn('advance:1', null, '›', '', 'Следующий ход')}</div>` : ''}
   ${!model ? `<div class="float info">${shape ? (['path', 'outline'].includes(interaction) ? btn('finish', Check, 'Замкнуть · ' + draft.length, 'primary') : btn('editName', Pencil, esc(selected().name))) : layoutError ? 'Не помещается' : btn('prev', null, '‹', '', 'Назад', !sheet) + 'Лист ' + (sheet + 1) + ' / ' + sheets.length + btn('next', null, '›', '', 'Вперёд', sheet + 1 >= sheets.length)}</div>` : ''}`
}
function status() {
  const warnings = parts.filter((q) => q.warnings.length)
  const cnt = parts.reduce((s, q) => s + q.cnt, 0),
    len = parts.reduce((s, q) => s + q.len, 0)
  $('footer').innerHTML =
    `<span class="row">${icon(Layers)} Деталей · ${parts.length}</span>${sep}<span>Вырезов · ${cnt}</span><span class="optional">Рез · ${(len / 1000).toFixed(2)} м</span>
   ${space}<span class="desktop mute">${mode === 'model' ? (p.type === 'counter' ? 'Нажмите на обод или знак, чтобы повернуть диск' : parts.some((q) => q.swing || q.journal || q.fold || q.timewheel || q.pivot) ? 'Тяните подвижную деталь по горизонтали · Фон — вращение камеры' : 'Тяните деталь · Фон — вращение · Alt — без привязки') : mode === 'sheet' ? 'Выберите деталь на листе' : 'ЛКМ — выбор　 ПКМ — сдвиг'}</span>${space}
   ${btn('check', warnings.length || layoutError ? TriangleAlert : ShieldCheck, warnings.length || layoutError ? 'Проверить · ' + (warnings.length + Number(!!layoutError)) : 'Проверка пройдена', warnings.length || layoutError ? 'warn' : 'good')}`
}
function ui() {
  header()
  sidebar()
  properties()
  controls()
  status()
  draw()
}
function draw(fast = false) {
  const model = mode === 'model'
  canvas.hidden = !model
  flat.hidden = model
  $('#labels').hidden = !model
  if (!model) return drawFlat()
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  const ratio = Math.min(
    fast ? 0.65 : Math.min(1.6, Math.max(1.2, devicePixelRatio)),
    Math.sqrt((fast ? 165000 : 1450000) / (w * h)),
  )
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  const tools = $('#tools > .float')
  const toolbarWidth = window.innerWidth > 720 ? tools.offsetLeft + tools.offsetWidth : 0
  const preview = drag?.preview
  const picked = preview?.part || selected()
  scene = render(
    canvas,
    drag?.pose || preview?.items || items,
    p,
    { ...view, moving: !!preview },
    picked?.id ?? (isRack(p) ? 'piece' + team(p)[p.turn || 0].id : null),
    ratio,
    fast,
    toolbarWidth,
  )
  $('#labels').innerHTML =
    scene.labels
      .map((a) => `<span class="dim" style="left:${a.x}px;top:${a.y}px">${a.value}</span>`)
      .join('') +
    (!items.length
      ? '<span class="dim" style="top:50%;left:50%">Добавьте или покажите деталь</span>'
      : '')
  if (preview) {
    const q = preview.part
    const target = preview.target && parts.find((o) => o.id === preview.target)
    $('#labels').innerHTML +=
      `<div class="dragReadout ${target ? 'snapped' : ''}">${icon(target ? Magnet : MousePointer2)}<div><b>${esc(target ? 'Привязка · ' + target.name : q.name)}</b>
      <div>${q.pos.map((v, i) => 'XYZ'[i] + ' ' + v).join('　')} мм</div>
      ${q.links.length} стык. · ${q.notches.length} вырез. ${q.warnings.length ? ' · ⚠ ' + esc(q.warnings[0]) : ''}</div></div>`
  }
  if (canMove(picked) && interaction === 'select' && !picked.hidden && !exploding) {
    const handles = handlePoints(picked, scene)
    $('#labels').innerHTML += `<svg class="handles">${handles
      .map(
        ({ x, y, dx, dy }, i) => `<g style="--axis:${['#cc4520', '#148362', '#226dc6'][i]}">
      <line x1="${x}" y1="${y}" x2="${x + dx}" y2="${y + dy}"/>
      <circle data-axis="${i}" cx="${x + dx}" cy="${y + dy}" r="11"><title>Перемещать по ${'XYZ'[i]}</title></circle>
      <text x="${x + dx}" y="${y + dy + 4}">${'XYZ'[i]}</text></g>`,
      )
      .join('')}</svg>`
  }
}
let coord = { x: 0, y: 0, scale: 1 }
function drawFlat() {
  const shape = mode === 'shape',
    q = selected(),
    w = shape ? q.w : p.sheetW,
    h = shape ? q.h : p.sheetH
  const W = flat.clientWidth,
    H = flat.clientHeight
  const scale = Math.max(0.001, Math.min((W * 0.77) / w, (H * 0.66) / h) * zoom2)
  const x = (W - w * scale) / 2 + offset2[0],
    y = (H - h * scale) / 2 + offset2[1]
  coord = { x, y, scale }
  const flip = q?.axis !== 1
  const path = (g, cls, extra = '') => `<path d="${pathData(g)}" class="${cls}" ${extra}/>`
  const marks = (q) =>
    q.engrave
      ? `<path d="${strokeData(q.engrave)}" fill="none" stroke="${shape ? '#593319' : '#1856c4'}" stroke-width="${shape ? 0.3 : 1.1}" pointer-events="none" ${shape ? '' : 'vector-effect="non-scaling-stroke"'}/>`
      : ''
  const risk = (q) =>
    (shape ? q.risks : q.flatRisks)
      .map((g) =>
        path(
          [g],
          '',
          'fill="#f33" stroke="#e22" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"',
        ),
      )
      .join('')
  let html = ''
  if (shape) {
    html = `<g transform="${flip ? 'translate(0 ' + h + ') scale(1 -1)' : ''}"><rect width="${w}" height="${h}" fill="none" stroke="#9ba4ae" stroke-dasharray="5 3" vector-effect="non-scaling-stroke"/>
    ${path(q.paths, 'shape') + risk(q)}
    ${q.counter ? '' : q.cuts.map((c, i) => path([cutPath(c)], 'hit ' + (cut === i ? 'current' : ''), 'data-cut="' + i + '"')).join('')}
    ${draft.length ? `<polyline points="${draft.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#eb551c" stroke-width="2" vector-effect="non-scaling-stroke"/>${draft.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${4 / scale}" fill="#e85217"/>`).join('')}` : ''}</g>${marks(q)}`
  } else {
    html =
      `<rect width="${w}" height="${h}" fill="white" stroke="#aab3bc" vector-effect="non-scaling-stroke"/>` +
      (sheets[sheet] || [])
        .map(
          ({ q, x, y }) =>
            `<g transform="translate(${x} ${y})">${path(q.flatTool, 'shape ' + (active === q.id ? 'selected' : ''), 'data-select="' + q.id + '"') + marks(q) + risk(q)}</g>`,
        )
        .join('')
  }
  flat.innerHTML =
    `<svg xmlns="http://www.w3.org/2000/svg"><g transform="translate(${x} ${y}) scale(${scale})">${html}</g>
  <text x="${W / 2}" y="${y - 10}" text-anchor="middle" font-family="Plex" font-size="12" fill="#465465">${w} × ${h} мм</text></svg>` +
    (mode === 'sheet' && layoutError
      ? `<div class="dim" style="top:50%;left:50%">${esc(layoutError)}</div>`
      : '')
  flat.style.cursor = ['circle', 'rect', 'slot', 'path', 'outline'].includes(interaction)
    ? 'crosshair'
    : interaction === 'pan'
      ? 'grab'
      : 'default'
}
function openAdd() {
  const q = selected()
  modal(
    'Добавить деталь',
    (q && !q.counter ? entry('attach', Magnet, 'Пристыковать к детали', esc(q.name)) : '') +
      entry('new:1', Layers, 'Горизонтальная панель', 'Основание или полка') +
      entry('new:2', Square, 'Вертикальная панель', 'Стенка в плоскости XY') +
      entry('new:0', Cuboid, 'Поперечная панель', 'Перегородка в плоскости YZ') +
      entry('new:bend', UnfoldHorizontal, 'Гибкая панель', 'Гиб с прорезями') +
      entry('import', Upload, 'Импорт контура', 'SVG или DXF'),
  )
}
function openExport() {
  const err = parts.some((q) => q.warnings.length)
  modal(
    'Экспорт',
    `<small>${parts.length} дет. · ${p.t} мм · компенсация реза ${p.kerf} мм</small>` +
      (parts.some((q) => q.engrave?.length)
        ? '<small>Сначала синий слой ENGRAVE — гравировка линий. Затем красный CUT — рез. В STL гравировка не входит.</small>'
        : '') +
      (err ? btn('check', TriangleAlert, 'Проверьте слабые места', 'warn') : '') +
      (layoutError
        ? `<span class="warn">${esc(layoutError)}</span>`
        : entry(
            'save:svg',
            FileCode,
            'SVG · вектор',
            'Лист ' + (sheet + 1) + ' из ' + sheets.length + ' · 1:1 в мм',
          ) +
          entry(
            'save:dxf',
            FileDown,
            'DXF · вектор',
            'Лист ' + (sheet + 1) + ' из ' + sheets.length + ' · замкнутые полилинии',
          )) +
      (!layoutError && sheets.length
        ? entry('save:zip', Download, 'Все листы · ZIP', 'SVG и DXF, проект JSON и список деталей')
        : '') +
      (sheets.length > 1
        ? entry('sheet', LayoutGrid, 'Выбрать лист', 'Для каждого листа сохраните отдельный файл')
        : '') +
      entry('assembly', BookOpen, 'Схема сборки · PDF', 'Сборочный вид и ведомость деталей на A4') +
      entry('save:stl', FileBox, 'STL · сборка', 'Все детали в сборе, Z вверх, мм') +
      entry('save:json', FileJson, 'Проект Plyform', 'Редактируемая копия со всеми деталями') +
      entry(
        'gauge',
        Ruler,
        'Калибр · SVG',
        'Семь пазов от ' +
          round(p.t - 0.15) +
          ' до ' +
          round(p.t + 0.15) +
          ' мм с шагом 0,05 мм. Отверстие у самого узкого паза.',
      ) +
      '<small>Скрытые детали тоже экспортируются. Отключите повторную компенсацию в программе станка.</small>',
  )
}
function download(ext) {
  if (!parts.length && ext !== 'json') throw Error('Добавьте деталь')
  if (ext === 'zip') return saveFile(exportPack(p, sheets), p.name, ext)
  const vector = ['svg', 'dxf'].includes(ext)
  const data = vector
    ? (ext === 'svg' ? svg : dxf)(sheets[sheet], p.sheetW, p.sheetH)
    : ext === 'stl'
      ? stl(parts, p.t)
      : JSON.stringify(p, null, 2)
  saveFile(data, p.name + (vector ? '-' + (sheet + 1) : ''), ext)
}
function saveFile(data, name, ext) {
  const link = document.createElement('a')
  link.download = name.replace(/[^\p{L}\p{N} _-]/gu, '_') + '.' + ext
  link.href = URL.createObjectURL(
    new Blob([data], {
      type:
        ext === 'pdf' ? 'application/pdf' : ext === 'svg' ? 'image/svg+xml' : 'application/octet-stream',
    }),
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function addPart(q) {
  change(() => {
    p.extra.push(q)
    active = q.id
    mode = 'model'
    cut = -1
    resetView()
  })
}
function freePosition() {
  return [Math.max(-12, ...parts.map((a) => a.end[0])) + 12, 0, 0]
}
function setCuts(cuts) {
  override(active).cuts = cuts.filter((c) => !c.auto)
}
function deleteCut() {
  if (!currentCut()) return
  if (currentCut().dowel !== undefined) return action('dowel:' + currentCut().dowel)
  if (currentCut().magnet !== undefined) return notify('Магнит настраивается в параметрах детали')
  if (currentCut().axle !== undefined) return notify('Снимите ось в параметрах вращения')
  if (currentCut().auto && (selected().fine || selected().kitPart)) return action('fine')
  if (currentCut().auto && p.type === 'hinge') return notify('Отверстие задаётся в параметрах петли')
  change(() => {
    if (currentCut().auto) p.handle = false
    else setCuts(selected().cuts.filter((_, i) => i !== cut))
    cut = -1
  })
}
function finish() {
  if (draft.length < 3 || Math.abs(area(draft)) < 0.25) return notify('Добавьте не менее трёх вершин')
  const points = draft
  change(() => {
    if (interaction === 'outline') {
      const b = bounds([points])
      if (b.w < 1 || b.h < 1) throw Error('Слишком маленький контур')
      const q = selected(),
        pos = [...q.pos],
        [u, v] = basis[q.axis]
      pos[u] += b.x
      pos[v] += b.y
      const move = ([x, y]) => [round(x - b.x), round(y - b.y)]
      Object.assign(override(active), { outline: [points.map(move)], w: b.w, h: b.h, pos })
      setCuts(
        q.cuts.map((c) =>
          c.points ? { ...c, points: c.points.map(move) } : { ...c, x: c.x - b.x, y: c.y - b.y },
        ),
      )
    } else {
      cut = selected().cuts.length
      setCuts([...selected().cuts, { kind: 'path', points }])
    }
    draft = []
    interaction = 'select'
  })
}

const shelfKey = 'plyform:shelf:1'
function shelf() {
  try {
    const data = JSON.parse(localStorage.getItem(shelfKey))
    if (Array.isArray(data?.projects) && Array.isArray(data?.pins)) return data
  } catch {}
  return { projects: [], pins: [] }
}
const saveShelf = (data) => {
  try {
    localStorage.setItem(shelfKey, JSON.stringify(data))
    sidebar()
  } catch {
    throw Error('Недостаточно места в браузере. Сохраните JSON через меню проекта.')
  }
}
function projectList(home = false) {
  const { projects } = shelf()
  const recent = projects.slice(0, home ? 3 : projects.length)
  modal(
    home ? 'Plyform · Главная' : 'Мои проекты',
    (home
      ? entry('close', Layers, 'Продолжить работу', esc(p.name)) +
        entry('templates', FilePlus2, 'Новый из шаблона', 'Избранное и свои конструкции') +
        entry('library', LayoutGrid, 'Библиотека', 'Готовые проекты для фанеры 3 и 4 мм') +
        entry('projects', FolderOpen, 'Все проекты')
      : `<small>Именованные копии хранятся только в этом браузере. Изменения в редакторе сохраняются в текущем черновике. Для резервной копии скачайте JSON.</small>
 <input id="copyName" aria-label="Название копии" maxlength="80" value="${esc(p.name)}">
 <div class="row">${btn('store', Save, 'Сохранить копию', 'primary')}${btn('store:star', null, '★ В шаблоны', 'bordered')}</div>`) +
      entry(
        'import',
        Upload,
        'Загрузить проект или вектор',
        'После открытия его можно сохранить как шаблон',
      ) +
      (recent.length ? '<b>Сохранённые копии</b>' : '') +
      recent
        .map(
          (
            { data, stamp, star },
            i,
          ) => `<div class="projectRow">${entry('reopen:' + i, Layers, esc(data.name), esc(stamp) + ' · ' + esc(data.t) + ' мм')}
 ${home ? '' : `<div class="row">${btn('starCopy:' + i, null, star ? '★' : '☆', 'bordered', 'В избранные шаблоны') + btn('renameCopy:' + i, Pencil, '', 'icon', 'Переименовать') + btn('replaceCopy:' + i, Save, '', 'icon', 'Обновить копию') + btn('downloadCopy:' + i, Download, '', 'icon', 'Скачать JSON') + btn('removeCopy:' + i, Trash2, '', 'icon', 'Удалить копию')}</div>`}</div>`,
        )
        .join(''),
  )
}
function templateTypes() {
  return [
    ['dungeon', Grid2X2, 'Подземелье', 'Плитки, стены, двери и лестницы'],
    ['initiative', ListOrdered, 'Трекер инициативы', 'Участники, гербы и порядок хода'],
    ['sample:spire', ListOrdered, 'Башня инициативы', 'Сменные имена и номера'],
    ['sample:folio', UnfoldHorizontal, 'Ширма мастера', 'Гибкие петли и флажки'],
    ['sample:daywheel', Dices, 'Колесо времени', 'Шкала на 12 или 24 часа'],
    ['counters', Dices, 'Счётчик', 'Редактор корпуса и шкал'],
    ['preset:tray', Grid2X2, 'Органайзер', 'Съёмные перегородки'],
    ['preset:box', Box, 'Шкатулка', 'Шесть панелей с шипами'],
    ['preset:shelf', LayoutGrid, 'Стеллаж', 'Полки и секции'],
    ['preset:bend', UnfoldHorizontal, 'Гибкая петля', 'Заготовка с прорезями'],
    ['preset:hinge', Axis3d, 'Осевая петля', 'Створки и проушины'],
    ['preset:blank', Layers, 'Своя конструкция', 'Начать с одной панели'],
  ]
}
function favoritePanel() {
  const { pins, projects } = shelf()
  const picks = [
    ...templateTypes().filter(([op]) => pins.includes(op)),
    ...projects.flatMap((q, i) => (q.star ? [['reopen:' + i, Layers, q.data.name]] : [])),
    ...catalogue.filter((k) => fav.has(k.id)).map((k) => ['sample:' + k.id, LayoutGrid, k.name]),
  ]
  const html = picks
    .map(([op, ic, name]) => btn(op, ic, '<span>' + esc(name) + '</span>', 'shortcut', name))
    .join('')
  return `<section class="favorites"><div><b><span>★</span> Избранное</b>${btn('templates', null, 'Изменить', 'bordered', 'Шаблоны и избранное')}</div>${picks.length ? '<nav>' + html + '</nav>' : '<small>Отметьте ★ в шаблонах, проектах или библиотеке.</small>'}</section>`
}
function templates() {
  const { pins, projects } = shelf()
  const types = templateTypes()
  const typeRows = types.map(([op, ic, name, desc], i) => ({
    pinned: pins.includes(op),
    html: `<div class="templateRow">${entry(op, ic, name, desc)}${btn('pin:' + op.replace(':', '.'), null, pins.includes(op) ? '★' : '☆', 'bordered', 'Закрепить · ' + name)}</div>`,
  }))
  const starred =
    projects
      .map((r, i) => (r.star ? entry('reopen:' + i, Layers, esc(r.data.name), 'Мой шаблон') : ''))
      .join('') +
    catalogue
      .filter((k) => fav.has(k.id))
      .map((k) => entry('sample:' + k.id, LayoutGrid, k.name, '★ Библиотека'))
      .join('')
  modal(
    'Шаблоны',
    entry('library', LayoutGrid, 'Библиотека проектов', 'Звёздочка добавляет проект в это меню') +
      '<div class="row">' +
      btn('store:quick', null, '★ Сохранить текущий', 'bordered') +
      btn('import', Upload, 'Загрузить', 'bordered') +
      '</div><small>Откройте свой JSON, SVG или DXF и сохраните текущий проект здесь. Копиями можно управлять в «Проектах».</small>' +
      (starred || typeRows.some((r) => r.pinned) ? '<b>Избранное</b>' : '') +
      typeRows
        .filter((r) => r.pinned)
        .map((r) => r.html)
        .join('') +
      starred +
      '<b>Типы конструкций</b>' +
      typeRows
        .filter((r) => !r.pinned)
        .map((r) => r.html)
        .join(''),
  )
}
function action(code) {
  const [a, arg] = code.split(':'),
    q = selected()
  if (dialog.open) dialog.close()
  switch (a) {
    case 'resetTune':
      change(() => {
        delete p.tune
      })
      break
    case 'fine':
      detailEditor(p, q, (changes, id) =>
        change(() => {
          p.changes = changes
          active = id
          cut = -1
        }),
      )
      break
    case 'swings':
      edgeEditor(
        p,
        parts,
        q,
        (id, swing) =>
          change(() => {
            active = id
            override(id).swing = swing
            override(id).hidden = false
          }),
        (target) => {
          select(target.id, 'model')
          action('pivot')
        },
      )
      break
    case 'swingOpen':
    case 'swingShut': {
      const s = parts.find((x) => x.id === arg).swing
      change(() => {
        override(arg).swing = {
          ...s,
          angle:
            a === 'swingOpen'
              ? Math.abs(s.low) > s.high
                ? s.low
                : s.high
              : Math.max(s.low, Math.min(0, s.high)),
        }
        override(arg).hidden = false
      })
      break
    }
    case 'dowel': {
      const i = Number(arg),
        owner = i < 0 ? q : parts.find((o) => o.id === p.dowels[i].part)
      pivotEditor(
        p,
        owner,
        parts,
        (pins) =>
          change(() => {
            p.dowels = pins
          }),
        i,
        true,
      )
      break
    }
    case 'socket': {
      const i = Number(arg),
        owner = i < 0 ? q : parts.find((o) => o.id === p.magnetPairs[i].part)
      pivotEditor(
        p,
        owner,
        parts,
        (pairs) =>
          change(() => {
            p.magnetPairs = pairs
          }),
        i,
      )
      break
    }
    case 'pivot':
      pivotEditor(p, q, parts, (axles) =>
        change(() => {
          if (axles.some((axis) => axis.part === q.id)) override(q.id).swing = false
          p.axles = axles
        }),
      )
      break
    case 'art': {
      const target = q || parts[0]
      if (target) engraving(target, (data) => change(() => Object.assign(override(target.id), data)))
      break
    }
    case 'tree':
      tree.classList.toggle('open')
      inspector.classList.remove('open')
      break
    case 'settings':
      inspector.classList.toggle('open')
      tree.classList.remove('open')
      break
    case 'file':
      modal(
        'Проект',
        textField('name', p.name) +
          entry('templates', FilePlus2, 'Новый из шаблона') +
          entry('import', FolderOpen, 'Открыть проект или вектор', 'JSON, SVG, DXF') +
          entry('save:json', Save, 'Сохранить проект в файл') +
          entry('help', CircleHelp, 'Справка'),
      )
      break
    case 'library':
      library(p.t, openProject, saveFile, sidebar)
      break
    case 'templates':
      templates()
      break
    case 'home':
      projectList(true)
      break
    case 'projects':
      projectList()
      break
    case 'sample':
      openProject(example(arg, p.t))
      break
    case 'pin': {
      const s = shelf(),
        op = arg.replace('.', ':')
      s.pins = s.pins.includes(op) ? s.pins.filter((x) => x !== op) : [op, ...s.pins]
      saveShelf(s)
      templates()
      break
    }
    case 'store': {
      const s = shelf(),
        name = (arg === 'quick' ? p.name : $('#copyName').value.trim()) || p.name
      s.projects.unshift({
        data: { ...p, name },
        stamp: new Date().toLocaleDateString('ru'),
        star: !!arg,
      })
      saveShelf(s)
      if (arg === 'quick') templates()
      else projectList()
      break
    }
    case 'reopen':
    case 'starCopy':
    case 'renameCopy':
    case 'saveName':
    case 'downloadCopy':
    case 'removeCopy':
    case 'forget':
    case 'replaceCopy':
    case 'replaceNow': {
      const s = shelf(),
        r = s.projects[+arg]
      if (a === 'reopen') return openProject(parseProject(JSON.stringify(r.data)))
      if (a === 'downloadCopy') {
        saveFile(JSON.stringify(r.data, null, 2), r.data.name, 'json')
        return projectList()
      }
      if (a === 'removeCopy' || a === 'replaceCopy')
        return modal(
          esc(r.data.name),
          '<small>Изменится только сохранённая копия.</small>' +
            btn('projects', null, 'Отмена', 'bordered') +
            btn(
              (a === 'removeCopy' ? 'forget:' : 'replaceNow:') + arg,
              null,
              a === 'removeCopy' ? 'Удалить копию' : 'Заменить текущей сборкой',
              'primary',
            ),
        )
      if (a === 'renameCopy')
        return modal(
          'Название копии',
          `<input id="copyName" maxlength="80" value="${esc(r.data.name)}">` +
            btn('saveName:' + arg, Save, 'Сохранить', 'primary'),
        )
      if (a === 'saveName') r.data.name = $('#copyName').value.trim() || r.data.name
      if (a === 'starCopy') r.star = !r.star
      if (a === 'forget') s.projects.splice(+arg, 1)
      if (a === 'replaceNow') {
        r.data = { ...p, name: r.data.name }
        r.stamp = new Date().toLocaleDateString('ru')
      }
      saveShelf(s)
      projectList()
      break
    }
    case 'help':
      modal(
        'Как работать',
        `<p><b>1. Соберите основу.</b> Выберите шаблон, толщину фанеры и габариты. Для своей сборки нажмите на панель и выберите «Пристыковать панель». Тяните панель по основанию или за цветные оси X, Y, Z. Для подъёма можно удерживать Ctrl при захвате. Alt отключает магнит, Esc отменяет движение. Зелёные линии показывают стыки. Вращайте сцену за свободный фон.</p>
    <p><b>2. Измените контур.</b> Добавьте вырез щелчком, перетащите или задайте размеры. Для многоугольника поставьте вершины и нажмите Enter. Esc отменяет рисование. Внешний контур произвольной формы отключает автосоединения этой детали.</p>
    <p><b>3. Проверьте сборку.</b> Красным показаны узкие участки. Для гибкой петли настройте радиус, шаг и угол. Обязательно сделайте пробный рез и гиб.</p>
    <p><b>4. Экспортируйте.</b> Введите измеренную ширину реза. При сохранении SVG и DXF редактор смещает контуры на половину этой ширины. Сохраняйте листы по одному.</p>
    <small>F — вписать, V — выбор, H — сдвиг, Ctrl+Z — отмена, Ctrl+S — файл проекта. Изменённые вручную размеры и координаты перекрывают параметры шаблона до сброса детали.</small>` +
          btn('license', BookOpen, 'О проекте и лицензии', 'bordered'),
      )
      break
    case 'check':
      modal(
        'Проверка модели',
        field('Мин. перемычка', 'weak', p.weak, 0.5, 12, 0.1) +
          (layoutError ? entry('sheet', TriangleAlert, 'Раскрой', esc(layoutError)) : '') +
          (parts
            .filter((q) => q.warnings.length)
            .map((q) => entry('risk:' + q.id, TriangleAlert, esc(q.name), q.warnings.join(' · ')))
            .join('') || '<p>Тонких перемычек не обнаружено.</p>') +
          '<small>Геометрическая оценка ширины материала. Нагрузка, направление волокон, дефекты фанеры и прочность соединений не моделируются.</small>',
      )
      break
    case 'dungeon':
      dungeonEditor(p, openProject)
      break
    case 'doors': {
      const gates = parts.filter((q) => q.gate),
        hide = gates.some((q) => !q.hidden)
      change(() => {
        for (const g of gates) override(g.id).hidden = hide
      })
      break
    }
    case 'initiative':
      initiative(p, openProject)
      break
    case 'hour':
      change(() => {
        const n = p.hours || 24
        p.hour = ((p.hour || 0) + Number(arg) + n) % n
      })
      break
    case 'advance':
      change(() => {
        p.turn = ((p.turn || 0) + Number(arg) + p.count) % p.count
        active = null
      })
      break
    case 'counters':
      modal(
        'Новый счётчик',
        '<small>Выберите оформление. Счётчик заменит текущую сборку. Ctrl+Z вернёт её.</small><div class="themes">' +
          themes.map(themeCard).join('') +
          '</div><small>От 1 до 7 разрядов, своя надпись и размер дисков. Сменить оформление можно и позже.</small>',
      )
      break
    case 'symbols':
      symbolEditor(p, (glyphs) =>
        change(() => {
          p.glyphs = glyphs
        }),
      )
      break
    case 'dialEditor':
      dialEditor(p, (settings) =>
        change(() => {
          Object.assign(p, settings)
          mode = 'model'
          active = null
          resetView()
        }),
      )
      break
    case 'assembly':
      guide(p, parts, saveFile)
      break
    case 'wheel': {
      const i = Number(arg),
        base = scales(p)[i]
      change(() => (p.value += (readings(p)[i] === base - 1 ? 1 - base : 1) * weight(p, i)))
      break
    }
    case 'step':
      change(() => (p.value = (p.value + Number(arg) + weight(p)) % weight(p)))
      break
    case 'digits':
      change(() => {
        if (p.arrangement === 'custom' && p.digits !== Number(arg)) {
          const delta = Number(arg) - p.digits
          if (delta < 0) p.placements = p.placements.slice(0, Number(arg))
          else
            for (let i = 0; i < delta; i++) {
              const right = p.placements.reduce((a, b) => (a[0] > b[0] ? a : b))
              const left = p.placements.reduce((a, b) => (a[0] < b[0] ? a : b))
              p.placements.push(
                right[0] < 446
                  ? [right[0] + 54, right[1], -Math.PI / 2, 18]
                  : [left[0] - 54, left[1], -Math.PI / 2, 18],
              )
            }
        }
        if (p.housing && p.digits < Number(arg))
          p.placements = arrangeInside(p.housing, p.placements, p.diameter / 50)
        p.scales = p.glyphs
          ? Array.from({ length: Number(arg) }, (_, i) => scales(p)[i] ?? 10)
          : [...Array(7).fill(10), ...scales(p)].slice(-Number(arg))
        p.digits = Number(arg)
        adaptLabels(p)
        if (active?.startsWith('wheel') && Number(active.slice(5)) >= p.digits) active = 'face'
        p.value %= weight(p)
      })
      break
    case 'counter':
    case 'preset':
      tree.classList.remove('open')
      change(() => {
        p = a === 'counter' ? { ...preset('counter'), design: arg } : preset(arg)
        inspector.scrollTop = 0
        active = null
        mode = 'model'
        resetView()
      })
      break
    case 'root':
      select(null, 'model')
      break
    case 'part':
      select(arg)
      break
    case 'risk':
      select(arg, 'shape')
      break
    case 'eye':
      change(() => (override(arg).hidden = !parts.find((q) => q.id === arg).hidden))
      break
    case 'model':
      select(active, 'model')
      break
    case 'edit':
    case 'shape':
      if (parts.length) select(active || parts[0].id, 'shape')
      else openAdd()
      break
    case 'chooseStock': {
      const choices = compareSheets(parts, p, layout)
      modal(
        'Подобрать формат',
        '<small>Сначала варианты с меньшей суммарной площадью листов. Размеры деталей сохраняются.</small>' +
          (choices
            .map(({ key, width, height, count, area }) =>
              entry(
                'stock:' + width + 'x' + height,
                LayoutGrid,
                key + ' · ' + width + ' × ' + height + ' мм',
                count + ' л. · ' + round(area / 1e6) + ' м²',
              ),
            )
            .join('') ||
            '<p>Детали не помещаются даже на A2. Проверьте поля, поворот или задайте свой размер.</p>'),
      )
      break
    }
    case 'stock':
    case 'swapStock':
      change(() => {
        const size =
          a === 'swapStock' ? [p.sheetH, p.sheetW] : formats[arg] || arg.split('x').map(Number)
        ;[p.sheetW, p.sheetH] = size
        sheet = 0
        zoom2 = 1
        offset2 = [0, 0]
      })
      break
    case 'sheet':
      select(active, 'sheet')
      break
    case 'prev':
    case 'next':
      sheet += a === 'prev' ? -1 : 1
      select(null, 'sheet')
      break
    case 'editName':
      if (q.counter) return guide(p, parts, saveFile)
      modal('Название детали', textField('q.name', q.name))
      break
    case 'undo':
      history(undo, redo)
      break
    case 'redo':
      history(redo, undo)
      break
    case 'add':
      openAdd()
      break
    case 'attach':
      if (!q) return openAdd()
      if (q.outline || q.bend) return notify('Для привязки нужна плоская прямоугольная панель')
      modal(
        'Пристыковать панель',
        '<small>К детали «' +
          esc(q.name) +
          '» под углом 90°</small>' +
          (q.axis === 1
            ? ['Слева', 'Сзади', 'Справа', 'Спереди']
            : ['По началу ширины', 'Снизу', 'По концу ширины', 'Сверху']
          )
            .map((s, i) => entry('snap:' + i, Magnet, s))
            .join(''),
      )
      break
    case 'snap': {
      const next = snap(q, +arg, p.t, uid())
      if (
        parts.some(
          (part) =>
            part.axis === next.axis && part.pos.every((x, i) => Math.abs(next.pos[i] - x) < 0.001),
        )
      )
        return notify('Эта кромка уже занята')
      addPart(next)
      break
    }
    case 'new':
      addPart(
        arg === 'bend'
          ? panel(uid(), 'Гибкая панель', 2, freePosition(), 180, 110, {
              bend: { angle: 90, radius: 30, step: 3, bridge: 3 },
            })
          : panel(uid(), names[+arg], +arg, freePosition(), 130, 85),
      )
      break
    case 'duplicate':
      addPart(
        panel(uid(), q.name + ' · копия', q.axis, freePosition(), q.w, q.h, {
          r: q.r,
          outline: q.outline,
          art: q.art,
          hideMarks: q.hideMarks,
          bend: q.bend,
          cuts: q.cuts.map((c) => ({ ...c, auto: false })),
        }),
      )
      break
    case 'remove':
      if (q.counter) return notify('Диски и панели задаются в генераторе счётчика')
      change(() => {
        if (p.dowels) p.dowels = p.dowels.filter((m) => m.part !== active && m.base !== active)
        if (p.magnetPairs)
          p.magnetPairs = p.magnetPairs.filter((m) => m.part !== active && m.base !== active)
        if (p.axles) p.axles = p.axles.filter((a) => a.part !== active && a.base !== active)
        override(active).deleted = true
        active = null
        mode = 'model'
      })
      break
    case 'resetPart':
      change(() => delete p.changes[active])
      break
    case 'axis':
      change(() => (override(active).axis = +arg))
      break
    case 'thick':
      change(() => (p.t = +arg))
      break
    case 'hole':
    case 'outline':
      interaction = arg || 'outline'
      cut = -1
      draft = []
      controls()
      properties()
      drawFlat()
      if (a === 'outline') notify('Поставьте вершины нового внешнего контура. Enter — замкнуть')
      break
    case 'cut':
      cut = +arg
      interaction = 'select'
      draft = []
      ui()
      break
    case 'deleteCut':
      deleteCut()
      break
    case 'finish':
      finish()
      break
    case 'select':
    case 'pan':
      interaction = a
      draft = []
      ui()
      break
    case 'fit':
      resetView()
      ui()
      break
    case 'in':
    case 'out':
      zoom(a === 'in' ? 1.18 : 1 / 1.18)
      break
    case 'rotate':
      view.az += Math.PI / 2
      controls()
      draw()
      break
    case 'magnet':
      magnetic = !magnetic
      controls()
      notify(magnetic ? 'Привязка включена' : 'Свободное перемещение')
      break
    case 'dims':
      view.dimensions = !view.dimensions
      controls()
      draw()
      break
    case 'explode':
      exploding = !exploding
      view.spread = exploding ? 0.64 : 0
      controls()
      draw()
      break
    case 'export':
      openExport()
      break
    case 'save':
      download(arg)
      break
    case 'gauge': {
      const g = gauge(p.t, p.kerf)
      const [first] = layout(compute(g), g.sheetW, g.sheetH)
      saveFile(svg(first, g.sheetW, g.sheetH), g.name, 'svg')
      break
    }
    case 'license':
      modal(
        'Лицензии',
        '<pre style="white-space:pre-wrap;overflow-wrap:anywhere">' +
          esc(license + '\n' + notices) +
          '</pre>',
      )
      break
    case 'import':
      $('#file').click()
      break
  }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-do]')?.dataset.do
  if (a)
    try {
      action(a)
    } catch (err) {
      notify(err.message)
    }
  if (e.target === dialog) dialog.close()
})
document.addEventListener('change', (e) => {
  const input = e.target,
    key = input.dataset.key
  if (!key) return
  if (input.value.trim() === '' && key !== 'caption' && !key.startsWith('tune.')) {
    ui()
    return
  }
  const value =
    input.type === 'checkbox'
      ? input.checked
      : input.type === 'number'
        ? Math.min(
            +input.max,
            Math.max(+input.min, input.step === '1' ? Math.round(input.value) : round(+input.value)),
          )
        : input.value.trim()
  const [scope, k] = key.split('.'),
    q = selected()
  change(() => {
    if (key.startsWith('sheet')) sheet = 0
    if (key === 'light' && value && p.type === 'kit' && recipe(p.kit).kind === 'vault')
      p.depth = Math.max(p.depth, Math.ceil(p.t + 4))
    if (scope === 'tune') {
      if (input.value.trim() === '') {
        if (p.tune) delete p.tune[k]
      } else (p.tune ??= {})[k] = value
    } else if (key === 'twelve') {
      p.hours = value ? 12 : 24
      p.hour = (p.hour || 0) % p.hours
    } else if (key === 'diameter' && p.housing) {
      for (const pt of p.placements) {
        pt[0] *= p.diameter / value
        pt[1] *= p.diameter / value
      }
      p.diameter = value
    } else if (key === 'arrangement') {
      p.arrangement = value
      delete p.placements
    } else if (scope === 'scale') {
      p.scales = [...scales(p)]
      p.scales[Number(k)] = value
      adaptLabels(p)
      p.value %= weight(p)
    } else if (scope === 'q') {
      if (q.fine && ['w', 'h', 'r'].includes(k)) {
        override(active).fine[k] = value
        return
      }
      if (q.outline && ['w', 'h'].includes(k)) {
        const scale = value / q[k]
        override(active).outline = q.outline.map((g) =>
          g.map(([x, y]) => (k === 'w' ? [round(x * scale), y] : [x, round(y * scale)])),
        )
      }
      override(active)[k] = value
    } else if (scope === 'pos') {
      const pos = [...q.pos]
      pos[k] = value
      override(active).pos = pos
    } else if (scope === 'c') setCuts(q.cuts.map((c, i) => (i === cut ? { ...c, [k]: value } : c)))
    else if (scope === 'b') override(active).bend = { ...q.bend, [k]: value }
    else if (scope === 'bend') {
      if (value && (q.w < 10 || q.h < 10 || q.w * q.h > 1600000))
        throw Error('Для гиба нужна панель от 10 мм до 1,6 м²')
      override(active).bend = value ? { angle: 90, radius: 30, step: 3, bridge: 3 } : null
    } else p[key] = value
  })
  if (dialog.open && key === 'weak') action('check')
})
function openProject(next) {
  change(() => {
    p = next
    active = null
    cut = -1
    mode = 'model'
    sheet = 0
    tree.classList.remove('open')
    inspector.scrollTop = 0
    resetView()
  })
}
$('#file').onchange = (e) => {
  const f = e.target.files[0]
  e.target.value = ''
  return loadFile(f)
}
document.addEventListener('dragover', (e) => e.preventDefault())
document.addEventListener('drop', (e) => {
  e.preventDefault()
  if (!studio.open && !dialog.open) loadFile(e.dataTransfer.files[0])
})
async function loadFile(file) {
  if (!file) return
  try {
    if (file.size > 4e6) throw Error('Максимальный размер файла 4 МБ')
    const ext = file.name.toLowerCase().split('.').pop(),
      text = await file.text()
    if (['json', 'plyform'].includes(ext)) return preview(parseProject(text), openProject)
    if (!['svg', 'dxf'].includes(ext)) throw Error('Выберите SVG, DXF или JSON')
    vectorPreview(file.name, await readVector(text, ext), p, uid, (list, replace) => {
      if (replace)
        return openProject({
          ...preset('blank'),
          name: file.name.slice(0, 64),
          t: p.t,
          kerf: p.kerf,
          extra: list,
        })
      const x = freePosition()[0]
      change(() => {
        for (const q of list) q.pos[0] += x
        p.extra.push(...list)
        active = list[0].id
        mode = 'model'
        resetView()
      })
    })
  } catch (err) {
    if (studio.open) studio.close()
    notify(err.message)
  }
}
let frame, settle
function fastDraw() {
  if (!frame)
    frame = requestAnimationFrame(() => {
      frame = null
      draw(true)
    })
  clearTimeout(settle)
  settle = setTimeout(() => draw(), 140)
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'spread') {
    view.spread = e.target.value / 100
    fastDraw()
  }
})
function zoom(f) {
  const val = Math.min(8, Math.max(0.15, (mode === 'model' ? view.zoom : zoom2) * f))
  if (mode === 'model') view.zoom = val
  else zoom2 = val
  $('#percent').textContent = Math.round(val * 100) + '%'
  fastDraw()
}
const point = (e) => {
  const r = flat.getBoundingClientRect(),
    q = selected()
  const x = (e.clientX - r.left - coord.x) / coord.scale,
    y = (e.clientY - r.top - coord.y) / coord.scale
  return [round(x), round(q.axis === 1 ? y : q.h - y)]
}
function moveCut(c, dx, dy) {
  const x = (v) => round(v + dx),
    y = (v) => round(v + dy)
  return c.points
    ? { ...c, points: c.points.map(([a, b]) => [x(a), y(b)]) }
    : { ...c, x: x(c.x), y: y(c.y) }
}
function canMove(q) {
  return q && !q.swing && !q.pivot && !q.journal && !q.counter && !q.mechanism
}
function startMove(e, axis = null) {
  if (!scene || exploding || drag.pan) return
  const r = canvas.getBoundingClientRect()
  const id = axis !== null ? active : scene.pick(e.clientX - r.left, e.clientY - r.top)
  const part = parts.find((q) => q.id === id)
  if (part && (part.swing || part.pivot || part.fold || part.timewheel || part.journal)) {
    drag.motion = part
    drag.previousFrame = view.frame
    drag.camera = scene
    return
  }
  if (!canMove(part)) return
  Object.assign(drag, {
    part,
    axis: axis ?? (e.ctrlKey ? 1 : null),
    camera: scene,
    previousFrame: view.frame,
  })
}
$('#labels').onpointerdown = (e) => {
  if (e.target.dataset.axis === undefined) return
  e.preventDefault()
  canvas.onpointerdown(e, Number(e.target.dataset.axis))
}
function positionDrag(e) {
  const { camera, part, x, y, axis } = drag
  const delta = dragDelta(camera, e.clientX - x, e.clientY - y, axis)
  const result = place(part, parts, delta, camera.scale, magnetic && !e.altKey)
  drag.result = result
  if (!moveFrame)
    moveFrame = requestAnimationFrame(() => {
      moveFrame = null
      if (!drag?.result) return
      const { pos, target } = drag.result
      view.frame = drag.previousFrame || camera.bounds
      try {
        const changes = { ...p.changes, [part.id]: { ...p.changes[part.id], pos } }
        const preview = compute({ ...p, changes })
        drag.preview = {
          part: preview.find((q) => q.id === part.id),
          items: prepare(preview, p),
          target,
        }
        draw(true)
      } catch (err) {
        cancelMove()
        notify(err.message)
      }
    })
}
function cancelMove() {
  if (drag?.part || drag?.motion) view.frame = drag.previousFrame
  drag = null
  if (moveFrame) cancelAnimationFrame(moveFrame)
  moveFrame = null
  draw()
}
for (const el of [canvas, flat]) {
  el.oncontextmenu = (e) => e.preventDefault()
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (drag) return
      zoom(Math.exp(-Math.sign(e.deltaY) * 0.11))
    },
    { passive: false },
  )
  el.onpointerdown = (e, axis = null) => {
    if (drag) return
    const q = selected(),
      pan = e.button !== 0 || interaction === 'pan' || e.shiftKey
    el.setPointerCapture(e.pointerId)
    drag = {
      x: e.clientX,
      y: e.clientY,
      pan,
      az: view.az,
      el: view.el,
      offset: mode === 'model' ? view.pan : offset2,
      id: e.pointerId,
    }
    if (mode === 'model') return startMove(e, axis)
    if (pan) return
    if (mode === 'sheet') {
      const id = e.target.dataset.select
      if (id) select(id, 'sheet')
      drag = null
      return
    }
    if (q?.counter) return
    const [x, y] = point(e)
    if (interaction === 'select') {
      cut = Number(e.target.dataset.cut ?? -1)
      if (currentCut() && !currentCut().auto) drag.c = currentCut()
      properties()
      drawFlat()
    } else if (['path', 'outline'].includes(interaction)) {
      draft.push([x, y])
      controls()
      drawFlat()
      drag = null
    } else {
      const c = {
        kind: interaction,
        x,
        y,
        w: Math.min(q.w / 3, interaction === 'circle' ? 18 : 36),
        h: Math.min(q.h / 3, 14),
      }
      change(() => {
        cut = q.cuts.length
        setCuts([...q.cuts, c])
        interaction = 'select'
      })
      drag = null
    }
  }
  el.onpointermove = (e) => {
    if (!drag && el === canvas && scene) {
      const r = canvas.getBoundingClientRect()
      const id = scene.pick(e.clientX - r.left, e.clientY - r.top)
      canvas.style.cursor =
        interaction === 'select' && !exploding && canMove(parts.find((q) => q.id === id))
          ? 'move'
          : 'grab'
    }
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.abs(dx) + Math.abs(dy) < 3 && !drag.moved) return
    drag.moved = true
    if (drag.pan) {
      const pos = [drag.offset[0] + dx, drag.offset[1] + dy]
      if (mode === 'model') view.pan = pos
      else offset2 = pos
    } else if (drag.motion) {
      const q = drag.motion
      drag.angle = dragAngle(q, dx, dy, p)
      if (!moveFrame)
        moveFrame = requestAnimationFrame(() => {
          moveFrame = null
          if (!drag?.motion) return
          const angle = drag.angle
          view.frame = drag.previousFrame || drag.camera.bounds
          drag.pose = prepare(poseParts(parts, q, angle, p), p)
          draw(true)
          $('#labels').innerHTML +=
            `<div class="dragReadout"><b>${q.timewheel ? 'Час ' + (angle || n) : 'Угол ' + angle + '°'}</b></div>`
        })
      return
    } else if (drag.part) {
      positionDrag(e)
      return
    } else if (mode === 'model') {
      view.az = drag.az - dx * 0.008
      view.el = Math.max(-1.55, Math.min(1.55, drag.el + dy * 0.008))
    } else if (drag.c) {
      drag.next = moveCut(
        drag.c,
        dx / coord.scale,
        ((selected().axis === 1 ? 1 : -1) * dy) / coord.scale,
      )
      flat.querySelector('.current')?.setAttribute('d', pathData([cutPath(drag.next)]))
      return
    } else return
    fastDraw()
  }
  el.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const old = drag
    drag = null
    if (old.motion && old.moved) {
      if (moveFrame) cancelAnimationFrame(moveFrame)
      moveFrame = null
      view.frame = old.previousFrame
      change(() => {
        if (old.motion.swing) {
          override(old.motion.id).swing = { ...old.motion.swing, angle: old.angle }
          active = old.motion.id
        } else if (old.motion.journal) p.axles[old.motion.journal.index].angle = old.angle
        else p[old.motion.fold ? 'opening' : old.motion.timewheel ? 'hour' : 'angle'] = old.angle
      })
      ui()
      return
    }
    if (old.result) {
      if (moveFrame) cancelAnimationFrame(moveFrame)
      moveFrame = null
      view.frame = old.previousFrame || old.camera.bounds
      active = old.part.id
      cut = -1
      const { pos } = old.result
      if (pos.every((v, i) => v === old.part.pos[i])) return ui()
      change(() => (override(active).pos = pos), true)
    } else if (old.next) change(() => setCuts(selected().cuts.map((c, i) => (i === cut ? old.next : c))))
    else if (!old.moved && !old.pan && mode === 'model' && scene) {
      const r = canvas.getBoundingClientRect()
      const hit = scene.pick(e.clientX - r.left, e.clientY - r.top)
      const wheel = parts.find((q) => q.id === hit)?.wheel
      if (hit === 'timewheel' && !exploding) action('hour:1')
      else if (wheel !== undefined && !exploding) action('wheel:' + wheel)
      else select(hit || null)
    } else if (old.moved) {
      controls()
      draw()
    }
  }
  el.onpointercancel = cancelMove
  el.onlostpointercapture = () => {
    if (drag) cancelMove()
  }
}
document.addEventListener('keydown', (e) => {
  if (drag?.part) {
    if (e.code === 'Escape') cancelMove()
    else if (['KeyX', 'KeyY', 'KeyZ'].includes(e.code)) drag.axis = 'XYZ'.indexOf(e.code.at(-1))
    return
  }
  if (dialog.open || studio.open) return
  if (e.target.matches('input,select')) {
    if (e.key === 'Enter') e.target.blur()
    return
  }
  const ctrl = e.ctrlKey || e.metaKey
  const a = ctrl
    ? { KeyZ: e.shiftKey ? 'redo' : 'undo', KeyY: 'redo', KeyS: 'save:json' }[e.code]
    : {
        KeyH: 'pan',
        KeyF: 'fit',
        KeyV: 'select',
        Escape: 'select',
        Enter: draft.length ? 'finish' : null,
        Delete: currentCut() ? 'deleteCut' : selected() ? 'remove' : null,
      }[e.code]
  if (a) {
    e.preventDefault()
    action(a)
  }
})
new ResizeObserver(() => draw()).observe($('#workspace'))
update()
// These entry points stage a draft. Opening a link must never overwrite the saved assembly.
const launch = new URLSearchParams(window.location.search).get('tool')
if (launch === 'honey') {
  const make = (t) => ({ ...example('honey', t), sheetW: 297, sheetH: 210 })
  preview(make(p.t === 4 ? 4 : 3), openProject, {
    make,
    tip: 'Футляр на шипах с одной кассетой. Выберите «Раскрой», чтобы увидеть все детали на A4. Крышка снимается, боковины открыты.',
  })
}
if (launch === 'opening') {
  function make(t) {
    const sample = {
      ...preset('box'),
      name: 'Шкатулка · подвижная крышка',
      t,
      overlay: true,
      w: 160,
      d: 100,
      h: 65,
    }
    sample.changes.top = { swing: { ...defaultSwing({ axis: 1 }), angle: 55, pin: 3 } }
    return sample
  }
  preview(make(p.t === 4 ? 4 : 3), openProject, {
    make,
    tip: 'Откройте в редакторе и потяните за крышку вверх или вниз. В «Оси и открывание» можно перенести ось на другое ребро. Для изготовления подберите накладные петли отдельно.',
  })
}
if (rooms.some((r) => r.id === launch)) dungeonEditor(p, openProject, launch)
if (launch === 'initiative' || launch === 'dungeon' || launch === 'library') action(launch)
if (['spire', 'folio', 'ribbon', 'daywheel', 'sentinel', 'oaktower'].includes(launch))
  preview(example(launch, p.t), openProject)
if (launch === 'dials' || ['alchemy', 'forecast', 'cipher'].includes(launch)) {
  if (p.type === 'counter' && launch === 'dials') action('dialEditor')
  else {
    const sample = {
      ...example(launch === 'dials' ? 'paws' : launch, p.t),
      kerf: p.kerf,
      fit: p.fit,
      sheetW: p.sheetW,
      sheetH: p.sheetH,
    }
    dialEditor(sample, (settings) => openProject({ ...sample, ...settings }), true)
  }
}

import { groundThickness } from './board.js'
import { boardDimensions } from './board.js'
import { show, studio, button, find, split } from './studio.js'
import {
  makeBoard,
  keyOf,
  segments,
  boardError,
  validateBoard,
  exterior,
  inGrid,
  tileAt,
  putTile,
  setEdge,
  adjacent,
  removeTile,
  size,
  levels,
  surfaces,
  borders,
  connections,
  countMagnets,
  stride,
} from './board.js'
import { example } from './examples.js'
import { rooms } from './rooms.js'
import { compute } from './model.js'
import { render, viewDefault, prepare } from './render.js'
import './dungeon.css'

const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const arrows = '↑→↓←'
const colors = { stone: '#ebd2a5', wood: '#cc9463', pool: '#a1d6df', rune: '#b7a0ce', stairs: '#e5b896' }
const edgeColors = { w: '#423e42', d: '#be521d', a: '#087c75', b: '#926531' }
const brushes = { ...surfaces, ...borders, erase: 'Ластик', move: 'Перенести' }
const cellPath = (x, z) => `M${x} ${z}h1v1h-1Z`
function plan(b, l) {
  const grid = seq(
    size,
    (i) =>
      `<path d="M${i} 0V12M0 ${i}H12"/><text x="${i + 0.5}" y="-.22">${String.fromCharCode(65 + i)}</text><text x="-.31" y="${i + 0.6}">${i + 1}</text>`,
  ).join('')
  const floor = b.tiles.filter((c) => c.l === l)
  const back = b.tiles
    .filter((c) => c.l === l - 1)
    .map((c) => cellPath(c.x, c.z))
    .join('')
  const modules = floor
    .map((c) => {
      const { x, z, kind, rot } = c
      const art = {
        stone: '<path d="M.5 .1V.9M.1 .5H.9"/>',
        pool: '<path d="M.16 .39q.09 -.11 .18 0t.18 0t.18 0t.18 0M.16 .6q.09 -.11 .18 0t.18 0t.18 0t.18 0"/>',
        rune: '<circle cx=".5" cy=".5" r=".32"/><path d="M.5 .19L.57 .43L.81 .5L.57 .57L.5 .81L.43 .57L.19 .5L.43 .43Z"/>',
        wood: '<path d="M.22 .08V.92M.5 .08V.92M.78 .08V.92M.22 .32H.5M.5 .66H.78"/>',
        stairs: `<g transform="rotate(${rot * 90} .5 .5)"><path d="M.21 .39H.79M.21 .53H.79M.21 .67H.79M.21 .81H.79"/><path d="M.5 .8V.16L.31 .32M.5 .16L.69 .32" stroke="#853415" stroke-width=".075"/></g>`,
      }[kind]
      return `<g transform="translate(${x} ${z})"><rect width=".96" height=".96" x=".02" y=".02" rx=".07" fill="${colors[kind]}"/><g stroke="#664525" stroke-opacity=".68" stroke-width=".026" fill="none">${art}</g>
 ${segments(b, c)
   .map((s, d) => {
     const link = adjacent(b, c, d)
     return `<g transform="rotate(${d * 90} .5 .5)">
 ${s ? `<path d="M.07 .078H.93" stroke="${edgeColors[s]}" stroke-width=".113" stroke-linecap="round" ${s === 'a' ? 'stroke-dasharray=".24 .38"' : s === 'b' ? 'stroke-dasharray=".09 .048"' : ''}/>` : ''}
 ${s === 'd' ? '<path d="M.32 .08H.68" stroke="white" stroke-width=".055"/>' : ''}
 ${b.magnets && link ? '<path d="M.25 0H.34M.66 0H.75" stroke="#00877d" stroke-width=".059"/>' : ''}</g>`
   })
   .join('')}</g>`
    })
    .join('')
  return `<g><rect width="12" height="12" fill="#fffdf9" stroke="#b6c2cb" stroke-width=".02"/><path fill="#dde5ec" d="${back}"/><g stroke="#bdc8ce" fill="#526370" stroke-width=".014" font-size=".29" text-anchor="middle">${grid}</g>${modules}</g>`
}
export function dungeonEditor(current, open, sample) {
  const editing = !sample && current.type === 'dungeon'
  const fresh = (id) => ({
    ...example(id, current.t === 4 ? 4 : 3),
    kerf: current.kerf,
    fit: current.fit,
    weak: current.weak,
    sheetW: current.sheetW,
    sheetH: current.sheetH,
  })
  let p = editing ? structuredClone(current) : fresh(sample || 'vaultstairs')
  let brush = 'stone',
    level = 0,
    rotation = 1,
    iso = false,
    drag,
    frame,
    cam,
    items = [],
    zoom = 1,
    az = 0.42,
    el = 0.88
  const undo = [],
    redo = []
  const choice = (id, name) => button('brush-' + id, name)
  const inputs = [
    ['cell', 'Клетка, мм', 25, 40, 0.1],
    ['rise', 'Высота стен, мм', 38, 70, 1],
    ['block', 'Ширина магнита', 4, 9, 0.1],
    ['depth', 'Глубина магнита', 1, 4, 0.1],
    ['clearance', 'Зазор под магнит', 0, 0.5, 0.05],
    ...boardDimensions,
  ]
  show(
    'Модульное подземелье',
    split(
      `<canvas class="mapView" hidden width="960" height="800"></canvas>
 <svg class="mapPaper" aria-label="Сетка подземелья"><g class="baseMap"></g><g class="ghostTile" pointer-events="none"></g></svg>
 <div class="mapTools">${button('plan', 'План')}${button('iso', '3D')}${button('out', '−')}${button('in', '+')}${button('fit', 'Вписать')}</div>
 <div class="mapHint"></div>`,
      `<select class="rooms" aria-label="Примеры полей"><option value="">${editing ? 'Текущее поле' : 'Выберите пример'}</option>${rooms.map((r) => `<option value="${r.id}">${r.name}</option>`).join('')}</select>
 <div class="row">${button('empty', 'Чистое поле')}${button('wrap', 'Стены по краю')}</div>
 <b>Этаж</b><div class="row">${seq(levels, (i) => button('level-' + i, String(i + 1))).join('')}${button('whole', 'Все в 3D')}</div>
 <div class="palette">${Object.entries(brushes)
   .map(([key, name]) =>
     choice(key, `<i style="background:${colors[key] || edgeColors[key] || '#95a4b4'}"></i>${name}`),
   )
   .join('')}</div>
 <div class="row">Лестница ${seq(4, (i) => button('rot-' + i, arrows[i])).join('')}</div>
 <small class="helpMap"></small>
 <div class="row">Фанера ${button('ply-3', '3 мм')}${button('ply-4', '4 мм')}</div>
 ${inputs.slice(0, 2).map(input).join('')}
 <label><input type="checkbox" class="lightBoard"> Облегчённая сборка</label>
 <label><input type="checkbox" class="autoPins"> Штифты</label>
 <label class="pinDiameter">Отверстие Ø, мм<input type="number" class="boardPinD" step="0.05" min="1.5" max="3.5"></label>
 <small class="lightInfo"></small>
 <label><input type="checkbox" class="universal"> Пазы на всех сторонах</label>
 <label><input type="checkbox" class="magnets"> Магнитные стыки</label>
 <div class="magnetConfig">${inputs.slice(2, 5).map(input).join('')}<small class="stockMap"></small></div>
 <details class="boardDimensions"><summary>Точная настройка · мм</summary>
 ${[
   [0, 7, 'Соединения и арки'],
   [7, 11, 'Кладка и двери'],
   [11, 14, 'Лестница'],
   [14, 16, 'Магниты'],
   [16, 20, 'Гравировка плитки'],
 ]
   .map(([a, b, s]) => `<b>${s}</b>${boardDimensions.slice(a, b).map(input).join('')}`)
   .join('')}
 <small>Ширина марша и скос ограничены проёмом. Сетка и толщина материала задают доступное место.</small>
 ${button('defaults', 'Сбросить точные настройки')}</details>
 <small>Новая плитка ставится с основанием. На верхнем этаже снизу появятся опорные арки. Серый силуэт на плане показывает этаж ниже. Ластик в центре снимает плитку с этажами над ней, у края снимает стену.</small>`,
      button('undo', '↶ Назад') +
        button('redo', '↷') +
        '<small class="bill"></small>' +
        button('close', 'Отмена') +
        button('apply', editing ? 'Применить' : 'Создать поле', 'primary'),
    ),
    act,
  )
  function input([key, label, min, max, step]) {
    return `<label>${label}<input type="number" class="m-${key}" min="${min}" max="${max}" step="${step}"></label>`
  }
  const paper = find('.mapPaper'),
    canvas = find('.mapView'),
    picker = find('.rooms')
  const base = find('.baseMap'),
    ghost = find('.ghostTile'),
    hint = find('.mapHint')
  const op = (id) => find('[data-op="' + id + '"]')
  find('.studioBody').classList.add('mapEditor')
  let whole = false,
    focus = [6, 6]
  const selected = () => p.board.tiles.filter((c) => c.l === level)
  function fit() {
    const a = whole ? p.board.tiles : selected()
    const xs = a.map((c) => c.x),
      ys = a.map((c) => c.z)
    const box = (points) =>
      points.length
        ? [
            (Math.max(...points) + Math.min(...points) + 1) / 2,
            Math.max(...points) - Math.min(...points) + 1,
          ]
        : [6, 12]
    const [x, w] = box(xs),
      [z, h] = box(ys)
    focus = [x, z]
    zoom = Math.max(0.9, 12 / (Math.max(w, h) + 1.5))
  }
  function notice(s, warning = false) {
    hint.textContent = s
    hint.classList.toggle('invalid', warning)
  }
  function paint3d() {
    const s = p.board.cell * 2,
      y = level * stride(p) + groundThickness(p)
    const mid = whole ? ((Math.max(0, ...p.board.tiles.map((c) => c.l)) + 0.5) * stride(p)) / 2 : y
    const center = [focus[0] * s, mid, focus[1] * s],
      r = (6 * s) / zoom
    const rect = paper.getBoundingClientRect()
    canvas.width = Math.min(1140, Math.max(480, Math.round(rect.width * 1.35) || 960))
    canvas.height = Math.max(
      280,
      Math.round((canvas.width * (rect.height || 500)) / (rect.width || 650)),
    )
    paper.setAttribute('viewBox', `0 0 ${canvas.width} ${canvas.height}`)
    cam = render(
      canvas,
      items,
      p,
      {
        ...viewDefault(),
        az,
        el,
        zoom: 1.17,
        dimensions: false,
        frame: {
          center,
          min: [center[0] - r, mid - s, center[2] - r],
          max: [center[0] + r, mid + s, center[2] + r],
        },
      },
      null,
      1,
    )
    const pt = (x, z) => cam.screen([x * s, y, z * s]).slice(0, 2)
    const [x, z] = pt(0, 0),
      [a, b] = pt(1, 0),
      [c, d] = pt(0, 1)
    const matrix = `matrix(${a - x} ${b - z} ${c - x} ${d - z} ${x} ${z})`
    base.setAttribute('transform', matrix)
    ghost.setAttribute('transform', matrix)
    base.innerHTML = whole
      ? ''
      : `<path stroke="#35697d" stroke-width=".012" opacity=".28" d="${seq(size + 1, (i) => `M${i} 0V12M0 ${i}H12`).join('')}"/>`
  }
  function renderMap() {
    if (!paper.isConnected) return
    frame = undefined
    const b = p.board
    ghost.innerHTML = ''
    picker.value = rooms.find((r) => r.name === p.name)?.id || ''
    for (const id of [
      ...Object.keys(brushes).map((v) => 'brush-' + v),
      ...seq(4, (i) => 'rot-' + i),
      ...seq(3, (i) => 'level-' + i),
      'plan',
      'iso',
      'whole',
      'ply-3',
      'ply-4',
    ])
      op(id).classList.toggle(
        'active',
        [
          'brush-' + brush,
          'rot-' + rotation,
          whole ? 'whole' : 'level-' + level,
          iso ? 'iso' : 'plan',
          'ply-' + p.t,
        ].includes(id),
      )
    op('undo').disabled = !undo.length
    op('redo').disabled = !redo.length
    for (const [key, , , , , def] of inputs) find('.m-' + key).value = b[key] ?? def
    for (const key of ['universal', 'magnets']) find('.' + key).checked = b[key]
    find('.lightBoard').checked = !!p.light
    find('.autoPins').checked = !!p.autoPins
    find('.pinDiameter').hidden = !p.autoPins
    find('.boardPinD').value = p.pinD ?? 2.5
    find('.lightInfo').textContent = p.light
      ? b.magnets
        ? 'Пол и четыре магнитные рейки. Под верхними площадками есть опорный лист.'
        : 'Однослойный пол. Опорный лист добавляется только на верхнем этаже.'
      : 'Три сплошных слоя на каждой плитке.'
    if (p.light && !b.magnets && !b.tiles.some((c) => c.l))
      find('.lightInfo').textContent += ' У однослойного пола нет отверстий под штифты.'
    else
      find('.lightInfo').textContent += p.autoPins
        ? ' Слои совмещаются по отверстиям под штифты.'
        : ' Соедините слои клеем.'
    find('.magnetConfig').hidden = !b.magnets
    find('.stockMap').textContent =
      `${countMagnets(b)} шт. · блок ${b.block} × ${p.t >= 3 ? 3 : 2} × ${b.depth} мм. Полюса на гранях ${b.block} × ${p.t >= 3 ? 3 : 2}. Вставляйте наружу указанным полюсом. Высоту гнезда задаёт фанера.`
    find('.helpMap').textContent = whole
      ? 'Вращайте поле мышью. Для правки выберите этаж.'
      : (brush === 'stairs'
          ? 'Стрелка указывает подъём. Площадка наверху добавится сама.'
          : brush === 'move'
            ? 'Перетащите плитку на свободную позицию.'
            : brush in borders
              ? 'Щёлкните по краю плитки. Повторный щелчок убирает элемент.'
              : 'Ведите мышью по сетке, чтобы поставить ряд модулей.') +
        (iso ? ' Правая кнопка вращает вид.' : '') +
        ' Колесо — масштаб, Shift + мышь — сдвиг.'
    canvas.hidden = !iso
    if (iso) {
      const parts = compute(p).filter((q) => whole || q.level === undefined || q.level <= level)
      items = prepare(parts, p)
      paint3d()
    } else {
      base.removeAttribute('transform')
      ghost.removeAttribute('transform')
      const r = 6.85 / zoom
      paper.setAttribute('viewBox', [focus[0] - r, focus[1] - r, r * 2, r * 2].join(' '))
      base.innerHTML = plan(b, level)
    }
    const err = boardError(b)
    op('apply').disabled = !!err
    find('.bill').textContent =
      `${b.tiles.length} плит. · ${connections(b)} стык. · ${countMagnets(b)} магн.`
    notice(
      err ||
        `${whole ? 'Сборка' : 'Этаж ' + (level + 1)}  ·  модуль ${2 * b.cell} × ${2 * b.cell} мм  ·  ${whole ? 'вращение' : brushes[brush]}`,
      !!err,
    )
  }
  function refresh() {
    if (!frame) frame = requestAnimationFrame(renderMap)
  }

  function remember(previous) {
    if (JSON.stringify(p) === previous) return
    undo.push(previous)
    if (undo.length > 50) undo.shift()
    redo.length = 0
  }
  function edit(fn) {
    const old = JSON.stringify(p)
    try {
      fn()
      remember(old)
      renderMap()
    } catch (e) {
      p = JSON.parse(old)
      renderMap()
      notice(e.message, true)
    }
  }
  picker.onchange = () => {
    if (picker.value)
      edit(() => {
        p = { ...fresh(picker.value), t: p.t, autoPins: p.autoPins, pinD: p.pinD }
        level = 0
        whole = false
        fit()
      })
  }
  for (const [key, label, min, max, step] of inputs)
    find('.m-' + key).onchange = (e) =>
      edit(() => {
        p.board[key] = Math.max(
          min,
          Math.min(max, step === 1 ? Math.round(+e.target.value) : +e.target.value),
        )
      })
  find('.lightBoard').onchange = (e) =>
    edit(() => {
      p.light = e.target.checked
    })
  find('.autoPins').onchange = (e) =>
    edit(() => {
      p.autoPins = e.target.checked
    })
  find('.boardPinD').onchange = (e) =>
    edit(() => {
      p.pinD = Math.min(3.5, Math.max(1.5, Number(e.target.value)))
    })
  for (const key of ['universal', 'magnets'])
    find('.' + key).onchange = (e) => edit(() => (p.board[key] = e.target.checked))
  function act(id) {
    const [action, arg] = id.split('-')
    if (id === 'defaults')
      return edit(() => {
        for (const [k] of boardDimensions) delete p.board[k]
      })
    if (id === 'apply') {
      try {
        validateBoard(p.board, p.t)
        compute(p)
      } catch (e) {
        notice(e.message, true)
        return
      }
      studio.close()
      open(p)
      return
    }
    if (action === 'ply') return edit(() => (p.t = +arg))
    if (id === 'undo' || id === 'redo') {
      const from = id === 'undo' ? undo : redo,
        to = id === 'undo' ? redo : undo
      if (from.length) {
        to.push(JSON.stringify(p))
        p = JSON.parse(from.pop())
      }
    }
    if (id === 'wrap') return edit(() => exterior(p.board, level))
    if (id === 'empty')
      return edit(() => {
        const b = p.board
        p = {
          ...fresh('starter'),
          light: !!p.light,
          autoPins: !!p.autoPins,
          pinD: p.pinD,
          t: p.t,
          board: { ...makeBoard(), ...b, tiles: [] },
          name: 'Моё подземелье',
        }
        level = 0
        whole = false
        fit()
      })
    if (action === 'brush') {
      brush = arg
      whole = false
    }
    if (action === 'rot') {
      rotation = +arg
      brush = 'stairs'
      whole = false
    }
    if (action === 'level') {
      level = +arg
      whole = false
    }
    if (id === 'iso' || id === 'plan' || id === 'whole') {
      iso = id !== 'plan'
      whole = id === 'whole'
      if (whole) fit()
    }
    if (id === 'fit') fit()
    if (id === 'in' || id === 'out')
      zoom = Math.min(4, Math.max(0.85, zoom * (id === 'in' ? 1.3 : 1 / 1.3)))
    renderMap()
  }
  const point = (e) => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(base.getScreenCTM().inverse())
    const x = Math.floor(pt.x),
      z = Math.floor(pt.y)
    const dist = [pt.y - z, x + 1 - pt.x, z + 1 - pt.y, pt.x - x]
    return { x, z, d: dist.indexOf(Math.min(...dist)), near: Math.min(...dist) < 0.23, pt }
  }
  function hover({ x, z, d }) {
    if (whole || !inGrid(x, z, level)) {
      ghost.innerHTML = ''
      return
    }
    ghost.innerHTML = `<g transform="translate(${x} ${z})"><rect width="1" height="1" fill="#14ac9c" fill-opacity=".22" stroke="#007b74" stroke-width=".045"/>
 ${brush in borders ? `<path transform="rotate(${d * 90} .5 .5)" stroke="${edgeColors[brush]}" stroke-width=".14" d="M.05 .07H.95"/>` : brush === 'stairs' ? `<text font-size=".65" x=".5" y=".72" text-anchor="middle">${arrows[rotation]}</text>` : ''}</g>`
  }
  function place(hit) {
    const { x, z, d, near } = hit,
      b = p.board
    if (!inGrid(x, z, level)) return
    const key = [x, z, brush in borders ? d : ''].join(',')
    if (drag.touched.has(key)) return
    drag.touched.add(key)
    const c = tileAt(b, x, z, level)
    if (brush === 'erase') {
      if (c && near && (c.sides[d] || adjacent(b, c, d)?.sides[(d + 2) % 4])) setEdge(b, c, d, '')
      else if (c && near && segments(b, c)[d])
        throw Error('Эта арка держит верхнюю плитку. Сначала снимите её.')
      else {
        for (const a of b.tiles.filter((o) => o.x === x && o.z === z && o.l >= level))
          for (const key of Object.keys(p.changes))
            if (key.startsWith('map-' + keyOf(a) + '-')) delete p.changes[key]
        removeTile(b, x, z, level)
      }
    } else if (brush in borders) {
      const cell = c || putTile(b, x, z, level)
      const same = cell.sides[d] === brush || adjacent(b, cell, d)?.sides[(d + 2) % 4] === brush
      setEdge(b, cell, d, same ? '' : brush)
    } else putTile(b, x, z, level, brush, rotation)
    if (!iso) base.innerHTML = plan(b, level)
  }
  function abort(reason) {
    if (drag?.old) p = JSON.parse(drag.old)
    drag = null
    renderMap()
    if (reason) notice(reason, true)
  }
  paper.oncontextmenu = (e) => e.preventDefault()
  paper.onpointerdown = (e) => {
    if (drag) return
    const hit = point(e)
    const orbit = iso && (whole || e.button === 2)
    const pan = !orbit && (e.shiftKey || e.button !== 0)
    if (!orbit && !pan && !inGrid(hit.x, hit.z, level)) return
    paper.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      hit,
      orbit,
      pan,
      az,
      el,
      focus: [...focus],
      x: e.clientX,
      y: e.clientY,
      old: JSON.stringify(p),
      touched: new Set(),
    }
    if (!orbit && !pan && brush !== 'move')
      try {
        place(hit)
      } catch (err) {
        abort(err.message)
      }
  }
  paper.onpointermove = (e) => {
    if (drag?.orbit) {
      az = drag.az - (e.clientX - drag.x) * 0.008
      el = Math.max(0.32, Math.min(1.52, drag.el + (e.clientY - drag.y) * 0.008))
      paint3d()
      return
    }
    const hit = point(e)
    if (drag?.pan) {
      focus = [focus[0] + drag.hit.pt.x - hit.pt.x, focus[1] + drag.hit.pt.y - hit.pt.y]
      renderMap()
      return
    }
    hover(hit)
    if (!drag || drag.id !== e.pointerId || brush === 'move' || brush === 'stairs' || brush in borders)
      return
    try {
      const start = drag.last || drag.hit
      const n = Math.max(Math.abs(start.x - hit.x), Math.abs(start.z - hit.z))
      if (n > size * 2) return
      for (let i = 1; i <= n; i++)
        place({
          ...hit,
          x: Math.round(start.x + ((hit.x - start.x) * i) / n),
          z: Math.round(start.z + ((hit.z - start.z) * i) / n),
        })
      drag.last = hit
    } catch (err) {
      abort(err.message)
    }
  }
  paper.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    try {
      if (!drag.orbit && !drag.pan && brush === 'move') {
        const c = tileAt(p.board, drag.hit.x, drag.hit.z, level),
          { x, z } = point(e)
        if (!c || !inGrid(x, z, level) || tileAt(p.board, x, z, level))
          throw Error('Перетащите плитку в пустую ячейку')
        if (tileAt(p.board, c.x, c.z, level + 1)) throw Error('Сначала переместите верхний этаж')
        removeTile(p.board, c.x, c.z, level)
        const target = putTile(p.board, x, z, level, c.kind, c.rot)
        for (const key of Object.keys(p.changes)) {
          const prefix = 'map-' + keyOf(c) + '-'
          if (key.startsWith(prefix)) {
            p.changes['map-' + keyOf(target) + '-' + key.slice(prefix.length)] = p.changes[key]
            delete p.changes[key]
          }
        }
        c.sides.forEach((s, d) => {
          if (s) setEdge(p.board, target, d, s)
        })
      }
      if (p.board.tiles.length) validateBoard(p.board, p.t)
      remember(drag.old)
      drag = null
      renderMap()
    } catch (err) {
      abort(err.message)
    }
  }
  paper.onpointercancel = () => abort()
  paper.onpointerleave = () => {
    ghost.innerHTML = ''
  }
  paper.onwheel = (e) => {
    e.preventDefault()
    const { pt } = point(e),
      next = Math.min(4, Math.max(0.85, zoom * Math.exp(-e.deltaY * 0.001)))
    if (!whole) {
      focus = focus.map((v, i) => v + ([pt.x, pt.y][i] - v) * (1 - zoom / next))
    }
    zoom = next
    refresh()
  }
  find('.mapEditor').onkeydown = (e) => {
    if (e.target.matches('input,select')) return
    if (e.ctrlKey && e.code === 'KeyZ') {
      e.preventDefault()
      act(e.shiftKey ? 'redo' : 'undo')
    }
    if (e.code === 'KeyR') act('rot-' + ((rotation + 1) % 4))
  }
  fit()
  renderMap()
}

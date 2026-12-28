import { button, find, show, split, studio } from './studio.js'
import { artLines, compute, cutPath, flatten, partsOf, round, rounded, templateMarks } from './model.js'
import { detailed, measureCut } from './detail.js'
import { pathData, strokeData } from './io.js'
import { parseProject } from './project.js'

const field = (key, label, value, min = -5000, max = 5000) =>
  `<label>${label}<input type="number" data-fine="${key}" value="${round(value)}" min="${min}" max="${max}" step="0.1"></label>`
const names = { path: 'Контур', circle: 'Круг', slot: 'Паз', rect: 'Прямоугольник' }
export function detailEditor(project, chosen, save) {
  const draft = structuredClone(project)
  const bases = partsOf({
    ...project,
    changes: Object.fromEntries(
      Object.entries(project.changes).map(([id, v]) => [id, { ...v, fine: undefined }]),
    ),
  })
  let base, fine, part, selected, drag
  show(
    'Размеры и вырезы',
    split(
      '<svg class="paper precision"></svg><small class="sizeBadge"></small>',
      `<select aria-label="Деталь" class="finePart"></select>
    <div class="detailForm"></div>
    <small>Показана заготовка до автосоединений и сверления осей. X отсчитывается слева, Y — <span class="yDirection"></span>. Заданные вручную значения заменяют расчёт шаблона только на этой детали. Проверьте посадку парных деталей.</small>
    <small class="warn"></small>`,
      button('reset', 'По шаблону') +
        button('close', 'Отмена') +
        button('saveFine', 'Применить', 'primary'),
    ),
    act,
  )
  const picker = find('.finePart'),
    paper = find('.precision'),
    form = find('.detailForm'),
    warning = find('.warn')
  for (const q of bases) {
    const opt = document.createElement('option')
    opt.value = q.id
    opt.textContent = q.name
    picker.append(opt)
  }
  function load(id) {
    base = bases.find((q) => q.id === id) || bases[0]
    picker.value = base.id
    fine = structuredClone(draft.changes[base.id]?.fine || {})
    selected = null
    find('.yDirection').textContent = base.axis === 1 ? 'сверху' : 'снизу'
    render()
  }
  function record() {
    const id = base.id
    if (Object.keys(fine).length) (draft.changes[id] ??= {}).fine = fine
    else if (draft.changes[id]) {
      delete draft.changes[id].fine
      if (!Object.keys(draft.changes[id]).length) delete draft.changes[id]
    }
  }
  picker.onchange = () => {
    record()
    load(picker.value)
  }
  const chosenCut = () => part.cuts.find((c) => c.key === selected)
  const extra = () => selected?.startsWith('+')
  function edit() {
    if (extra()) return fine.more[+selected.slice(1)]
    return ((fine.holes ??= {})[selected] ??= {})
  }
  function draw() {
    part = detailed(base, fine, true)
    const { w, h, r } = part,
      pad = Math.max(w, h) * 0.06
    paper.setAttribute('viewBox', [-pad, -pad, w + 2 * pad, h + 2 * pad].join(' '))
    const shape = flatten(part, part.outline || [rounded(0, 0, w, h, r)])
    const marks = [
      ...(part.hideMarks ? [] : templateMarks({ ...part, originalMarks: part.engrave || [] })),
      ...(part.art || []).flatMap(artLines),
    ]
    paper.innerHTML =
      `<path d="${pathData(shape)}" stroke="#9f5929" fill="#f7dcaf" fill-rule="evenodd"/>
    <path d="${strokeData(marks)}" fill="none" stroke="#855633" opacity=".7"/>` +
      part.cuts
        .map(
          (c) =>
            `<path ${c.key !== undefined ? 'data-hole="' + c.key + '"' : ''} d="${pathData(flatten(part, [cutPath(c)]))}" fill="${c.disabled ? '#ef996d' : c.key === selected ? '#bbe3ff' : '#fff'}" stroke="${c.key === selected ? '#0066bb' : '#bc5828'}" opacity="${c.disabled ? 0.45 : 1}"/>`,
        )
        .join('')
    find('.sizeBadge').textContent =
      round(w) + ' × ' + round(h) + ' мм · ' + part.cuts.filter((c) => !c.disabled).length + ' вырезов'
  }
  function render() {
    draw()
    const cuts = part.cuts.filter((c) => c.key !== undefined)
    if (selected === null && cuts.length) {
      selected = cuts[0].key
      draw()
    }
    const c = chosenCut(),
      v = c && measureCut(c)
    form.innerHTML = `<b>Заготовка · мм</b>
    ${field('w', 'Ширина', part.w, 1) + field('h', 'Высота', part.h, 1)}
    ${part.outline ? '' : field('r', 'Скругление', part.r, 0, 2500)}
    ${base.cuts.some((c) => c.auto) ? `<label><input type="checkbox" class="resizeHoles" ${fine.resize ? 'checked' : ''}> Масштабировать и вырезы</label>` : ''}
    <b>Вырезы шаблона</b>
    <div class="row">${cuts.length ? '<select class="choiceHole" aria-label="Вырез">' + cuts.map((a, i) => `<option value="${a.key}" ${a.key === selected ? 'selected' : ''}>${i + 1} · ${names[a.kind]}${a.disabled ? ' · выкл.' : ''}</option>`).join('') + '</select>' : ''}${button('newHole', '+ Вырез')}</div>
    ${
      c
        ? `<label>Форма<select class="holeKind">${Object.entries(names)
            .filter(([k]) => k !== 'path' || c.source === 'path')
            .map(
              ([k, title]) => `<option value="${k}" ${v.kind === k ? 'selected' : ''}>${title}</option>`,
            )
            .join('')}</select></label>
    ${field('cx', 'Центр X', v.x) + field('cy', 'Центр Y', v.y) + field('cw', v.kind === 'circle' ? 'Диаметр' : 'Ширина', v.w, 0.1) + (v.kind === 'circle' ? '' : field('ch', 'Высота', v.h, 0.1))}
    <div class="row">${button('disable', extra() ? 'Удалить' : c.disabled ? 'Включить' : 'Выключить')}${extra() ? '' : button('resetCut', 'Сбросить')}</div>
    <small>Потяните за вырез на чертеже. Парные отверстия магнитов и осей меняются в настройках соединения.</small>`
        : ''
    }
    ${
      base.engrave?.length
        ? `<b>Рисунок шаблона</b>
    ${field('inkX', 'Масштаб X', fine.inkX ?? 1, 0.01, 20) + field('inkY', 'Масштаб Y', fine.inkY ?? 1, 0.01, 20) + field('dx', 'Сдвиг X', fine.dx || 0) + field('dy', 'Сдвиг Y', fine.dy || 0) + field('turn', 'Поворот, °', fine.turn || 0, -360, 360)}`
        : ''
    }`
    if (c) {
      find('.choiceHole').onchange = (e) => {
        selected = e.target.value
        render()
      }
      find('.holeKind').onchange = (e) => {
        if (e.target.value === 'path') delete edit().kind
        else edit().kind = e.target.value
        render()
      }
    }
    if (find('.resizeHoles'))
      find('.resizeHoles').onchange = (e) => {
        fine.resize = e.target.checked
        render()
      }
  }
  form.oninput = (e) => {
    const el = e.target,
      k = el.dataset.fine
    if (!k || el.value === '') return
    const val = round(Math.min(+el.max, Math.max(+el.min, +el.value)))
    if (k.startsWith('c')) edit()[k[1]] = val
    else fine[k] = val
    draw()
  }
  form.onchange = (e) => {
    if (!e.target.dataset.fine) return
    const current = e.target
    const v = chosenCut() && measureCut(chosenCut())
    for (const el of form.querySelectorAll('[data-fine]')) {
      const k = el.dataset.fine
      if (k.startsWith('c')) el.value = round(v[k[1]])
      else if (current === el && fine[k] !== undefined) el.value = fine[k]
    }
  }
  const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(paper.getScreenCTM().inverse())
  paper.onpointerdown = (e) => {
    const key = e.target.dataset.hole
    if (key === undefined) return
    selected = key
    drag = { pt: point(e), ...measureCut(chosenCut()) }
    paper.setPointerCapture(e.pointerId)
    render()
  }
  paper.onpointermove = (e) => {
    if (!drag) return
    const pt = point(e)
    const d = edit()
    const clamp = (x) => round(Math.max(-5000, Math.min(5000, x)))
    find('[data-fine=cx]').value = d.x = clamp(drag.x + pt.x - drag.pt.x)
    find('[data-fine=cy]').value = d.y = clamp(drag.y + (base.axis === 1 ? 1 : -1) * (pt.y - drag.pt.y))
    draw()
  }
  paper.onpointerup = paper.onpointercancel = () => {
    drag = null
  }
  function act(op) {
    warning.textContent = ''
    if (op === 'reset') {
      fine = {}
      selected = null
    }
    if (op === 'resetCut' && fine.holes) delete fine.holes[selected]
    if (op === 'disable') {
      if (extra()) {
        fine.more.splice(+selected.slice(1), 1)
        selected = null
      } else edit().disabled = !chosenCut().disabled
    }
    if (op === 'newHole') {
      const more = (fine.more ??= [])
      if (more.length >= 150) {
        warning.textContent = 'Лимит дополнительных вырезов · 150'
        return
      }
      selected = '+' + more.length
      more.push({ kind: 'circle', x: round(part.w / 2), y: round(part.h / 2), w: 4, h: 4 })
    }
    if (op === 'saveFine') {
      record()
      try {
        parseProject(JSON.stringify(draft))
        const empty = compute(draft).find((a) => !a.paths.length)
        if (empty) throw Error('Исчезла деталь «' + empty.name + '»')
      } catch (e) {
        warning.textContent = e.message
        return
      }
      studio.close()
      save(draft.changes, base.id)
      return
    }
    render()
  }
  load(chosen?.id)
}

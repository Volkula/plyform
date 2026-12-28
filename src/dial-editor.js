import { placements, arrangements, collision, shapedSize, shells } from './sculpt.js'
import { find, studio, show, button, split } from './studio.js'
import { readings } from './counter.js'
import { pathData } from './io.js'
import { round } from './model.js'

const limit = (n, min, max) => Math.max(min, Math.min(max, n))
export const shellOptions = (p) =>
  Object.entries(shells)
    .map(([id, title]) => `<option value="${id}" ${id === p.shell ? 'selected' : ''}>${title}</option>`)
    .join('')
export function dialEditor(p, accept, fresh = false) {
  const k = p.diameter / 50
  let slots = placements(p),
    shell = p.shell,
    current = 0,
    drag,
    bands = p.bands || 2
  const values = readings(p)
  const preset = (id) => button('preset-' + id, arrangements[id])
  show(
    'Расстановка дисков и окошек',
    split(
      `<svg class="dialMap" aria-label="Карта дисков"></svg>`,
      `<b>Быстрая расстановка</b><div class="row">${['line', 'ring', 'grid', 'arc'].map(preset).join('')}</div>
 <label>Рядов<select class="bands">${[2, 3, 4].map((n) => `<option ${bands === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
 <select aria-label="Корпус" class="dialShell">${shellOptions(p)}</select>
 <div class="row">${slots.map((_, i) => button('pick-' + i, String(i + 1))).join('')}</div>
 <b class="dialStats"></b>
 ${[
   ['X, мм', -500 * k, 500 * k],
   ['Y, мм', -500 * k, 500 * k],
   ['Угол окна, °', -180, 180],
   ['Радиус окна, мм', 16 * k, 18.5 * k],
 ]
   .map(
     ([label, min, max], i) =>
       `<label>${label}<input data-axis-slot="${i}" type="number" step="0.1" min="${min}" max="${max}"></label>`,
   )
   .join('')}
 <label><input type="checkbox" class="snapDial" checked> Сетка 1 мм</label><div class="warn" role="status"></div>
 <small>${fresh ? 'Открытие заменит сборку. Вернуться можно через Ctrl+Z. ' : ''}Тяните диск за голубую область. Перемещайте окошко за оранжевую цифру. Центр координат отмечен крестом. Угол отсчитывается вправо и по часовой стрелке. В ручной раскладке у каждого диска своё окно и задняя прорезь для пальца.</small>`,
      button('fit', 'Вписать') +
        button('reset', 'Сбросить') +
        button('close', 'Отмена') +
        button('apply', fresh ? 'Открыть как новый проект' : 'Применить', 'primary'),
    ),
    act,
  )
  const paper = find('.dialMap'),
    fields = Array.from(studio.querySelectorAll('[data-axis-slot]'))
  function render(fit = false) {
    const g = shapedSize({ ...p, shell, arrangement: 'custom', placements: slots })
    const [x0, y0] = g.origin
    const w = g.w / k,
      h = g.h / k
    if (fit) paper.setAttribute('viewBox', [x0 - 38, y0 - 38, w + 76, h + 76].join(' '))
    const warning = collision(slots)
    find('.warn').textContent = warning
    find('[data-op=apply]').disabled = !!warning
    find('.dialStats').textContent = `№ ${current + 1} · корпус ${round(g.w)} × ${round(g.h)} мм`
    const [x, y, a, r] = slots[current]
    const vals = [x * k, y * k, (a * 180) / Math.PI, r * k]
    fields.forEach((field, i) => (field.value = round(vals[i])))
    slots.forEach((_, i) => find('[data-op=pick-' + i + ']').classList.toggle('active', current === i))
    const outline = g.outline.map(([x, y]) => [x / k + x0, y / k + y0])
    paper.innerHTML = `<defs><pattern width="${10 / k}" height="${10 / k}" id="dialGrid" patternUnits="userSpaceOnUse"><path d="M0 ${10 / k}V0H${10 / k}" stroke="#927756" stroke-opacity=".3" stroke-width=".25" fill="none"/></pattern></defs>
 <path d="${pathData([outline])}" fill="#f7dcb0" stroke="#955527" stroke-width=".75"/>
 <path d="${pathData([outline])}" fill="url(#dialGrid)"/>
 <path d="M-6 0H6M0 -6V6" stroke="#876643" stroke-width=".6"/>
 ${slots
   .map(([x, y, a, d], i) => {
     const u = d * Math.cos(a),
       v = d * Math.sin(a)
     const color = warning ? '#be271b' : i === current ? '#007887' : '#497a99'
     return `<g transform="translate(${x} ${y})" data-disk="${i}" fill="${color}">
 <circle r="25" stroke="${color}" stroke-width="${i === current ? 1 : 0.5}" fill="${i === current ? '#c6efed' : '#e9f2f6'}" fill-opacity=".93"/>
 <circle r="${d}" fill="none" stroke="${color}" stroke-width=".36" stroke-dasharray="1.6 1.4"/>
 <path d="M0 0L${u} ${v}" stroke="${color}" stroke-width=".45"/>
 <circle r="5"/><text y="1.7" font-size="5.3" fill="white" text-anchor="middle">${i + 1}</text>
 <g transform="translate(${u} ${v})" data-window="${i}"><rect x="-4.4" y="-4.6" width="8.8" height="9.2" rx="1.65" fill="#d65317" stroke="white" stroke-width=".55"/>
 <text y="2" fill="white" text-anchor="middle" font-size="6">${values[i]}</text></g></g>`
   })
   .join('')}`
  }
  function act(op) {
    const [verb, id] = op.split('-')
    if (op === 'apply') {
      if (collision(slots)) return
      studio.close()
      accept({ shell, arrangement: 'custom', placements: slots, bands })
      return
    }
    if (verb === 'pick') current = +id
    if (verb === 'preset') slots = placements({ ...p, arrangement: id, bands })
    if (op === 'reset') {
      slots = placements(p)
      shell = p.shell
      bands = p.bands || 2
      find('.dialShell').value = shell
      find('.bands').value = bands
    }
    render(verb !== 'pick')
  }
  find('.dialShell').onchange = (e) => {
    shell = e.target.value
    render(true)
  }
  find('.bands').onchange = (e) => {
    bands = +e.target.value
    act('preset-grid')
  }
  fields.forEach(
    (field, i) =>
      (field.onchange = () => {
        const v = limit(+field.value, +field.min, +field.max)
        slots[current][i] =
          i === 2 ? (v * Math.PI) / 180 : i === 3 ? limit(v / k, 16, 18.5) : limit(v / k, -500, 500)
        render(true)
      }),
  )
  const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(paper.getScreenCTM().inverse())
  paper.onpointerdown = (e) => {
    const node = e.target.closest('[data-disk]')
    if (!node || drag) return
    current = +node.dataset.disk
    const [x, y] = slots[current],
      pt = point(e)
    drag = { window: !!e.target.closest('[data-window]'), dx: pt.x - x, dy: pt.y - y, id: e.pointerId }
    paper.setPointerCapture(e.pointerId)
    render()
  }
  paper.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const pt = point(e),
      slot = slots[current]
    if (drag.window) {
      const x = pt.x - slot[0],
        y = pt.y - slot[1]
      slot[2] = Math.atan2(y, x)
      slot[3] = limit(Math.hypot(x, y), 16, 18.5)
    } else {
      const snap = (v) =>
        limit(find('.snapDial').checked && !e.altKey ? Math.round(v * k) / k : v, -500, 500)
      slot[0] = snap(pt.x - drag.dx)
      slot[1] = snap(pt.y - drag.dy)
    }
    render()
  }
  paper.onpointerup = paper.onpointercancel = () => {
    drag = null
    render(true)
  }
  render(true)
}

import { placements, arrangements, shapedSize, shells } from './sculpt.js'
import { find, studio, show, button, split } from './studio.js'
import { readings } from './counter.js'
import { pathData, strokeData, readVector } from './io.js'
import { round, area, panelRisks } from './model.js'
import { token, glyphLines } from './glyphs.js'
import { prepareOutline, validOutline, dimensions, arrangeInside } from './housing.js'

const limit = (n, min, max) => Math.max(min, Math.min(max, n))
export const shellOptions = (p) =>
  Object.entries(shells)
    .map(([id, title]) => `<option value="${id}" ${id === p.shell ? 'selected' : ''}>${title}</option>`)
    .join('')
const pretty = (x) => Math.round(x * 10) / 10
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function dialEditor(p, accept, fresh = false) {
  const k = p.diameter / 50,
    values = readings(p)
  let slots, shell, housing, autoSize, bands, current, drag, sketch, editing, geo, weak, previous
  const preset = (id) => button('preset-' + id, arrangements[id])
  show(
    'Корпус, диски и окошки',
    split(
      `<svg class="dialMap" aria-label="Карта дисков"></svg><div class="fitMessage" role="status"></div>`,
      `<b>Форма корпуса</b>
 <div class="row">${button('draw', '✎ Нарисовать')}${button('import', '↑ SVG')}</div>
 <input hidden type="file" accept=".svg" class="svgFile">
 <div class="drawing" hidden><small>Ставьте точки щелчками или ведите мышь с зажатой кнопкой. Замкните контур первой точкой или кнопкой.</small>
 <div class="row">${button('finish', 'Замкнуть', 'primary')}${button('back', '↶ Точка')}${button('stop', 'Отмена')}</div></div>
 <div class="shellConfig">
 <select aria-label="Корпус" class="dialShell">${shellOptions(p)}</select>
 <div class="ownConfig" hidden>
 <label>Ширина, мм<input class="shellWidth" type="number" min="10" max="840" step="1"></label>
 <div class="row">${button('edit', 'Узлы контура')}${button('arrange', 'Расставить')}</div>
 <small>Ширина меняется пропорционально. Из SVG берём самый большой замкнутый внешний контур без отверстий. Выбор шаблона заменит его.</small>
 </div>
 <label><input type="checkbox" class="autoSize"> Автоподбор Ø и окна</label>
 <small class="sizeNote"></small>
 <b>Расстановка</b><div class="row">${['line', 'ring', 'grid', 'arc'].map(preset).join('')}</div>
 <label>Рядов<select class="bands">${[2, 3, 4].map((n) => `<option>${n}</option>`).join('')}</select></label>
 <div class="row">${values.map((_, i) => button('pick-' + i, String(i + 1))).join('')}</div>
 <b class="dialStats"></b>
 ${['X, мм', 'Y, мм', 'Угол окна, °', 'Радиус окна, мм'].map((label, i) => `<label>${label}<input data-axis-slot="${i}" type="number" step="0.1"></label>`).join('')}
 <label><input type="checkbox" class="snapDial" checked> Сетка 1 мм</label>
 <label>Мин. перемычка, мм<input type="number" class="webSize" min=".5" max="12" step=".1"></label>
 <small>${fresh ? 'Открытие заменит сборку. Вернуться можно через Ctrl+Z. ' : ''}Тяните за круг, чтобы переместить диск, за оранжевую метку — окошко. Alt отключает привязку. Проверяем обе крышки.</small>
 </div>`,
      button('fit', 'Вписать') +
        button('reset', 'Сбросить') +
        button('close', 'Отмена') +
        button('apply', fresh ? 'Открыть как новый проект' : 'Применить', 'primary'),
    ),
    act,
  )
  const paper = find('.dialMap'),
    fields = Array.from(studio.querySelectorAll('[data-axis-slot]')),
    file = find('.svgFile'),
    chooser = find('.dialShell')
  const settings = () => ({
    shell,
    arrangement: 'custom',
    placements: slots,
    bands,
    housing,
    autoSize,
    weak,
  })
  function reset() {
    slots = placements(p)
    shell = p.shell
    housing = structuredClone(p.housing)
    autoSize = !!p.autoSize
    bands = p.bands || 2
    weak = p.weak
    current = 0
    drag = sketch = null
    editing = false
    render(true)
  }
  function message(content, error = false) {
    const el = find('.fitMessage')
    el.textContent = content
    el.classList.toggle('problem', error)
  }
  function render(fit = false) {
    const draft = { ...p, ...settings() }
    const valid = !housing || validOutline(housing)
    const g = (geo = shapedSize(draft))
    const [x0, y0] = g.origin,
      w = g.w / k,
      h = g.h / k
    const map = ([x, y]) => [x / k + x0, y / k + y0]
    if (fit && !sketch) {
      const scale = Math.max(15, Math.max(w, h) * 0.14)
      const l = Math.min(x0, ...slots.map((s) => s[0] - 26)),
        t = Math.min(y0, ...slots.map((s) => s[1] - 26))
      const r = Math.max(x0 + w, ...slots.map((s) => s[0] + 26)),
        b = Math.max(y0 + h, ...slots.map((s) => s[1] + 26))
      paper.setAttribute(
        'viewBox',
        [l - scale, t - scale, r - l + 2 * scale, b - t + 2 * scale].join(' '),
      )
    }
    const warn = g.issues[0]
    const risks = valid && !warn && !sketch ? panelRisks(draft) : []
    const desc = sketch
      ? 'Контур · ' + sketch.length + ' точек'
      : !valid
        ? 'Контур пересекает себя'
        : warn ||
          (risks.length
            ? 'Оранжевым отмечены участки тоньше ' + weak + ' мм'
            : editing
              ? 'Перетаскивайте узлы контура'
              : 'Корпус ' + pretty(g.w) + ' × ' + pretty(g.h) + ' мм · сетка 10 мм')
    message(desc, !valid || warn || risks.length)
    find('[data-op=apply]').disabled = !!(sketch || warn || !valid)
    find('[data-op=finish]').disabled = !sketch || sketch.length < 3
    find('.shellConfig').hidden = !!sketch
    find('.drawing').hidden = !sketch
    find('.ownConfig').hidden = !housing
    find('[data-op=edit]').classList.toggle('active', editing)
    if (!drag) {
      chooser.innerHTML =
        (housing ? '<option value="own">Свой контур</option>' : '') + shellOptions({ shell })
      chooser.value = housing ? 'own' : shell
      find('.bands').value = bands
      find('.autoSize').checked = autoSize
      find('.sizeNote').textContent = autoSize
        ? 'Ø 32–76 мм по месту. Запас до края и между дисками 1,5 мм.'
        : 'Общий диаметр ' + p.diameter + ' мм в разделе «Механизм».'
      find('.webSize').value = weak
      find('.shellWidth').value = round(g.w)
    }
    const f = g.factors[current],
      win = g.windows[current]
    find('.dialStats').textContent =
      `№ ${current + 1} · Ø ${pretty(50 * f)} · окно ${pretty(win[2])} × ${pretty(win[3])} мм`
    const [x, y, a, d] = slots[current]
    const vals = [x * k, y * k, (a * 180) / Math.PI, d * f]
    fields.forEach((field, i) => {
      field.value = round(vals[i])
      field.min = [-500 * k, -500 * k, -180, 16 * f][i]
      field.max = [500 * k, 500 * k, 180, 18.5 * f][i]
    })
    slots.forEach((_, i) => find('[data-op=pick-' + i + ']').classList.toggle('active', current === i))
    const outline = g.outline.map(map)
    paper.style.cursor = sketch ? 'crosshair' : ''
    const grid = 10 / k
    const handle = Math.max(1.4, Number(paper.getAttribute('viewBox').split(' ')[2]) * 0.008)
    paper.innerHTML = `<defs><pattern width="${grid}" height="${grid}" id="dialGrid" patternUnits="userSpaceOnUse"><path d="M0 ${grid}V0H${grid}" stroke="#927756" stroke-opacity=".4" stroke-width=".22" fill="none"/></pattern></defs>
 <path d="${pathData([outline])}" fill="#f7dcb0" stroke="${valid ? '#955527' : '#c22'}" stroke-width=".65" opacity="${sketch ? 0.28 : 1}"/>
 <rect x="-1500" y="-1500" width="3000" height="3000" fill="url(#dialGrid)"/>
 <path d="M-6 0H6M0 -6V6" stroke="#876643" stroke-width=".5"/>
 <g opacity="${sketch ? 0.23 : editing ? 0.55 : 1}" pointer-events="${sketch || editing ? 'none' : 'auto'}">
 ${slots
   .map(([x, y, a, d], i) => {
     const ratio = g.factors[i] / k
     const u = d * Math.cos(a),
       v = d * Math.sin(a),
       w = g.windows[i][2] / g.factors[i],
       h = g.windows[i][3] / g.factors[i]
     const color = g.bad.has(i) ? '#be271b' : i === current ? '#007887' : '#497a99'
     return `<g transform="translate(${x} ${y}) scale(${ratio})" data-disk="${i}" fill="${color}">
 <circle r="25" stroke="${color}" stroke-width="${i === current ? 1 : 0.5}" fill="${g.bad.has(i) ? '#ffbbb4' : i === current ? '#c6efed' : '#e9f2f6'}" fill-opacity=".88"/>
 <circle r="${d}" fill="none" stroke="${color}" stroke-width=".36" stroke-dasharray="1.6 1.4"/>
 <path d="M0 0L${u} ${v}" stroke="${color}" stroke-width=".4"/>
 <circle r="5"/><text y="1.7" font-size="5.3" fill="white" text-anchor="middle">${i + 1}</text>
 <g transform="translate(${u} ${v})" data-window="${i}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.14}" fill="#cf4b14" stroke="white" stroke-width=".4"/>
 <path d="${strokeData(glyphLines(token(p, i, values[i]), 0, 0, w, h))}" stroke="white" stroke-width=".43" fill="none"/></g></g>`
   })
   .join('')}</g>
 <g pointer-events="none"><path d="${strokeData(g.contacts.map((l) => l.map(map)))}" stroke="#ba2824" stroke-width=".9" stroke-dasharray="2 1.5"/>
 <path d="${pathData(risks.map((l) => l.map(map)))}" fill="#ff7200" stroke="#ff7200" stroke-width="1"/></g>
 ${sketch ? `<polyline points="${sketch.join(' ')}" fill="#00aa9040" stroke="#007768" stroke-width=".7"/>` : ''}
 ${(sketch || (editing ? outline : [])).map(([x, y], i) => `<circle data-node="${i}" cx="${x}" cy="${y}" r="${handle * (i === 0 && sketch ? 1.65 : 1)}" fill="${i ? 'white' : '#007768'}" stroke="#007768" stroke-width=".5" style="cursor:move"/>`).join('')}`
  }

  function install(path) {
    housing = prepareOutline(path)
    autoSize = true
    sketch = null
    editing = false
    slots = arrangeInside(housing, slots, k)
    render(true)
  }
  file.onchange = async () => {
    const f = file.files[0]
    file.value = ''
    if (!f) return
    try {
      if (f.size > 4e6) throw Error('Файл больше 4 МБ')
      const shapes = await readVector(await f.text(), 'svg')
      const largest = shapes
        .map((group) => group[0])
        .sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0]
      install(largest)
    } catch (e) {
      message(e.message, true)
    }
  }
  function act(op) {
    const [verb, id] = op.split('-')
    if (op === 'apply') {
      if (find('[data-op=apply]').disabled) return
      studio.close()
      accept(settings())
      return
    }
    if (op === 'reset') {
      reset()
      return
    }
    if (op === 'import') {
      file.click()
      return
    }
    if (op === 'draw') {
      sketch = []
      editing = false
      find('.options').scrollTop = 0
    }
    if (op === 'stop') sketch = null
    if (op === 'back') sketch.pop()
    if (op === 'finish') {
      try {
        install(
          prepareOutline(
            sketch.map(([x, y]) => [x * k, y * k]),
            0.15,
          ),
        )
      } catch (e) {
        message(e.message, true)
      }
      return
    }
    if (op === 'edit') editing = !editing
    if (op === 'arrange') {
      if (!validOutline(housing)) return
      slots = arrangeInside(housing, slots, k)
      editing = false
    }
    if (verb === 'pick') {
      current = +id
      editing = false
    }
    if (verb === 'preset') {
      slots = placements({ ...p, arrangement: id, bands })
      if (housing) {
        const box = dimensions(housing),
          group = dimensions(slots)
        const scale = Math.min(box.w / (group.w + 54), box.h / (group.h + 54)) / k
        slots = slots.map(([x, y, a, d]) => [
          (x - group.x - group.w / 2) * scale + (box.x + box.w / 2) / k,
          (y - group.y - group.h / 2) * scale + (box.y + box.h / 2) / k,
          a,
          d,
        ])
      }
      editing = false
    }
    render(verb !== 'pick')
  }
  chooser.onchange = () => {
    if (chooser.value === 'own') return
    shell = chooser.value
    housing = undefined
    editing = false
    render(true)
  }
  find('.bands').onchange = (e) => {
    bands = +e.target.value
    act('preset-grid')
  }
  find('.autoSize').onchange = (e) => {
    autoSize = e.target.checked
    render(true)
  }
  find('.webSize').onchange = (e) => {
    weak = limit(+e.target.value, 0.5, 12)
    render()
  }
  find('.shellWidth').onchange = (e) => {
    const { x, y, w, h } = dimensions(housing)
    const s = limit(+e.target.value, 10, Math.min(840, (840 * w) / h)) / w
    const resize = ([a, b]) => [(a - x - w / 2) * s, (b - y - h / 2) * s]
    housing = housing.map(resize)
    slots = slots.map(([a, b, ...rest]) => [
      ...resize([a * k, b * k]).map((v) => limit(v / k, -500, 500)),
      ...rest,
    ])
    render(true)
  }
  fields.forEach(
    (field, i) =>
      (field.onchange = () => {
        const v = limit(+field.value, +field.min, +field.max)
        slots[current][i] =
          i === 2
            ? (v * Math.PI) / 180
            : i === 3
              ? limit(v / geo.factors[current], 16, 18.5)
              : limit(v / k, -500, 500)
        render(true)
      }),
  )
  const point = (e) => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(paper.getScreenCTM().inverse())
    return [pt.x, pt.y]
  }
  const snap = (v, e) =>
    limit(find('.snapDial').checked && !e.altKey ? Math.round(v * k) / k : v, -500, 500)
  paper.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    const node = e.target.closest('[data-disk]'),
      index = e.target.dataset.node,
      pt = point(e),
      id = e.pointerId
    if (sketch) {
      if (index === '0' && sketch.length >= 3) {
        act('finish')
        return
      }
      sketch.push(pt.map((v) => snap(v, e)))
      drag = { draw: true, id }
    } else if (editing && index !== undefined) {
      previous = housing[+index]
      drag = { vertex: +index, id }
    } else if (node) {
      current = +node.dataset.disk
      const [x, y] = slots[current]
      drag = { window: !!e.target.closest('[data-window]'), dx: pt[0] - x, dy: pt[1] - y, id }
    } else return
    paper.setPointerCapture(id)
    render()
  }
  paper.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const pt = point(e),
      slot = slots[current]
    if (drag.draw) {
      const next = pt.map((v) => snap(v, e))
      if (distance(next, sketch.at(-1)) < 2 / k || sketch.length >= 1000) return
      sketch.push(next)
    } else if (drag.vertex !== undefined) {
      housing[drag.vertex] = pt.map((v) => limit(snap(v, e) * k, -420, 420))
    } else if (drag.window) {
      const x = pt[0] - slot[0],
        y = pt[1] - slot[1]
      slot[2] = Math.atan2(y, x)
      slot[3] = limit((Math.hypot(x, y) * k) / geo.factors[current], 16, 18.5)
    } else {
      slot[0] = snap(pt[0] - drag.dx, e)
      slot[1] = snap(pt[1] - drag.dy, e)
    }
    render()
  }
  paper.onpointerup =
    paper.onpointercancel =
    paper.onlostpointercapture =
      (e) => {
        if (!drag || drag.id !== e.pointerId) return
        const revert = drag.vertex !== undefined && !validOutline(housing)
        if (revert) housing[drag.vertex] = previous
        drag = null
        render(!sketch && !editing)
        if (revert) message('Узел возвращён · нельзя пересекать контур', true)
      }
  reset()
}

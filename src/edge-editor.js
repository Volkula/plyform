import { show, studio, split, button, find } from './studio.js'
import { canSwing, defaultSwing, edges, edgeNames } from './motion.js'
import { prepare, render, viewDefault } from './render.js'
import { canPivot } from './axles.js'
export function edgeEditor(p, parts, picked, save, through) {
  const eligible = parts.filter(canSwing)
  let target = eligible.includes(picked) ? picked : (eligible.find((q) => q.swing) ?? eligible[0])
  const fields = [
    ['angle', 'Открытие, °', -180, 180],
    ['low', 'Минимум, °', -180, 180],
    ['high', 'Максимум, °', -180, 180],
    ['inset', 'Отступ от края, мм', -5000, 5000],
    ['offset', 'От лицевой стороны, мм', -500, 500],
    ['pin', 'Ø оси на модели, мм', 0, 30],
  ]
  if (!target)
    throw Error(
      'Нет свободных плоских деталей. Положение штатных механизмов задаётся в параметрах сборки.',
    )
  show(
    'Оси и открывание',
    split(
      '<canvas width="960" height="700"></canvas><div class="fitMessage">Тяните мышью для открытия · ПКМ поворачивает камеру</div>',
      `<b>Подвижная деталь</b><select class="swingPart" aria-label="Подвижная деталь"></select>
 <b>Ребро на развёртке</b><div class="row">${edges.map((key, i) => button('side-' + key, edgeNames[i])).join('')}</div>
 <input type="range" aria-label="Открытие" class="sliderAngle">
 <div class="row">${button('shut', 'Закрыть')}${button('open', 'Открыть')}${button('reverse', 'В другую сторону')}</div>
 ${fields.map(([key, title, min, max]) => `<label>${title}<input class="param-${key}" type="number" min="${min}" max="${max}" step=".1"></label>`).join('')}
 <small>Отступ смещает ось внутрь от ребра. Ø 0 скрывает стержень. Эта ось показывает движение. Стыки и контуры резки сохраняются. Для сквозного отверстия выберите ось через плоскость.</small>
 ${button('normal', 'Ось через плоскость…')}`,
      button('remove', 'Снять ось') +
        button('close', 'Отмена') +
        button('apply', 'Применить', 'primary'),
    ),
    act,
  )
  const selector = find('.swingPart'),
    canvas = find('canvas'),
    slider = find('.sliderAngle')
  const view = { ...viewDefault(), dimensions: false, az: 0.42, el: 0.62, zoom: 1.14 }
  let a, drag
  for (const q of eligible) {
    const el = document.createElement('option')
    el.value = q.id
    el.textContent = (q.swing ? '↻ ' : '') + q.name
    selector.append(el)
  }
  function select(q) {
    target = q
    selector.value = q.id
    a = { ...(q.swing || defaultSwing(q)) }
    if (!q.swing) a.pin = 3
    find('[data-op=normal]').hidden = !canPivot(q) || p.axles?.some((x) => x.base === q.id)
    find('[data-op=remove]').disabled = !q.swing
    delete view.frame
    paint()
  }
  function paint() {
    a.angle = Math.min(a.high, Math.max(a.low, a.angle))
    slider.min = a.low
    slider.max = a.high
    slider.value = a.angle
    for (const [key] of fields) find('.param-' + key).value = a[key]
    for (const k of edges) find('[data-op=side-' + k + ']').classList.toggle('active', k === a.edge)
    const scene = parts.map((q) => (q === target ? { ...q, swing: a, hidden: false } : q))
    if (!drag) delete view.frame
    const cam = render(canvas, prepare(scene, p), p, view, target.id, 1, !!drag)
    if (!view.frame) view.frame = cam.bounds
  }
  selector.onchange = () => select(eligible[selector.selectedIndex])
  slider.oninput = () => {
    a.angle = Number(slider.value)
    paint()
  }
  for (const [key, , min, max] of fields)
    find('.param-' + key).onchange = (e) => {
      a[key] = Math.max(min, Math.min(max, +e.target.value))
      if (a.low > a.high) a[key === 'low' ? 'high' : 'low'] = a[key]
      paint()
    }
  function act(op) {
    if (op === 'normal') {
      studio.close()
      through(target)
      return
    }
    if (op === 'remove' || op === 'apply') {
      studio.close()
      save(target.id, op === 'remove' ? false : a)
      return
    }
    if (op.startsWith('side-')) a.edge = op.slice(5)
    if (op === 'shut') a.angle = 0
    if (op === 'open') a.angle = Math.abs(a.low) > a.high ? a.low : a.high
    if (op === 'reverse') {
      ;[a.angle, a.low, a.high] = [-a.angle, -a.high, -a.low]
    }
    paint()
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    drag = {
      x: e.clientX,
      y: e.clientY,
      orbit: e.button !== 0,
      angle: a.angle,
      az: view.az,
      el: view.el,
    }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (drag.orbit) {
      view.az = drag.az - 0.01 * dx
      view.el = Math.max(-1.5, Math.min(1.5, drag.el + dy * 0.01))
    } else a.angle = Math.round(drag.angle + 0.55 * (Math.abs(dx) >= Math.abs(dy) ? dx : -dy))
    paint()
  }
  canvas.onpointerup = canvas.onpointercancel = () => {
    drag = null
    paint()
  }
  select(target)
}

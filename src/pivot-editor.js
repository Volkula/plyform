import { show, find, studio, split, button } from './studio.js'
import { canPivot } from './axles.js'
import { compute, round } from './model.js'
import { pathData } from './io.js'
export function pivotEditor(p, q, parts, accept, magnetIndex) {
  const magnet = magnetIndex !== undefined,
    collection = magnet ? 'magnetPairs' : 'axles'
  const old = magnet ? p.magnetPairs?.[magnetIndex] : q.journal
  const choices = parts.filter(
    (b) =>
      canPivot(b) &&
      q.axis === b.axis &&
      b.id !== q.id &&
      !b.journal &&
      Math.abs(b.pos[b.axis] - q.pos[q.axis]) >= p.t - 0.001,
  )
  const labels = [
    ['x', 'X, мм', q.w / 2, 0, q.w],
    ['y', 'Y, мм', q.h / 2, 0, q.h],
    ...(magnet
      ? [
          ['diameter', 'Магнит Ø, мм', 6, 2, 25],
          ['gap', 'Допуск по Ø, мм', 0.15, 0, 0.8],
        ]
      : [
          ['diameter', 'Диаметр стержня, мм', 3, 1, 12],
          ['angle', 'Поворот, °', 0, -180, 180],
        ]),
  ]
  const width = q.w,
    height = q.h
  show(
    (magnet ? 'Магнитное соединение · ' : 'Ось вращения · ') + q.name,
    split(
      `<svg class="pinDiagram" viewBox="${-width * 0.06} ${-height * 0.06} ${width * 1.12} ${height * 1.12}" style="cursor:crosshair">
 <path d="${pathData([...q.paths])}" fill="#f7d5a5" fill-rule="evenodd" stroke="#874614" stroke-width=".3"/><g class="crosshair"></g></svg>`,
      `<b>${magnet ? 'Центр магнита' : 'Центр оси'}</b><small>Щёлкните по развёртке или перетащите метку. Для вертикальной детали Y отсчитывается снизу.</small>
 ${labels.map(([id, title, v, min, max]) => `<label>${title}<input type="number" class="pin-${id}" min="${min}" max="${max}" step=".01" value="${round(old?.[id] ?? v)}"></label>`).join('')}
 <b>${magnet ? 'Ответная деталь' : 'Неподвижная опора'}</b><select class="mate" aria-label="Опора"><option value="">${magnet ? 'Одиночное гнездо' : 'Внешняя опора'}</option></select>
 <small>${magnet ? 'Сквозные гнёзда для круглых магнитов. При выборе второй панели оба отверстия останутся соосными. Клейте магниты противоположными полюсами друг к другу. Проверьте посадку на обрезке.' : 'Можно выбрать параллельную панель на другом уровне. Отверстия шире стержня на 0,45 мм в подвижной детали и 0,15 мм в опоре. Стержень приобретается отдельно.'}</small><b class="shaft"></b><small class="warn"></small>`,
      (old ? button('delete', magnet ? 'Убрать магнит' : 'Снять ось') : '') +
        button('close', 'Отмена') +
        button('apply', 'Применить', 'primary'),
    ),
    act,
  )
  const mate = find('.mate'),
    svg = find('.pinDiagram')
  for (const panel of choices) {
    const el = document.createElement('option')
    el.textContent = panel.name
    el.value = panel.id
    mate.append(el)
  }
  mate.value = old?.base || ''
  let drag = false,
    axes
  function draw() {
    const a = { part: q.id, base: mate.value }
    for (const [id, , v, min, max] of labels) {
      const field = find('.pin-' + id)
      a[id] = Math.max(min, Math.min(max, Number(field.value) || 0))
    }
    const y = q.axis === 1 ? a.y : q.h - a.y,
      r = Math.min(width, height) * 0.08
    const axisList = (p[collection] || []).filter((x, i) =>
      magnet ? i !== magnetIndex : x.part !== q.id,
    )
    axes = [...axisList, a]
    let message = ''
    try {
      const m = compute({ ...p, [collection]: axes }).find((o) => o.id === q.id)
      const other = parts.find((o) => o.id === a.base)
      find('.shaft').textContent = magnet
        ? 'Гнездо Ø ' +
          round(a.diameter + a.gap) +
          ' мм' +
          (other
            ? ' · зазор между панелями ' +
              round(Math.abs(other.pos[q.axis] - q.pos[q.axis]) - p.t) +
              ' мм'
            : '')
        : 'Длина на модели · ' + round(m.journal.length) + ' мм'
    } catch (e) {
      message = e.message
      find('.shaft').textContent = ''
    }
    find('.crosshair').innerHTML =
      `<g transform="translate(${a.x} ${y})" stroke="${message ? '#ba241c' : '#00786e'}" fill="none" stroke-width="${r * 0.07}"><circle r="${(a.diameter + (magnet ? a.gap : 0.45)) / 2}"/><path d="M-${r} 0H${r} M0 -${r}V${r}"/></g>`
    find('.warn').textContent = message
    find('[data-op=apply]').disabled = !!message
  }
  function move(e) {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    find('.pin-x').value = round(Math.max(0, Math.min(q.w, pt.x)))
    find('.pin-y').value = round(Math.max(0, Math.min(q.h, q.axis === 1 ? pt.y : q.h - pt.y)))
    draw()
  }
  svg.onpointerdown = (e) => {
    drag = true
    svg.setPointerCapture(e.pointerId)
    move(e)
  }
  svg.onpointermove = (e) => {
    if (drag) move(e)
  }
  svg.onpointerup = svg.onpointercancel = () => (drag = false)
  find('.options').oninput = draw
  function act(op) {
    studio.close()
    accept(op === 'delete' ? axes.slice(0, -1) : axes)
  }
  draw()
}

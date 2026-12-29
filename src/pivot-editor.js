import { show, find, studio, split, button } from './studio.js'
import { canPivot } from './axles.js'
import { compute, round } from './model.js'
import { pathData } from './io.js'
export function pivotEditor(p, q, parts, accept, index, dowel = false) {
  const fixed = index !== undefined,
    collection = dowel ? 'dowels' : fixed ? 'magnetPairs' : 'axles'
  const old = fixed ? p[collection]?.[index] : q.journal
  const choices = parts.filter(
    (b) =>
      canPivot(b) &&
      q.axis === b.axis &&
      b.id !== q.id &&
      !b.journal &&
      (!dowel || !b.swing) &&
      Math.abs(b.pos[b.axis] - q.pos[q.axis]) >= p.t - 0.001,
  )
  const labels = [
    ['x', 'X, мм', q.w / 2, 0, q.w],
    ['y', 'Y, мм', q.h / 2, 0, q.h],
    ...(fixed
      ? [
          dowel ? ['diameter', 'Штифт Ø, мм', 3, 1, 25] : ['diameter', 'Магнит Ø, мм', 6, 2, 25],
          ['gap', 'Допуск по Ø, мм', dowel ? 0 : 0.15, dowel ? -0.2 : 0, 0.8],
        ]
      : [
          ['diameter', 'Диаметр стержня, мм', 3, 1, 12],
          ['angle', 'Поворот, °', 0, -180, 180],
        ]),
  ]
  const width = q.w,
    height = q.h
  show(
    (dowel ? 'Штифт · ' : fixed ? 'Магнитное соединение · ' : 'Ось вращения · ') + q.name,
    split(
      `<svg class="pinDiagram" viewBox="${-width * 0.06} ${-height * 0.06} ${width * 1.12} ${height * 1.12}" style="cursor:crosshair">
 <path d="${pathData([...q.paths])}" fill="#f7d5a5" fill-rule="evenodd" stroke="#874614" stroke-width=".3"/><g class="crosshair"></g></svg>`,
      `<b>${dowel ? 'Центр штифта' : fixed ? 'Центр магнита' : 'Центр оси'}</b><small>Щёлкните по развёртке или перетащите метку. Для вертикальной детали Y отсчитывается снизу.</small>
 ${labels.map(([id, title, v, min, max]) => `<label>${title}<input type="number" class="pin-${id}" min="${min}" max="${max}" step=".01" value="${round(old?.[id] ?? v)}"></label>`).join('')}
 <b>${fixed ? 'Ответная деталь' : 'Неподвижная опора'}</b><select class="mate" aria-label="Опора"><option value="">${fixed ? 'Одиночное гнездо' : 'Внешняя опора'}</option></select>
 <small>${dowel ? 'Выберите последнюю панель. В промежуточных параллельных слоях появятся отверстия по той же оси. Чтобы исключить проворот, поставьте второй штифт. Проверьте натяг на обрезке.' : fixed ? 'Сквозные гнёзда для круглых магнитов. При выборе второй панели оба отверстия останутся соосными. Клейте магниты противоположными полюсами друг к другу. Проверьте посадку на обрезке.' : 'Можно выбрать параллельную панель на другом уровне. Отверстия шире стержня на 0,45 мм в подвижной детали и 0,15 мм в опоре. Стержень приобретается отдельно.'}</small><b class="shaft"></b><small class="warn"></small>`,
      (old ? button('delete', dowel ? 'Убрать штифт' : fixed ? 'Убрать магнит' : 'Снять ось') : '') +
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
  mate.value = old?.base ?? (dowel ? choices[0]?.id || '' : '')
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
    const axisList = (p[collection] || []).filter((x, i) => (fixed ? i !== index : x.part !== q.id))
    axes = [...axisList, a]
    let message = ''
    try {
      const m = compute({ ...p, [collection]: axes }).find((o) => o.id === q.id)
      const other = parts.find((o) => o.id === a.base)
      find('.shaft').textContent = dowel
        ? 'Отверстие Ø ' +
          round(a.diameter + a.gap) +
          ' мм · длина заподлицо ' +
          round(m.pins.at(-1).length) +
          ' мм'
        : fixed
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
      `<g transform="translate(${a.x} ${y})" stroke="${message ? '#ba241c' : '#00786e'}" fill="none" stroke-width="${r * 0.07}"><circle r="${(a.diameter + (fixed ? a.gap : 0.45)) / 2}"/><path d="M-${r} 0H${r} M0 -${r}V${r}"/></g>`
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
    if (op === 'apply') {
      draw()
      if (find('[data-op=apply]').disabled) return
    }
    studio.close()
    accept(op === 'delete' ? axes.slice(0, -1) : axes)
  }
  draw()
}

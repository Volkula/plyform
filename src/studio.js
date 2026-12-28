import './studio.css'
import { bounds, round, artLines, clipArt, flatten } from './model.js'
import { pathData, strokeData } from './io.js'
import { picture, pictureInput } from './pictures.js'

export const studio = document.querySelector('#studio')
export const find = (s) => studio.querySelector(s)
export const button = (id, title, cls = 'bordered') =>
  `<button type="button" class="${cls}" data-op="${id}">${title}</button>`
export function show(title, body, act) {
  studio.innerHTML = `<div class="studioHead"><b id="studioTitle"></b>${button('close', '✕', '')}</div>${body}`
  find('#studioTitle').textContent = title
  studio.onclick = (e) => {
    const op = e.target.closest('[data-op]')?.dataset.op
    if (op === 'close' || e.target === studio) studio.close()
    else if (op) act(op)
  }
  if (!studio.open) studio.showModal()
}
export const split = (scene, side, actions) =>
  `<div class="studioBody"><div class="preview">${scene}</div><div class="options">${side}</div></div><div class="studioFoot">${actions}</div>`
export function engraving(q, accept) {
  const layers = structuredClone(q.art || []),
    shape = flatten(q, q.paths)
  let index = layers.length - 1,
    drag
  const svg = `<svg class="paper" viewBox="${-q.w * 0.05} ${-q.h * 0.05} ${q.w * 1.1} ${q.h * 1.1}">
 <path fill="#f4d7a7" stroke="#a36b33" stroke-width="1" vector-effect="non-scaling-stroke" fill-rule="evenodd" d="${pathData(shape)}"/>
 <g fill="none" stroke="#693714" stroke-width=".29" class="original"></g>
 <g class="artwork"></g></svg>`
  show(
    'Гравировка · ' + q.name,
    split(
      svg,
      `<b>Добавить на деталь</b><div class="row">${button('text', '+ Текст')}${button('line', '+ Рисунок')}</div>
 ${pictureInput}<small>SVG, DXF или обводка тёмного силуэта PNG / JPEG / WebP</small>
 <label ${q.originalMarks.length ? '' : 'hidden'}><input type="checkbox" id="native" ${q.hideMarks ? '' : 'checked'}> Рисунок шаблона</label>
 <div class="layers"></div><div class="editLayer"></div><small>Тяните надпись или рисунок по детали. Размер задаёт длинную сторону. Ось Y направлена вниз. Линии за краями и в отверстиях обрезаются.</small><small class="warn"></small>`,
      button('close', 'Отмена') + button('keep', 'Применить', 'primary'),
    ),
    act,
  )
  const paper = find('.paper'),
    file = find('input[type=file]'),
    warn = find('.warn')
  const selected = () => layers[index]
  const add = (a) => {
    if (layers.length >= 60) {
      warn.textContent = 'Не более 60 слоёв'
      return
    }
    layers.push({
      x: round(q.w / 2),
      y: round(q.h / 2),
      angle: 0,
      size: round(Math.min(q.w, q.h) * 0.53),
      ...a,
    })
    index = layers.length - 1
    refresh()
  }
  function draw() {
    find('.original').innerHTML = find('#native').checked
      ? `<path d="${strokeData(q.originalMarks)}"/>`
      : ''
    find('.artwork').innerHTML = layers
      .map((a, i) => {
        const lines = artLines(a),
          b = bounds(lines),
          d = Math.max(q.w, q.h) / 140
        if (!lines.length) return ''
        return `<g data-layer="${i}"><rect x="${b.x - d}" y="${b.y - d}" width="${b.w + 2 * d}" height="${b.h + 2 * d}" fill="transparent" stroke="${i === index ? '#e86122' : 'transparent'}" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>
 <path d="${strokeData(lines)}" fill="none" stroke="${i === index ? '#1459c1' : '#673318'}" stroke-width=".32"/></g>`
      })
      .join('')
  }
  function refresh() {
    const a = selected()
    find('.layers').innerHTML = layers
      .map((v, i) =>
        button(
          'pick' + i,
          (v.lines ? 'Рисунок ' : 'Текст ') + (i + 1),
          index === i ? 'active' : 'bordered',
        ),
      )
      .join('')
    const editor = find('.editLayer')
    editor.innerHTML = !a
      ? ''
      : (!a.lines
          ? '<input aria-label="Текст гравировки" maxlength="100" placeholder="Введите надпись">'
          : '') +
        [
          ['size', 'Размер, мм', 0.1, 5000],
          ['angle', 'Поворот, °', -360, 360],
          ['x', 'Центр X', 0, q.w],
          ['y', 'Центр Y', 0, q.h],
        ]
          .map(
            ([key, label, min, max]) =>
              `<label>${label}<input data-prop="${key}" type="number" step="0.1" min="${min}" max="${max}" value="${a[key]}"></label>`,
          )
          .join('') +
        `<div class="row">${button('center', 'По центру')}${button('copy', 'Копия')}${button('remove', 'Удалить', 'warn')}</div>`
    if (a && !a.lines) find('.editLayer input').value = a.text
    editor.oninput = (e) => {
      const el = e.target,
        k = el.dataset.prop
      if (!k) a.text = el.value
      else if (el.value !== '') a[k] = round(Math.max(+el.min, Math.min(+el.max, +el.value)))
      draw()
    }
    editor.onchange = (e) => {
      const k = e.target.dataset.prop
      if (k) e.target.value = a[k]
    }
    draw()
  }
  function act(op) {
    warn.textContent = ''
    if (op === 'text') {
      add({ text: 'Герой' })
      find('.editLayer input')?.select()
      return
    }
    if (op === 'line') {
      file.click()
      return
    }
    if (op === 'keep') {
      for (const a of layers)
        if (!clipArt(artLines(a), shape).length) {
          warn.textContent = 'Слой ' + (layers.indexOf(a) + 1) + ' пуст или целиком вне детали'
          return
        }
      accept({ art: layers, hideMarks: !find('#native').checked })
      studio.close()
      return
    }
    if (op.startsWith('pick')) index = +op.slice(4)
    if (op === 'remove') {
      layers.splice(index, 1)
      index = Math.min(index, layers.length - 1)
    }
    if (op === 'copy') return add({ ...structuredClone(selected()), y: Math.min(q.h, selected().y + 5) })
    if (op === 'center') Object.assign(selected(), { x: round(q.w / 2), y: round(q.h / 2) })
    refresh()
  }
  file.onchange = async () => {
    const f = file.files[0]
    file.value = ''
    if (!f) return
    try {
      if (f.size > 4e6) throw Error('Файл больше 4 МБ')
      const lines = await picture(f)
      add({ lines })
    } catch (err) {
      warn.textContent = err.message
    }
  }
  find('#native').onchange = draw
  const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(paper.getScreenCTM().inverse())
  paper.onpointerdown = (e) => {
    const id = e.target.closest('[data-layer]')?.dataset.layer
    if (id == null) return
    index = +id
    const pt = point(e)
    drag = { x: pt.x - selected().x, y: pt.y - selected().y }
    paper.setPointerCapture(e.pointerId)
    refresh()
  }
  paper.onpointermove = (e) => {
    if (!drag) return
    const pt = point(e)
    for (const k of ['x', 'y']) {
      const v = round(Math.max(0, Math.min(k === 'x' ? q.w : q.h, pt[k] - drag[k])))
      selected()[k] = v
      find('[data-prop=' + k + ']').value = v
    }
    draw()
  }
  paper.onpointerup = paper.onpointercancel = () => (drag = null)
  refresh()
}

import { show, split, find, button, studio } from './studio.js'
import { imported, pathData, strokeData } from './io.js'
import { preset, bounds, round, compute, layout } from './model.js'
import { viewDefault, render, prepare } from './render.js'

export const camera = (parts) =>
  parts.every((q) => q.axis === 1 && !q.bend && !q.pivot)
    ? { az: 0.11, el: 1.22 }
    : parts.some((q) => q.axis === 2) && parts.every((q) => q.axis !== 0)
      ? { az: 0.32, el: 0.32 }
      : {}
export function scene(canvas, p, parts, interactive = true) {
  const v = { ...viewDefault(), ...camera(parts), dimensions: false, zoom: 1.2 }
  const items = prepare(parts, p)
  function draw() {
    render(canvas, items, p, v, null, Math.min(1, canvas.width / 500))
  }
  if (interactive) {
    const box = canvas.parentElement
    const resize = () => {
      const scale = Math.min(1.5, devicePixelRatio, 975 / (box.clientWidth || 680))
      canvas.width = Math.round((box.clientWidth || 680) * scale)
      canvas.height = Math.round((box.clientHeight || 420) * scale)
      draw()
    }
    let drag
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      drag = [e.clientX, e.clientY, v.az, v.el]
    }
    canvas.onpointermove = (e) => {
      if (!drag) return
      v.az = drag[2] - (e.clientX - drag[0]) * 0.01
      v.el = Math.max(-1.55, Math.min(1.55, drag[3] + (e.clientY - drag[1]) * 0.01))
      draw()
    }
    canvas.onpointerup = canvas.onpointercancel = () => (drag = null)
    resize()
  } else draw()
}

export function preview(p, open, options = {}) {
  const { back, tip, make, save } = options
  let flat = false,
    page = 0,
    parts,
    sheets
  show(
    p.name,
    split(
      '',
      `<div class="row">${button('model', '3D')}${button('flat', 'Раскрой')}</div>
 <div class="stock"></div><b class="stats"></b><div class="sheetRow row"></div><small class="notes"></small>
 <small class="warn"></small><small>Открытие заменит текущую сборку. Вернуться можно через Ctrl+Z.</small>`,
      (back ? button('back', '← Библиотека') : button('close', 'Отмена')) +
        (save ? button('download', 'Скачать JSON') : '') +
        button('open', 'Открыть в редакторе', 'primary'),
    ),
    act,
  )
  find('.notes').textContent = tip || 'Вращайте сборку мышью. Проверьте лист и габариты перед открытием.'
  function build() {
    parts = compute(p)
    page = 0
    sheets = []
    const errors = parts.flatMap((q) => q.warnings)
    try {
      sheets = layout(parts, p.sheetW, p.sheetH, p)
    } catch (err) {
      errors.push(err.message)
    }
    find('.warn').textContent = [...new Set(errors)].join(' · ')
    find('.stock').innerHTML = make
      ? '<div class="segments">' +
        [3, 4].map((t) => button('t' + t, t + ' мм', t === p.t ? 'on' : '')).join('') +
        '</div>'
      : 'Фанера ' + p.t + ' мм'
    find('.stats').textContent =
      parts.length +
      ' дет. · ' +
      sheets.length +
      ' л. · ' +
      round(parts.reduce((s, q) => s + q.len, 0) / 1000) +
      ' м реза'
    draw()
  }
  function draw() {
    const box = find('.preview')
    for (const mode of ['model', 'flat'])
      find('[data-op=' + mode + ']').classList.toggle('active', flat === (mode === 'flat'))
    find('.sheetRow').innerHTML =
      flat && sheets.length
        ? button('prev', '‹') +
          (page + 1) +
          ' / ' +
          sheets.length +
          ' · ' +
          p.sheetW +
          ' × ' +
          p.sheetH +
          button('next', '›')
        : ''
    if (!flat) {
      box.innerHTML =
        '<canvas aria-label="Вращайте сборку мышью"></canvas><small class="hint">Тяните для поворота</small>'
      scene(find('canvas'), p, parts)
    } else {
      box.innerHTML = `<svg viewBox="-10 -10 ${p.sheetW + 20} ${p.sheetH + 20}"><rect width="${p.sheetW}" height="${p.sheetH}" fill="white"/>${(sheets[page] || []).map(({ q, x, y }) => `<path d="${pathData(q.flatTool, x, y)}" fill-rule="evenodd" fill="#ffefdc" stroke="#c32e1e" stroke-width=".6"/><path d="${strokeData(q.engrave || [], x, y)}" fill="none" stroke="#225aca" stroke-width=".45"/>`).join('')}</svg>`
    }
  }
  function act(op) {
    if (op === 'open') {
      studio.close()
      open(p)
      return
    }
    if (op === 'back') return back()
    if (op === 'download') return save(JSON.stringify(p, null, 2), p.name + ' ' + p.t + 'мм', 'json')
    if (op === 't3' || op === 't4') {
      p = make(+op[1])
      return build()
    }
    if (op === 'next' || op === 'prev')
      page = (page + sheets.length + (op === 'next' ? 1 : -1)) % sheets.length
    else flat = op === 'flat'
    draw()
  }
  build()
}
export function vectorPreview(name, groups, current, uid, accept) {
  const boxes = groups.map(bounds),
    all = bounds(groups.flat()),
    chosen = new Set(groups.keys())
  let factor = 1,
    model = false,
    list = []
  const pad = Math.max(all.w, all.h) / 22
  show(
    'Импорт · ' + name,
    split(
      '',
      `<div class="row">${button('drawing', 'Контуры')}${button('model', '3D')}</div>
 <b class="stats"></b>
 <label>Масштаб, % <input type="number" id="factor" min=".01" max="100000" step=".1" value="100"></label>
 <div class="row">${button('reset', '1 : 1')}${button('inch', '× 25,4')}${button('all', 'Все')}${button('none', 'Снять')}</div>
 <small>Толщина ${current.t} мм. Импортируются замкнутые линии реза. Для рисунка используйте «Гравировка».</small>
 <div class="warn"></div><div class="choices"></div>`,
      button('close', 'Отмена') +
        button('replace', 'В новый проект') +
        button('add', 'Добавить', 'primary'),
    ),
    act,
  )
  const scale = find('#factor')
  scale.oninput = () => {
    factor = Number(scale.value) / 100
    draw()
  }
  const entries = find('.choices')
  entries.innerHTML = boxes
    .map(
      (_, i) =>
        `<label><input type="checkbox" data-check="${i}" checked>№ ${i + 1}<span></span></label>`,
    )
    .join('')
  entries.onchange = (e) => toggle(+e.target.dataset.check)
  function toggle(i) {
    if (chosen.has(i)) chosen.delete(i)
    else chosen.add(i)
    draw()
  }
  function draw() {
    const box = find('.preview'),
      err = find('.warn')
    err.textContent = ''
    const selected = [...chosen].sort((a, b) => a - b)
    const b = selected.length ? bounds(selected.flatMap((i) => groups[i])) : all
    const size = (b) => round(factor * b.w) + ' × ' + round(factor * b.h) + ' мм'
    find('.stats').textContent = chosen.size + ' / ' + groups.length + ' дет. · ' + size(b)
    boxes.forEach((b, i) => {
      const label = entries.children[i]
      label.firstChild.checked = chosen.has(i)
      label.lastChild.textContent = size(b)
    })
    list = []
    try {
      if (!(factor >= 0.0001 && factor <= 1000)) throw Error('Проверьте масштаб')
      list = selected.map((i) =>
        imported(
          groups[i].map((g) => g.map(([x, y]) => [x * factor, y * factor])),
          uid(),
          name.slice(0, 44) + ' · ' + (i + 1),
          [round((boxes[i].x - b.x) * factor), 0, round((boxes[i].y - b.y) * factor)],
        ),
      )
    } catch (e) {
      err.textContent = e.message
    }
    for (const k of ['add', 'replace']) find('[data-op=' + k + ']').disabled = !list.length
    find('[data-op=add]').disabled ||= current.extra.length + list.length > 180
    find('[data-op=drawing]').classList.toggle('active', !model)
    find('[data-op=model]').classList.toggle('active', model)
    if (model && list.length) {
      box.innerHTML = '<canvas></canvas>'
      const p = { ...preset('blank'), t: current.t, extra: list }
      scene(find('canvas'), p, compute(p))
    } else {
      box.innerHTML = `<svg viewBox="${all.x - pad} ${all.y - pad} ${all.w + 2 * pad} ${all.h + 2 * pad}">${groups.map((g, i) => `<path data-op="id${i}" d="${pathData(g)}" fill-rule="evenodd" fill="${chosen.has(i) ? '#efc58c' : '#e2e6ea'}" stroke="${chosen.has(i) ? '#9e561b' : '#acb2ba'}" vector-effect="non-scaling-stroke"><title>№ ${i + 1} · ${size(boxes[i])}</title></path>`).join('')}</svg>`
    }
  }
  function act(op) {
    if (op === 'add' || op === 'replace') {
      if (list.length) {
        studio.close()
        accept(list, op === 'replace')
      }
      return
    }
    if (op.startsWith('id')) return toggle(+op.slice(2))
    if (op === 'drawing' || op === 'model') model = op === 'model'
    if (op === 'all' || op === 'none') {
      chosen.clear()
      if (op === 'all') groups.forEach((_, i) => chosen.add(i))
    }
    if (op === 'reset' || op === 'inch') {
      factor = op === 'reset' ? 1 : 25.4
      scale.value = round(factor * 100)
    }
    draw()
  }
  draw()
}

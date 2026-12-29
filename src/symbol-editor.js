import { alphabet, signs, adaptLabels, validLabel, fitLines } from './glyphs.js'
import { counterParts, counterSize } from './counter.js'
import { panel, round, rounded } from './model.js'
import { show, studio, split, find, button } from './studio.js'
import { picture, pictureInput } from './pictures.js'
import { pathData, strokeData } from './io.js'

export function symbolEditor(p, accept) {
  const draft = { ...p, glyphs: structuredClone(p.glyphs || []) }
  adaptLabels(draft)
  let i = 0,
    j = 0,
    target
  const row = () => draft.glyphs[i]
  const labels = () => row().labels
  show(
    'Шкалы и значки',
    split(
      '<svg class="wheelProof" viewBox="-31 -32 62 69"></svg>',
      `<b>Диск</b><div class="row">${draft.glyphs.map((_, n) => button('dial-' + n, String(n + 1))).join('')}</div>
 <div class="row">${button('numbers', '0–9')}${button('letters', 'АБВ')}${button('signs', '♥ ★ ♦')}${button('copy', 'На все')}</div>
 <small>До 6 знаков на позицию. Выберите строку, чтобы увидеть её в окне. Файл заменит отдельную метку.</small>
 <div class="labels"></div>${pictureInput}
 <b>Значок на крышке у этого диска</b><div class="row">${button('badge', '+ Файл')}${button('clear', 'Убрать')}</div>
 <small>SVG, DXF или тёмный силуэт PNG / JPEG / WebP. Для своих шкал у каждого диска отдельное окно. Его размер зависит от меток и числа позиций.</small>`,
      '<small class="warn" role="status"></small>' +
        button('close', 'Отмена') +
        button('apply', 'Применить', 'primary'),
    ),
    act,
  )
  const file = find('.pictureInput'),
    list = find('.labels'),
    warn = find('.warn')
  function paint() {
    warn.textContent = ''
    const bad = draft.glyphs.findIndex((r) =>
      r.labels.some((t) => typeof t === 'string' && !validLabel(t)),
    )
    find('[data-op=apply]').disabled = bad !== -1
    Array.from(list.children).forEach((el, n) => el.classList.toggle('chosen', n === j))
    if (bad !== -1) {
      warn.textContent =
        'Диск ' + (bad + 1) + ' · введите буквы, цифры или знак. Для других символов загрузите файл.'
      return
    }
    const g = counterSize(draft),
      disk = counterParts(draft, panel, rounded)[i + 1],
      r = disk.w / 2,
      k = r / 25
    const [x, y, w, h] = g.windows[i],
      u = (x - g.centers[i][0]) / k,
      v = (y - g.centers[i][1]) / k
    find('.wheelProof').innerHTML =
      `<g transform="scale(${1 / k}) rotate(${(-360 * j) / labels().length}) translate(${-r} ${-r})">
 <path d="${pathData(disk.outline)}" fill="#f4d4a0" stroke="#955527" stroke-width="${0.32 * k}"/>
 <path d="${strokeData(disk.engrave)}" stroke="#663913" fill="none" stroke-width="${0.22 * k}" stroke-linecap="round"/>
 <circle cx="${r}" cy="${r}" r="${(p.axle + (p.tune?.discFit ?? 0.45)) / 2}" fill="#fff" stroke="#955527" stroke-width=".25"/></g>
 <rect x="${u - w / (2 * k)}" y="${v - h / (2 * k)}" width="${w / k}" height="${h / k}" rx="${(Math.min(w, h) * 0.14) / k}" fill="#00b79b" fill-opacity=".1" stroke="#008578" stroke-width=".43"/>
 <g text-anchor="middle" font-size="2" fill="#294153"><text y="30">Диск ${i + 1} · Ø ${round(2 * r)} мм</text><text y="33">Окно ${round(w)} × ${round(h)} мм</text></g>`
  }
  function refresh() {
    draft.glyphs.forEach((_, n) => find('[data-op=dial-' + n + ']').classList.toggle('active', i === n))
    find('[data-op=clear]').disabled = !row().badge
    find('[data-op=badge]').innerHTML = row().badge ? preview(row().badge) + ' Заменить' : '+ Файл'
    list.innerHTML = labels()
      .map(
        (s, n) =>
          `<div>${button('show-' + n, String(n + 1), '')}${typeof s === 'string' ? '<input maxlength="6" aria-label="Метка ' + (n + 1) + '">' : button('show-' + n, preview(s.lines))}${button('upload-' + n, 'Файл')}${button('reset-' + n, '↺', '')}</div>`,
      )
      .join('')
    labels().forEach((s, n) => {
      const input = list.children[n].querySelector('input')
      if (input) {
        input.value = s
        input.onfocus = () => {
          j = n
          paint()
        }
        input.oninput = () => {
          labels()[n] = input.value
          paint()
        }
      }
    })
    paint()
  }
  function preview(lines) {
    return `<svg width="30" height="22" viewBox="0 0 30 22"><path d="${strokeData(fitLines(lines, 15, 11, 26, 20))}" fill="none" stroke="currentColor"/></svg>`
  }
  file.onchange = async () => {
    const f = file.files[0],
      to = target
    file.value = ''
    if (!f) return
    try {
      const lines = await picture(f)
      if (to.badge) to.row.badge = lines
      else to.row.labels[to.j] = { lines }
      refresh()
    } catch (e) {
      warn.textContent = e.message
    }
  }
  function act(op) {
    const [cmd, id] = op.split('-')
    if (cmd === 'apply') {
      studio.close()
      accept(draft.glyphs)
      return
    }
    if (cmd === 'dial') {
      i = +id
      j = 0
    } else if (cmd === 'clear') delete row().badge
    else if (cmd === 'show') {
      j = +id
      paint()
      return
    } else if (cmd === 'upload' || cmd === 'badge') {
      if (id !== undefined) j = +id
      target = { row: row(), j, badge: cmd === 'badge' }
      file.click()
      return
    } else if (cmd === 'reset') labels()[+id] = String(id)
    else if (cmd === 'copy')
      draft.glyphs.forEach(
        (r) => (r.labels = r.labels.map((_, n) => structuredClone(labels()[n] ?? String(n)))),
      )
    else row().labels = labels().map((_, n) => ({ letters: alphabet, signs })[cmd]?.[n] ?? String(n))
    refresh()
  }
  refresh()
}

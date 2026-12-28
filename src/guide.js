import { guidePage, pageCount, pdfDocument } from './booklet.js'
import { button, find, show } from './studio.js'
export function guide(p, parts, save) {
  if (!parts.length) throw Error('Нет деталей для схемы')
  let page = 0
  const count = pageCount(parts)
  show(
    'Схема сборки · ' + p.name,
    `<div class="pageStage"></div><div class="studioFoot">
 ${button('prev', '‹')}<b class="pageno"></b>${button('next', '›') + button('zoom', 'Увеличить') + button('pdf', 'Скачать PDF · A4', 'primary')}</div>`,
    act,
  )
  const stage = find('.pageStage')
  function draw() {
    stage.replaceChildren(guidePage(p, parts, page))
    stage.scrollTop = 0
    find('.pageno').textContent = `${page + 1} / ${count}`
    find('[data-op=prev]').disabled = !page
    find('[data-op=next]').disabled = page === count - 1
  }
  function act(op) {
    if (op === 'zoom') {
      find('[data-op=zoom]').textContent = stage.classList.toggle('largePage') ? 'Вписать' : 'Увеличить'
      return
    }
    if (op === 'pdf') {
      const number = find('.pageno')
      const btn = find('[data-op=pdf]')
      btn.disabled = true
      btn.textContent = 'Подготовка PDF…'
      requestAnimationFrame(() =>
        setTimeout(() => {
          try {
            const bytes = pdfDocument(count, (i) =>
              i === page ? stage.firstChild : guidePage(p, parts, i),
            )
            save(bytes, p.name + ' — сборка', 'pdf')
            btn.textContent = 'Скачать PDF · A4'
          } catch (e) {
            btn.textContent = 'Повторить выгрузку'
            number.textContent = e.message
          } finally {
            btn.disabled = false
          }
        }, 0),
      )
      return
    }
    if (op === 'next') page++
    if (op === 'prev') page--
    draw()
  }
  draw()
}

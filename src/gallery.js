import { catalogue, example } from './examples.js'
import { show, find, button, studio } from './studio.js'
import { scene, preview } from './preview.js'
import { compute } from './model.js'

const key = 'plyform:stars'
export const fav = new Set()
try {
  for (const id of JSON.parse(localStorage.getItem(key) || '[]'))
    if (catalogue.some((k) => k.id === id)) fav.add(id)
} catch {}
const categories = ['Все', '★ Избранное', ...new Set(catalogue.map((k) => k.category))]
const norm = (s) => s.trim().toLowerCase().replaceAll('ё', 'е')
export function library(stock, open, save, onChange = () => {}) {
  let t = stock === 4 ? 4 : 3,
    filter = 0,
    query = '',
    scroll = 0
  function make(id, thickness) {
    t = thickness
    return example(id, t)
  }
  function home() {
    show(
      'Библиотека · ' + catalogue.length + ' проектов',
      `<div class="catalogue"><div class="row"><input type="search" placeholder="Поиск по названию или типу" aria-label="Поиск проектов"><div class="segments stock"></div>${button('random', 'Случайный')}</div><div class="filters"></div><div class="cards"></div></div>`,
      act,
    )
    const input = find('input')
    input.value = query
    input.oninput = () => {
      query = input.value
      scroll = 0
      draw()
    }
    draw()
  }
  function results() {
    return catalogue.filter(
      (k) =>
        (!filter || (filter === 1 ? fav.has(k.id) : categories[filter] === k.category)) &&
        norm([k.name, k.category, k.caption || k.params?.caption || '', k.id].join(' ')).includes(
          norm(query),
        ),
    )
  }
  function draw() {
    find('.stock').innerHTML = [3, 4]
      .map((n) => button('t' + n, n + ' мм', n === t ? 'on' : ''))
      .join('')
    find('.filters').innerHTML = categories
      .map((c, i) => button('f' + i, c, i === filter ? 'active' : ''))
      .join('')
    const cards = find('.cards')
    const matching = results()
    cards.innerHTML =
      matching
        .map(
          (k) => `<div class="sample">
 <button class="openCard" data-op="view-${k.id}"><canvas width="360" height="223"></canvas><b>${k.name}</b><small>${k.category} · <span>${t} мм</span></small></button>
 <button class="star" aria-label="В избранное · ${k.name}" aria-pressed="${fav.has(k.id)}" data-op="star-${k.id}">${fav.has(k.id) ? '★' : '☆'}</button></div>`,
        )
        .join('') ||
      '<div class="empty">Пока пусто. Выберите другую категорию или добавьте проект в избранное.</div>'
    find('[data-op=random]').disabled = !matching.length
    cards.scrollTop = scroll
    const queue = Array.from(cards.querySelectorAll('canvas'))
    function paint() {
      if (!studio.open || !cards.isConnected || !queue.length || !queue[0].isConnected) return
      const i = queue.findIndex(
        (c) => c.parentElement.parentElement.offsetTop + c.clientHeight >= cards.scrollTop,
      )
      const canvas = queue.splice(Math.max(0, i), 1)[0]
      const p = example(canvas.parentElement.dataset.op.slice(5), t)
      const parts = compute(p)
      scene(canvas, p, parts, false)
      canvas.parentElement.querySelector('span').textContent = parts.length + ' дет. · ' + t + ' мм'
      if (queue.length) requestAnimationFrame(paint)
    }
    requestAnimationFrame(paint)
  }
  function act(op) {
    scroll = find('.cards').scrollTop
    if (op === 'random') {
      const a = results()
      op = 'view-' + a[Math.floor(Math.random() * a.length)].id
    }
    const [action, id] = op.split('-')
    if (action === 'view') {
      const k = catalogue.find((k) => k.id === id)
      return preview(example(id, t), open, { save, tip: k.tip, back: home, make: (n) => make(id, n) })
    }
    if (action === 'star') {
      if (fav.has(id)) fav.delete(id)
      else fav.add(id)
      try {
        localStorage.setItem(key, JSON.stringify([...fav]))
      } catch {}
      onChange()
      if (filter !== 1) {
        const star = find('[data-op="' + op + '"]')
        star.textContent = fav.has(id) ? '★' : '☆'
        star.setAttribute('aria-pressed', String(fav.has(id)))
        return
      }
    } else if (op.startsWith('t')) t = Number(op.slice(1))
    else {
      filter = Number(op.slice(1))
      scroll = 0
    }
    draw()
  }
  home()
}

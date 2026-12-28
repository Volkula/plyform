import { picture, pictureInput } from './pictures.js'
import { button, find, show, split, studio } from './studio.js'
import { example } from './examples.js'
import { team, crests, isRack, kits } from './kits.js'
import { compute, round } from './model.js'
import { scene } from './preview.js'

export function initiative(current, open) {
  const editing = isRack(current)
  let draft = editing ? structuredClone(current) : fresh('order'),
    drag = -1
  function fresh(id) {
    return {
      ...example(id, current.t),
      kerf: current.kerf,
      fit: current.fit,
      sheetW: current.sheetW,
      sheetH: current.sheetH,
    }
  }
  function reset() {
    draft.team = team(draft)
    draw()
  }
  show(
    'Трекер инициативы',
    split(
      '<canvas></canvas>',
      `<select aria-label="Пресет трекера" class="rackPreset">${kits
        .filter((k) => ['rack', 'tower', 'fold'].includes(k.kind))
        .map((k) => `<option value="${k.id}">${k.name}</option>`)
        .join('')}</select>
 <small>Перетаскивайте строки за номер или меняйте порядок стрелками. Имена попадут на гравировку. Смена набора загрузит его исходные настройки.</small>${pictureInput}<small class="warn"></small><div class="roster"></div>
 <div class="row">${button('add', '+ Герой')}${button('enemy', '+ Враг')}</div>
 <b class="sizes"></b>
 <small>После открытия используйте стрелки под моделью, чтобы отмечать текущий ход. Сборку можно вернуть через Ctrl+Z.</small>`,
      button('close', 'Отмена') + button('apply', editing ? 'Применить' : 'Создать трекер', 'primary'),
    ),
    act,
  )
  find('.studioBody').classList.add('trackerBody')
  const list = find('.roster'),
    preset = find('.rackPreset')
  preset.value = draft.kit
  preset.onchange = () => {
    draft = fresh(preset.value)
    reset()
  }
  const paint = () => scene(find('canvas'), draft, compute(draft))
  function draw() {
    draft.count = draft.team.length
    list.innerHTML = draft.team
      .map(
        ({ name, icon, lines }, i) =>
          `<div class="runner" data-index="${i}"><b draggable="true" title="Перетащите">${i + 1}</b><input maxlength="22" aria-label="Участник ${i + 1}"><select aria-label="Герб ${i + 1}">${lines ? '<option value="own" selected>Свой</option>' : ''}<option value="load">+ Файл…</option>${Object.entries(
            crests,
          )
            .map(
              ([id, title]) =>
                `<option value="${id}" ${!lines && icon === id ? 'selected' : ''}>${title}</option>`,
            )
            .join(
              '',
            )}</select>${button('up:' + i, '↑', '') + button('down:' + i, '↓', '') + button('remove:' + i, '×', 'warn')}</div>`,
      )
      .join('')
    draft.team.forEach((a, i) => {
      list.children[i].querySelector('input').value = a.name
    })
    for (const id of ['add', 'enemy']) find('[data-op=' + id + ']').disabled = draft.count >= 16
    const kind = kits.find((k) => k.id === draft.kit).kind
    find('.sizes').textContent =
      kind === 'tower'
        ? draft.count + ' ярусов · имена слева, номера справа'
        : kind === 'fold'
          ? draft.count + ' флажков · ' + (draft.panels || 3) + ' створки'
          : `${draft.count} мест · паз ${round(draft.unit * 0.46 + draft.fit)} × ${round(draft.t + draft.fit)} мм`
    paint()
  }
  let target
  const file = find('.pictureInput')
  file.onchange = async () => {
    const f = file.files[0],
      row = target
    if (!f) return
    file.value = ''
    try {
      row.lines = await picture(f)
      find('.warn').textContent = ''
      draw()
    } catch (e) {
      find('.warn').textContent = e.message
    }
  }
  list.oninput = (e) => {
    const row = draft.team[+e.target.closest('.runner').dataset.index]
    if (e.target.matches('select')) {
      if (e.target.value === 'load') {
        target = row
        e.target.value = row.lines ? 'own' : row.icon
        file.click()
        return
      }
      if (e.target.value === 'own') return
      delete row.lines
      row.icon = e.target.value
      row.manualIcon = true
      draw()
      return
    }
    row[e.target.matches('input') ? 'name' : 'icon'] = e.target.value
    paint()
  }
  const index = (e) => Number(e.target.closest('.runner')?.dataset.index)
  list.ondragstart = (e) => {
    if (!e.target.matches('b')) return
    drag = index(e)
    e.dataTransfer.setData('text/plain', String(drag))
  }
  list.ondragover = (e) => {
    e.preventDefault()
    for (const el of list.children) el.classList.toggle('over', +el.dataset.index === index(e))
  }
  list.ondragend = () => {
    drag = -1
    for (const el of list.children) el.classList.remove('over')
  }
  list.ondrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (drag >= 0) move(drag, index(e))
    drag = -1
  }
  function move(from, to) {
    if (!draft.team[to] || to === from) return
    draft.team.splice(to, 0, draft.team.splice(from, 1)[0])
    draw()
  }
  function act(op) {
    const [key, arg] = op.split(':'),
      i = Number(arg)
    if (key === 'apply') {
      studio.close()
      draft.turn = 0
      open(draft)
      return
    }
    if (key === 'up' || key === 'down') return move(i, i + (key === 'up' ? -1 : 1))
    if (key === 'remove') {
      if (draft.count <= 1) return
      draft.team.splice(i, 1)
    } else if (draft.count < 16) {
      const id = Array.from({ length: 16 }, (_, i) => i).find((i) => !draft.team.some((a) => a.id === i))
      delete draft.changes['piece' + id]
      draft.team.push({
        id,
        name: (op === 'enemy' ? 'Враг ' : 'Герой ') + (draft.count + 1),
        icon: op === 'enemy' ? 'ghost' : 'shield',
      })
    }
    draw()
  }
  reset()
}

import { makeBoard, putTile, exterior, tileAt, setEdge, validateBoard } from './board.js'

// Small hand-authored maps. Each slash starts a new row. Stairs also
// create their landing and any missing foundation beneath that landing.
const plans = [
  [
    'crypt',
    'Крипта двух печатей',
    ['.###./##*##/.#.#./.###./.#*#.'],
    '0,1,3,d 1,1,2,d 3,1,2,a 2,3,2,d 2,4,2,a',
  ],
  ['watchpost', 'Дозорная башня', ['###/#*#/^##', '##*/#.#', '.*#'], '1,2,2,d 2,1,3,a'],
  ['vaultstairs', 'Зал с балконом', ['####/#*#^/####', '----/-...'], '1,2,2,d 0,1,2,b 1,0,2,a 2,1,1,w'],
  ['causeway', 'Мост через реку', ['##~~##/*----*/##~~##'], '0,1,3,a 5,1,1,a 2,1,0,b 3,1,2,b'],
  ['oracle', 'Оракул', ['..*../.###./##*##/.###./..#..'], '2,4,2,d 2,1,0,a 1,2,3,a 3,2,1,a'],
  ['crossroads', 'Перекрёсток', ['.#./#*#/.#.'], '1,0,0,a 0,1,3,d 2,1,1,d 1,2,2,a'],
  ['fortress', 'Форт на скале', ['####/##*#/^##^', '####/-..-'], '1,2,2,d 2,2,2,a 1,1,1,b'],
  [
    'cellblock',
    'Тюрьма',
    ['#.#.#/#####/#.#.#'],
    '0,0,2,d 2,0,2,d 4,0,2,d 0,2,0,d 2,2,0,d 4,2,0,d 1,1,3,a 4,1,1,d',
  ],
  ['twoShields', 'Таверна «Два щита»', ['----/-*--/----'], '0,0,2,b 1,0,2,b 2,0,1,w 3,1,0,d 1,2,2,d'],
  [
    'fourdoors',
    'Арена четырёх врат',
    ['.##./#**#/#**#/.##.'],
    '1,0,0,a 0,1,3,a 3,2,1,a 2,3,2,a 1,1,0,b 2,2,2,b',
  ],
  ['docks', 'Контрабандная гавань', ['###~~/#---~/~~-~~/~~---'], '0,0,3,d 1,1,0,a 2,2,3,b 0,1,1,w'],
  ['mine', 'Заброшенная шахта', ['##.../.---./...#./.###./.*...'], '0,0,3,d 1,1,1,a 3,2,2,d 1,3,2,a'],
  ['shrine', 'Храм на воде', ['~~*~~/~-#-~/~***~/..#..'], '2,3,2,d 2,2,0,a 1,1,2,b 3,1,2,b'],
  [
    'libraryhall',
    'Архив мага',
    ['-#-#-/--*--/-#-#-'],
    '0,0,1,w 2,0,1,w 0,2,1,w 2,2,1,w 2,2,2,d 1,1,1,a 2,1,1,a',
  ],
  [
    'barricade',
    'Последний рубеж',
    ['#####/#-*-#/#####'],
    '2,0,0,d 0,1,2,b 1,1,2,b 3,1,2,b 4,1,2,b 2,2,2,a',
  ],
  ['switchback', 'Лестница в небо', ['>##/###', '.#v/.##', '.../.#*'], '0,1,2,d 1,0,1,a'],
  ['tomb', 'Гробница', ['#*#/.#./#*#'], '1,0,2,d 1,2,0,d 1,2,2,a'],
  [
    'labyrinth',
    'Малый лабиринт',
    ['####/#*##/####/###*'],
    '0,0,2,w 1,0,2,w 2,0,1,w 1,1,1,d 1,1,2,w 2,1,2,w 0,2,1,w 1,3,1,w 2,2,1,w 3,2,2,d 0,3,2,a',
  ],
  ['passage', 'Тайный переход', ['##/##/##'], '0,0,0,d 1,2,2,d 0,1,1,w 1,0,2,b'],
  ['flood', 'Подземный канал', ['#~#/#~#/#-#/#~#'], '0,2,3,a 2,2,1,d 1,2,0,b 1,2,2,b'],
  ['rampart', 'Городские ворота', ['#####/##*##/^###^', '-----'], '2,1,0,d 2,2,2,a 0,1,1,w 3,1,1,w'],
  ['camp', 'Лагерь разведчиков', ['-#-/#*#/-#-'], '0,0,0,b 1,0,0,b 2,0,0,b 0,2,3,b 2,2,1,b'],
  ['samples', 'Проба стыков', ['##'], '0,0,0,w 1,0,0,d'],
  ['starter', 'Стартовый набор', ['##/##'], '0,0,0,w 0,0,3,d 1,0,0,a 1,1,1,b'],
]
function assemble([id, name, plans, edges]) {
  const b = makeBoard()
  const w = Math.max(...plans.flatMap((s) => s.split('/').map((r) => r.length)))
  const h = plans[0].split('/').length
  const X = Math.floor((12 - w) / 2),
    Z = Math.floor((12 - h) / 2)
  for (const [l, str] of plans.entries()) {
    const stairs = []
    for (const [z, row] of str.split('/').entries())
      for (const [x, ch] of [...row].entries()) {
        if (ch === '.') continue
        const d = '^>v<'.indexOf(ch)
        if (d >= 0) stairs.push([x + X, z + Z, l, 'stairs', d])
        else putTile(b, x + X, z + Z, l, { '-': 'wood', '*': 'rune', '~': 'pool' }[ch] || 'stone')
      }
    for (const args of stairs) putTile(b, ...args)
  }
  if (!['samples', 'starter', 'camp'].includes(id)) {
    for (let l = 0; l < plans.length; l++) exterior(b, l)
    for (const c of b.tiles) {
      if (c.kind === 'pool') c.sides.fill('')
      if (c.sides[2]) c.sides[2] = c.l ? 'b' : ''
      if (c.l && c.sides[1]) c.sides[1] = 'b'
    }
  }
  for (const e of edges.split(' ')) {
    const [x, z, d, v] = e.split(','),
      c = tileAt(b, X + Number(x), Z + Number(z), 0)
    if (!c) throw Error(id + ' / ' + e)
    setEdge(b, c, +d, v)
  }
  validateBoard(b, 3)
  return {
    id,
    name,
    category: 'Подземелья',
    type: 'dungeon',
    params: { board: b, handle: false, cols: 0, rows: 0 },
    tip: 'Откройте «Подземелье» для изменения поля. Сначала проверьте один магнитный стык и посадку шипа на обрезке.',
  }
}
export const rooms = plans.map(assemble)

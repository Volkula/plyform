// Four sides in clockwise order, in the XZ plane. A shared edge is stored
// on exactly one of the two tiles. Its two mortises belong to that tile.
export const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export const size = 12,
  levels = 3
export const surfaces = {
  stone: 'Камень',
  wood: 'Настил',
  rune: 'Печать',
  pool: 'Вода',
  stairs: 'Лестница',
}
export const borders = { w: 'Стена', d: 'Дверь', a: 'Арка', b: 'Баррикада' }
export const keyOf = ({ x, z, l }) => [l, x, z].join('-')
export const location = ({ x, z, l }) => String.fromCharCode(65 + x) + (z + 1) + ' · ' + (l + 1)
export const makeBoard = () => ({
  tiles: [],
  cell: 30,
  rise: 48,
  magnets: true,
  block: 6,
  depth: 2,
  clearance: 0.15,
  universal: true,
})
export const tileAt = (b, x, z, l) => b.tiles.find((c) => c.x === x && c.z === z && c.l === l)
export const adjacent = (b, c, d, dl = 0) => tileAt(b, c.x + dirs[d][0], c.z + dirs[d][1], c.l + dl)
export const inGrid = (x, z, l) => x >= 0 && x < size && z >= 0 && z < size && l >= 0 && l < levels
export const stride = (p) => p.board.rise + 3 * p.t
export const countMagnets = (b) => (b.magnets ? 8 * b.tiles.length : 0)
export function putTile(b, x, z, l = 0, kind = 'stone', rot = 0) {
  if (!inGrid(x, z, l)) throw Error('Выход за границу поля')
  if (l && !tileAt(b, x, z, l - 1)) putTile(b, x, z, l - 1)
  let c = tileAt(b, x, z, l)
  if (!c) {
    c = { x, z, l, kind, rot, sides: ['', '', '', ''] }
    b.tiles.push(c)
  }
  c.kind = kind
  c.rot = rot
  if (kind === 'stairs') {
    if (l === levels - 1) throw Error('Лестница должна вести на следующий этаж')
    if (tileAt(b, x, z, l + 1)) throw Error('Освободите место над лестницей')
    const [dx, dz] = dirs[rot]
    const landing = adjacent(b, c, rot, 1) || putTile(b, x + dx, z + dz, l + 1)
    setEdge(b, landing, (rot + 2) % 4, '')
    for (const d of [rot, (rot + 2) % 4]) setEdge(b, c, d, '')
  }
  return c
}
export function setEdge(b, c, d, edge) {
  const other = adjacent(b, c, d)
  if (other) other.sides[(d + 2) % 4] = ''
  c.sides[d] = edge
}
export function exterior(b, l, edge = 'w') {
  for (const c of b.tiles)
    if (c.l === l)
      for (let d = 0; d < 4; d++) {
        if (
          !adjacent(b, c, d) &&
          !(c.kind === 'stairs' && c.rot % 2 === d % 2) &&
          adjacent(b, c, d, -1)?.kind !== 'stairs'
        )
          c.sides[d] = edge
      }
}
export function removeTile(b, x, z, l) {
  b.tiles = b.tiles.filter((c) => c.x !== x || c.z !== z || c.l < l)
  for (const c of b.tiles) if (c.kind === 'stairs' && !adjacent(b, c, c.rot, 1)) c.kind = 'stone'
}
export function boardError(b) {
  if (!b.tiles.length) return 'Добавьте хотя бы одну плитку'
  for (const c of b.tiles) {
    if (c.l && !tileAt(b, c.x, c.z, c.l - 1)) return location(c) + ' · нет основания'
    for (const [d, s] of c.sides.entries())
      if (s && adjacent(b, c, d)?.sides[(d + 2) % 4]) return 'Двойная стена · ' + location(c)
    if (c.kind !== 'stairs') continue
    const entry = adjacent(b, c, (c.rot + 2) % 4),
      landing = adjacent(b, c, c.rot, 1)
    if (tileAt(b, c.x, c.z, c.l + 1)) return location(c) + ' · оставьте проём над лестницей'
    if (
      !landing ||
      landing.sides[(c.rot + 2) % 4] ||
      c.sides[c.rot] ||
      c.sides[(c.rot + 2) % 4] ||
      entry?.sides[c.rot] ||
      adjacent(b, c, c.rot)?.sides[(c.rot + 2) % 4]
    )
      return location(c) + ' · освободите вход и выход лестницы'
  }
  return ''
}
export function validateBoard(b, t) {
  const ok = (v, a, z) => Number.isFinite(v) && v >= a && v <= z
  if (
    !b ||
    !Array.isArray(b.tiles) ||
    b.tiles.length > size * size * levels ||
    !ok(b.cell, 25, 40) ||
    !ok(b.rise, 38, 70) ||
    !ok(b.block, 4, 9) ||
    !ok(b.depth, 1, 4) ||
    !ok(b.clearance, 0, 0.5) ||
    typeof b.magnets !== 'boolean' ||
    typeof b.universal !== 'boolean'
  )
    throw Error('Проверьте параметры поля и магнитов')
  if (!ok(t, 2.7, 4.3)) throw Error('Для модулей поля выберите фанеру от 2,7 до 4,3 мм')
  for (const c of b.tiles) {
    if (
      !c ||
      ![c.x, c.z, c.l, c.rot].every(Number.isInteger) ||
      !inGrid(c.x, c.z, c.l) ||
      !ok(c.rot, 0, 3) ||
      typeof c.kind !== 'string' ||
      !Object.hasOwn(surfaces, c.kind) ||
      !Array.isArray(c.sides) ||
      c.sides.length !== 4 ||
      c.sides.some((s) => typeof s !== 'string' || (s !== '' && !Object.hasOwn(borders, s)))
    )
      throw Error('Некорректный модуль поля')
  }
  if (new Set(b.tiles.map(keyOf)).size !== b.tiles.length) throw Error('Наложение плиток')
  const error = boardError(b)
  if (error) throw Error(error)
}
// If an upper tile is present it rests on two opposite frames. Prefer
// existing walls, preserving free passages by filling missing supports with arches.
export function supportSides(b, c) {
  if (!tileAt(b, c.x, c.z, c.l + 1)) return []
  const score = (d) =>
    [d, d + 2].reduce((n, i) => n + (['w', 'd', 'a'].includes(c.sides[i]) ? 2 : c.sides[i] ? -3 : 0), 0)
  const axis = score(1) > score(0) ? 1 : 0
  return [axis, axis + 2]
}
export function segments(b, c) {
  const supports = supportSides(b, c)
  return c.sides.map((edge, i) => (supports.includes(i) && (!edge || edge === 'b') ? 'a' : edge))
}
export function connections(b) {
  let n = 0
  for (const c of b.tiles) for (const d of [1, 2]) if (adjacent(b, c, d)) n++
  return n
}

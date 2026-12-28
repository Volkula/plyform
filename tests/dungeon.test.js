import { unzipSync, strFromU8 } from 'three/addons/libs/fflate.module.js'
import { exportPack } from '../src/export-pack.js'
import { panel } from '../src/model.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  makeBoard,
  putTile,
  tileAt,
  removeTile,
  setEdge,
  adjacent,
  segments,
  connections,
  countMagnets,
  stride,
  validateBoard,
} from '../src/board.js'
import { preset, compute, area, layout } from '../src/model.js'
import { parseProject } from '../src/project.js'
import { rooms } from '../src/rooms.js'
import { example } from '../src/examples.js'
const approx = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b)
for (const t of [3, 4]) {
  test('magnetic interface, all four orientations and mortise fit · ' + t + ' mm', () => {
    for (const cell of [25, 25.4, 30, 38, 40]) {
      const board = { ...makeBoard(), cell }
      const c = putTile(board, 0, 0)
      c.sides = ['w', 'd', 'b', 'a']
      const p = { ...preset('dungeon'), t, board }
      const parts = compute(p),
        top = parts.find((q) => q.id.endsWith('floor')),
        core = parts.find((q) => q.magnetFrame)
      assert.equal(core.cuts.length, 8)
      assert.equal(core.paths.length, 1)
      assert.ok(area(core.paths[0]) > 0)
      approx(
        area(core.paths[0]),
        (2 * cell) ** 2 - 8 * (board.block + board.clearance) * (board.depth + board.clearance / 2),
      )
      for (const [i, s] of c.sides.entries()) {
        const wall = parts.find((q) => q.id.endsWith('edge' + i))
        const pts = wall.outline[0]
          .filter((pt) => pt[1] === 0)
          .map((pt) => pt[0] + wall.pos[i % 2 ? 2 : 0])
        assert.equal(pts.length, 4)
        for (let j = 0; j < 4; j += 2) {
          const v = (pts[j] + pts[j + 1]) / 2,
            across = wall.pos[i % 2 ? 0 : 2] + t / 2
          assert.ok(
            top.cuts.some(
              (h) =>
                Math.abs((i % 2 ? h.y : h.x) - v) < 0.001 &&
                Math.abs((i % 2 ? h.x : h.y) - across) < 0.001 &&
                Math.abs((i % 2 ? h.w : h.h) - t - p.fit) < 0.001,
            ),
          )
        }
      }
      assert.equal(parts.flatMap((q) => q.warnings).length, 0)
      board.magnets = false
      assert.equal(compute(p).find((q) => q.magnetFrame).cuts.length, 0)
    }
  })
  test('stairs, automatic support and landing height · ' + t + ' mm', () => {
    for (let d = 0; d < 4; d++) {
      const board = makeBoard(),
        c = putTile(board, 4, 5, 0, 'stairs', d),
        p = { ...preset('dungeon'), board, t }
      const landing = adjacent(board, c, d, 1)
      assert.ok(landing)
      assert.equal(segments(board, adjacent(board, c, d)).filter(Boolean).length, 2)
      const parts = compute(p)
      const top = parts.find((q) => q.id.endsWith('step5')),
        floor = parts.find((q) => q.level === 1 && q.id.endsWith('floor'))
      approx(top.pos[1] + t, stride(p) + 3 * t)
      approx(top.pos[1], floor.pos[1])
      assert.equal(parts.find((q) => q.level === 1 && q.id.endsWith('base')).cuts.length, 4)
      assert.equal(parts.filter((q) => q.id.includes('step')).length, 6)
      setEdge(board, landing, (d + 2) % 4, 'w')
      assert.throws(() => validateBoard(board, t))
      removeTile(board, landing.x, landing.z, 1)
      validateBoard(board, t)
      assert.equal(c.kind, 'stone')
    }
  })
}
test('shared boundaries and validation', () => {
  const b = makeBoard(),
    a = putTile(b, 1, 2),
    c = putTile(b, 2, 2)
  setEdge(b, a, 1, 'w')
  setEdge(b, c, 3, 'd')
  assert.equal(a.sides[1], '')
  assert.equal(connections(b), 1)
  assert.equal(countMagnets(b), 16)
  assert.throws(() => validateBoard({ ...b, tiles: [a, a] }, 3))
  assert.throws(() => validateBoard({ ...b, depth: 500 }, 3))
  assert.throws(() => validateBoard({ ...b, tiles: [{ ...c, kind: 'oops' }] }, 3))
  assert.equal(tileAt(b, 2, 2, 0), c)
})
test('all scenario landing slots and edge plates survive JSON and sheet layouts', () => {
  assert.ok(rooms.length >= 24)
  for (const room of rooms) {
    const p = parseProject(JSON.stringify(example(room.id, 4)))
    const parts = compute(p)
    assert.equal(new Set(parts.map((q) => q.id)).size, parts.length)
    assert.equal(layout(parts, 600, 400).flat().length, parts.length)
  }
})
test('multi-sheet archive roundtrip with bill of materials', () => {
  const p = example('fortress'),
    sheets = layout(compute(p), 360, 250)
  assert.ok(sheets.length > 1)
  const archive = unzipSync(exportPack(p, sheets))
  assert.equal(Object.keys(archive).length, 2 + 2 * sheets.length)
  assert.deepEqual(parseProject(strFromU8(archive['project.json'])), p)
  assert.match(strFromU8(archive['parts.txt']), /144 магнитов/)
  assert.match(strFromU8(archive['sheet-001.svg']), /ENGRAVE/)
})
test('matching magnetic pockets move with the reference part and reject voids', () => {
  const p = preset('blank')
  p.extra = [
    panel('lid', 'Крышка', 1, [0, 4, 6], 70, 60),
    panel('base', 'Основание', 1, [0, 0, 0], 80, 80),
  ]
  p.magnetPairs = [{ part: 'lid', base: 'base', x: 14, y: 20, diameter: 6, gap: 0.12 }]
  const [a, b] = compute(parseProject(JSON.stringify(p)))
  assert.equal(a.cuts[0].w, 6.12)
  assert.equal(b.cuts[0].y, 26)
  p.extra[0].pos[0] = 12
  assert.equal(compute(p)[1].cuts[0].x, 26)
  p.magnetPairs[0].x = 1
  assert.throws(() => compute(p), /Магнит вне/)
})
for (const t of [3, 4])
  test('linked door, stair, wall and magnet dimensions · ' + t, () => {
    const board = {
      ...makeBoard(),
      steps: 8,
      flight: 28,
      tongue: 5,
      pier: 9,
      sideGap: 0.8,
      topGap: 1,
      bevel: 2,
      lintel: 10,
      magInset: 25,
      planks: 8,
      knob: 0,
    }
    putTile(board, 0, 0).sides[0] = 'd'
    putTile(board, 2, 2, 0, 'stairs', 1)
    const p = { ...preset('dungeon'), t, board }
    const parts = compute(parseProject(JSON.stringify(p)))
    const q = parts.find((q) => q.gate)
    approx(q.h, board.rise - 11 + t)
    approx(q.w, board.cell * 2 - 2 * (3 + t + 0.35 + 9 + 0.8))
    approx(q.outline[0][3][0] - q.outline[0][2][0], 5)
    const top = parts.find((q) => q.id.endsWith('floor'))
    approx(top.cuts[0].w, 5 + p.fit)
    approx(parts.find((q) => q.magnetFrame).cuts[0].x, board.cell * 0.5)
    assert.equal(parts.filter((q) => q.id.includes('step')).length, 8)
    assert.throws(() => validateBoard({ ...board, steps: 5.2 }, t))
  })

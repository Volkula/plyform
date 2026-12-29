import test from 'node:test'
import assert from 'node:assert/strict'
import { makeBoard, putTile } from '../src/board.js'
import { compute, preset } from '../src/model.js'
import { example } from '../src/examples.js'
import { parseProject } from '../src/project.js'
import { lightSteps } from '../src/assembly-notes.js'

for (const t of [3, 4]) {
  test('barricades never shorten a wall, door frame or arch at either end · ' + t, () => {
    for (const type of ['w', 'a', 'd'])
      for (let d = 0; d < 4; d++) {
        const board = makeBoard(),
          tile = putTile(board, 0, 0)
        const p = { ...preset('dungeon'), board, t, light: true, autoPins: false }
        tile.sides[d] = type
        const edge = (parts, i) => parts.find((q) => q.id.endsWith('edge' + i))
        const solo = edge(compute(p), d)
        for (const other of [(d + 1) % 4, (d + 3) % 4]) {
          tile.sides[other] = 'b'
          const parts = compute(p)
          const high = edge(parts, d),
            low = edge(parts, other)
          assert.deepEqual(high.pos, solo.pos)
          assert.deepEqual(high.flatTool, solo.flatTool)
          assert.deepEqual(high.engrave, solo.engrave)
          const n = high.axis
          const gap = Math.max(high.pos[n] - low.end[n], low.pos[n] - high.end[n])
          assert.ok(gap >= 0 && gap < 0.4)
          assert.equal(parts.flatMap((q) => q.warnings).length, 0)
        }
      }
  })
  test('two adjacent modules retain the wall seam above a low return · ' + t, () => {
    const board = makeBoard()
    const a = putTile(board, 0, 0),
      b = putTile(board, 0, 1)
    a.sides[1] = b.sides[1] = 'w'
    a.sides[2] = 'b'
    const parts = compute({ ...preset('dungeon'), t, board })
    const [wall, next] = parts.filter((q) => q.id.endsWith('edge1'))
    assert.ok(Math.abs(next.pos[2] - wall.end[2] - 0.2) < 0.001)
  })
  for (const light of [false, true]) {
    test('template pins and construction mode are independent · ' + t + ' light=' + light, () => {
      for (const [id, kind] of [
        ['vaultstairs', 'dungeon'],
        ['spire', 'tower'],
        ['ribbon', 'fold'],
      ]) {
        const p = { ...example(id, t), light }
        assert.equal(p.autoPins, false)
        const off = compute(p)
        const on = parseProject(JSON.stringify({ ...p, autoPins: true }))
        const parts = compute(on)
        const holes = (a) => a.flatMap((q) => q.cuts.filter((c) => c.kind === 'circle'))
        assert.equal(holes(off).length, 0)
        assert.ok(holes(parts).length > 0)
        assert.deepEqual(
          parts.map((q) => [q.id, q.pos, q.outline]),
          off.map((q) => [q.id, q.pos, q.outline]),
        )
        assert.doesNotMatch((lightSteps(p, kind) || []).join(' '), /штифт/i)
        assert.match(lightSteps(on, kind).join(' '), /штифт/i)
        delete p.autoPins
        assert.equal(parseProject(JSON.stringify(p)).autoPins, light)
        assert.throws(() => parseProject(JSON.stringify({ ...p, autoPins: 1 })))
      }
    })
  }
}

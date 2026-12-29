import test from 'node:test'
import assert from 'node:assert/strict'
import { example } from '../src/examples.js'
import { compute } from '../src/model.js'
import { world } from '../src/mesh.js'
import { team } from '../src/kits.js'
import { parseProject } from '../src/project.js'

for (const id of ['folio', 'ribbon'])
  test(id + ' folds without stretching the leaves or changing toolpaths', () => {
    const p = example(id, 4)
    const flat = compute({ ...p, opening: 0 }),
      parts = compute({ ...p, opening: 85 })
    assert.equal(parts.filter((q) => q.cuts.length > 10).length, id === 'folio' ? 1 : 2)
    assert.equal(parts.filter((q) => q.id.startsWith('hook')).length, p.count)
    assert.equal(
      compute({ ...p, light: false }).filter((q) => q.cuts.length).length,
      id === 'folio' ? 1 : 2,
    )
    assert.deepEqual(
      parts.map((q) => q.tool),
      flat.map((q) => q.tool),
    )
    const flags = parts.filter((q) => q.id.startsWith('piece'))
    assert.equal(flags.length, p.count)
    assert.ok(world(flags.at(-1), [0, 0, 0], 4)[2] > 100)
    for (const q of flags) {
      const a = world(q, [0, 0, 0], 4),
        b = world(q, [q.w, 0, 0], 4)
      assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[2] - a[2]) - q.w) < 1e-6)
    }
    assert.throws(() => parseProject(JSON.stringify({ ...p, band: -2 })))
  })
test('initiative rail pairs each name with a number, even after reordering', () => {
  const p = example('spire', 3)
  p.team = team(p).reverse()
  const parts = compute(p)
  for (const [i, m] of p.team.entries()) {
    const a = parts.find((q) => q.id === 'piece' + m.id),
      b = parts.find((q) => q.id === 'rank' + m.id)
    assert.equal(a.pos[1], b.pos[1])
    assert.equal(b.name, 'Место ' + (i + 1))
    assert.ok(a.h < 15)
  }
})
test('hour changes wheel pose without changing engravings', () => {
  const p = example('daywheel')
  const a = compute(p).at(-1),
    b = compute({ ...p, hour: 6 }).at(-1)
  assert.deepEqual(a.engrave, b.engrave)
  assert.equal(b.turn, Math.PI / 2)
  assert.deepEqual(a.tool, b.tool)
})
test('bard uses a lyre and preserves deliberately selected crests', () => {
  for (const id of ['spire', 'order', 'folio', 'ribbon'])
    assert.equal(team(example(id)).find((m) => m.name.toUpperCase() === 'БАРД').icon, 'lyre')
  const p = example('spire')
  p.team = team(p)
  p.team[3].icon = 'ghost'
  assert.equal(parseProject(JSON.stringify(p)).team[3].icon, 'lyre')
  p.team[3].manualIcon = true
  assert.equal(parseProject(JSON.stringify(p)).team[3].icon, 'ghost')
})

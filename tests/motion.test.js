import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, preset, panel, basis } from '../src/model.js'
import { world } from '../src/mesh.js'
import { parseProject } from '../src/project.js'
import { example } from '../src/examples.js'
import { dragAngle, edges, defaultSwing, hingeLine } from '../src/motion.js'
import { prepare } from '../src/render.js'

for (const axis of [0, 1, 2])
  test('four edge pivots in plane ' + axis + ' keep the pin fixed', () => {
    const p = preset('blank')
    p.extra = [panel('a', 'Лист', axis, [5, 4, 7], 90, 56)]
    for (const edge of edges) {
      const a = { ...defaultSwing(p.extra[0]), edge, pin: 3, angle: 90 }
      p.changes.a = { swing: a }
      const q = compute(parseProject(JSON.stringify(p)))[0]
      const h = hingeLine(q, p.t),
        [u, v, n] = basis[axis]
      const point = h.alongY ? [h.axis, 22, h.z] : [22, h.axis, h.z]
      assert.deepEqual(world(q, point, p.t), world({ ...q, swing: false }, point, p.t))
      point[h.alongY ? 0 : 1] += 10 * h.sign
      assert.ok(Math.abs(world(q, point, p.t)[n] - q.pos[n] - p.t - 10) < 1e-6)
      const rod = prepare([q], p)[1]
      assert.equal(rod.q.axis, h.alongY ? v : u)
    }
  })
test('opening a lid or door does not alter flat cuts', () => {
  for (const p of [preset('box'), example('fortress')]) {
    const parts = compute(p),
      q = parts.find((o) => o.swing)
    assert.ok(q)
    const angle = dragAngle(q, 0, -500, p)
    assert.equal(angle, 120)
    p.changes[q.id] = { swing: { ...q.swing, angle } }
    const b = compute(p)
    assert.deepEqual(
      b.map((o) => o.tool),
      parts.map((o) => o.tool),
    )
    p.changes[q.id].swing.high = 25
    assert.throws(() => parseProject(JSON.stringify(p)))
  }
})
test('overlay mode removes lid teeth and accounts for overhang and headroom', () => {
  for (const t of [3, 4]) {
    const p = { ...preset('box'), t, overlay: true, overhang: 4, lidGap: 0.5 }
    const q = compute(parseProject(JSON.stringify(p))).find((q) => q.id === 'top')
    assert.equal(q.notches.length, 0)
    assert.deepEqual(q.pos, [-4, p.h + 0.5, 0])
    assert.deepEqual([q.w, q.h], [p.w + 8, p.d + 4])
    assert.equal(q.swing.edge, 'top')
  }
})

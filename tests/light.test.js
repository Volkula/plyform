import test from 'node:test'
import assert from 'node:assert/strict'
import { area, compute } from '../src/model.js'
import { example } from '../src/examples.js'
const material = (parts) => parts.flatMap((q) => q.paths).reduce((s, g) => s + area(g), 0)
for (const t of [3, 4]) {
  test('stepped uprights align with the three slotted panels · ' + t, () => {
    for (const id of ['blade', 'pocket', 'honey', 'barrel']) {
      const p = example(id, t),
        parts = compute(p)
      assert.ok(material(parts) < material(compute({ ...p, light: false })) * 0.75)
      for (const q of parts.filter((q) => q.id.startsWith('post'))) {
        const x = q.pos[0] + q.size[0] / 2,
          y = q.pos[2] + q.size[2] / 2
        for (const h of parts.filter((q) => q.axis === 1)) {
          const c = h.cuts.find(
            (c) => c.kind === 'rect' && Math.abs(c.x - x) < 0.001 && Math.abs(c.y - y) < 0.001,
          )
          assert.ok(c)
          assert.equal(c[q.axis === 2 ? 'h' : 'w'], t + (h.id === 'cover' ? 0.2 : p.fit))
        }
        assert.equal(q.h, p.depth + 2 * t)
      }
    }
  })
  test('tower dowels pass through all three leaves and the base receives one tenon · ' + t, () => {
    const p = example('spire', t)
    const q = compute({ ...p, pinD: 2.5 })
    assert.equal(q[0].cuts[0].h, t * 3 + p.fit)
    for (const leaf of q.slice(1, 4)) {
      assert.deepEqual(leaf.cuts, q[1].cuts)
      assert.equal(leaf.cuts[0].w, 2.5)
      assert.equal(leaf.pos[1], 0)
    }
  })
}

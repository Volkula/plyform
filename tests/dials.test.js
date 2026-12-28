import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, preset, round } from '../src/model.js'
import { parseProject } from '../src/project.js'
import { placements, collision, shells } from '../src/sculpt.js'
import { counterSize, readings } from '../src/counter.js'
import { world } from '../src/mesh.js'
import { lettering } from '../src/lettering.js'
test('dial layouts, mechanical cutouts and rear access', () => {
  for (const shell of Object.keys(shells))
    for (const arrangement of ['grid', 'arc', 'ring']) {
      const p = { ...preset('counter'), digits: 5, diameter: 44, shell, arrangement, bands: 3 }
      assert.equal(collision(placements(p)), '')
      const [face, ...rest] = compute(parseProject(JSON.stringify(p)))
      const rear = rest.pop()
      assert.equal(rear.cnt, p.digits * 2)
      assert.equal(face.cnt, p.digits * 2)
      assert.deepEqual(face.outline, rear.outline)
      assert.deepEqual(face.warnings, [], shell)
      assert.deepEqual(rear.warnings, [], shell)
    }
})
test('custom windows align every displayed glyph and follow a diameter edit', () => {
  const p = {
    ...preset('counter'),
    digits: 3,
    scales: [10, 5, 8],
    arrangement: 'custom',
    shell: 'paw',
    placements: [
      [-50, -25, 0.1, 16],
      [10, 0, -1.14, 17.5],
      [36, -60, 2.73, 18.5],
    ],
  }
  for (const diameter of [44, 76])
    for (const value of [0, 57, 399]) {
      Object.assign(p, { diameter, value })
      const parts = compute(parseProject(JSON.stringify(p)))
      const { centers, windows, r, k } = counterSize(p)
      for (const [i, [x, y, w, h]] of windows.entries()) {
        const q = parts[i + 1]
        const [cx, cy] = centers[i]
        assert.equal(round(q.pos[0] + r), round(cx))
        assert.equal(round(q.pos[2] + r), round(cy))
        const n = readings(p)[i]
        const lines = lettering(String(n), x, y, 5.1 * k)
        for (const g of lines)
          for (const [u, v] of g) {
            assert.ok(Math.abs(u - x) < w / 2 && Math.abs(v - y) < h / 2)
            assert.ok(
              q.engrave.some((path) =>
                path.some((pt) => {
                  const [a, , b] = world(q, [...pt, 0], p.t)
                  return Math.hypot(a - u, b - v) < 0.001
                }),
              ),
            )
          }
      }
    }
  p.placements[1] = p.placements[0]
  assert.throws(() => parseProject(JSON.stringify(p)))
})

import { parseProject } from '../src/project.js'
import { rods } from '../src/axles.js'
import { panel } from '../src/model.js'
import { makeBoard, putTile, stride } from '../src/board.js'
import { preset, basis } from '../src/model.js'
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
    const q = compute({ ...p, autoPins: true, pinD: 2.5 })
    assert.equal(q[0].cuts[0].h, t * 3 + p.fit)
    for (const leaf of q.slice(1, 4)) {
      assert.deepEqual(leaf.cuts, q[1].cuts)
      assert.equal(leaf.cuts[0].w, 2.5)
      assert.equal(leaf.pos[1], 0)
    }
  })
}
for (const t of [3, 4])
  for (const magnets of [true, false]) {
    test('light stairs and flush pins · ' + t + ' mm · magnets ' + magnets, () => {
      for (let d = 0; d < 4; d++) {
        const b = makeBoard()
        b.magnets = magnets
        const tile = putTile(b, 4, 5, 0, 'stairs', d)
        const p = { ...preset('dungeon'), light: true, autoPins: true, board: b, t }
        const q = compute(p)
        const floors = q.filter((a) => a.id.endsWith('floor'))
        assert.equal(q.filter((a) => a.magnetFrame).length, magnets ? floors.length * 4 : 0)
        assert.equal(q.filter((a) => a.id.endsWith('base')).length, 1)
        assert.equal(floors[0].pos[1], magnets ? t : 0)
        assert.ok(material(q) < material(compute({ ...p, light: false })))
        for (const floor of floors) {
          const pins = floor.cuts.filter((c) => c.kind === 'circle')
          assert.equal(pins.length, magnets ? 8 : floor.level ? 4 : 0)
          for (const c of pins) {
            const through = q.filter(
              (a) =>
                a.module === floor.module &&
                a.cuts.some(
                  (h) =>
                    h.kind === 'circle' &&
                    Math.abs(h.x + a.pos[0] - floor.pos[0] - c.x) < 0.001 &&
                    Math.abs(h.y + a.pos[2] - floor.pos[2] - c.y) < 0.001,
                ),
            )
            assert.equal(through.length, (magnets ? 2 : 1) + floor.level)
          }
        }
        const steps = q.filter((a) => a.id.includes('step'))
        assert.equal(steps.at(-1).pos[1], stride(p) + (magnets ? t : 0))
        for (const step of steps) {
          assert.equal(step.cuts.length, 2)
          const sides = q.filter((a) => a.id.includes('stringer'))
          for (const [i, side] of sides.entries()) {
            const [u, v, n] = basis[side.axis]
            const c = step.cuts[i],
              pt = [c.x + step.pos[0], step.pos[1] + t, c.y + step.pos[2]]
            assert.ok(Math.abs(pt[n] - side.pos[n] - t / 2) < 0.001)
            const tops = side.outline[0].filter(([a, b]) => Math.abs(side.pos[v] + b - pt[v]) < 0.001)
            assert.equal(tops.length, 2)
            assert.ok(Math.abs((tops[0][0] + tops[1][0]) / 2 + side.pos[u] - pt[u]) < 0.001)
            assert.ok(
              Math.abs(Math.abs(tops[0][0] - tops[1][0]) + p.fit - (u === 0 ? c.w : c.h)) < 0.001,
            )
          }
        }
      }
    })
  }
for (const axis of [0, 1, 2])
  test('through dowel follows three offset panel layers · ' + axis, () => {
    const p = preset('blank'),
      [u, v, n] = basis[axis]
    p.extra = [0, 1, 2].map((i) => {
      const pos = [0, 0, 0]
      pos[u] = i * 2
      pos[v] = i
      pos[n] = i * p.t
      return panel('board' + i, 'Панель ' + i, axis, pos, 64, 52)
    })
    p.dowels = [{ part: 'board2', base: 'board0', x: 18, y: 19, diameter: 3, gap: -0.05 }]
    const parts = compute(parseProject(JSON.stringify(p)))
    for (const a of parts) {
      assert.equal(a.cuts[0].w, 2.95)
      assert.equal(a.cuts[0].x + a.pos[u], 22)
      assert.equal(a.cuts[0].y + a.pos[v], 21)
    }
    assert.equal(rods(parts, p, basis)[0].length, 3 * p.t)
    p.extra[1].cuts = [{ kind: 'rect', x: 20, y: 20, w: 10, h: 10 }]
    assert.throws(() => compute(p), /Штифт/)
    p.extra[1].cuts = []
    p.dowels[0].x = 63
    assert.throws(() => compute(p), /Штифт/)
  })

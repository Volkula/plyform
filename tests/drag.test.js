import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, preset, panel } from '../src/model.js'
import { place, dragDelta } from '../src/drag.js'

test('orthographic projection maps a pointer back onto the work surface', () => {
  for (const a of [-2, 0, 0.5, 1.55])
    for (const el of [0, 0.6, 1.5, -0.4]) {
      const ca = Math.cos(a),
        sa = Math.sin(a),
        ce = Math.cos(el),
        se = Math.sin(el)
      const camera = {
        scale: 3,
        right: [ca, 0, -sa],
        down: [sa * se, -ce, ca * se],
        eye: [sa * ce, se, ca * ce],
      }
      const { motion } = dragDelta(camera, 35, -17)
      const project = (v) => 3 * motion.reduce((s, n, i) => s + n * v[i], 0)
      assert.ok(Math.abs(project(camera.right) - 35) < 1e-7)
      assert.ok(Math.abs(project(camera.down) + 17) < 1e-7)
      assert.deepEqual(dragDelta(camera, 50, -20, 1).axes, [1])
    }
})
for (const t of [3, 4])
  test('magnetic drop cuts a matching joint, moving away clears it, ' + t + ' mm', () => {
    const p = preset('blank')
    p.t = t
    p.extra.push(panel('side', 'Панель', 2, [220, 0, 0], 200, 80))
    const parts = compute(p)
    const move = { axes: [0, 2], motion: [-218, 0, 119] }
    const result = place(parts[1], parts, move, 2)
    assert.deepEqual(result.pos, [0, 0, 120 - t])
    assert.deepEqual(place(parts[1], parts, move, 2, false).pos, [2, 0, 119])
    p.changes.side = { pos: result.pos }
    for (const q of compute(p)) assert.ok(q.notches.length && q.links.length === 1)
    p.changes.side.pos = [0, 0, 145]
    for (const q of compute(p)) assert.equal(q.notches.length, 0)
    assert.deepEqual(place(parts[1], parts, { axes: [0, 2], motion: [-220, 0, 59] }, 2).pos, [
      0,
      0,
      (120 - t) / 2,
    ])
  })
test('do not magnetise onto a parallel panel already occupying a joint', () => {
  const p = preset('blank')
  p.extra.push(
    panel('occupied', 'A', 2, [0, 0, 116], 200, 80),
    panel('side', 'B', 2, [220, 0, 0], 200, 80),
  )
  const parts = compute(p)
  assert.equal(place(parts[2], parts, { axes: [0, 2], motion: [-218, 0, 119] }, 2).target, undefined)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { preset, panel, compute, basis } from '../src/model.js'
import { world } from '../src/mesh.js'
import { parseProject } from '../src/project.js'
import { prepare } from '../src/render.js'
for (const axis of [0, 1, 2])
  test('journal alignment, toolpaths and motion in plane ' + axis, () => {
    const p = preset('blank'),
      [u, v, n] = basis[axis]
    const pos = [0, 0, 0]
    pos[n] = 6
    pos[u] = 2
    p.extra = [panel('arm', 'Рычаг', axis, pos, 70, 50), panel('base', 'Опора', axis, [0, 0, 0], 80, 60)]
    p.axles = [{ part: 'arm', base: 'base', x: 20, y: 25, angle: 0, diameter: 4 }]
    const flat = compute(p)
    p.axles[0].angle = 90
    const parts = compute(parseProject(JSON.stringify(p)))
    assert.deepEqual(
      parts.map((q) => q.tool),
      flat.map((q) => q.tool),
    )
    const [a, b] = parts
    assert.equal(a.cuts[0].w, 4.45)
    assert.equal(b.cuts[0].x, 22)
    const tip = world(a, [30, 25, 0], p.t)
    assert.equal(tip[u], 22)
    assert.equal(tip[v], 35)
    const rod = prepare(parts, p).at(-1)
    assert.ok(rod.q.metal && rod.tris.length)
    p.extra[1].cuts = [{ kind: 'circle', x: 22, y: 25, w: 8, h: 8 }]
    assert.throws(() => compute(p), /Ось вне/)
    p.axles[0].x = 0
    assert.throws(() => compute(p), /Ось вне/)
  })

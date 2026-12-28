import test from 'node:test'
import assert from 'node:assert/strict'
import { preset, compute, panelRisks } from '../src/model.js'
import { counterSize } from '../src/counter.js'
import { parseProject } from '../src/project.js'
import { clearance, validOutline, prepareOutline, arrangeInside } from '../src/housing.js'
import { placements } from '../src/sculpt.js'
const rectangle = prepareOutline([
  [0, 0],
  [150, 0],
  [150, 90],
  [0, 90],
  [0, 0],
])
const body = {
  ...preset('counter'),
  housing: rectangle,
  autoSize: true,
  arrangement: 'custom',
  placements: [
    [-50, 0, 0, 18],
    [20, 0, Math.PI, 17],
  ],
}
for (const t of [3, 4])
  test('individual diameters, coaxial rear access and window size ' + t + ' mm', () => {
    const p = { ...body, t }
    const g = counterSize(p)
    assert.deepEqual(g.issues, [])
    assert.deepEqual(
      g.factors.map((s) => s * 50),
      [47, 68.5],
    )
    assert.deepEqual(parseProject(JSON.stringify(p)), p)
    const [face, a, b, rear] = compute(p)
    assert.deepEqual(face.outline, rear.outline)
    for (const [i, q] of [a, b].entries()) {
      const [x, y] = g.centers[i]
      const [u, v] = g.windows[i]
      assert.equal(q.pos[0] + q.w / 2, x)
      assert.equal(q.pos[2] + q.h / 2, y)
      assert.equal(q.w, g.factors[i] * 50)
      assert.ok(Math.abs(Math.hypot(x - u, y - v) - g.factors[i] * p.placements[i][3]) < 1e-5)
      assert.ok(Math.abs(rear.cuts[i + 2].w - 21 * g.factors[i]) < 1e-5)
    }
    assert.deepEqual(face.warnings, [])
    assert.deepEqual(rear.warnings, [])
  })
test('concave housing, touching edges and insufficient room', () => {
  const outline = [
    [0, 0],
    [100, 0],
    [100, 100],
    [60, 100],
    [60, 50],
    [40, 50],
    [40, 100],
    [0, 100],
  ]
  assert.equal(clearance([50, 60], outline).distance, -10)
  assert.equal(clearance([50, 40], outline).distance, 10)
  assert.ok(validOutline(outline))
  assert.ok(
    !validOutline([
      [0, 0],
      [20, 20],
      [20, 0],
      [0, 25],
    ]),
  )
  for (const x of [-75, 13]) {
    const p = structuredClone(body)
    p.placements[0][0] = x
    const g = counterSize(p)
    assert.ok(g.bad.has(0) && g.contacts.length)
    assert.throws(() => parseProject(JSON.stringify(p)))
  }
})
test('nested fit 1–7 discs and highlight a thin neck on the housing', () => {
  for (let digits = 1; digits <= 7; digits++) {
    const p = { ...body, digits }
    p.placements = arrangeInside(rectangle, placements({ ...p, arrangement: 'line' }), 1)
    assert.deepEqual(counterSize(p).issues, [])
  }
  const p = {
    ...body,
    housing: prepareOutline([
      [0, 0],
      [70, 0],
      [70, 44],
      [80, 44],
      [80, 0],
      [150, 0],
      [150, 90],
      [80, 90],
      [80, 45],
      [70, 45],
      [70, 90],
      [0, 90],
    ]),
  }
  p.placements = arrangeInside(p.housing, p.placements, 1)
  assert.equal(counterSize(p).issues.length, 0)
  assert.ok(panelRisks(p).length)
})

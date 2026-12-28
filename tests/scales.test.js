import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, preset, layout } from '../src/model.js'
import { readings, weight } from '../src/counter.js'
import { parseProject } from '../src/project.js'
test('mixed scales wrap independently and engravings match visible angles', () => {
  for (let digits = 1; digits <= 7; digits++) {
    const scales = [6, 10, 6, 10, 3, 2, 8].slice(0, digits)
    const p = { ...preset('counter'), digits, scales, value: 0 }
    p.value = weight(p) - 1
    assert.deepEqual(
      readings(p),
      scales.map((n) => n - 1),
    )
    const parts = compute(parseProject(JSON.stringify(p)))
    assert.equal(parts.length, digits + 2)
    assert.ok(layout(parts, 600, 400).length)
    for (const q of parts) assert.deepEqual(q.warnings, [])
    scales.forEach((n, i) => assert.ok(Math.abs(parts[i + 1].turn + (2 * Math.PI * (n - 1)) / n) < 1e-8))
    for (const invalid of [[], [0], Array(digits).fill(11)])
      assert.throws(() => parseProject(JSON.stringify({ ...p, scales: invalid })))
  }
})

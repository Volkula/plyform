import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogue, example } from '../src/examples.js'
import { parseProject } from '../src/project.js'
import { compute, layout, area } from '../src/model.js'
import { svg, dxf } from '../src/io.js'
import { mesh } from '../src/mesh.js'
for (const t of [3, 4])
  test('entire project library · ' + t + ' mm', () => {
    assert.equal(catalogue.length, new Set(catalogue.map((k) => k.id)).size)
    assert.ok(catalogue.length >= 100)
    for (const k of catalogue) {
      const p = parseProject(JSON.stringify(example(k.id, t)))
      const parts = compute(p)
      assert.equal(t, p.t)
      assert.ok(parts.length > 0)
      for (const q of parts) {
        const name = k.id + ' / ' + q.id
        assert.deepEqual(q.warnings, [], name)
        assert.equal(q.tool.filter((g) => area(g) > 0).length, 1, name)
        assert.ok(mesh(q, t).length > 0, name)
        if (q.id.startsWith('foot') || q.id === 'rail') assert.equal(q.cuts[0].h, t + p.fit)
      }
      if (k.kind === 'vault') {
        assert.equal(parts.filter((q) => q.id.startsWith('layer')).length, 1)
        assert.ok(parts.filter((q) => q.id.startsWith('post')).length >= 3)
        assert.equal(compute({ ...p, light: false }).length, Math.ceil(p.depth / t) + 2)
      }
      const sheets = layout(parts, p.sheetW, p.sheetH)
      assert.equal(sheets.flat().length, parts.length)
      for (const s of sheets) {
        for (const f of [svg, dxf])
          assert.doesNotMatch(f(s, p.sheetW, p.sheetH), /NaN|Infinity|undefined/, k.id)
      }
    }
  })
test('custom kit sizes survive editing and trigger recalculation', () => {
  const p = example('order', 3)
  p.count = 8
  p.unit = 28
  p.t = 3.85
  p.fit = 0.2
  const [rail, ...tabs] = compute(p)
  assert.equal(rail.cnt, 8)
  assert.equal(rail.cuts[3].h, 4.05)
  assert.equal(tabs.length, 8)
  assert.ok(tabs.every((q) => q.outline[0].some((pt) => pt[1] === p.t)))
  assert.throws(() => parseProject(JSON.stringify({ ...p, kit: 'fake' })))
})

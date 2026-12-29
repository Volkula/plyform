import { JSDOM } from 'jsdom'
import test from 'node:test'
import assert from 'node:assert/strict'
import { bounds, layout, compute, preset } from '../src/model.js'
import { formats, compareSheets } from '../src/nesting.js'
import { svg, dxf, readVector } from '../src/io.js'
import { example } from '../src/examples.js'
import { parseProject } from '../src/project.js'
test('ninety degree rotation is shared by machining and engraving in both vector formats', async () => {
  globalThis.DOMParser = new JSDOM().window.DOMParser
  const p = preset('blank')
  Object.assign(p.extra[0], {
    w: 84,
    h: 165,
    art: [
      {
        lines: [
          [
            [0, 0],
            [10, 0],
          ],
        ],
        size: 10,
        x: 20,
        y: 30,
        angle: 0,
      },
    ],
  })
  const parts = compute(p),
    original = structuredClone(parts[0].flatTool)
  assert.throws(() => layout(parts, 210, 148, { sheetTurn: false }))
  const sheet = layout(parts, 210, 148)[0]
  const { q, x, y, rotation } = sheet[0]
  assert.equal(rotation, 90)
  assert.deepEqual(original, parts[0].flatTool)
  assert.deepEqual(
    q.engrave,
    parts[0].engrave.map((g) => g.map(([a, b]) => [-b, a])),
  )
  for (const [ext, save] of [
    ['svg', svg],
    ['dxf', dxf],
  ]) {
    const lines = await readVector(save(sheet, 210, 148), ext, true)
    assert.ok(
      lines.some(
        (g) =>
          g.length === 2 &&
          Math.abs(g[0][0] - g[1][0]) < 0.001 &&
          Math.abs(Math.abs(g[0][1] - g[1][1]) - 10) < 0.001,
      ),
      ext,
    )
  }
  assert.ok(x > 0 && y > 0)
})
test('A series layouts respect margins, spacing, IDs and the actual compensated paths', () => {
  const parts = compute(example('vaultstairs', 4))
  const settings = { sheetMargin: 5.5, sheetGap: 2.25 }
  for (const [w, h] of Object.values(formats)) {
    const sheets = layout(parts, w, h, settings)
    assert.deepEqual(
      sheets
        .flat()
        .map((a) => a.q.id)
        .sort(),
      parts.map((q) => q.id).sort(),
    )
    for (const sheet of sheets) {
      const boxes = sheet.map(({ q, x, y }) => {
        const b = bounds(q.flatTool)
        return { ...b, x: b.x + x, y: b.y + y }
      })
      boxes.forEach((a, i) => {
        assert.ok(a.x >= 5.499 && a.y >= 5.499 && a.x + a.w <= w - 5.499 && a.y + a.h <= h - 5.499)
        for (const b of boxes.slice(i + 1))
          assert.ok(
            a.x + a.w + 2.249 <= b.x ||
              b.x + b.w + 2.249 <= a.x ||
              a.y + a.h + 2.249 <= b.y ||
              b.y + b.h + 2.249 <= a.y,
          )
      })
    }
  }
  const choices = compareSheets(parts, settings, layout)
  assert.equal(choices.length, 4)
  assert.equal(choices[0].area, Math.min(...choices.map((c) => c.area)))
  assert.throws(() => parseProject(JSON.stringify({ ...preset(), sheetGap: -1 })))
})

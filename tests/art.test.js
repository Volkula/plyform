import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, preset, clipArt, rect, layout, artLines } from '../src/model.js'
import { svg, dxf, readVector } from '../src/io.js'
import { parseProject } from '../src/project.js'
test('discard repeated vertices after micrometre rounding before clipping', () => {
  const line = [
    [2, 7],
    [2, 4],
    [2.0000001, 4],
    [5, 1],
    [8, 4],
    [8, 7],
  ]
  assert.deepEqual(
    clipArt([line], [rect(0, 0, 10, 10)]),
    clipArt([line.filter((_, i) => i !== 2)], [rect(0, 0, 10, 10)]),
  )
})
test('trim open engraving at panel edge and hole', () => {
  const got = clipArt(
    [
      [
        [-10, 5],
        [20, 5],
      ],
    ],
    [rect(0, 0, 10, 10), rect(3, 3, 4, 4).reverse()],
  )
  assert.equal(got.length, 2)
  assert.deepEqual(
    got
      .flat()
      .map((pt) => pt[0])
      .sort((a, b) => a - b),
    [0, 3, 7, 10],
  )
})
test('rotated art and open DXF drawings roundtrip on a vertical panel', async () => {
  const p = preset('tray')
  const a = { text: 'Привет', size: 23, x: 80, y: 30, angle: 90 }
  p.changes.front = { art: [a] }
  const parts = compute(parseProject(JSON.stringify(p)))
  const q = parts.find((q) => q.id === 'front')
  assert.ok(q.engrave.length)
  assert.ok(artLines(a).every((g) => g.every(([x]) => Math.abs(x - 80) < 3)))
  const sheet = layout(parts, 600, 400)[0]
  assert.match(svg(sheet, 600, 400), /ENGRAVE/)
  const lines = await readVector(dxf(sheet, 600, 400), 'dxf', true)
  assert.ok(lines.length > q.engrave.length)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { counterSize } from '../src/counter.js'
import { preset, compute, layout } from '../src/model.js'
import { parseProject } from '../src/project.js'
import { svg, dxf } from '../src/io.js'
import { tracePixels } from '../src/pictures.js'
import { signs, aperture, adaptLabels } from '../src/glyphs.js'

test('mixed image and letter wheels round-trip and engrave on both vector exports', () => {
  const lines = tracePixels([0, 0, 0, 255, 0, 0, 0, 0], 2, 1)
  assert.equal(lines[0].length, 5)
  const p = {
    ...preset('counter'),
    scales: [10, 3],
    value: 0,
    glyphs: [{ labels: [...signs] }, { badge: lines, labels: ['Щ', 'YES', { lines }] }],
  }
  assert.deepEqual(parseProject(JSON.stringify(p)), p)
  const g = counterSize(p)
  assert.equal(g.windows.length, 2)
  assert.ok(g.windows[1][2] > g.windows[0][2])
  const parts = compute(p)
  for (const q of parts) assert.ok((q.engrave || []).every((line) => line.flat().every(Number.isFinite)))
  const sheet = layout(parts, 500, 500)[0]
  for (const exportFile of [svg, dxf]) assert.doesNotMatch(exportFile(sheet, 500, 500), /NaN|undefined/)
  p.scales[0] = 4
  adaptLabels(p)
  assert.equal(p.glyphs[0].labels.length, 4)
  p.glyphs[0].labels[0] = '🚀'
  assert.throws(() => parseProject(JSON.stringify(p)))
})
test('all opening corners stay inside their sector and rim', () => {
  for (let n = 2; n <= 10; n++)
    for (const d of [16, 17, 18.5]) {
      const [w, h] = aperture({ scales: [n] }, 0, d)
      assert.ok(Math.hypot(w, h) / 2 < Math.min(d * Math.sin(Math.PI / n), 24 - d))
    }
})

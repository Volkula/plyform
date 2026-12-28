import test from 'node:test'
import assert from 'node:assert/strict'
import { detailed, measureCut } from '../src/detail.js'
import { compute, preset } from '../src/model.js'
import { parseProject } from '../src/project.js'
test('editing window paths leaves the other bores, symbols and panels parametric', () => {
  const p = preset('counter')
  const before = compute(p),
    q = before.find((v) => v.id === 'face'),
    i = q.cuts.findIndex((c) => c.kind === 'path')
  p.changes.face = { fine: { holes: { [i]: { w: 10, h: 7 } }, inkY: 0.8, turn: 8 } }
  const next = compute(parseProject(JSON.stringify(p)))
  const a = next.find((v) => v.id === 'face')
  assert.deepEqual(a.cuts[0], q.cuts[0])
  assert.equal(measureCut(a.cuts[i]).w, 10)
  assert.equal(measureCut(a.cuts[i]).h, 7)
  assert.notDeepEqual(a.tool, q.tool)
  assert.deepEqual(next.find((v) => v.id === 'rear').tool, before.find((v) => v.id === 'rear').tool)
  p.changes.face.fine.holes[i].w = -5
  assert.throws(() => parseProject(JSON.stringify(p)))
})
test('disabled cuts, added holes and outline scale without mutating original', () => {
  const original = {
    w: 20,
    h: 10,
    outline: [
      [
        [0, 0],
        [20, 0],
        [20, 10],
      ],
    ],
    cuts: [{ auto: true, kind: 'rect', x: 10, y: 5, w: 4, h: 2 }],
  }
  const fine = {
    w: 40,
    holes: { 0: { disabled: true } },
    more: [{ kind: 'circle', x: 15, y: 2, w: 3, h: 3 }],
  }
  const a = detailed(original, fine)
  assert.equal(a.cuts.length, 1)
  assert.equal(a.cuts[0].kind, 'circle')
  assert.equal(a.outline[0][1][0], 40)
  assert.equal(original.outline[0][1][0], 20)
  assert.equal(detailed(original, { w: 40 }).cuts[0].w, 4)
  assert.equal(detailed(original, { w: 40, resize: true }).cuts[0].w, 8)
})

import { example } from '../src/examples.js'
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
test('tuned dial fit, grip and marks are saved for every disk', () => {
  const p = preset('counter')
  p.grip = true
  p.tune = { teeth: 55, discFit: 0.62, capFit: 0.22, markScale: 90, lineStart: 50, lineEnd: 50 }
  const parts = compute(parseProject(JSON.stringify(p)))
  for (const q of parts) {
    if (q.wheel !== undefined) assert.equal(q.outline[0].length, 220)
    assert.equal(q.cuts[0].w, p.axle + (q.wheel === undefined ? 0.22 : 0.62))
  }
  p.tune.teeth = 1e6
  assert.throws(() => parseProject(JSON.stringify(p)))
})
test('initiative slot heights, clearance and custom ranks are linked', () => {
  const p = example('spire', 4)
  const old = compute(p)
  p.tune = { slotHeight: 20, tagFit: 0.7, spacing: 6, rankWidth: 56, baseRadius: 70, ranks: 'А, Б, В' }
  const parts = compute(parseProject(JSON.stringify(p)))
  const ranks = parts.filter((q) => q.id.startsWith('rank'))
  assert.equal(ranks[0].h, 19.3)
  assert.equal(ranks[0].w, 56)
  assert.equal(ranks[0].pos[1] - ranks[1].pos[1], 26)
  assert.notDeepEqual(ranks[0].engrave, old.find((q) => q.id === ranks[0].id).engrave)
  assert.equal(parts.find((q) => q.id === 'plinth0').w, 140)
})
test('clock labels and sunrise can be changed without changing the wheel path', () => {
  const p = example('daywheel')
  const old = compute(p).at(-1)
  p.tune = { day: '★', night: '○', hoursText: 'А,Б,В', dayStart: 18 }
  const wheel = compute(parseProject(JSON.stringify(p))).at(-1)
  assert.deepEqual(old.tool, wheel.tool)
  assert.notDeepEqual(old.engrave, wheel.engrave)
})

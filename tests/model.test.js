import test from 'node:test'
import assert from 'node:assert/strict'
import { compute, preset, layout, area, gauge, snap, bounds } from '../src/model.js'
import { mesh, stl } from '../src/mesh.js'
import { dxf, svg, readVector } from '../src/io.js'

test('fitted dimensions clear the vertical toolbar at a 1280px viewport', async () => {
  const { createCanvas } = await import('@napi-rs/canvas')
  const { render, prepare, viewDefault } = await import('../src/render.js')
  const p = preset()
  const canvas = createCanvas(734, 623)
  const { labels } = render(canvas, prepare(compute(p), p), p, viewDefault(), null, 1, true, 61)
  assert.equal(labels.length, 3)
  assert.ok(labels.every(({ x }) => x - 20 > 61 && x + 20 < canvas.width))
})

for (const t of [3, 4])
  for (const type of ['tray', 'shelf', 'box', 'bend', 'hinge', 'blank'])
    test(type + ' ' + t + 'mm', () => {
      const p = { ...preset(type), t }
      const parts = compute(p)
      for (const q of parts) {
        assert.deepEqual(q.warnings, [])
        assert.ok(q.paths.reduce((s, g) => s + area(g), 0) > 0)
        assert.ok(mesh(q, t).length >= 12)
      }
      const sheets = layout(parts, p.sheetW, p.sheetH)
      assert.equal(sheets.flat().length, parts.length)
      const data = new DataView(stl(parts, t))
      assert.equal(data.byteLength, 84 + data.getUint32(80, true) * 50)
    })
test('adjacent panels have complementary cuts and no double volume', () => {
  const p = { ...preset('blank'), fit: 0 }
  p.extra.push(snap(compute(p)[0], 2, p.t, 'other'))
  const [a, b] = compute(p)
  assert.ok(a.notches.length && b.notches.length)
  const lost = [a, b].reduce((s, q) => s + q.w * q.h - q.paths.reduce((v, g) => v + area(g), 0), 0)
  assert.ok(Math.abs(lost - p.t * a.h) < 1e-6)
})
test('kerf on perimeter and hole, thin web location', () => {
  const p = preset('blank')
  p.extra[0].cuts = [{ kind: 'rect', x: 11, y: 20, w: 20, h: 10 }]
  const [q] = compute(p)
  assert.equal(bounds(q.tool).w, 200.15)
  assert.equal(bounds(q.tool.filter((g) => area(g) < 0)).w, 19.85)
  assert.ok(q.risks.length)
  assert.ok(bounds(q.risks).w <= 1.1)
})
test('DXF round trip, SVG in millimetres', async () => {
  const sheet = layout(compute(preset('tray')), 600, 400)[0]
  const groups = await readVector(dxf(sheet, 600, 400), 'dxf')
  assert.deepEqual(
    groups.map((g) => bounds(g).w).sort(),
    sheet.map(({ q }) => bounds(q.flatTool).w).sort(),
  )
  assert.match(svg(sheet, 600, 400), /width="600mm"/)
})
test('reject oversize, do not silently crop', () => {
  assert.throws(() => layout(compute(preset('blank')), 100, 100))
})

test('closed STL shells for aligned holes and bent slits', () => {
  for (const type of ['tray', 'shelf', 'bend', 'hinge', 'box']) {
    const p = preset(type)
    for (const q of compute(p)) {
      const edges = new Map()
      for (const { vertices: v } of mesh(q, p.t))
        for (let i = 0; i < 3; i++) {
          const key = [v[i], v[(i + 1) % 3]]
            .map((pt) => pt.map(Math.fround).join(','))
            .sort()
            .join('/')
          edges.set(key, (edges.get(key) || 0) + 1)
        }
      assert.equal([...edges.values()].filter((n) => n !== 2).length, 0, type + ' ' + q.name)
    }
  }
})
test('SVG round trip with transforms, millimetres and holes', async () => {
  const { JSDOM } = await import('jsdom')
  globalThis.DOMParser = new JSDOM().window.DOMParser
  const groups = await readVector(
    '<svg width="100mm" height="100mm" viewBox="0 0 200 200"><g transform="translate(30 30)"><rect width="100" height="60"/><circle cx="50" cy="30" r="10"/></g></svg>',
    'svg',
  )
  assert.equal(groups.length, 1)
  assert.equal(groups[0].length, 2)
  assert.equal(bounds(groups[0]).w, 50)
  const sheet = layout(compute(preset('tray')), 600, 400)[0]
  const result = await readVector(svg(sheet, 600, 400), 'svg')
  assert.deepEqual(
    result.map((g) => bounds(g).w).sort(),
    sheet.map(({ q }) => bounds(q.flatTool).w).sort(),
  )
})

test('snap tracks thickness and parent dimensions through save and reload', async () => {
  const { parseProject } = await import('../src/project.js')
  const p = preset('blank')
  p.extra.push(snap(compute(p)[0], 2, p.t, 'snap1'))
  p.t = 3
  p.changes.start = { w: 310, h: 145 }
  const [base, side] = compute(parseProject(JSON.stringify(p)))
  assert.equal(side.pos[0], 307)
  assert.equal(side.w, 145)
  assert.deepEqual(base.links, ['snap1'])
})
test('hinge motion preserves all toolpaths and coaxial bores', async () => {
  const { world } = await import('../src/mesh.js')
  const p = preset('hinge')
  const toolpaths = compute(p).map((q) => q.tool)
  for (const angle of [0, 30, 90, 170, 180]) {
    p.angle = angle
    const parts = compute(p)
    assert.deepEqual(
      parts.map((q) => q.tool),
      toolpaths,
    )
    for (const q of parts.slice(2)) {
      const [hole] = q.cuts
      const [, y, z] = world(q, [hole.x, hole.y, 0], p.t)
      assert.equal(y, 24)
      assert.equal(z, p.d + 13)
    }
  }
})

test('calibration comb has seven ordered slots and stays on one small sheet', () => {
  for (const t of [3, 4]) {
    const p = gauge(t, 0.15),
      parts = compute(p)
    assert.deepEqual(
      parts[0].cuts.slice(0, 7).map((c) => c.w),
      [-0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15].map((x) => x + t),
    )
    assert.equal(layout(parts, p.sheetW, p.sheetH).length, 1)
    assert.deepEqual(
      parts.flatMap((q) => q.warnings),
      [],
    )
  }
})
test('reject ambiguous project identifiers and open DXF paths', async () => {
  const { parseProject } = await import('../src/project.js')
  const p = preset('blank')
  p.extra.push(p.extra[0])
  assert.throws(() => parseProject(JSON.stringify(p)))
  await assert.rejects(
    readVector(
      '0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n0\n20\n0\n11\n9\n21\n4\n0\nENDSEC\n0\nEOF\n',
      'dxf',
    ),
  )
})

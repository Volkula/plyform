import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { counterSize, rotatePoint } from '../src/counter.js'
import { preset, compute, layout, bounds, round } from '../src/model.js'
import { world } from '../src/mesh.js'
import { dxf, svg, readVector } from '../src/io.js'
import { parseProject } from '../src/project.js'
import { lettering } from '../src/lettering.js'

for (const digits of [2, 3]) {
  test('coaxial rotors and face clearance, ' + digits + ' disks', () => {
    for (const t of [3, 4])
      for (const diameter of [44, 50, 76]) {
        const p = { ...preset('counter'), t, digits, diameter }
        const { centers, windows } = counterSize(p)
        const parts = compute(p),
          [cover] = parts,
          back = parts.at(-1)
        assert.equal(parts.length, digits + 2)
        assert.equal(cover.cnt, digits + windows.length)
        for (const q of parts) assert.deepEqual(q.warnings, [])
        for (let i = 0; i < digits; i++) {
          const wheel = parts[i + 1]
          assert.equal(wheel.cnt, 1)
          assert.equal(round(cover.pos[1] - wheel.end[1]), p.gap / 2)
          assert.equal(round(wheel.pos[1] - back.end[1]), p.gap / 2)
          if (i > 0) assert.equal(round(wheel.pos[0] - parts[i].end[0]), 1.6)
          for (const q of [cover, back, wheel]) {
            const c = q.cuts[q === wheel ? 0 : i]
            const [x, , z] = world(q, [c.x, c.y, 0], t)
            assert.deepEqual([x, z].map(round), centers[i].map(round))
          }
        }
      }
  })
  test(
    'each complete digit fits its aperture and cuts never depend on the display, ' + digits + ' disks',
    () => {
      const p = { ...preset('counter'), digits }
      const { windows, r, k, pair } = counterSize(p)
      let firstSVG
      for (let n = 0; n <= 9; n++) {
        p.value = Number(String(n).repeat(digits))
        const parts = compute(p)
        const output = svg(layout(parts, 600, 400)[0], 600, 400)
        firstSVG ??= output
        assert.equal(firstSVG, output)
        for (const q of parts.slice(1, -1)) {
          const [x, y, w, h] = windows[pair ? 0 : q.wheel]
          const expected = lettering(
            String(n),
            ...(pair ? [r + (q.wheel ? -1 : 1) * 19 * k, r] : [r, r - 19 * k]),
            5.9 * k,
          )
          for (const path of expected) {
            const rotated = path.map((pt) => rotatePoint(pt, r, r, (n * Math.PI * 2) / 10))
            assert.ok(
              q.engrave.some(
                (g) =>
                  g.length === path.length &&
                  g.every((pt, i) => Math.hypot(pt[0] - rotated[i][0], pt[1] - rotated[i][1]) < 1e-6),
              ),
            )
            for (const pt of rotated) {
              const [a, , b] = world(q, [...pt, p.t], p.t)
              assert.ok(Math.abs(a - x) < w / 2 - 0.5 && Math.abs(b - y) < h / 2 - 0.5)
            }
          }
        }
      }
    },
  )
}
test('cut and engraving layers survive export, import only closed cuts', async () => {
  globalThis.DOMParser = new JSDOM().window.DOMParser
  const p = preset('counter')
  const sheet = layout(compute(p), 600, 400)[0]
  for (const [ext, write] of [
    ['svg', svg],
    ['dxf', dxf],
  ]) {
    const data = write(sheet, 600, 400)
    assert.ok(data.indexOf('ENGRAVE') >= 0 && data.indexOf('ENGRAVE') < data.indexOf('CUT'))
    const items = await readVector(data, ext)
    assert.equal(items.length, 4)
    assert.deepEqual(
      items.map((g) => bounds(g).w).sort(),
      sheet.map(({ q }) => bounds(q.flatTool).w).sort(),
    )
  }
})
test('theme outlines, Russian and Latin stroke lettering remain finite', () => {
  const phrase = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  for (const line of lettering(phrase, 0, 0, 4))
    assert.ok(line.length > 1 && line.flat().every(Number.isFinite))
  for (const design of ['dragon', 'compass', 'crystals', 'plain']) {
    const p = { ...preset('counter'), design, caption: 'Очки жизни' }
    const parsed = parseProject(JSON.stringify(p))
    assert.equal(parsed.caption, p.caption)
    for (const q of compute(parsed))
      for (const path of q.engrave || [])
        for (const [x, y] of path) assert.ok(x > 0 && x < q.w && y > 0 && y < q.h)
  }
})

test('front and back plates share the shell and stay clear of the thumb rims', () => {
  for (const shell of ['round', 'facet', 'scroll'])
    for (const digits of [2, 3]) {
      const p = { ...preset('counter'), shell, digits }
      const items = compute(p)
      assert.deepEqual(items[0].outline, items.at(-1).outline)
      assert.equal(items.flatMap((q) => q.warnings).length, 0)
      for (const q of items.slice(1, -1))
        assert.ok(digits === 3 ? q.end[2] > items[0].h : q.pos[0] < 0 || q.end[0] > items[0].w)
    }
})

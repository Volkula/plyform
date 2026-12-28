import { writeFileSync } from 'node:fs'
import { compute, preset, layout, gauge } from '../src/model.js'
import { svg, dxf } from '../src/io.js'
import { stl } from '../src/mesh.js'
for (const t of [3, 4]) {
  for (const [kind, p] of [
    ['gauge', gauge(t, 0.15)],
    ['tray', { ...preset(), t }],
    ['counter', { ...preset('counter'), t, sheetW: 225, sheetH: 125 }],
  ]) {
    const parts = compute(p)
    if (parts.some((q) => q.warnings.length)) throw Error('Check ' + kind + ' ' + t)
    const { sheetW: w, sheetH: h } = p
    const sheets = layout(parts, w, h)
    if (sheets.length !== 1) throw Error('Example should fit on one sheet')
    const path = 'examples/' + kind + '-' + t + 'mm'
    writeFileSync(path + '.json', JSON.stringify(p, null, 2) + '\n')
    writeFileSync(path + '.svg', svg(sheets[0], w, h))
    writeFileSync(path + '.dxf', dxf(sheets[0], w, h))
    if (kind !== 'gauge') writeFileSync(path + '.stl', new Uint8Array(stl(parts, t)))
  }
}

import { createCanvas } from '@napi-rs/canvas'
import { prepare, render, viewDefault } from '../src/render.js'

const canvas = createCanvas(1100, 840)
const p = preset()
const result = render(canvas, prepare(compute(p), p), p, viewDefault(), null, 1.3)
const ctx = canvas.getContext('2d')
ctx.globalCompositeOperation = 'destination-over'
ctx.fillStyle = '#cdd2d8'
for (let y = 10; y < 840; y += 24) {
  for (let x = 10; x < 1100; x += 24) ctx.fillRect(x, y, 1.5, 1.5)
}
ctx.fillStyle = '#f3f5f6'
ctx.fillRect(0, 0, 1100, 840)
ctx.globalCompositeOperation = 'source-over'
ctx.textAlign = 'center'
ctx.font = '16px monospace'
for (const label of result.labels) {
  const x = label.x * 1.3,
    y = label.y * 1.3
  ctx.fillStyle = '#f3f5f6'
  ctx.fillRect(x - 22, y - 13, 44, 26)
  ctx.fillStyle = '#364452'
  ctx.fillText(String(label.value), x, y + 5)
}
writeFileSync('examples/preview.png', canvas.toBuffer('image/png'))

const counter = preset('counter')
const preview = createCanvas(920, 550)
render(
  preview,
  prepare(compute(counter), counter),
  counter,
  { ...viewDefault(), az: 0.08, el: 1.24, dimensions: false },
  null,
)
const bg = preview.getContext('2d')
bg.globalCompositeOperation = 'destination-over'
bg.fillStyle = '#f3f5f6'
bg.fillRect(0, 0, preview.width, preview.height)
writeFileSync('examples/counter.png', preview.toBuffer('image/png'))

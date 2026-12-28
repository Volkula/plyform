import { readVector } from './io.js'
export const formats = '.svg,.dxf,.png,.jpeg,.jpg,.webp'
export const pictureInput = `<input class="pictureInput" type="file" accept="${formats}" hidden>`
// Trace the boundaries of connected dark pixels. Opposite edges cancel.
// Retain inner contours and remove collinear vertices for laser engraving.
export function tracePixels(rgba, w, h) {
  const edges = new Map(),
    stride = w + 1
  const ink = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const j = i * 4
    ink[i] =
      rgba[j + 3] * (255 - (0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2])) > 255 * 100
        ? 1
        : 0
  }
  function edge(a, b) {
    if (!edges.has(a)) edges.set(a, [])
    edges.get(a).push(b)
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        q = y * stride + x
      if (!ink[i]) continue
      if (!y || !ink[i - w]) edge(q, q + 1)
      if (x === w - 1 || !ink[i + 1]) edge(q + 1, q + 1 + stride)
      if (y === h - 1 || !ink[i + w]) edge(q + stride + 1, q + stride)
      if (!x || !ink[i - 1]) edge(q + stride, q)
    }
  const result = []
  for (const [start, remaining] of edges)
    while (remaining.length) {
      let v = start,
        prev = 0
      const path = []
      do {
        const next = edges.get(v).pop()
        if (next - v !== prev) path.push([v % stride, Math.floor(v / stride)])
        prev = next - v
        v = next
      } while (v !== start)
      if (path.length >= 4) result.push([...path, path[0]])
    }
  return result
}
export async function picture(file) {
  if (file.size > 4e6) throw Error('Файл больше 4 МБ')
  const ext = file.name.toLowerCase().split('.').pop()
  let lines
  if (['svg', 'dxf'].includes(ext)) lines = await readVector(await file.text(), ext, true)
  else {
    if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) throw Error('Нужен SVG, DXF, PNG, JPEG или WebP')
    const image = await createImageBitmap(file)
    try {
      const scale = Math.min(1, 320 / Math.max(image.width, image.height)),
        c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(image.width * scale))
      c.height = Math.max(1, Math.round(image.height * scale))
      const ctx = c.getContext('2d')
      ctx.drawImage(image, 0, 0, c.width, c.height)
      lines = tracePixels(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height)
    } finally {
      image.close()
    }
  }
  if (!lines.length || !lines.some((g) => g.some(([x, y]) => x !== g[0][0] || y !== g[0][1])))
    throw Error('Не найдены линии. Используйте тёмный рисунок на светлом или прозрачном фоне.')
  if (lines.flat().length > 18000) throw Error('Слишком сложный рисунок. Упростите контуры.')
  return lines
}

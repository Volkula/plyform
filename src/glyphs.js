import { lettering, supportedText } from './lettering.js'
export const token = (p, i, j) => p.glyphs?.[i]?.labels?.[j] ?? String(j)
export const tokenName = (a) => (typeof a === 'string' ? a : '◇')
export const validLabel = (s) => typeof s === 'string' && s.length <= 6 && !!s.trim() && supportedText(s)
export const alphabet = 'АБВГДЕЖЗИК'
export const signs = '♥★♦▲■✚↑↓×○'
export const counts = (p) => p.scales ?? Array(p.digits).fill(10)
export function adaptLabels(p) {
  if (!p.glyphs) return
  p.glyphs = counts(p).map((n, i) => ({
    ...p.glyphs[i],
    labels: Array.from({ length: n }, (_, j) => token(p, i, j)),
  }))
}
export const customScale = (p, i) => p.glyphs?.[i]?.labels.some((s, j) => s !== String(j))
export const scaleName = (p, i) =>
  customScale(p, i) ? p.glyphs[i].labels.map(tokenName).join(' ') : '0–' + (counts(p)[i] - 1)
export function inkOf(s) {
  if (typeof s !== 'string') return s.lines
  if (s === '★' || s === '♥') {
    const n = s === '★' ? 10 : 64
    return [
      Array.from({ length: n + 1 }, (_, j) => {
        const a = (2 * Math.PI * j) / n,
          r = j % 2 ? 1.4 : 3
        return s === '★'
          ? [r * Math.sin(a), -r * Math.cos(a)]
          : [
              3 * Math.sin(a) ** 3,
              (-13 * Math.cos(a) + 5 * Math.cos(2 * a) + 2 * Math.cos(3 * a) + Math.cos(4 * a)) * 0.2,
            ]
      }),
    ]
  }
  return lettering(s, 0, 0, 6)
}
function extent(lines) {
  let x = Infinity,
    y = x,
    r = -x,
    b = -x
  for (const g of lines)
    for (const [u, v] of g) {
      x = Math.min(x, u)
      y = Math.min(y, v)
      r = Math.max(r, u)
      b = Math.max(b, v)
    }
  return { x, y, w: r - x, h: b - y }
}
export function fitLines(lines, x, y, w, h) {
  const box = extent(lines),
    s = Math.min(w / (box.w || 1e-8), h / (box.h || 1e-8))
  return lines.map((g) =>
    g.map(([u, v]) => [x + (u - box.x - box.w / 2) * s, y + (v - box.y - box.h / 2) * s]),
  )
}
// Work in a disc of radius 25. The window's half diagonal stays inside its
// sector, the unnotched rim and outside the inner engraving.
export function aperture(p, i, d) {
  const n = counts(p)[i]
  const sizes = Array.from({ length: n }, (_, j) => extent(inkOf(token(p, i, j))))
  const width = Math.max(3, ...sizes.map((b) => (b.w * 6) / Math.max(1e-6, b.h, b.w / 2.6)))
  const limit = 2 * Math.min(d * Math.sin(Math.PI / n) - 0.18, 23.75 - d, d - 10.5)
  const w = width + 2,
    h = 8,
    f = Math.min(limit / Math.hypot(w, h), n <= 5 ? 1.16 : 1)
  return [w * f, h * f]
}
export const glyphLines = (symbol, x, y, w, h) => fitLines(inkOf(symbol), x, y, w * 0.76, h * 0.74)

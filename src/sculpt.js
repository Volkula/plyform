import { fitDiscs } from './housing.js'
import { aperture } from './glyphs.js'
import C from 'clipper-lib'

// Normalised dial workspace. 50 units are one diameter, regardless of plywood thickness.
const tau = 2 * Math.PI
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const around = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)]
export const shells = {
  round: 'Скруглённый корпус',
  facet: 'Грани',
  scroll: 'Пергамент',
  bloom: 'Цветок лотоса',
  paw: 'Облако',
  cog: 'Часовой механизм',
  crown: 'Корона',
  bat: 'Крылья ночи',
  cat: 'Кошачий дух',
  citadel: 'Цитадель',
  shield: 'Рыцарский щит',
  scarab: 'Скарабей',
}
export const arrangements = {
  line: 'В линию',
  ring: 'По кругу',
  grid: 'В ряды',
  arc: 'Дугой',
  custom: 'Вручную',
}
export const classic = (p) =>
  !p.glyphs &&
  !p.autoSize &&
  (p.arrangement ?? 'line') === 'line' &&
  ['round', 'facet', 'scroll'].includes(p.shell)
export function placements(p) {
  const n = p.digits,
    style = p.arrangement || 'line'
  if (style === 'custom') return p.placements.map((point) => [...point])
  return seq(n, (i) => {
    const x = i - (n - 1) / 2,
      step = 54
    let a = -Math.PI / 2
    if (style === 'ring' && n > 1) {
      a += (tau * i) / n
      return [
        ...around(0, 0, step / (2 * Math.sin(Math.PI / n)), a),
        Math.atan2(-Math.sin(a), -Math.cos(a)),
        18,
      ]
    }
    if (style === 'arc' && n > 1) {
      const angle = Math.PI / Math.max(3, n - 1)
      a += angle * x
      return [
        ...around(0, 0, step / (2 * Math.sin(angle / 2)), a),
        Math.atan2(-Math.sin(a), -Math.cos(a)),
        18,
      ]
    }
    if (style === 'grid') {
      const rows = Math.min(n, p.bands || 2),
        row = Math.floor((i * rows) / n)
      const start = Math.ceil((row * n) / rows),
        end = Math.ceil(((row + 1) * n) / rows)
      return [(i - (start + end - 1) / 2) * step, (row - (rows - 1) / 2) * step, a, 18]
    }
    return [x * step, 0, a, 18]
  })
}
export function collision(slots) {
  for (let i = 0; i < slots.length; i++)
    for (let j = i + 1; j < slots.length; j++)
      if (Math.hypot(slots[i][0] - slots[j][0], slots[i][1] - slots[j][1]) < 51.5 - 1e-5)
        return 'Диски ' + (i + 1) + ' и ' + (j + 1) + ' слишком близко. Раздвиньте их.'
  return ''
}
const xs = (points) => points.map((pt) => pt[0]),
  ys = (points) => points.map((pt) => pt[1])
const box = (points) => [
  Math.min(...xs(points)),
  Math.min(...ys(points)),
  Math.max(...xs(points)),
  Math.max(...ys(points)),
]
function union(paths) {
  const c = new C.Clipper(),
    out = []
  for (const pts of paths) {
    const g = pts.map(([x, y]) => ({ X: Math.round(x * 1000), Y: Math.round(y * 1000) }))
    if (!C.Clipper.Orientation(g)) g.reverse()
    c.AddPath(g, C.PolyType.ptSubject, true)
  }
  c.Execute(C.ClipType.ctUnion, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
  return out
    .sort((a, b) => C.Clipper.Area(b) - C.Clipper.Area(a))[0]
    .map(({ X, Y }) => [X / 1000, Y / 1000])
}
// Cloud silhouette joins each lobe to the centroid, including non-convex free arrangements.
function cloud(slots) {
  const cx = xs(slots).reduce((a, b) => a + b) / slots.length,
    cy = ys(slots).reduce((a, b) => a + b) / slots.length
  const shapes = []
  for (const [x, y] of [[cx, cy], ...slots]) {
    const a = Math.atan2(y - cy, x - cx)
    shapes.push(seq(96, (i) => around(x, y, 32, (tau * i) / 96)))
    if (x !== cx || y !== cy)
      shapes.push([
        around(cx, cy, 19, a + Math.PI / 2),
        around(x, y, 19, a + Math.PI / 2),
        around(x, y, 19, a - Math.PI / 2),
        around(cx, cy, 19, a - Math.PI / 2),
      ])
  }
  return union(shapes)
}
export function rosette(x, y, rx, ry, n, shape) {
  const teeth = shape === 'cog'
  return seq(n * (teeth ? 4 : 18), (i) => {
    const phase = teeth ? (i % 4) / 4 : (i % 18) / 18
    const a = tau * (teeth ? (Math.floor(i / 4) + [0, 0.1, 0.52, 0.62][i % 4]) / n : i / (n * 18))
    const dr = teeth ? (phase === 0.25 || phase === 0.5 ? 1 : 0) : (1 - Math.cos(phase * tau)) / 2
    const l = shape === 'bloom' ? 0.16 : 0.105
    return [x + rx * (1 + l * dr) * Math.cos(a), y + ry * (1 + l * dr) * Math.sin(a)]
  })
}
function silhouette(style, slots) {
  const [l, t, r, b] = box(slots)
  const x = (l + r) / 2,
    y = (t + b) / 2
  const w = (r - l) / 2 + 30,
    h = (b - t) / 2 + 32
  if (style === 'paw') return cloud(slots)
  if (['bloom', 'cog', 'scarab'].includes(style)) {
    // The ellipse contains a 30-unit disc around every axis.
    const f = Math.max(
      ...slots.flatMap(([u, v]) =>
        seq(72, (i) => {
          const [a, b] = around(u, v, 32, (tau * i) / 72)
          return Math.hypot((a - x) / w, (b - y) / h)
        }),
      ),
    )
    const scale = Math.max(1, f)
    return rosette(
      x,
      y,
      w * scale,
      h * scale,
      style === 'bloom' ? Math.max(6, slots.length * 2) : style === 'scarab' ? 3 : 18,
      style,
    )
  }
  // Symmetric flourishes start outside the mechanical envelope.
  const top = {
    crown: [
      [0, -23],
      [3, -23],
      [w * 0.32, -3],
      [w * 0.64, -18],
      [w * 0.7, -18],
      [w * 0.79, 0],
      [w + 2, -12],
      [w + 5, -12],
      [w, 17],
    ],
    cat: [
      [0, 0],
      [w * 0.45, 0],
      [w - 5, -21],
      [w, -20],
      [w + 3, 9],
      [w, 18],
    ],
    citadel: [
      [0, -14],
      [w * 0.14, -14],
      [w * 0.14, -3],
      [w * 0.38, -3],
      [w * 0.38, 3],
      [w * 0.58, 3],
      [w * 0.58, -11],
      [w * 0.72, -11],
      [w * 0.72, -4],
      [w * 0.87, -4],
      [w * 0.87, -11],
      [w, -11],
      [w, 16],
    ],
    shield: [
      [0, -9],
      [w * 0.68, 1],
      [w + 3, 0],
      [w + 3, 16],
    ],
    bat: [
      [0, -7],
      [4, -7],
      [w * 0.4, 1],
      [w - 11, 0],
      [w + 2, -6],
      [w + 12, -7],
      [w + 26, 3],
      [w + 32, 19],
      [w + 32, 23],
      [w + 16, 20],
      [w + 21, 32],
      [w + 21, 36],
      [w + 8, 30],
      [w + 6, 42],
      [w + 2, 42],
      [w, 38],
    ],
    facet: [
      [0, 0],
      [w - 12, 0],
      [w, 12],
    ],
    scroll: seq(31, (i) => [(w * i) / 30, 2.5 * Math.sin((Math.PI * 2 * i) / 30) ** 2]),
    round: [[0, 0], ...seq(13, (i) => around(w - 18, 18, 18, ((i / 12 - 1) * Math.PI) / 2))],
  }[style]
  const bottom =
    style === 'shield'
      ? [
          [w, 2 * h - 24],
          [w - 10, 2 * h - 6],
          [w * 0.53, 2 * h + 8],
          [3, 2 * h + 20],
          [0, 2 * h + 20],
        ]
      : [
          [w, 2 * h - 15],
          ...seq(12, (i) => around(w - 15, 2 * h - 15, 15, (((i + 1) / 12) * Math.PI) / 2)),
          [0, 2 * h],
        ]
  const half = [...top, ...bottom]
  return [
    ...half,
    ...half
      .slice(1, -1)
      .reverse()
      .map(([a, b]) => [-a, b]),
  ].map(([a, b]) => [x + a, y - h + b])
}
export function shapedSize(p) {
  const slots = placements(p),
    k = p.diameter / 50,
    shape = p.housing ? p.housing.map(([x, y]) => [x / k, y / k]) : silhouette(p.shell, slots)
  const [x0, y0, x1, y1] = box(shape)
  const map = ([x, y]) => [(x - x0) * k, (y - y0) * k]
  const centers = slots.map(map)
  const fit = fitDiscs(centers, shape.map(map), p.diameter, p.autoSize, !!p.housing)
  const windows = slots.map(([x, y, a, d], i) => [
    ...map(around(x, y, (d * fit.factors[i]) / k, a)),
    ...(p.glyphs || p.autoSize ? aperture(p, i, d) : [7.5, 8]).map((v) => v * fit.factors[i]),
  ])
  const low = centers.reduce((a, b) => (a[1] > b[1] ? a : b))
  const title =
    p.shell === 'paw'
      ? [low[0], low[1] + 26 * k, 26 * k]
      : [((x1 - x0) * k) / 2, low[1] + 26 * k, Math.max(26, (x1 - x0 - 48) * 0.56) * k]
  return {
    w: (x1 - x0) * k,
    h: (y1 - y0) * k,
    r: 25 * k,
    k,
    centers,
    windows,
    ...fit,
    pair: false,
    slots,
    outline: shape.map(map),
    origin: [x0, y0],
    title,
  }
}

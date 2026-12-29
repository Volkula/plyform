import { fitLines, token, glyphLines, customScale } from './glyphs.js'
import { classic, shapedSize } from './sculpt.js'
import { lettering } from './lettering.js'

const tau = Math.PI * 2
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const poly = (n, f) => seq(n + 1, (i) => f(i / n))
const closed = (g) => [...g, g[0]]
const arc = (x, y, w, h, start = 0, end = tau) =>
  poly(40, (t) => {
    const a = start + (end - start) * t
    return [x + w * Math.cos(a), y + h * Math.sin(a)]
  })
const polar = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)]
export function rotatePoint([x, y], cx, cy, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]
}
export const counterDefaults = () => ({
  name: 'Счётчик HP',
  t: 3,
  cols: 0,
  rows: 0,
  handle: false,
  digits: 2,
  diameter: 50,
  axle: 3,
  gap: 0.5,
  value: 46,
  design: 'dragon',
  shell: 'round',
  caption: 'HP TRACKER',
  grip: true,
})
// Each wheel may have its own radix, e.g. [6,10,6,10] for a clock.
export const scales = (p) => p.scales ?? Array(p.digits).fill(10)
export const weight = (p, i = -1) =>
  scales(p)
    .slice(i + 1)
    .reduce((a, b) => a * b, 1)
export const readings = (p) => scales(p).map((n, i) => Math.floor(p.value / weight(p, i)) % n)
export function counterSize(p) {
  if (!classic(p)) return shapedSize(p)
  const r = p.diameter / 2,
    k = r / 25,
    pair = p.digits === 2
  const spacing = 2 * r + 1.6
  const cx = pair ? 20 * k : 29 * k,
    cy = pair ? 29 * k : 31 * k
  const w = 2 * cx + (p.digits - 1) * spacing,
    h = (pair ? 58 : 51) * k
  const centers = seq(p.digits, (i) => [cx + i * spacing, cy])
  const windows = pair
    ? [[w / 2, cy, 20 * k + 1.6, 9.4 * k]]
    : centers.map(([x, y]) => [x, y - 19 * k, 9 * k, 9.4 * k])
  return { w, h, r, k, centers, windows, pair }
}

function dragon() {
  const paths = []
  for (const sign of [-1, 1]) {
    for (const [width, height] of [
      [12, 6.5],
      [13.3, 8],
    ]) {
      paths.push(poly(36, (t) => [width * (2 * t - 1), sign * height * Math.sin(Math.PI * t)]))
    }
    paths.push(poly(20, (t) => [sign * 2.9 * Math.sin(t * Math.PI), -5.8 + t * 11.6]))
    paths.push(poly(20, (t) => [sign * 3.6 * Math.sin(t * Math.PI), -6.1 + t * 12.2]))
    for (let j = -6; j <= 6; j++) {
      const a = (j * Math.PI) / 15,
        b = 3.9 + (j % 2 === 0 ? 0 : 0.6)
      const end = 5.45 + Math.cos(a) * 1.5
      paths.push([
        [sign * b * Math.cos(a), b * Math.sin(a)],
        [sign * end * Math.cos(a + 0.04), end * Math.sin(a + 0.04)],
      ])
    }
    for (let row = 0; row < 2; row++) {
      for (let i = -2; i <= 2; i++) {
        const x = 5.2 * i + (row ? 1.3 : 0)
        paths.push(
          poly(14, (t) => [
            x + (t - 0.5) * 5.2,
            sign *
              (8.7 - 2.2 * ((x + (t - 0.5) * 5.2) / 12) ** 2 + row * 3.1 + 2.6 * Math.sin(t * Math.PI)),
          ]),
        )
      }
    }
  }
  paths.push(arc(0, 0, 7.8, 6.5))
  return paths
}
function crystals() {
  const paths = [
    [
      [0, -14],
      [0, -7],
    ],
    [
      [0, 13],
      [0, 5],
    ],
  ]
  for (const s of [-1, 1]) {
    paths.push([
      [0, 13],
      [s * 9, 8],
      [s * 13, -6],
      [s * 6, -3],
      [s * 5, -9],
      [0, -14],
    ])
    paths.push([
      [0, -7],
      [s * 5, -9],
      [s * 4, 7],
      [0, 13],
    ])
    paths.push([
      [s * 13, -6],
      [s * 8, -0.4],
      [s * 4, 7],
    ])
    paths.push([
      [0, 5],
      [s * 4, 7],
    ])
    paths.push([
      [s * 9, 8],
      [s * 8, -0.4],
      [s * 6, -3],
    ])
    for (let i = 0; i < 3; i++)
      paths.push([
        [s * (1 + i * 0.8), 11 - i * 0.9],
        [s * (1 + i * 0.8), 7.6 - i * 0.4],
      ])
    paths.push(
      closed([
        [s * 10, -13],
        [s * 11, -11],
        [s * 10, -9],
        [s * 9, -11],
      ]),
    )
  }
  return paths
}
function compass() {
  const paths = [arc(0, 0, 4.4, 4.4), arc(0, 0, 11, 11), arc(0, 0, 12, 12)]
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8,
      end = polar(0, 0, i % 2 ? 9 : 14, a)
    paths.push([polar(0, 0, 4.4, a - 0.39), end, polar(0, 0, 4.4, a + 0.39)])
    paths.push([polar(0, 0, 4.4, a), end])
  }
  for (let i = 0; i < 48; i++)
    if (i % 6) paths.push([polar(0, 0, 10, (tau * i) / 48), polar(0, 0, 11, (tau * i) / 48)])
  return paths
}
function shell(p, geo, rounded, gap = 0) {
  const { w, h, k } = geo
  const d = gap * k
  if (p.shell === 'facet') {
    const b = 10 * k + d * (Math.sqrt(2) - 1)
    return [
      [b, d],
      [w - b, d],
      [w - d, b],
      [w - d, h - b],
      [w - b, h - d],
      [b, h - d],
      [d, h - b],
      [d, b],
    ]
  }
  if (p.shell === 'scroll') {
    const edge = poly(60, (t) => [
      d + (w - 2 * d) * t,
      d + (1.8 * k * (1 - Math.cos(4 * Math.PI * t))) / 2,
    ])
    // Rounded end caps and two shallow arcs on each long edge.
    const mid = rounded(d, d, w - 2 * d, h - 2 * d, 7 * k - d)
    const n = mid.length / 4
    const top = edge.map(([x, y]) => [7 * k + ((x - d) * (w - 14 * k)) / (w - 2 * d), y]).slice(1, -1)
    const bottom = top.map(([x, y]) => [w - x, h - y])
    return [...mid.slice(0, n), ...bottom, ...mid.slice(n, n * 3), ...top, ...mid.slice(n * 3)]
  }
  return rounded(d, d, w - 2 * d, h - 2 * d, 13 * k - d)
}
export const motif = (id) => ({ dragon, crystals, compass })[id]()
function heraldry(p, g, rounded) {
  const { k, centers, windows, title } = g
  const lines = lettering(p.caption, title[0], title[1], 3.65 * k, title[2])
  for (const [i, [x, y]] of centers.entries()) {
    const k = g.factors[i]
    const [u, v, w, h] = windows[i]
    lines.push(closed(rounded(u - w / 2 - k, v - h / 2 - k, w + 2 * k, h + 2 * k, 2 * k)))
    if (p.glyphs?.[i]?.badge) {
      const a = g.slots[i][2]
      lines.push(
        ...fitLines(
          p.glyphs[i].badge,
          x - 10 * k * Math.cos(a),
          y - 10 * k * Math.sin(a),
          11 * k,
          11 * k,
        ),
      )
      continue
    }
    if (p.design === 'plain') continue
    for (const line of motif(p.design))
      lines.push(line.map(([a, b]) => [x + a * k * 0.69, y + b * k * 0.69]))
    const a = g.slots[i][2]
    for (const rad of [14, 22.7]) lines.push(arc(x, y, rad * k, rad * k, a + 0.46, a + tau - 0.46))
    for (let j = 1; j < 16; j++) {
      const angle = a + (j * tau) / 16
      if (j === 1 || j === 15) continue
      const r = (j % 2 ? 19 : 20.6) * k
      lines.push(
        closed([
          polar(x, y, 15.2 * k, angle),
          polar(x, y, 18 * k, angle - 0.11),
          polar(x, y, r, angle),
          polar(x, y, 18 * k, angle + 0.11),
        ]),
      )
      if (j % 2 === 0) lines.push(arc(...polar(x, y, 21.6 * k, angle), 0.45 * k, 0.45 * k))
    }
  }
  if (!p.housing && p.design !== 'plain') {
    const cx = g.w / 2,
      cy = g.h / 2
    const central = Math.min(...centers.map(([x, y]) => Math.hypot(x - cx, y - cy) / k)) - 26
    if (p.arrangement === 'ring' && central > 9) {
      const scale = Math.min(1.8, central / 17)
      for (const line of p.shell === 'cog' ? compass() : crystals())
        lines.push(line.map(([x, y]) => [cx + x * scale * k, cy + y * scale * k]))
      lines.push(arc(cx, cy, scale * 15 * k, scale * 15 * k))
    }
    if (p.shell === 'cat' || p.shell === 'crown') {
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const x = cx + s * (g.w / 2 - 10 * k)
          lines.push([
            [x - s * 7 * k, (19 + j * 1.8) * k],
            [x, (10 + j * 2) * k],
            [x + s * 2 * k, (20 + j * 1.8) * k],
          ])
        }
    }
    if (p.shell === 'bat')
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          lines.push(
            poly(24, (t) => [
              cx + s * (cx - (32 - 23 * t) * k),
              (17 + i * 5 + 6 * t * t - 8 * Math.sin(t * Math.PI)) * k,
            ]),
          )
    if (p.shell === 'shield')
      lines.push(
        ...compass().map((line) => line.map(([x, y]) => [cx + x * 0.46 * k, g.h + (y * 0.46 - 12) * k])),
      )
  }
  return lines
}
function decoration(p, geo, rounded) {
  if (geo.slots) return heraldry(p, geo, rounded)
  const { w, h, centers, windows, k, pair } = geo
  const paths = []
  if (p.design !== 'plain') {
    paths.push(closed(shell(p, geo, rounded, 1.65)), closed(shell(p, geo, rounded, 2.6)))
    const pattern = motif(p.design)
    for (const [cx, cy] of centers) {
      const scale = k * (pair ? 1 : 0.72)
      const mirror = cx > w / 2 ? -1 : 1
      for (const line of pattern)
        paths.push(line.map(([x, y]) => [cx + mirror * scale * x, cy + scale * y]))
    }
    if (pair) {
      const cx = w / 2
      for (const s of [-1, 1]) {
        paths.push(poly(32, (t) => [cx + s * (2 + 27 * t) * k, k * (19 - 10 * Math.sin(t * 2.4))]))
        paths.push(poly(24, (t) => [cx + s * (2 + 26 * t) * k, k * (20 - 9 * Math.sin(t * 2.4))]))
        paths.push(
          poly(40, (t) => {
            const a = 3 * t * Math.PI
            return [cx + s * k * (10 + (1 - t) * 5 * Math.cos(a)), k * (9 + (1 - t) * 4 * Math.sin(a))]
          }),
        )
      }
      paths.push(
        closed([
          [cx, 6 * k],
          [cx + 3 * k, 11 * k],
          [cx, 16 * k],
          [cx - 3 * k, 11 * k],
        ]),
      )
      paths.push([
        [cx, 7 * k],
        [cx, 15 * k],
      ])
    }
  }
  for (const [x, y, a, b] of windows)
    paths.push(closed(rounded(x - a / 2 - k, y - b / 2 - k, a + 2 * k, b + 2 * k, 3.5 * k)))
  const title = lettering(
    p.caption,
    w / 2,
    h - (pair ? 8.3 : 6.6) * k,
    (pair ? 4.2 : 3.2) * k,
    w - 28 * k,
  )
  paths.push(...title)
  return paths
}
export function counterParts(p, panel, rounded, platesOnly = false) {
  const geo = counterSize(p)
  const { w, h, k, centers, windows, pair } = geo
  const hole = ([x, y], d) => ({ kind: 'circle', x, y, w: d, h: d, auto: true })
  const bores = centers.map((pt) => hole(pt, p.axle + (p.tune?.capFit ?? 0.15)))
  const apertures = windows.map(([x, y, a, b]) => ({
    kind: 'path',
    auto: true,
    points: rounded(
      x - a / 2,
      y - b / 2,
      a,
      b,
      p.glyphs || p.autoSize ? Math.min(a, b) * 0.14 : 2.5 * k,
    ),
  }))
  const face = panel('face', 'Лицевая панель', 1, [0, 2 * p.t + p.gap, 0], w, h, {
    counter: true,
    outline: [geo.outline || shell(p, geo, rounded)],
    cuts: [...bores, ...apertures],
    engrave: platesOnly ? [] : decoration(p, geo, rounded),
    clipFace: !!p.housing || !!p.glyphs,
    framed: !!geo.slots && p.design !== 'plain',
  })
  const back = panel('rear', 'Задняя панель', 1, [0, 0, 0], w, h, {
    counter: true,
    outline: [geo.outline || shell(p, geo, rounded)],
    cuts: geo.slots
      ? [
          ...bores,
          ...centers.map(([x, y], i) => ({
            kind: 'slot',
            x,
            y: y + 14.5 * geo.factors[i],
            w: 21 * geo.factors[i],
            h: 11 * geo.factors[i],
            auto: true,
          })),
        ]
      : bores,
  })
  if (platesOnly) return [face, back]
  const disks = centers.map(([x, y], i) => {
    const k = geo.factors?.[i] ?? geo.k,
      r = 25 * k
    const index = p.digits - i - 1
    const value = readings(p)[i],
      base = scales(p)[i]
    const origin = geo.slots
      ? [r + windows[i][0] - x, r + windows[i][1] - y]
      : pair
        ? [r + (i ? -1 : 1) * 19 * k, r]
        : [r, r - 19 * k]
    const {
      teeth = 40,
      toothDepth = 0.95 * k,
      markScale = 100,
      lineStart = 51.2,
      lineEnd = 86.8,
    } = p.tune || {}
    const paths = [
      arc(r, r, 4.5 * k, 4.5 * k),
      arc(r, r, (p.autoSize || p.glyphs ? 10 : 11.6) * k, (p.autoSize || p.glyphs ? 10 : 11.6) * k),
    ]
    if (geo.slots) paths.push(...lettering(String(i + 1), r, r + 8 * k, 3.8 * k))
    for (let num = 0; num < base; num++) {
      const a = (tau * num) / base
      const lines =
        p.glyphs || p.autoSize
          ? glyphLines(token(p, i, num), ...origin, ...windows[i].slice(2))
          : lettering(String(num), ...origin, (geo.slots ? 5.1 : 5.9) * k)
      const direction = geo.slots ? geo.slots[i][2] : pair ? (i ? Math.PI : 0) : -Math.PI / 2
      if (markScale !== 100)
        for (const line of lines)
          for (const pt of line)
            for (let j = 0; j < 2; j++) pt[j] = origin[j] + ((pt[j] - origin[j]) * markScale) / 100
      if (lineStart !== lineEnd)
        lines.push([
          polar(r, r, (r * lineStart) / 100, direction + tau / (2 * base)),
          polar(r, r, (r * lineEnd) / 100, direction + tau / (2 * base)),
        ])
      for (const line of lines) paths.push(line.map((pt) => rotatePoint(pt, r, r, a)))
    }
    const samples = p.grip ? teeth * 4 : 160
    const rim = seq(samples, (j) =>
      polar(r, r, r - (p.grip && j % 4 === 2 ? toothDepth : 0), (tau * j) / samples),
    )
    return panel(
      'wheel' + i,
      customScale(p, i)
        ? 'Диск ' + (i + 1) + ' · ' + base + ' поз.'
        : scales(p).every((n) => n === 10) && index < 3
          ? ['Единицы', 'Десятки', 'Сотни'][index]
          : 'Диск ' + (i + 1) + ' · 0–' + (base - 1),
      1,
      [x - r, p.t + p.gap / 2, y - r],
      2 * r,
      2 * r,
      {
        counter: true,
        wheel: i,
        turn: (-value * tau) / base,
        outline: [rim],
        cuts: [hole([r, r], p.axle + (p.tune?.discFit ?? 0.45))],
        engrave: paths,
      },
    )
  })
  return [face, ...disks, back]
}

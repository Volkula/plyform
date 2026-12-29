import { tileRails } from './rails.js'
import { groundThickness } from './board.js'
import { keyOf, location, segments, supportSides, tileAt, stride, surfaces, borders } from './board.js'
import { lettering } from './lettering.js'

const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const loop = (g) => [...g, g[0]]
const rect = (x, y, w, h) => ({ kind: 'rect', x, y, w, h, auto: true })
const circle = (x, y, r) =>
  seq(33, (i) => [x + r * Math.sin((i * Math.PI) / 16), y + r * Math.cos((i * Math.PI) / 16)])
function ground(kind, s, { points = 8, runeSize = 31, waves = 7, amplitude = 1.1 }) {
  const c = s / 2,
    m = 3
  const lines = [
    [
      [c, m],
      [c, s - m],
    ],
    [
      [m, c],
      [s - m, c],
    ],
  ]
  if (kind === 'wood')
    for (const j of [1, 2, 3, 5, 6, 7]) {
      const x = (s * j) / 8
      lines.push(
        [
          [x, 2],
          [x, s - 2],
        ],
        [
          [x, c * (j % 2 ? 0.5 : 1.5)],
          [x + s / 8, c * (j % 2 ? 0.5 : 1.5)],
        ],
      )
    }
  if (kind === 'stone')
    for (const x of [c / 2, c * 1.5])
      for (const y of [c / 2, c * 1.5]) {
        lines.push(
          [
            [x - 4, y + 2],
            [x - 1, y],
            [x + 1, y + 1],
            [x + 4, y - 3],
          ],
          [
            [x - 1, y],
            [x - 2, y - 2],
          ],
        )
      }
  if (kind === 'rune') {
    s *= runeSize / 31
    lines.length = 0
    lines.push(
      circle(c, c, s * 0.27),
      circle(c, c, s * 0.31),
      loop(
        seq(points * 2, (i) => {
          const a = (i * Math.PI) / points,
            r = s * (i % 2 ? 0.115 : 0.245)
          return [c + r * Math.cos(a), c + r * Math.sin(a)]
        }),
      ),
      circle(c, c, s * 0.064),
    )
  }
  if (kind === 'pool')
    for (let j = 0; j < waves; j++)
      lines.push(
        seq(21, (i) => [
          s * (0.1 + i * 0.04),
          s * (0.2 + (0.7 * j) / waves) + amplitude * Math.cos(i * 1.3 + j),
        ]),
      )
  return lines
}
function masonry(w, h, t, { courses = 4, bricks = 3 }) {
  const paths = []
  for (let j = 0; j < courses; j++) {
    const y = t + (h * j) / courses
    if (j)
      paths.push([
        [0, y],
        [w, y],
      ])
    for (let i = 0; i < bricks; i++) {
      const x = (w * (i + (j % 2 ? 0.5 : 0))) / bricks
      if (x > 0)
        paths.push([
          [x, y],
          [x, y + h / courses],
        ])
    }
  }
  return paths
}
export function dungeonParts(p, panel) {
  const b = p.board,
    { t, fit } = p,
    s = 2 * b.cell,
    H = b.rise,
    L = stride(p)
  const parts = [],
    inset = 3 + t / 2,
    end = 3 + t + 0.35,
    w = s - 2 * end,
    {
      pier = 8,
      tongue = 6,
      lintel = 8,
      bevel = 4,
      sideGap = 0.4,
      topGap = 0.6,
      planks = 5,
      knob = 1.4,
      steps = 6,
      flight = 34,
      overhang = 3,
      magInset = 27,
      poleSize = 2.7,
    } = b,
    startTab = (pier - tongue) / 2,
    stopTab = startTab + tongue,
    half = tongue / 2
  const seats = [end + pier / 2, s - end - pier / 2]
  for (const c of b.tiles) {
    const X = c.x * s,
      Z = c.z * s,
      Y = c.l * L + groundThickness(p) - 3 * t,
      id = keyOf(c),
      name = location(c)
    const add = (key, title, axis, pos, width, height, opts = {}) => {
      parts.push(
        panel('map-' + id + '-' + key, name + ' · ' + title, axis, pos, width, height, {
          ...opts,
          kitPart: true,
          managed: true,
          mechanism: true,
          module: id,
          level: c.l,
        }),
      )
    }
    const pockets = [],
      polarity = [[], [], [], []],
      upper = [],
      bottom = []
    const below = tileAt(b, c.x, c.z, c.l - 1)
    const gets = below ? supportSides(b, below) : []
    const supports = supportSides(b, c)
    const edges = segments(b, c)
    for (let d = 0; d < 4; d++) {
      const horizontal = d % 2 === 0,
        near = d === 0 || d === 3
      const v = near ? inset : s - inset
      const cut = (at, width = tongue) =>
        horizontal ? rect(at, v, width + fit, t + fit) : rect(v, at, t + fit, width + fit)
      for (const at of seats) {
        if (b.universal || edges[d]) upper.push(cut(at))
        if (gets.includes(d)) bottom.push(cut(at))
      }
      if (b.universal || edges[d] === 'd') upper.push(cut(s / 2))
      if (b.magnets) {
        for (const [i, at] of [(s * magInset) / 100, (s * (100 - magInset)) / 100].entries()) {
          const a = b.depth + b.clearance / 2,
            width = b.block + b.clearance
          const pos = near ? a / 2 - 0.5 : s - a / 2 + 0.5
          pockets.push(horizontal ? rect(at, pos, width, a + 1) : rect(pos, at, a + 1, width))
          const r = near ? a + 3 : s - a - 3
          const north = (i === 0) === d < 2
          polarity[d].push(
            ...lettering(north ? 'N' : 'S', horizontal ? at : r, horizontal ? r : at, poleSize),
          )
        }
      }
      const edge = edges[d]
      if (!edge) continue
      const axis = horizontal ? 2 : 0,
        up = supports.includes(d)
      const origin = horizontal
        ? [X + end, Y + 2 * t, Z + v - t / 2]
        : [X + v - t / 2, Y + 2 * t, Z + end]
      const height = edge === 'b' ? (b.barrier ?? Math.min(19, H * 0.4)) : H
      const top = t + height,
        arch = edge === 'a' || edge === 'd'
      const clear = H - lintel,
        doorWidth = w - 2 * pier,
        chamfer = Math.min(bevel, (doorWidth - 2 * sideGap - 1) / 2)
      const notch = [
        [pier, t],
        [pier, t + clear - chamfer],
        [pier + chamfer, t + clear],
        [w - pier - chamfer, t + clear],
        [w - pier, t + clear - chamfer],
        [w - pier, t],
      ]
      const tabs = [
        [startTab, t],
        [startTab, 0],
        [stopTab, 0],
        [stopTab, t],
      ]
      const mirror = (g) =>
        g
          .slice()
          .reverse()
          .map(([x, y]) => [w - x, y])
      const lip = [[0, t], ...tabs, ...(arch ? notch : []), ...mirror(tabs), [w, t]]
      const outline = [
        ...lip,
        ...(up
          ? [[w, t], ...mirror(tabs).reverse(), ...tabs.slice().reverse(), [0, t]].map(([x, y]) => [
              x,
              top + t - y,
            ])
          : [
              [w, top],
              [0, top],
            ]),
      ]
      const h = top + (up ? t : 0)
      // Continue tall panels through the corner. A low barricade must
      // never remove the strip of wall above its own top. For equal
      // heights the X panel has priority, as on existing builds.
      function extension(neighbour) {
        if (!neighbour) return end - 0.1
        const full = edge !== 'b',
          otherFull = neighbour !== 'b'
        const through = full === otherFull ? horizontal : full
        return through ? end - 0.1 : 0
      }
      const left = extension(edges[horizontal ? 3 : 0])
      const right = extension(edges[horizontal ? 1 : 2])
      const span = w + left + right
      const start = origin.slice()
      start[horizontal ? 0 : 2] -= left
      const engrave = masonry(span, height, t, b).map((g) => g.map(([x, y]) => [x, h - y]))
      if (arch)
        engrave.push(
          notch.map(([x, y], j) => [
            x + left + (j < 3 ? -1.8 : 1.8),
            h - y - (j === 0 || j === 5 ? 0 : 1.8),
          ]),
        )
      add('edge' + d, borders[edge] + (up ? ' · опора' : ''), axis, start, span, h, {
        // Only move the four outer corners. A flush tenon can also
        // have x=0 or x=w, but must stay aligned with its floor slot.
        outline: [
          outline.map(([x, y], i) => [
            i === 0 || i === outline.length - 1
              ? 0
              : i === lip.length - 1 || i === lip.length
                ? span
                : x + left,
            y,
          ]),
        ],
        engrave,
      })
      if (edge === 'd') {
        const u = doorWidth - 2 * sideGap,
          m = u / 2,
          y = t + clear - topGap
        const leaf = [
          [0, t],
          [m - half, t],
          [m - half, 0],
          [m + half, 0],
          [m + half, t],
          [u, t],
          [u, y - chamfer],
          [u - chamfer, y],
          [chamfer, y],
          [0, y - chamfer],
        ]
        const pos = origin.slice()
        pos[horizontal ? 0 : 2] += pier + sideGap
        const marks = seq(planks - 1, (i) => [
          [(u * (i + 1)) / planks, 1],
          [(u * (i + 1)) / planks, y - t - 1],
        ])
        marks.push(
          ...(knob ? [circle(u - 4, (y - t) * 0.58, knob)] : []),
          ...[0.25, 0.74].map((f) =>
            loop([
              [1, y * f],
              [u * 0.44, y * f],
              [u * 0.44, y * f + 2],
              [1, y * f + 2],
            ]),
          ),
        )
        add('gate' + d, 'Съёмная дверь', axis, pos, u, y, {
          outline: [leaf],
          engrave: marks,
          gate: true,
        })
      }
    }
    if (c.kind === 'stairs') {
      const alongX = c.rot % 2 === 1,
        forward = c.rot === 1 || c.rot === 2
      const n = steps,
        rise = L / n,
        run = s / n,
        width = Math.min(flight, s - 2 * end - 1)
      const tab = Math.min(5, run - 4.6)
      if (
        p.light &&
        (tab < 2.5 ||
          rise < t + 2.05 ||
          overhang < 2.1 + fit / 2 ||
          width - 2 * (overhang + t) < 2.1 + fit)
      )
        throw Error(
          'Для шипов ступеней уменьшите число ступеней, увеличьте ширину марша или задайте свес от 2,5 мм.',
        )
      // The upper surface of the last tread meets the next floor exactly.
      for (const [i, across] of [
        s / 2 - width / 2 + overhang + t / 2,
        s / 2 + width / 2 - overhang - t / 2,
      ].entries()) {
        const loc = alongX ? [X, Y + 2 * t, Z + across - t / 2] : [X + across - t / 2, Y + 2 * t, Z]
        const side = [[0, t]]
        for (const a of [s * 0.33, s * 0.67]) {
          upper.push(
            alongX ? rect(a, across, tongue + fit, t + fit) : rect(across, a, t + fit, tongue + fit),
          )
          side.push([a - half, t], [a - half, 0], [a + half, 0], [a + half, t])
        }
        side.push([s, t])
        for (let j = n; j > 0; j--) {
          const m = run * (j - 0.5),
            h = rise * j
          side.push([run * j, h])
          if (p.light)
            side.push([m + tab / 2, h], [m + tab / 2, h + t], [m - tab / 2, h + t], [m - tab / 2, h])
          side.push([run * (j - 1), h])
        }
        add('stringer' + i, 'Косоур ' + (i + 1), alongX ? 2 : 0, loc, s, L + (p.light ? t : 0), {
          outline: [side.map(([x, y]) => [forward ? x : s - x, y])],
        })
      }
      for (let i = 0; i < n; i++) {
        const a = (forward ? i : n - i - 1) * run,
          v = (s - width) / 2
        add(
          'step' + i,
          'Ступень ' + (i + 1),
          1,
          [X + (alongX ? a : v), Y + 2 * t + (i + 1) * rise, Z + (alongX ? v : a)],
          alongX ? run : width,
          alongX ? width : run,
          p.light
            ? {
                cuts: [overhang + t / 2, width - overhang - t / 2].map((k) =>
                  alongX ? rect(run / 2, k, tab + fit, t + fit) : rect(k, run / 2, t + fit, tab + fit),
                ),
              }
            : {},
        )
      }
    }
    tileRails(p, add, X, Y, Z, s, upper, bottom, pockets, polarity, !!c.l)
    add('floor', surfaces[c.kind], 1, [X, Y + 2 * t, Z], s, s, {
      cuts: upper,
      engrave: c.kind === 'stairs' ? [] : ground(c.kind, s, b),
    })
  }
  return parts
}

import { symbolAt } from './tuning.js'
import { lettering } from './lettering.js'
import { fitLines } from './glyphs.js'
import { rotatePoint } from './counter.js'

const pi = Math.PI
const loop = (g) => [...g, g[0]]
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const polygon = (x, y, r, n = 80) =>
  seq(n, (i) => [x + r * Math.sin((i * 2 * pi) / n), y - r * Math.cos((i * 2 * pi) / n)])
const hole = (x, y, w, h = w, kind = 'rect') => ({ kind, x, y, w, h, auto: true })
const vertical = (paths, h) => paths.map((g) => g.map(([x, y]) => [x, h - y]))

export function tower(p, add, round, team, emblem) {
  const { t, count, fit, unit: u } = p,
    {
      slotHeight = 15,
      spacing = 4,
      tagFit = Math.max(0.35, fit),
      rankWidth = 46,
      tagHeight = 5.1,
      rankHeight = 7,
      crestSize = 9,
      baseRadius = 54,
      rays = 16,
      ranks,
    } = p.tune || {},
    pitch = slotHeight + spacing,
    base = 65,
    H = base + pitch * count,
    rad = baseRadius
  const style = p.kit
  const ring = (n, r, y) => {
    const outline = style === 'spire' ? polygon(r, r, r, 8) : polygon(r, r, r)
    const engrave = n
      ? []
      : seq(rays, (i) =>
          loop(
            [
              [r, 7],
              [r + 2, 13],
              [r, i % 2 ? 19 : 27],
              [r - 2, 13],
            ].map((pt) => rotatePoint(pt, r, r, (i * 2 * pi) / rays)),
          ),
        )
    add('plinth' + n, 'Ярус основания ' + (n + 1), 1, [-r, y, -r], r * 2, r * 2, {
      outline: [outline],
      engrave,
      cuts: n || p.light ? [hole(r, r, 26 + fit, t * 3 + fit)] : [],
    })
  }
  ring(0, rad, 0)
  if (!p.light) {
    ring(1, 32, t)
    ring(2, 24, 2 * t)
  }
  const floor = p.light ? 0 : t,
    tenon = p.light ? t : 2 * t
  const pins = () =>
    p.autoPins ? [17, H - 27].map((y) => hole(18, y, p.pinD ?? 3, p.pinD ?? 3, 'circle')) : []
  const half = [
    [13, 0],
    [13, tenon],
    [18, tenon],
    [18, 23],
    [16, 30],
  ]
  for (let i = count - 1; i >= 0; i--) {
    const y = H - 27 - i * pitch
    half.push(
      [16, y - slotHeight / 2],
      [4, y - slotHeight / 2],
      [4, y + slotHeight / 2],
      [16, y + slotHeight / 2],
    )
  }
  half.push([16, H - 14], [10, H - 14], [10, H - 8], [3, H])
  const both = (right) =>
    [
      ...right,
      ...right
        .slice()
        .reverse()
        .map(([x, y]) => [-x, y]),
    ].map(([x, y]) => [x + 18, y])
  add('heartwood', 'Гребёнка', 2, [-18, floor, -t / 2], 36, H, { outline: [both(half)], cuts: pins() })
  const edge = [
    [13, 0],
    [13, tenon],
    [18, tenon],
    [18, 21],
    [14, 29],
  ]
  const deco = [],
    flare = Math.min(9, (pitch - 1) / 2)
  for (let i = count - 1; i >= 0; i--) {
    const y = H - 27 - i * pitch
    if (style === 'spire') edge.push([13, y - flare], [17, y - 3], [17, y + 3], [13, y + flare])
    else if (style === 'oaktower')
      edge.push([13, y - flare], [17, y - 6], [18, y], [17, y + 6], [13, y + flare])
    else edge.push([14, y - flare], [14, y + flare])
    deco.push(
      loop([
        [18, H - y - 6],
        [23, H - y],
        [18, H - y + 6],
        [13, H - y],
      ]),
    )
  }
  edge.push([14, H - 14], [8, H - 12], [4, H - 5])
  const skin = both(edge)
  for (let j = 0; j < 2; j++)
    add('cheek' + j, 'Накладка стойки ' + (j + 1), 2, [-18, floor, j ? t / 2 : -1.5 * t], 36, H, {
      cuts: pins(),
      outline: [skin],
      engrave: j
        ? [
            ...deco,
            loop(vertical([skin], H)[0].map(([x, y]) => [18 + (x - 18) * 0.72, y * 0.96 + H * 0.02])),
          ]
        : [],
    })
  const members = team(p)
  for (let i = 0; i < count; i++) {
    const m = members[i],
      height = slotHeight - tagFit,
      y = floor + H - 27 - i * pitch - height / 2
    for (const side of [-1, 1]) {
      const w = side < 0 ? u : rankWidth
      const points =
        style === 'oaktower'
          ? [
              [0, 3],
              [4, 0],
              [w - 4, 0],
              [w, 3],
              [w, height - 3],
              [w - 4, height],
              [4, height],
              [0, height - 3],
            ]
          : round(0, 0, w, height, 1.3)
      const marks =
        side < 0
          ? [
              ...lettering(m.name, (w - 3) / 2, height / 2, tagHeight, w - 35),
              ...(m.lines
                ? fitLines(m.lines, 8, height / 2, crestSize, crestSize)
                : emblem(m.icon, 8, height / 2, (4.3 * crestSize) / 9)),
            ]
          : lettering(symbolAt(ranks, i, i + 1), w * 0.65, height / 2, rankHeight, w * 0.55)
      add(
        (side < 0 ? 'piece' : 'rank') + m.id,
        side < 0 ? m.name : 'Место ' + (i + 1),
        2,
        [side < 0 ? -4.4 - w : 4.4, y, -t / 2],
        w,
        height,
        { outline: [points], engrave: marks },
      )
    }
  }
}

export function clockKit(p, add, round) {
  const { t, unit: diam, fit } = p,
    n = p.hours || 24,
    r = diam / 2,
    H = diam + 36,
    Y = t + H / 2,
    axis = p.bore ?? 3
  const {
      clockGap: gap = 0.6,
      dialText = 5.6,
      dayStart = 25,
      nightStart = 75,
      day = 'Д',
      night = 'Н',
      hoursText,
    } = p.tune || {},
    z = (t + gap) / 2,
    w = 40
  const base = () => [hole(42, 30, 26 + fit, 3 * t + gap + fit)]
  add('platform', 'Подставка часов', 1, [-42, 0, -30], 84, 60, { r: 7, cuts: base() })
  add('lintel', 'Верхняя планка', 1, [-42, H + t, -30], 84, 60, { r: 7, cuts: base() })
  const rim = r - 9,
    inner = r - 24
  for (const front of [false, true]) {
    const right = [
      [13, 0],
      [13, t],
      [20, t],
      [20, H * 0.37],
      [15, H * 0.41],
      [20, H * 0.45],
      [20, H * 0.55],
      [15, H * 0.59],
      [20, H * 0.63],
      [20, H - t],
      [13, H - t],
      [13, H],
    ]
    const outline = [
      ...right,
      ...right
        .slice()
        .reverse()
        .map(([x, y]) => [-x, y]),
    ].map(([x, y]) => [20 + x, y])
    const marks = [...lettering(p.caption, 20, H - 12, 4, 30), loop(polygon(20, H / 2, 12, 6))]
    add(
      front ? 'dialfront' : 'dialback',
      front ? 'Лицевая стойка' : 'Задняя стойка',
      2,
      [-20, 0, front ? z : -z - t],
      w,
      H + 2 * t,
      {
        outline: [outline.map(([x, y]) => [x, y >= H / 2 ? y + 2 * t : y])],
        cuts: [
          hole(20, Y, axis + 0.2, axis + 0.2, 'circle'),
          ...(front ? [hole(20, Y + rim, 12, 10), hole(20, Y + inner, 9, 7)] : []),
        ],
        engrave: front ? marks : [],
      },
    )
  }
  const engrave = []
  for (let i = 0; i < n; i++) {
    const angle = (i * 2 * pi) / n
    const sun = i * 100 >= n * dayStart && i * 100 < n * nightStart
    const hour = i || n
    const lines = [
      ...lettering(symbolAt(hoursText, i, hour), r, r - rim, dialText, 9),
      ...lettering(sun ? day : night, r, r - inner, 4, 5),
      [
        [r, r - 3 - rim - 2],
        [r, 1],
      ],
    ]
    engrave.push(...lines.map((g) => g.map((pt) => rotatePoint(pt, r, r, angle))))
  }
  add('timewheel', 'Колесо времени', 2, [-r, Y - r, -t / 2], diam, diam, {
    outline: [polygon(r, r, r, 144)],
    turn: ((p.hour || 0) * 2 * pi) / n,
    timewheel: true,
    cuts: [hole(r, r, axis + 0.45, axis + 0.45, 'circle')],
    engrave,
  })
}

// One neutral line for every rigid leaf, flexible band and removable flag.
// Its flat length is invariant under changes to the opening angle.
export function foldPoint(x, z, { zones, angle, plane }) {
  let u = 0,
    v = plane,
    last = 0,
    a = 0
  function straight(run) {
    u += run * Math.cos(a)
    v += run * Math.sin(a)
  }
  for (const [index, [start, end]] of zones.entries()) {
    if (x <= start) break
    straight(start - last)
    const delta = ((angle * pi) / 180) * (index % 2 ? -1 : 1)
    const length = Math.min(end, x) - start
    if (!delta) straight(length)
    else {
      const radius = (end - start) / delta,
        b = a + length / radius
      u += radius * (Math.sin(b) - Math.sin(a))
      v += radius * (Math.cos(a) - Math.cos(b))
      a = b
    }
    last = start + length
    if (x <= end) break
  }
  straight(x - last)
  return [u - (z - plane) * Math.sin(a), v + (z - plane) * Math.cos(a)]
}
export function foldingScreen(p, add, round, team, emblem) {
  const { t, unit: u, count, fit } = p,
    H = p.screenHeight || 165,
    n = p.panels || 3,
    band = p.band || 46,
    step = p.flexStep || 3.6
  const single = p.single ?? p.kit === 'folio',
    pitch = u + band
  const zones = seq(n - 1, (i) => [i * pitch + u, (i + 1) * pitch])
  const fold = { zones, plane: single ? t / 2 : -t / 2, angle: p.opening ?? 54 }
  const put = (id, title, x, y, z, w, h, data) => add(id, title, 2, [x, y, z], w, h, { fold, ...data })
  const bridge = Math.max(2.6, t * 0.85)
  const slots = (left) => {
    const columns = Math.floor(band / step),
      cuts = []
    for (let i = 0; i < columns; i++) {
      for (let y = i % 2 ? -12 : 0; y < H; y += 24) {
        const a = Math.max(bridge, y + bridge / 2),
          b = Math.min(H - bridge, y + 24 - bridge / 2)
        if (b - a > 3)
          cuts.push(
            hole(left + ((i + 0.5) * band) / columns, (a + b) / 2, Math.max(0.5, p.kerf + 0.3), b - a),
          )
      }
    }
    return cuts
  }
  const links = (x) =>
    p.autoPins ? [10, H / 2, H - 10].map((y) => hole(x, y, p.pinD ?? 3, p.pinD ?? 3, 'circle')) : []
  const marks = [],
    members = team(p)
  for (let i = 0; i < n; i++) {
    const x = i * pitch,
      offset = single ? x : 0
    const art = [
      loop(round(offset + 6, 6, u - 12, H - 12, 5)),
      ...lettering(p.caption.split('/')[i]?.trim() || String(i + 1), offset + u / 2, H - 16, 6, u - 34),
    ]
    const per = Math.ceil(count / n)
    const space = (u - 12) / per
    if (p.flags !== false)
      for (let j = 0; j < per; j++) {
        const index = i * per + j
        if (index >= count) break
        const a = 6 + space * (j + 0.5),
          m = members[index]
        const w = Math.min(36, space - 2),
          h = 47,
          loc = x + a - w / 2
        const shape = [
          [0, h],
          [w, h],
          [w, 10],
          [w / 2 + 2, 1],
          [w / 2 - 2, 1],
          [0, 10],
        ]
        const draw = [
          ...lettering(m.name, w / 2, 13, 4, w - 4),
          ...(m.lines
            ? fitLines(m.lines, w / 2, 26, w * 0.57, 13)
            : emblem(m.icon, w / 2, 26, Math.min(7, w * 0.28))),
          loop(vertical([shape], h)[0].map(([u, v]) => [w / 2 + (u - w / 2) * 0.86, 2 + v * 0.89])),
        ]
        art.push(...lettering(String(index + 1), offset + a, 12, 4, w - 3))
        const shim = Math.max(0.25, fit)
        if (p.light) {
          if (w < t + fit + 4)
            throw Error('Слишком узкое место для крючка. Увеличьте створку или уменьшите число флажков.')
          put('piece' + m.id, 'Герб · ' + m.name, loc, H + 11 - h, t + shim / 2, w, h, {
            outline: [shape],
            engrave: [...draw, ...lettering(String(index + 1), w / 2, 34, 3, w - 5)],
            cuts: [hole(w / 2, h - 5.5, t + fit, 5 + fit)],
          })
          const reach = 2 * t + shim
          add(
            'hook' + m.id,
            'Крючок · ' + m.name,
            0,
            [x + a - t / 2, H - 13, -t - shim / 2],
            reach + t,
            24,
            {
              fold,
              outline: [
                [
                  [0, 0],
                  [t, 0],
                  [t, 13],
                  [reach, 13],
                  [reach, 16],
                  [reach + t, 16],
                  [reach + t, 21],
                  [reach, 21],
                  [reach, 24],
                  [0, 24],
                ],
              ],
            },
          )
          continue
        }
        put('piece' + m.id, 'Герб · ' + m.name, loc, H + 7 - h, t + shim / 2, w, h, {
          outline: [shape],
          engrave: draw,
        })
        put('flagback' + m.id, 'Оборот · ' + m.name, loc, H + 7 - h, -t - shim / 2, w, h, {
          outline: [shape],
          engrave: lettering(String(index + 1), w / 2, 18, 6, w - 5),
        })
        put('cap' + m.id, 'Проставка · ' + m.name, loc, H, 0, w, 7, {})
      }
    if (single) marks.push(...art)
    else
      put('screen' + i, 'Створка ' + (i + 1), x, 0, 0, u, H, {
        engrave: art,
        cuts: [...(i ? links(6) : []), ...(i < n - 1 ? links(u - 6) : [])],
      })
  }
  if (single)
    put('folio', 'Цельная ширма', 0, 0, 0, n * pitch - band, H, {
      cuts: zones.flatMap(([start]) => slots(start)),
      engrave: marks,
    })
  else
    zones.forEach(([x], i) =>
      put('flex' + i, 'Гибкая лента ' + (i + 1), x - 12, 0, -t, band + 24, H, {
        cuts: [...slots(12), ...links(6), ...links(band + 18)],
        engrave: [
          [
            [12, 0],
            [12, H],
          ],
          [
            [12 + band, 0],
            [12 + band, H],
          ],
        ],
      }),
    )
}

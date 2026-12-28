import { rosette } from './sculpt.js'
import { lettering } from './lettering.js'
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const circle = (x, y, r) =>
  seq(41, (i) => [x + r * Math.cos((i * Math.PI) / 20), y + r * Math.sin((i * Math.PI) / 20)])
const mirror = (points) => [
  ...points,
  ...points
    .slice()
    .reverse()
    .map(([x, y]) => [1 - x, y]),
]
const loop = (g) => [...g, g[0]]
// Quadratic corner cuts soften the outlines while keeping the silhouette symmetrical.
function soften(path) {
  return path.flatMap(([x, y], i) => {
    const prev = path.at(i - 1),
      next = path[(i + 1) % path.length]
    return seq(5, (j) => {
      const a = (1 - j / 4) ** 2 * 0.23,
        b = (j / 4) ** 2 * 0.23
      return [x * (1 - a - b) + a * prev[0] + b * next[0], y * (1 - a - b) + a * prev[1] + b * next[1]]
    })
  })
}
const symmetric = (half) => [
  ...half,
  ...half
    .slice(1, -1)
    .reverse()
    .map(([x, y]) => [1 - x, y]),
]
const medallions = {
  flask: mirror([
    [0.32, 0],
    [0.32, 0.13],
    [0.38, 0.13],
    [0.38, 0.3],
    [0.12, 0.53],
    [0.08, 0.71],
    [0.18, 0.92],
    [0.3, 1],
  ]),
  elven: symmetric([
    [0.5, 0],
    [0.26, 0.12],
    [0.12, 0.29],
    [0.22, 0.29],
    [0.06, 0.5],
    [0.16, 0.5],
    [0.1, 0.67],
    [0.24, 0.83],
    [0.41, 0.92],
    [0.435, 0.99],
    [0.5, 1],
  ]),
  skull: mirror([
    [0.28, 0],
    [0.08, 0.14],
    [0, 0.38],
    [0.1, 0.68],
    [0.23, 0.72],
    [0.26, 0.94],
    [0.34, 1],
  ]),
  raven: symmetric([
    [0.5, 0.15],
    [0.37, 0.08],
    [0.06, 0.03],
    [0.06, 0.28],
    [0, 0.47],
    [0.09, 0.75],
    [0.29, 0.91],
    [0.5, 1],
  ]),
  spring: symmetric([
    [0.5, 0],
    [0.1, 0.48],
    [0.08, 0.7],
    [0.19, 0.88],
    [0.36, 0.99],
    [0.5, 1],
  ]),
}
export function talisman(id, w, label) {
  if (!Object.hasOwn(medallions, id)) return null
  const shape = soften(medallions[id])
  const inset = shape.map(([x, y]) => [0.5 + 0.88 * (x - 0.5), 0.5 + 0.88 * (y - 0.5)])
  const marks = [loop(inset)]
  if (id === 'flask') {
    marks.push(
      [
        [0.34, 0.12],
        [0.66, 0.12],
      ],
      [
        [0.38, 0.29],
        [0.62, 0.29],
      ],
      seq(25, (i) => [0.18 + i * 0.026, 0.6 + 0.035 * Math.sin(i * 0.45)]),
      circle(0.56, 0.43, 0.042),
      circle(0.42, 0.48, 0.024),
    )
  } else if (id === 'elven') {
    marks.push([
      [0.5, 0.13],
      [0.5, 0.61],
    ])
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        marks.push([
          [0.5, 0.37 + i * 0.11],
          [0.5 + s * (0.16 + i * 0.05), 0.21 + i * 0.11],
        ])
  } else if (id === 'spring') {
    marks.push(
      seq(44, (i) => [0.5 + 0.0045 * i * Math.cos(i * 0.24), 0.5 + 0.0036 * i * Math.sin(i * 0.24)]),
    )
  } else {
    for (const s of [-1, 1]) {
      const x = 0.5 + s * 0.182
      marks.push(circle(x, 0.424, 0.124), circle(x, 0.424, 0.086))
      if (id === 'raven')
        marks.push(circle(x, 0.424, 0.046), [
          [0.5, 0.32],
          [x, 0.25],
          [0.5 + s * 0.365, 0.14],
        ])
      else
        for (let i = 0; i < 3; i++)
          marks.push([
            [0.5 + s * (i + 0.5) * 0.055, 0.819],
            [0.5 + s * (i + 0.5) * 0.055, 0.903],
          ])
    }
    marks.push([
      [0.45, 0.55],
      [0.5, id === 'raven' ? 0.65 : 0.495],
      [0.55, 0.55],
      [0.45, 0.55],
    ])
  }
  const scale = (g) => g.map(([x, y]) => [x * w, y * w])
  return {
    outline: [scale(shape)],
    engrave: [
      ...marks.map(scale),
      ...lettering(
        label,
        w / 2,
        w * (id === 'flask' ? 0.77 : id === 'skull' ? 0.655 : 0.724),
        w * 0.096,
        w * 0.45,
      ),
    ],
  }
}
export function medallionRim(id, r) {
  const a = {
    sunwheel: [18, 'cog'],
    dahlia: [9, 'bloom'],
    tidal: [5, 'bloom'],
    sunburst: [12, 'cog'],
    orchid: [7, 'bloom'],
    shellfish: [4, 'bloom'],
  }[id]
  if (!a) return null
  const base = r / (a[1] === 'cog' ? 1.105 : 1.16)
  const shape = rosette(r, r, base, base, ...a)
  const border = shape.map(([x, y]) => [r + 0.94 * (x - r), r + 0.94 * (y - r)])
  return { shape, border: loop(border) }
}
export function skyline(id, w, h, i, count) {
  const middle = i === Math.floor(count / 2)
  const peak = w * (middle ? 0.26 : 0.16)
  const crowns = {
    cathedral: seq(49, (j) => {
      const t = (2 * j) / 48 - 1
      return [j / 48, (1 - Math.abs(t) ** 0.73) ** 0.66]
    }),
    bastion: seq(5, (j) => [
      [j / 5, 0],
      [j / 5, 0.8],
      [j / 5 + 0.11, 0.8],
      [j / 5 + 0.11, 0],
    ])
      .flat()
      .concat([[1, 0]]),
    pagoda: [
      [0, 0],
      [0.02, 0.36],
      [0.2, 0.22],
      [0.34, 0.49],
      [0.25, 0.55],
      [0.27, 0.72],
      [0.37, 0.62],
      [0.48, 1],
      [0.52, 1],
      [0.63, 0.62],
      [0.73, 0.72],
      [0.75, 0.55],
      [0.66, 0.49],
      [0.8, 0.22],
      [0.98, 0.36],
      [1, 0],
    ],
  }
  if (!Object.hasOwn(crowns, id)) return null
  const top = crowns[id].map(([x, y]) => [x * w, h + y * peak])
  const height = Math.max(...top.map((pt) => pt[1]))
  const marks = []
  for (const d of [3, 5]) marks.push(top.map(([x, y]) => [d + (x * (w - 2 * d)) / w, height - y + d]))
  return { outline: [[[0, 0], ...top, [w, 0]]], height, marks }
}

// From the left shoulder of the base to the right, Y up.
export const figures = {
  fungus: [
    [0.19, 0],
    [0.22, 0.1],
    [0.32, 0.16],
    [0.36, 0.52],
    [0.02, 0.52],
    [0, 0.6],
    [0.16, 0.84],
    [0.38, 1],
    [0.62, 1],
    [0.84, 0.84],
    [1, 0.6],
    [0.98, 0.52],
    [0.64, 0.52],
    [0.68, 0.16],
    [0.78, 0.1],
    [0.81, 0],
  ],
  portal: [
    [0, 0],
    [0, 0.2],
    [0.055, 0.2],
    [0.055, 0.72],
    [0.25, 0.92],
    [0.42, 1],
    [0.58, 1],
    [0.75, 0.92],
    [0.945, 0.72],
    [0.945, 0.2],
    [1, 0.2],
    [1, 0],
  ],
  shards: [
    [0.08, 0],
    [0.08, 0.18],
    [0, 0.52],
    [0.13, 0.64],
    [0.32, 0.47],
    [0.32, 0.79],
    [0.47, 1],
    [0.53, 1],
    [0.68, 0.79],
    [0.68, 0.49],
    [0.83, 0.7],
    [1, 0.59],
    [0.93, 0.17],
    [0.93, 0],
  ],
  oak: [
    [0.13, 0],
    [0.17, 0.1],
    [0.38, 0.24],
    [0.4, 0.45],
    [0.14, 0.42],
    [0, 0.55],
    [0.02, 0.68],
    [0.15, 0.77],
    [0.24, 0.74],
    [0.23, 0.9],
    [0.4, 1],
    [0.6, 1],
    [0.77, 0.9],
    [0.76, 0.74],
    [0.85, 0.77],
    [0.98, 0.68],
    [1, 0.55],
    [0.86, 0.42],
    [0.6, 0.45],
    [0.62, 0.24],
    [0.83, 0.1],
    [0.87, 0],
  ],
  lynx: [
    [0.1, 0],
    [0.05, 0.26],
    [0.22, 0.45],
    [0.09, 0.61],
    [0.09, 0.91],
    [0.14, 1],
    [0.34, 0.82],
    [0.66, 0.82],
    [0.86, 1],
    [0.91, 0.91],
    [0.91, 0.61],
    [0.78, 0.45],
    [0.95, 0.26],
    [0.9, 0],
  ],
  imp: [
    [0.1, 0],
    [0.16, 0.31],
    [0, 0.41],
    [0.04, 0.58],
    [0.22, 0.55],
    [0.17, 0.78],
    [0.07, 0.91],
    [0.09, 1],
    [0.37, 0.84],
    [0.63, 0.84],
    [0.91, 1],
    [0.93, 0.91],
    [0.83, 0.78],
    [0.78, 0.55],
    [0.96, 0.58],
    [1, 0.41],
    [0.84, 0.31],
    [0.9, 0],
  ],
  batling: [
    [0.18, 0],
    [0.2, 0.22],
    [0.31, 0.34],
    [0.12, 0.51],
    [0.02, 0.44],
    [0, 0.79],
    [0.27, 0.67],
    [0.38, 0.96],
    [0.5, 0.87],
    [0.62, 0.96],
    [0.73, 0.67],
    [1, 0.79],
    [0.98, 0.44],
    [0.88, 0.51],
    [0.69, 0.34],
    [0.8, 0.22],
    [0.82, 0],
  ],
  ronin: [
    [0, 0],
    [0.04, 0.19],
    [0.24, 0.42],
    [0.34, 0.72],
    [0, 0.72],
    [0, 0.8],
    [0.47, 1],
    [0.53, 1],
    [1, 0.8],
    [1, 0.72],
    [0.66, 0.72],
    [0.76, 0.42],
    [0.96, 0.19],
    [1, 0],
  ],
}
export function etchFigure(id, u, h, t, cuts) {
  const lines = []
  if (id === 'portal') {
    const arch = [
      [0.22, 0.16],
      ...seq(25, (j) => [
        0.5 - 0.28 * Math.cos((j * Math.PI) / 24),
        0.57 + 0.27 * Math.sin((j * Math.PI) / 24),
      ]),
      [0.78, 0.16],
    ]
    cuts.push({ kind: 'path', auto: true, points: arch.map(([x, y]) => [x * u, t + y * h]) })
    lines.push(arch.map(([x, y]) => [0.5 + (x - 0.5) * 1.12, 0.5 - (y - 0.5) * 1.1]))
    for (let i = 0; i <= 12; i++) {
      const a = (Math.PI * i) / 12
      lines.push([0.335, 0.396].map((r) => [0.5 + r * Math.cos(a), 0.43 - r * Math.sin(a)]))
    }
  } else if (id === 'shards') {
    lines.push(
      [
        [0.32, 0.21],
        [0.5, 0.33],
        [0.68, 0.21],
      ],
      [
        [0.5, 0.33],
        [0.5, 0.87],
      ],
      [
        [0.13, 0.45],
        [0.31, 0.6],
        [0.38, 0.88],
      ],
      [
        [0.83, 0.4],
        [0.7, 0.54],
        [0.62, 0.88],
      ],
    )
  } else if (id === 'fungus') {
    for (const [x, y, r] of [
      [0.27, 0.284, 0.08],
      [0.51, 0.143, 0.077],
      [0.66, 0.327, 0.062],
      [0.825, 0.338, 0.04],
    ])
      lines.push(circle(x, y, r))
    lines.push(
      [
        [0.4, 0.53],
        [0.6, 0.53],
      ],
      [
        [0.45, 0.62],
        [0.44, 0.83],
      ],
    )
  } else if (id === 'oak') {
    lines.push([
      [0.49, 0.87],
      [0.5, 0.23],
    ])
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        lines.push([
          [0.5, 0.56 - 0.09 * i],
          [0.5 + s * (0.31 - i * 0.08), 0.34 - 0.09 * i],
        ])
  } else {
    const y = id === 'ronin' ? 0.39 : 0.33
    for (const s of [-1, 1]) {
      lines.push([
        [0.5 + s * 0.04, y],
        [0.5 + s * 0.135, y - 0.034],
        [0.5 + s * 0.1, y + 0.024],
        [0.5 + s * 0.04, y],
      ])
      if (id === 'lynx')
        for (let i = 0; i < 3; i++)
          lines.push([
            [0.5 + s * 0.08, y + 0.077 + i * 0.018],
            [0.5 + s * 0.29, y + 0.052 + i * 0.043],
          ])
      if (id === 'batling')
        lines.push([
          [0.5 + s * 0.14, 0.38],
          [0.5 + s * 0.37, 0.478],
          [0.5 + s * 0.43, 0.295],
        ])
    }
    lines.push([
      [0.466, y + 0.065],
      [0.5, y + 0.093],
      [0.534, y + 0.065],
    ])
    if (id === 'ronin')
      for (let j = 0; j < 7; j++)
        lines.push([
          [0.5, 0.065],
          [0.23 + j * 0.09, 0.227],
        ])
  }
  return lines.map((g) => g.map(([x, y]) => [u * x, h * y]))
}

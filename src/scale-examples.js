import { prepareOutline } from './housing.js'
import { inkOf } from './glyphs.js'

// Round each polygon corner with a local quadratic segment.
function outline(vertices) {
  const mix = (a, b, t) => a.map((x, i) => x * (1 - t) + b[i] * t)
  return prepareOutline(
    vertices.flatMap((v, i) => {
      const a = mix(v, vertices.at(i - 1), 0.29),
        b = mix(v, vertices[(i + 1) % vertices.length], 0.29)
      return Array.from({ length: 11 }, (_, j) => mix(mix(a, v, j / 10), mix(v, b, j / 10), j / 10))
    }),
  )
}
const drop = [
  [
    [5, 0],
    [9, 6],
    [10, 10],
    [9, 13],
    [7, 15],
    [3, 15],
    [1, 13],
    [0, 10],
    [1, 6],
    [5, 0],
  ],
  [
    [2, 10],
    [3, 12],
    [4, 13],
  ],
]
const crescent = [
  [
    [6, 0],
    [3, 1],
    [1, 3],
    [0, 6],
    [1, 9],
    [3, 11],
    [6, 12],
    [9, 11],
    [12, 8],
    [9, 9],
    [6, 8],
    [4, 6],
    [4, 3],
    [6, 0],
  ],
]
const bolt = [
  [
    [7, 0],
    [0, 8],
    [4, 8],
    [2, 15],
    [10, 6],
    [6, 6],
    [7, 0],
  ],
]
const face = (labels) => ({ labels })
const numbers = () => face([...'0123456789'])
const symbols = () => face([{ lines: drop }, '★', { lines: crescent }, '♥', { lines: bolt }, '♦'])
function sample(id, name, design, housing, placements, glyphs, value, tip) {
  return {
    id,
    name,
    type: 'counter',
    category: 'Счётчики',
    tip,
    params: {
      glyphs,
      design,
      caption: '',
      shell: 'round',
      arrangement: 'custom',
      autoSize: true,
      housing,
      placements,
      scales: glyphs.map((g) => g.labels.length),
      digits: glyphs.length,
      value,
    },
  }
}
const top = -Math.PI / 2
export const scalesLibrary = [
  sample(
    'alchemy',
    'Зелье алхимика',
    'crystals',
    outline([
      [-26, -66],
      [26, -66],
      [26, -52],
      [20, -50],
      [20, -22],
      [41, -8],
      [50, 14],
      [47, 42],
      [30, 66],
      [-30, 66],
      [-47, 42],
      [-50, 14],
      [-41, -8],
      [-20, -22],
      [-20, -50],
      [-26, -52],
    ]),
    [
      [0, -41, top, 18],
      [0, 23, top, 18],
    ],
    [{ ...symbols(), badge: drop }, numbers()],
    2,
    'В горлышке выберите тип зелья, в колбе — число доз. Попробуйте заменить каплю своим знаком.',
  ),
  sample(
    'forecast',
    'Облако перемен',
    'compass',
    outline([
      [-93, 8],
      [-87, -14],
      [-68, -26],
      [-44, -26],
      [-31, -45],
      [-9, -54],
      [15, -51],
      [33, -38],
      [40, -22],
      [58, -26],
      [81, -17],
      [93, 2],
      [92, 25],
      [76, 41],
      [50, 45],
      [-62, 45],
      [-85, 34],
    ]),
    [
      [-57, 10, top, 17.5],
      [0, -12, top, 18],
      [57, 10, top, 17.5],
    ],
    [
      face(['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']),
      { ...symbols(), badge: crescent },
      face(['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ']),
    ],
    20,
    'День недели, условный знак погоды и направление ветра. Перетаскивайте окна за метки.',
  ),
  sample(
    'cipher',
    'Код библиотеки',
    'dragon',
    outline([
      [-104, -30],
      [-90, -44],
      [-60, -46],
      [-20, -43],
      [0, -34],
      [20, -43],
      [60, -46],
      [90, -44],
      [104, -30],
      [104, 38],
      [60, 31],
      [23, 34],
      [0, 45],
      [-23, 34],
      [-60, 31],
      [-104, 38],
    ]),
    [-75, -25, 25, 75].map((x, i) => [x, -4, i < 2 ? 0 : Math.PI, 18]),
    [face([...'АБВГДЕЖЗ']), face([...'АЕИОУЫЮЯ']), numbers(), { ...symbols(), badge: inkOf('★') }],
    106,
    'Две буквы, номер полки и печать. Разверните окна вокруг осей, чтобы изменить расположение кода.',
  ),
]

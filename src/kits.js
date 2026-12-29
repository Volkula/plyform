import { framedCase } from './frame.js'
import { tower, clockKit, foldingScreen } from './master.js'
import { fitLines } from './glyphs.js'
import { talisman, medallionRim, skyline, figures, etchFigure } from './fantasy.js'
import { lettering } from './lettering.js'
import { motif } from './counter.js'

// Dimensions are in mm. Lists contain immutable recipes, never saved meshes.
export const kits = []
function family(kind, category, tip, items) {
  for (const [id, name, caption, count = 1, unit = 24] of items)
    kits.push({ id, name, kind, category, tip, caption, count, unit })
}
family(
  'vault',
  'Кубики',
  'Подберите гнездо по описанной окружности кубика с запасом. В открытом корпусе кассета держится на стойках. Для мелочи выберите слоёный корпус. Крышку закрепите резинкой.',
  [
    ['sunwheel', 'Футляр · колесо времени', 'ЭПОХА'],
    ['dahlia', 'Футляр · георгин', 'РАССВЕТ'],
    ['tidal', 'Футляр · морская звезда', 'ПРИЛИВ'],
    ['honey', 'Соты · семь кубиков', 'УЛЕЙ'],
    ['blade', 'Меч семи клятв', 'КЛЯТВА', 7],
    ['barrel', 'Бочонок удачи', 'ЭЛЬ'],
    ['codex', 'Гримуар · 7 костей и талисман', 'ТАЙНЫ'],
    ['orbit', 'Астролябия', 'ОРБИТА'],
    ['wand', 'Жезл чародея', 'ИСКРА', 5],
    ['pocket', 'Карманный футляр', 'БЛИЦ', 3],
    ['guard', 'Щит хранителя', 'СТРАЖ'],
  ],
)
family(
  'rack',
  'Мастер',
  'Поставьте таблички язычками в пазы. Переставляйте их по порядку хода. Имена, гербы и порядок меняются в разделе «Трекер инициативы».',
  [
    ['order', 'Трекер инициативы · герои', 'МАГ ВОР БАРД ДРУИД РЫЦАРЬ', 5],
    ['enemy', 'Инициатива · противники', '', 10],
    ['turn', 'Фазы хода', 'СТАРТ ХОД БОЙ ИТОГ', 4],
    ['guild', 'Инициатива · гильдии', 'ЛУНА СВЕТ ТЕНЬ МИР МЕЧ ЛЕС', 6],
  ],
)
family(
  'screen',
  'Мастер',
  'Соедините соседние створки свободными петлями из шнура через парные отверстия. Поставьте ширму зигзагом. На модели она разложена в линию.',
  [
    ['cathedral', 'Ширма · готические своды', 'СОБОР', 3, 150],
    ['bastion', 'Ширма · бастион', 'КАРАУЛ', 4, 132],
    ['pagoda', 'Ширма · пагода', 'ВОСТОК', 3, 157],
    ['night', 'Ширма · ночной дозор', 'ДОЗОР', 3, 166],
    ['crystal', 'Ширма · цитадель', 'ЦИТАДЕЛЬ', 4, 128],
    ['coast', 'Ширма · атлас морей', 'АТЛАС', 3, 185],
  ],
)
family(
  'ring',
  'Маркеры',
  'Внутренний диаметр задайте с запасом под основание миниатюры. Напишите состояния через пробел.',
  [
    ['danger', 'Кольца · опасность', 'ЯД ОГОНЬ СТРАХ ШОК СОН ЛЁД', 6, 27],
    ['buff', 'Кольца · эффекты', 'ЩИТ СИЛА СВЕТ ДУХ УДАЧА МАГИЯ', 6, 32],
    ['foes', 'Кольца · номера', '', 8, 27],
    ['boss', 'Кольца · боссы', 'ЯРОСТЬ СТАН', 2, 52],
  ],
)
family(
  'coin',
  'Маркеры',
  'Одно слово на жетон. Для одинаковых подписей оставьте одно слово. Выберите отдельную деталь, чтобы добавить рисунок.',
  [
    ['flask', 'Зелья алхимика', 'ЯД СИЛА ЛЁД ОГОНЬ', 4, 44],
    ['elven', 'Листья эльфов', 'ДУХ ЛЕС СОН МИР', 4, 46],
    ['skull', 'Черепа проклятия', 'РОК', 4, 35],
    ['raven', 'Совы ночи', 'НОЧЬ', 3, 44],
    ['spring', 'Капли источника', 'МАНА', 6, 34],
    ['star', 'Вдохновение', 'ИСКРА', 4, 38],
    ['heart', 'Очки жизни', 'ЖИЗНЬ', 6, 32],
    ['shield', 'Броня', 'БРОНЯ', 4, 36],
    ['gem', 'Осколки маны', 'МАНА', 8, 30],
    ['die', 'Печати судьбы', 'СУДЬБА', 3, 44],
    ['gold', 'Монеты таверны', '1 2 5 10 20 50', 6, 28],
  ],
)
family(
  'socket',
  'Кубики',
  'Положите оправу на стол. Чтобы переносить её вместе с кубиком, выключите облегчённый режим и прикрепите дно.',
  [
    ['sunburst', 'Оправа · солнечные часы', 'ПОЛДЕНЬ', 1, 25],
    ['orchid', 'Оправа · орхидея', 'ИСКРА', 1, 22],
    ['shellfish', 'Оправа · ракушка', 'МОРЕ', 1, 28],
    ['inspire', 'Жетон с гнездом · солнце', 'ВДОХНОВЕНИЕ', 1, 23],
    ['oath', 'Медальон паладина', 'КЛЯТВА', 1, 26],
  ],
)
family(
  'scenery',
  'Ландшафт',
  'Вставьте силуэт в подставку. Паз учитывает толщину фанеры и зазор. Перед серийной резкой проверьте посадку калибром.',
  [
    ['fungus', 'Грибной лес', '', 3, 47],
    ['portal', 'Портал перемещения', '', 1, 86],
    ['shards', 'Кристальные скалы', '', 2, 66],
    ['oak', 'Священная роща', '', 2, 72],
    ['pine', 'Хвойная роща', '', 3, 48],
    ['gate', 'Врата крепости', '', 1, 115],
    ['ruin', 'Разрушенная стена', '', 1, 112],
    ['tower', 'Сторожевая башня', '', 1, 64],
    ['ridge', 'Горный перевал', '', 1, 136],
    ['obelisk', 'Рунные обелиски', '', 3, 34],
    ['fence', 'Частокол', '', 2, 87],
    ['chapel', 'Часовня', '', 1, 86],
  ],
)
family(
  'pawn',
  'Миниатюры',
  'Вставьте фигурки в подставки. Для своей команды впишите имена через пробел. Добавьте личный знак в гравировке.',
  [
    ['lynx', 'Рысь следопыта', 'РЫСЬ', 1, 38],
    ['imp', 'Бесенята', '', 3, 32],
    ['batling', 'Крылатый страж', 'НОЧЬ', 1, 44],
    ['ronin', 'Странник в соломенной шляпе', 'ПУТЬ', 1, 42],
    ['mage', 'Звездочёт', 'МЕРЛИН', 1, 35],
    ['knight', 'Орден щита', 'СТРАЖ', 2, 36],
    ['ghost', 'Призраки', 'ТЕНЬ', 3, 31],
    ['golem', 'Каменный голем', 'КАМЕНЬ', 1, 46],
    ['slime', 'Слизни', '', 4, 30],
  ],
)
family(
  'tower',
  'Мастер',
  'Установите гребёнку между накладками на штифты или клей. Вставьте стойку в паз основания. Слева вставьте имена, справа номера. Подгоните зазор по пробной табличке.',
  [
    ['spire', 'Инициатива · маяк', 'ПАЛАДИН МОНАХ ДРУИД БАРД МАГ ВОР РЫЦАРЬ ОРК ДРАКОН СТРАЖ', 10, 79],
    ['oaktower', 'Инициатива · дуб', 'МАГ ВОЛК ЭЛЬФ ВОИН ДРУИД', 5, 76],
    ['sentinel', 'Инициатива · стела', 'ТАНК ЛЕКАРЬ ЛУЧНИК ОГР', 4, 70],
  ],
)
family(
  'fold',
  'Мастер',
  'Пробуйте гиб на обрезке. Тяните створку по горизонтали. Вставьте крючки в прорези флажков. Для слоёной версии подберите прокладки.',
  [
    ['folio', 'Ширма · цельный лист', 'СЕВЕР / ЗАМОК / МОРЕ', 6, 144],
    ['ribbon', 'Ширма · сменные петли', 'ЛЕС / ЦИТАДЕЛЬ / ПУТЬ', 9, 165],
  ],
)
family(
  'clock',
  'Мастер',
  'Вставьте колесо между стойками на разъёмную ось. Сверху и снизу закрепите планки. Верхнее окно показывает час, нижнее — день или ночь.',
  [['daywheel', 'Колесо времени', 'ДОЗОР', 1, 142]],
)
export const kitRange = (k) =>
  ({
    tower: [55, 110],
    fold: [115, 250],
    clock: [132, 205],
    screen: [95, 260],
    vault: [16, 36],
    socket: [14, 50],
    scenery: [30, 175],
    coin: [20, 90],
    ring: [18, 85],
    rack: [20, 48],
    pawn: [25, 72],
  })[k.kind]
export const isRack = (p) => p.type === 'kit' && ['rack', 'tower', 'fold'].includes(recipe(p.kit)?.kind)
export const crests = {
  star: 'Звезда',
  shield: 'Щит',
  gem: 'Камень',
  ghost: 'Тень',
  heart: 'Сердце',
  orbit: 'Компас',
  night: 'Дракон',
  lyre: 'Лира',
}
export function team(p) {
  const names = p.caption.trim().split(/\s+/)
  return (
    p.team ??
    Array.from({ length: p.count }, (_, id) => ({
      id,
      name: names[id] || String(id + 1),
      icon:
        names[id]?.toUpperCase() === 'БАРД'
          ? 'lyre'
          : p.kit === 'enemy'
            ? 'ghost'
            : Object.keys(crests)[id % 7],
    }))
  )
}
export const recipe = (id) => kits.find((k) => k.id === id)
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const loop = (g) => [...g, g[0]]
const pi = Math.PI
const polygon = (x, y, r, n = 64, start = 0) =>
  seq(n, (i) => [x + r * Math.cos(start + (2 * pi * i) / n), y + r * Math.sin(start + (2 * pi * i) / n)])
const hole = (x, y, w, h = w, kind = 'circle') => ({ x, y, w, h, kind, auto: true })
const local = (path, x, y, s) => path.map(([u, v]) => [x + u * s, y + v * s])
export function emblem(id, x, y, r) {
  if (id === 'lyre') {
    const side = [
      [0, 8],
      [4, 7],
      [7, 4],
      [8, 1],
      [8, -4],
      [10, -8],
      [8, -10],
      [6, -9],
      [5, -6],
      [6, -1],
      [5, 2],
      [3, 4],
      [0, 5],
    ]
    return [
      loop([
        ...side,
        ...side
          .slice(1, -1)
          .reverse()
          .map(([a, b]) => [-a, b]),
      ]),
      [
        [-5, -6],
        [5, -6],
      ],
      ...[-3, 0, 3].map((a) => [
        [a, -6],
        [a, a ? 4 : 5],
      ]),
      [
        [-3, 10],
        [3, 10],
      ],
    ].map((g) => local(g, x, y, r / 10))
  }
  const n = {
    sunwheel: 'compass',
    dahlia: 'crystals',
    tidal: 'dragon',
    cathedral: 'crystals',
    bastion: 'dragon',
    pagoda: 'compass',
    night: 'dragon',
    crystal: 'crystals',
    coast: 'compass',
    gem: 'crystals',
    orbit: 'compass',
    honey: 'crystals',
    mage: 'compass',
    guard: 'dragon',
    die: 'dragon',
    barrel: 'dragon',
    codex: 'dragon',
    obelisk: 'crystals',
    golem: 'crystals',
  }[id]
  if (n) return motif(n).map((g) => local(g, x, y, r / 15))
  let path
  if (id === 'heart')
    path = [
      [-9, -4],
      [-6, -8],
      [-3, -8],
      [0, -5],
      [3, -8],
      [6, -8],
      [9, -4],
      [9, 0],
      [0, 9],
      [-9, 0],
    ]
  else if (['shield', 'knight', 'oath'].includes(id))
    path = [
      [-8, -6],
      [0, -9],
      [8, -6],
      [6, 4],
      [0, 10],
      [-6, 4],
    ]
  else if (id === 'ghost' || id === 'slime')
    return [-1, 1].flatMap((s) => [
      loop(polygon(x + s * r * 0.48, y, r * 0.23)),
      loop(polygon(x + s * r * 0.48, y, r * 0.09)),
    ])
  else path = polygon(0, 0, 10, 16).map(([u, v], i) => (i % 2 ? [u * 0.39, v * 0.39] : [u, v]))
  return [1, 0.73].map((s) => loop(local(path, x, y, (r * s) / 10)))
}

export function kitParts(p, panel, rounded) {
  const { kit: id, t, unit: u, count, caption, fit } = p,
    { kind } = recipe(id)
  const list = []
  const add = (key, title, axis, pos, w, h, opts = {}) =>
    list.push(
      panel(key, title, axis, pos, w, h, {
        ...opts,
        kitPart: true,
        ...(['tower', 'fold', 'clock'].includes(kind) ? { mechanism: true, managed: true } : {}),
      }),
    )
  if (kind === 'tower') tower(p, add, rounded, team, emblem)
  if (kind === 'fold') foldingScreen(p, add, rounded, team, emblem)
  if (kind === 'clock') clockKit(p, add, rounded)
  if (['tower', 'fold', 'clock'].includes(kind)) return list
  const words = caption.trim().split(/\s+/).filter(Boolean)
  const label = (i) => words[i] ?? (words.length === 1 ? words[0] : String(i + 1))
  const circle = (x, y, r) => loop(polygon(x, y, r))
  const frame = (w, h, d) => loop(rounded(d, d, w - 2 * d, h - 2 * d, Math.min(6, d)))
  if (kind === 'vault') {
    const pitch = u + 6
    let w = pitch * 3.65,
      h = w,
      shape,
      marks = [],
      holes = []
    const cell = (x, y) => holes.push(hole(x, y, u))
    if (['blade', 'wand', 'pocket'].includes(id)) {
      const start = id === 'blade' ? pitch * 2.6 : id === 'wand' ? pitch * 1.65 : 7
      w = start + count * pitch + (id === 'blade' ? pitch : 8)
      h = id === 'blade' ? pitch * 2.75 : id === 'wand' ? pitch * 2 : pitch + 12
      const y = h / 2,
        r = pitch * 0.64
      if (id === 'blade') {
        const edge = [
          [0, y - 9],
          [8, y - 14],
          [16, y - 9],
          [start - 17, y - 9],
          [start - 19, 4],
          [start - 9, 0],
          [start, 7],
          [start, y - r],
          [w - pitch, y - r],
          [w, y - 2],
        ]
        shape = [
          ...edge,
          ...edge
            .slice()
            .reverse()
            .map(([x, z]) => [x, h - z]),
        ]
        for (let x = 18; x < start - 20; x += 5)
          marks.push([
            [x, y - 7],
            [x + 3, y + 7],
          ])
        marks.push(...emblem('star', start - 9, y, 8))
      } else if (id === 'wand') {
        shape = [
          [0, y - 4],
          [pitch * 0.7, 0],
          [start, y - r],
          [w - 6, y - r],
          [w, y - r + 6],
          [w, y + r - 6],
          [w - 6, y + r],
          [start, y + r],
          [pitch * 0.7, h],
          [0, y + 4],
        ]
        marks.push(...emblem('gem', pitch * 0.8, y, r * 0.93))
      } else marks.push(frame(w, h, 3))
      for (let i = 0; i < count; i++) cell(start + (i + 0.5) * pitch, y)
      marks.push(
        ...lettering(caption, start + (count * pitch) / 2, y, Math.min(9, r * 0.7), count * pitch - 6),
      )
      for (const s of [-1, 1])
        marks.push([
          [start + 5, y + s * r * 0.65],
          [start + count * pitch - 5, y + s * r * 0.65],
        ])
    } else if (id === 'codex' || id === 'barrel') {
      w = 2 * pitch + 18
      h = 4 * pitch + 14
      for (let i = 0; i < 8; i++)
        cell(w / 2 + ((i % 2) - 0.5) * pitch, 7 + (Math.floor(i / 2) + 0.5) * pitch)
      if (id === 'barrel') {
        const side = [
          [9, 0],
          [w - 9, 0],
          [w - 2, h * 0.27],
          [w, h * 0.5],
          [w - 2, h * 0.73],
          [w - 9, h],
          [9, h],
          [2, h * 0.73],
          [0, h * 0.5],
          [2, h * 0.27],
        ]
        shape = side
        for (const v of [0.12, 0.18, 0.82, 0.88])
          marks.push([
            [9, h * v],
            [w - 9, h * v],
          ])
      } else
        marks.push(frame(w, h, 3), frame(w, h, 6), [
          [11, 9],
          [11, h - 9],
        ])
      marks.push(
        ...emblem(id, w / 2, h * 0.43, w * 0.36),
        ...lettering(caption, w / 2, h * 0.7, 6, w * 0.6),
      )
    } else {
      const r = w / 2
      const rim = medallionRim(id, r)
      if (rim) {
        shape = rim.shape
        marks.push(rim.border, circle(r, r, r * 0.795))
        for (let i = 0; i < 16; i++) {
          const a = (2 * pi * i) / 16
          if (Math.sin(a) < 0.58)
            marks.push(
              loop(polygon(r + 0.68 * r * Math.cos(a), r + 0.68 * r * Math.sin(a), r * 0.05, 4, a)),
            )
        }
      } else if (id === 'honey') {
        shape = polygon(r, r, r, 6)
        marks.push(loop(polygon(r, r, r - 4, 6)), loop(polygon(r, r, r - 7, 6)))
      } else if (id === 'guard') {
        h += pitch * 0.5
        shape = [
          [0, 8],
          [r, 0],
          [w, 8],
          [w, h * 0.65],
          [r + 3, h],
          [r - 3, h],
          [0, h * 0.65],
        ]
      } else {
        shape = polygon(r, r, r)
        marks.push(circle(r, r, r - 4), circle(r, r, r - 6))
      }
      cell(r, r)
      for (const [x, y] of polygon(r, r, pitch, 6)) cell(x, y)
      marks.push(
        ...emblem(id, r, r * 0.9, r * 0.53),
        ...lettering(caption, r, r * 1.54, r * 0.115, r * 0.94),
      )
    }
    const body = shape ? { outline: [shape] } : { r: 7 }
    if (p.light) {
      framedCase(p, add, w, h, body, holes, marks, rounded)
      return list
    }
    add('floor', 'Основание', 1, [0, 0, 0], w, h, body)
    for (let i = 1; i <= Math.ceil(p.depth / t); i++)
      add('layer' + i, 'Рамка ' + i, 1, [0, t * i, 0], w, h, { ...body, cuts: holes })
    add('cover', 'Крышка', 1, w > h * 1.5 ? [0, 0, h + 8] : [w + 8, 0, 0], w, h, {
      ...body,
      engrave: marks,
    })
  } else if (kind === 'screen') {
    const h = u * 0.78
    for (let i = 0; i < count; i++) {
      const cuts = []
      for (const x of [6, u - 6])
        if ((x === 6 && i > 0) || (x !== 6 && i < count - 1))
          for (const y of [12, 20, h - 20, h - 12]) cuts.push(hole(x, y, Math.max(3, t)))
      const marks = [
        frame(u, h, 10),
        frame(u, h, 12),
        ...emblem(i === Math.floor(count / 2) ? id : 'star', u / 2, h * 0.46, h * 0.28),
        ...lettering(
          i === Math.floor(count / 2) ? caption : String(i + 1),
          u / 2,
          h * 0.8,
          h * 0.062,
          u * 0.56,
        ),
      ]
      const skylinePart = skyline(id, u, h, i, count)
      const height = skylinePart?.height || h
      add('screen' + i, 'Створка ' + (i + 1), 2, [i * (u + 6), 0, 0], u, height, {
        outline: skylinePart?.outline,
        cuts,
        engrave: skylinePart
          ? [...skylinePart.marks, ...marks.map((g) => g.map(([x, y]) => [x, y + height - h]))]
          : marks,
        r: 6,
      })
    }
  } else if (['ring', 'coin', 'socket'].includes(kind)) {
    const ring = kind === 'ring',
      socket = kind === 'socket',
      w = ring ? u + 18 : socket ? u + 34 : u,
      r = w / 2
    const cols = Math.ceil(Math.sqrt(count))
    for (let i = 0; i < count; i++) {
      const x = (i % cols) * (w + 4),
        z = Math.floor(i / cols) * (w + 4)
      let shape = polygon(r, r, r),
        marks = [],
        cuts = []
      const charm = talisman(id, w, label(i))
      if (charm) {
        add('token' + i, 'Метка ' + (i + 1), 1, [x, 0, z], w, w, charm)
        continue
      }
      if (ring) {
        cuts.push(hole(r, r + 3, u))
        marks = [circle(r, r, r - 1.6), ...lettering(label(i), r, 7, 3.6, w * 0.45)]
      } else if (socket) {
        const mount = medallionRim(id, r)
        if (mount) shape = mount.shape
        if (id === 'oath') shape = polygon(r, r, r, 8, pi / 8)
        if (!p.light) add('socket' + i, 'Подложка', 1, [x, 0, z], w, w, { outline: [shape] })
        cuts.push(hole(r, r + 3, u))
        marks = [
          mount ? mount.border : circle(r, r, r * 0.87),
          circle(r, r + 3, u / 2 + 2),
          ...lettering(caption, r, r * 0.36, 3.3, w * 0.56),
        ]
      } else {
        const sides = { shield: 8, gem: 6, die: 10, gold: 12 }[id] || 64
        shape = polygon(r, r, r, sides)
        marks = [
          loop(polygon(r, r, r - 1.7, sides)),
          ...lettering(
            label(i),
            r,
            id === 'gold' ? r : r * 1.51,
            id === 'gold' ? r * 0.67 : r * 0.22,
            w * 0.53,
          ),
        ]
        if (id !== 'gold') marks.push(...emblem(id, r, r * 0.79, r * 0.5))
      }
      add('token' + i, 'Метка ' + (i + 1), 1, [x, socket && !p.light ? t : 0, z], w, w, {
        outline: [shape],
        cuts,
        engrave: marks,
      })
    }
  } else {
    const rack = kind === 'rack',
      pawn = kind === 'pawn'
    const baseW = u + 6,
      d = rack ? 36 : pawn ? u * 0.88 : Math.max(27, u * 0.41),
      tab = u * 0.46
    const slot = (x) => hole(x, d / 2, tab + fit, t + fit, 'rect')
    if (rack)
      add('rail', 'Порядок хода', 1, [0, 0, 0], baseW * count, d, {
        r: 5,
        cuts: seq(count, (i) => slot((i + 0.5) * baseW)),
        engrave: seq(count, (i) => lettering(String(i + 1), (i + 0.5) * baseW, d - 8, 5)).flat(),
      })
    for (let i = 0; i < count; i++) {
      const x = i * baseW
      if (!rack)
        add('foot' + i, 'Подставка ' + (i + 1), 1, [x, 0, 0], baseW - 2, d, {
          r: Math.min(10, d / 3),
          cuts: [slot(baseW / 2)],
        })
      const h =
        u *
        ({ ridge: 0.56, ruin: 0.75, fence: 0.56, slime: 0.83, gate: 0.9, obelisk: 2, pine: 1.55 }[id] ||
          1.36)
      const member = rack ? team(p)[i] : null
      const path =
        rack && p.kit === 'order'
          ? [profiles.banner, profiles.turn, profiles.guild, profiles.notch][member.id % 4]
          : figures[id] || profiles[id] || profiles.banner
      const outline = path.map(([a, b]) => [a * u, t + b * h])
      outline.push([(u + tab) / 2, t], [(u + tab) / 2, 0], [(u - tab) / 2, 0], [(u - tab) / 2, t])
      const cuts = [],
        marks = []
      if (figures[id]) {
        marks.push(...etchFigure(id, u, h, t, cuts))
        if (pawn) marks.push(...lettering(label(i), u / 2, h * 0.79, u * 0.13, u * 0.48))
      } else if (rack || pawn) {
        marks.push(
          ...(rack && member.lines
            ? fitLines(member.lines, u / 2, h * 0.46, u * 0.42, u * 0.42)
            : emblem(rack ? member.icon : id, u / 2, h * (id === 'mage' ? 0.57 : 0.46), u * 0.21)),
        )
        marks.push(...lettering(rack ? member.name : label(i), u / 2, h * 0.78, u * 0.14, u * 0.63))
      } else if (['tower', 'gate', 'ruin', 'chapel'].includes(id)) {
        const n = id === 'ruin' ? 2 : 3
        for (let j = 0; j < n; j++)
          cuts.push(
            hole(u * (0.25 + 0.25 * j), t + h * (id === 'ruin' ? 0.4 : 0.45), u * 0.1, h * 0.23, 'slot'),
          )
        for (let j = 1; j <= 3; j++)
          marks.push([
            [u * 0.08, h + t - j * h * 0.09],
            [u * 0.92, h + t - j * h * 0.09],
          ])
      } else if (id === 'pine') {
        for (let j = 1; j <= 3; j++)
          marks.push([
            [u * 0.31, h * j * 0.21],
            [u * 0.5, h * (j * 0.21 - 0.08)],
            [u * 0.69, h * j * 0.21],
          ])
      } else if (id === 'obelisk') marks.push(...emblem(id, u / 2, h * 0.45, u * 0.26))
      else if (id === 'ridge')
        marks.push(
          local(
            [
              [0.17, 0.3],
              [0.27, 0.38],
              [0.34, 0.32],
              [0.41, 0.42],
              [0.51, 0.36],
            ],
            0,
            0,
            u,
          ),
        )
      else
        for (const s of [0.53, 0.74])
          marks.push([
            [u * 0.07, h * s],
            [u * 0.93, h * s],
          ])
      add(
        'piece' + (member?.id ?? i),
        rack ? 'Ход ' + (i + 1) + ' · ' + member.name : 'Силуэт ' + (i + 1),
        2,
        [x + 3, 0, (d - t) / 2],
        u,
        h + t,
        {
          outline: [outline],
          cuts,
          engrave: marks,
        },
      )
    }
  }
  return list
}

// Profiles run from left to right along the upper edge, Y up from the shoulder.
const profiles = {
  guild: [
    [0, 0],
    [0, 1],
    [0.17, 1],
    [0.17, 0.83],
    [0.38, 0.83],
    [0.38, 1],
    [0.62, 1],
    [0.62, 0.83],
    [0.83, 0.83],
    [0.83, 1],
    [1, 1],
    [1, 0],
  ],
  notch: [
    [0, 0],
    [0, 0.88],
    [0.2, 0.8],
    [0.45, 1],
    [0.55, 1],
    [0.8, 0.8],
    [1, 0.88],
    [1, 0],
  ],
  banner: [
    [0, 0],
    [0, 0.8],
    [0.5, 1],
    [1, 0.8],
    [1, 0],
  ],
  enemy: [
    [0, 0],
    [0, 1],
    [0.5, 0.77],
    [1, 1],
    [1, 0],
  ],
  turn: [
    [0, 0],
    [0, 0.86],
    [0.14, 1],
    [0.86, 1],
    [1, 0.86],
    [1, 0],
  ],
  pine: [
    [0, 0],
    [0, 0.06],
    [0.26, 0.36],
    [0.1, 0.36],
    [0.34, 0.65],
    [0.21, 0.65],
    [0.46, 1],
    [0.54, 1],
    [0.79, 0.65],
    [0.66, 0.65],
    [0.9, 0.36],
    [0.74, 0.36],
    [1, 0.06],
    [1, 0],
  ],
  ruin: [
    [0, 0],
    [0, 1],
    [0.28, 1],
    [0.28, 0.87],
    [0.61, 0.87],
    [0.61, 0.62],
    [0.8, 0.62],
    [0.8, 0.42],
    [1, 0.42],
    [1, 0],
  ],
  gate: [
    [0, 0],
    [0, 1],
    [0.18, 1],
    [0.18, 0.8],
    [0.82, 0.8],
    [0.82, 1],
    [1, 1],
    [1, 0],
  ],
  tower: [
    [0, 0],
    [0, 1],
    [0.18, 1],
    [0.18, 0.84],
    [0.4, 0.84],
    [0.4, 1],
    [0.6, 1],
    [0.6, 0.84],
    [0.82, 0.84],
    [0.82, 1],
    [1, 1],
    [1, 0],
  ],
  ridge: [
    [0, 0],
    [0, 0.12],
    [0.26, 0.66],
    [0.36, 0.51],
    [0.61, 1],
    [0.66, 1],
    [1, 0.09],
    [1, 0],
  ],
  obelisk: [
    [0, 0],
    [0, 0.14],
    [0.15, 0.14],
    [0.2, 0.83],
    [0.46, 1],
    [0.54, 1],
    [0.8, 0.83],
    [0.85, 0.14],
    [1, 0.14],
    [1, 0],
  ],
  fence: [
    [0, 0],
    ...seq(5, (i) => [
      [i / 5, 0.7],
      [i / 5 + 0.08, 1],
      [i / 5 + 0.12, 1],
      [i / 5 + 0.2, 0.7],
    ]).flat(),
    [1, 0],
  ],
  chapel: [
    [0, 0],
    [0, 0.68],
    [0.4, 0.88],
    [0.4, 1],
    [0.6, 1],
    [0.6, 0.88],
    [1, 0.68],
    [1, 0],
  ],
  mage: [
    [0.09, 0],
    [0.2, 0.49],
    [0, 0.49],
    [0, 0.56],
    [0.22, 0.64],
    [0.42, 1],
    [0.61, 1],
    [0.79, 0.64],
    [1, 0.56],
    [1, 0.49],
    [0.8, 0.49],
    [0.91, 0],
  ],
  knight: [
    [0.1, 0],
    [0.14, 0.4],
    [0, 0.65],
    [0.24, 0.69],
    [0.24, 0.88],
    [0.42, 1],
    [0.58, 1],
    [0.76, 0.88],
    [0.76, 0.69],
    [1, 0.65],
    [0.86, 0.4],
    [0.9, 0],
  ],
  ghost: [
    [0, 0],
    [0.08, 0.76],
    [0.22, 0.91],
    [0.4, 1],
    [0.6, 1],
    [0.78, 0.91],
    [0.92, 0.76],
    [1, 0],
  ],
  golem: [
    [0.06, 0],
    [0.12, 0.52],
    [0, 0.52],
    [0, 0.82],
    [0.3, 0.82],
    [0.3, 1],
    [0.7, 1],
    [0.7, 0.82],
    [1, 0.82],
    [1, 0.52],
    [0.88, 0.52],
    [0.94, 0],
  ],
  slime: [
    [0, 0],
    [0, 0.4],
    [0.12, 0.75],
    [0.34, 1],
    [0.66, 1],
    [0.88, 0.75],
    [1, 0.4],
    [1, 0],
  ],
}

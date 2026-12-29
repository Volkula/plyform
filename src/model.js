import { detailed } from './detail.js'
import { configureMotion } from './motion.js'
import { dungeonParts } from './dungeon.js'
import { mountAxles, mountMagnets } from './axles.js'
import C from 'clipper-lib'
import { kitParts } from './kits.js'
import { inkOf } from './glyphs.js'
import { counterDefaults, counterParts } from './counter.js'

// Millimetres in the editor. Integer micrometres inside Clipper.
const S = 1000
const vec = (p) => p.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }))
const mm = (p) => p.map(({ X, Y }) => [X / S, Y / S])
export const area = (p) => C.Clipper.Area(vec(p)) / S ** 2
const positive = (p) => (area(p) < 0 ? [...p].reverse() : p)
export const rect = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
]
export const round = (n) => Math.round(n * 1000) / 1000
export function bounds(paths) {
  let x = Infinity,
    y = Infinity,
    X = -Infinity,
    Y = -Infinity
  for (const path of paths)
    for (const [a, b] of path) {
      x = Math.min(x, a)
      y = Math.min(y, b)
      X = Math.max(X, a)
      Y = Math.max(Y, b)
    }
  return { x, y, w: round(X - x), h: round(Y - y) }
}
export function rounded(x, y, w, h, r) {
  r = Math.min(w / 2, h / 2, Math.max(0, r))
  if (!r) return rect(x, y, w, h)
  const points = []
  for (let i = 0; i < 4; i++) {
    const n = Math.max(6, Math.ceil(Math.sqrt(r) * 3))
    for (let j = 0; j <= n; j++) {
      const a = ((i + j / n) * Math.PI) / 2
      points.push([
        x + (i === 0 || i === 3 ? w - r : r) + r * Math.cos(a),
        y + (i < 2 ? h - r : r) + r * Math.sin(a),
      ])
    }
  }
  return points
}
function boolean(subject, clips = [], operation = C.ClipType.ctDifference, even = false) {
  const c = new C.Clipper(),
    result = []
  c.StrictlySimple = true
  c.AddPaths(subject.map(vec), C.PolyType.ptSubject, true)
  c.AddPaths(clips.map(positive).map(vec), C.PolyType.ptClip, true)
  c.Execute(
    operation,
    result,
    even ? C.PolyFillType.pftEvenOdd : C.PolyFillType.pftNonZero,
    C.PolyFillType.pftNonZero,
  )
  return result.map(mm)
}
export const normalize = (paths) => boolean(paths, [], C.ClipType.ctUnion, true)
export function offset(paths, delta) {
  if (!delta) return paths
  const c = new C.ClipperOffset(5),
    out = []
  c.AddPaths(paths.map(vec), C.JoinType.jtMiter, C.EndType.etClosedPolygon)
  c.Execute(out, delta * S)
  return out.map(mm)
}
export function islands(paths) {
  const shapes = paths.filter((p) => area(p) > 0).map((p) => [p])
  shapes.sort((a, b) => area(a[0]) - area(b[0]))
  for (const hole of paths.filter((p) => area(p) < 0)) {
    shapes.find(([outer]) => C.Clipper.PointInPolygon(vec(hole)[0], vec(outer)))?.push(hole)
  }
  return shapes
}

// Axis order is X right, Y up, Z towards the front. Local coordinates are U,V.
export const basis = [
  [2, 1, 0],
  [0, 2, 1],
  [0, 1, 2],
]
export const names = ['Поперечина', 'Полка', 'Панель']
export const panel = (id, name, axis, pos, w, h, extra = {}) => ({
  id,
  name,
  axis,
  pos,
  w,
  h,
  r: 0,
  cuts: [],
  ...extra,
})
export function preset(type = 'tray') {
  const p = {
    version: 1,
    type,
    name: 'Органайзер',
    w: 220,
    d: 150,
    h: 86,
    t: 4,
    pitch: 14,
    kerf: 0.15,
    fit: 0.1,
    weak: 2,
    cols: 2,
    rows: 1,
    lid: false,
    joints: true,
    handle: true,
    extra: [],
    changes: {},
    sheetW: 600,
    sheetH: 400,
  }
  if (type === 'counter') Object.assign(p, counterDefaults())
  if (type === 'box') Object.assign(p, { name: 'Шкатулка', cols: 0, rows: 0, lid: true, handle: false })
  if (type === 'shelf')
    Object.assign(p, { name: 'Стеллаж', w: 270, h: 210, d: 100, cols: 1, rows: 2, handle: false })
  if (type === 'hinge')
    Object.assign(p, {
      name: 'Осевая петля',
      w: 150,
      d: 90,
      h: 36,
      cols: 0,
      rows: 0,
      handle: false,
      angle: 45,
      bore: 4.2,
    })
  if (type === 'blank' || type === 'bend') {
    Object.assign(p, {
      name: type === 'bend' ? 'Гибкая петля' : 'Новый проект',
      cols: 0,
      rows: 0,
      handle: false,
    })
    p.extra.push(
      panel(
        'start',
        type === 'bend' ? 'Гибкая панель' : 'Основание',
        type === 'bend' ? 2 : 1,
        [0, 0, 0],
        200,
        120,
        type === 'bend' ? { bend: { angle: 100, radius: 32, step: 3, bridge: 3 } } : {},
      ),
    )
  }
  return p
}
export function partsOf(p) {
  const { w, h, d, t } = p,
    list = []
  const add = (...args) => list.push(panel(...args))
  if (p.type === 'dungeon') list.push(...dungeonParts(p, panel))
  else if (p.type === 'kit') list.push(...kitParts(p, panel, rounded))
  else if (p.type === 'counter') {
    list.push(...counterParts(p, panel, rounded))
  } else if (p.type === 'hinge') {
    // The pivot sits in the 26 mm gap between leaves. The pin is purchased stock.
    add('fixed', 'Нижняя створка', 1, [0, 0, 0], w, d)
    add('leaf', 'Подвижная створка', 1, [0, 0, d + 26], w, d, { moving: true })
    for (let i = 0; i < 4; i++) {
      const moving = Boolean(i % 2),
        z = moving ? d + 2 : d - 48
      const x = i < 2 ? w * 0.22 : w * 0.78
      add(
        'lug' + i,
        'Проушина ' + (i + 1),
        0,
        [round(x + (moving ? 0.6 : -0.6) * t - t / 2), 0, z],
        72,
        36,
        { moving, cuts: [{ kind: 'circle', x: d + 13 - z, y: 24, w: p.bore, h: p.bore, auto: true }] },
      )
    }
  } else if (!['blank', 'bend'].includes(p.type)) {
    add('base', 'Дно', 1, [0, 0, 0], w, d)
    if (p.lid && p.overlay && p.type !== 'shelf') {
      const over = p.overhang ?? 2
      add('top', 'Накладная крышка', 1, [-over, h + (p.lidGap ?? 0), 0], w + 2 * over, d + over)
    } else if (p.lid || p.type === 'shelf') add('top', 'Крышка', 1, [0, h - t, 0], w, d)
    if (p.type !== 'shelf') add('front', 'Передняя стенка', 2, [0, 0, d - t], w, h)
    add('back', 'Задняя стенка', 2, [0, 0, 0], w, h)
    add('left', 'Левая стенка', 0, [0, 0, 0], d, h)
    add('right', 'Правая стенка', 0, [w - t, 0, 0], d, h)
    for (let i = 1; i <= p.cols; i++)
      add('col' + i, 'Перегородка ' + i, 0, [round(((w - t) * i) / (p.cols + 1)), 0, 0], d, h)
    for (let j = 1; j <= p.rows; j++) {
      if (p.type === 'shelf')
        add('row' + j, 'Полка ' + j, 1, [0, round(((h - t) * j) / (p.rows + 1)), 0], w, d)
      else add('row' + j, 'Разделитель ' + j, 2, [0, 0, round(((d - t) * j) / (p.rows + 1))], w, h)
    }
  }
  return [...list, ...p.extra]
    .map((a) => {
      const item = { ...a, ...p.changes[a.id] }
      if (p.type === 'hinge' && a.moving) item.pivot = { y: 24, z: d + 13, angle: p.angle }
      if (p.type === 'hinge' && a.id.startsWith('lug') && item.cuts !== a.cuts)
        item.cuts = [a.cuts[0], ...item.cuts]
      if (a.kitPart && a.cuts.length && item.cuts !== a.cuts) item.cuts = [...a.cuts, ...item.cuts]
      if (p.handle && ['front', 'back'].includes(item.id)) {
        const width = Math.min(56, item.w * 0.26),
          height = Math.min(16, item.h * 0.19)
        item.cuts = [
          { kind: 'slot', x: item.w / 2, y: item.h * 0.71, w: width, h: height, auto: true },
          ...item.cuts,
        ]
      }
      return item
    })
    .filter((a) => !a.deleted)
    .reduce((parts, a) => {
      const parent = parts.find((q) => q.id === a.anchor?.parent)
      if (parent) {
        const link = snap(parent, a.anchor.edge, p.t, a.id)
        Object.assign(
          a,
          { pos: link.pos, w: link.w, h: link.h, axis: link.axis, pivot: parent.pivot },
          p.changes[a.id],
        )
      }
      a = detailed(a)
      const [u, v, n] = basis[a.axis],
        size = []
      size[u] = a.w
      size[v] = a.h
      size[n] = p.t
      parts.push({
        ...a,
        size,
        end: a.pos.map((x, i) => round(x + size[i])),
        notches: [],
        warnings: [],
        links: [],
      })
      return parts
    }, [])
}
export function snap(part, edge, t, id) {
  const [u, v] = basis[part.axis],
    axis = edge % 2 === 0 ? u : v
  const pos = [...part.pos]
  if (edge >= 2) pos[axis] = round(part.end[axis] - t)
  const dims = [...part.size]
  dims[part.axis] = Math.max(50, round(Math.min(part.w, part.h) * 0.7))
  const [a, b] = basis[axis]
  return panel(id, names[axis], axis, pos, dims[a], dims[b], { anchor: { parent: part.id, edge } })
}
function joint(a, b, p) {
  if (a.managed || b.managed || a.journal || b.journal) return
  if (a.counter && b.counter) return
  if (a.kitPart && b.kitPart && (a.id === 'rail' || a.id.startsWith('foot')) && b.id.startsWith('piece'))
    return
  if (!!a.pivot !== !!b.pivot) return
  const lo = a.pos.map((x, i) => Math.max(x, b.pos[i]))
  const hi = a.end.map((x, i) => Math.min(x, b.end[i]))
  if (hi.some((x, i) => x - lo[i] < 0.001)) return
  const warn = (msg) => {
    for (const q of [a, b]) q.warnings.push(msg)
  }
  if (a.axis === b.axis) {
    warn('Наложение панелей')
    return
  }
  if (a.bend || b.bend) {
    warn('Проверьте стык с гибкой панелью')
    return
  }
  if (a.outline || b.outline) {
    warn('Стык с импортированным контуром вручную')
    return
  }
  const k = 3 - a.axis - b.axis,
    L = hi[k] - lo[k]
  if ([a.axis, b.axis].some((i) => hi[i] - lo[i] < p.t - 0.001)) {
    warn('Неполное пересечение')
    return
  }
  const inside = (q, i) => lo[i] > q.pos[i] + 0.001 && hi[i] < q.end[i] - 0.001
  const ai = inside(a, b.axis),
    bi = inside(b, a.axis)
  // The host keeps both corners. Interior crosses use complementary half-laps.
  const [host, tooth] = bi && !ai ? [b, a] : [a, b]
  const notch = (q, start, end) => {
    const [u, v] = basis[q.axis]
    const x = lo.slice(),
      y = hi.slice()
    x[k] += start
    y[k] = lo[k] + end
    for (const i of [u, v]) {
      if (x[i] > q.pos[i] + 0.001) x[i] -= p.fit / 2
      if (y[i] < q.end[i] - 0.001) y[i] += p.fit / 2
    }
    q.notches.push(rect(x[u] - q.pos[u], x[v] - q.pos[v], y[u] - x[u], y[v] - x[v]))
  }
  if (ai && bi) {
    notch(a, 0, L / 2)
    notch(b, L / 2, L)
  } else if (!p.joints || L < 4 * p.t) {
    notch(tooth, 0, L)
    if (p.joints) warn('Короткий стык без шипов')
  } else {
    const margin = p.t,
      n = Math.max(3, Math.floor((L - 2 * margin) / p.pitch / 2) * 2 + 1)
    const step = (L - 2 * margin) / n
    for (let j = 0; j < n; j++)
      notch(j % 2 ? host : tooth, j ? margin + j * step : 0, j === n - 1 ? L : margin + (j + 1) * step)
    if (step - p.fit < p.weak) warn('Узкий шип')
  }
  a.links.push(b.id)
  b.links.push(a.id)
}
export function cutPath(c) {
  if (c.kind === 'path') return c.points
  const h = c.kind === 'circle' ? c.w : c.h
  return rounded(c.x - c.w / 2, c.y - h / 2, c.w, h, c.kind === 'rect' ? 0 : Math.min(c.w, h) / 2)
}
export function bendInfo(q) {
  const b = q.bend,
    angle = (b.angle * Math.PI) / 180
  const length = Math.min(q.w - 4, angle * b.radius)
  return { angle, length, radius: length / angle, start: (q.w - length) / 2, end: (q.w + length) / 2 }
}
function slots(q, p) {
  const { step, bridge } = q.bend,
    { length, start, radius } = bendInfo(q)
  if (radius < q.bend.radius - 0.01) q.warnings.push('Радиус уменьшен до ' + round(radius) + ' мм')
  if (radius < 4 * p.t || step - p.kerf < p.weak || bridge < p.weak)
    q.warnings.push('Проверьте радиус и перемычки петли')
  const n = Math.floor(length / step),
    span = Math.max(14, bridge * 3)
  if (q.w < 10 || q.h < 10 || n * Math.ceil(q.h / span) > 3000)
    throw Error('Измените габариты или увеличьте шаг гиба. Лимит 3000 прорезей.')
  const width = Math.max(0.45, p.kerf + 0.25),
    paths = []
  for (let i = 0; i < n; i++) {
    const x = start + ((i + 0.5) * length) / n
    for (let y = i % 2 ? -span / 2 : 0; y < q.h; y += span) {
      const y0 = Math.max(bridge, y + bridge / 2),
        y1 = Math.min(q.h - bridge, y + span - bridge / 2)
      if (y1 - y0 > 2) paths.push(rect(x - width / 2, y0, width, y1 - y0))
    }
  }
  if (!paths.length) q.warnings.push('Нет прорезей для гиба')
  return paths
}
// Artwork coordinates follow the front of the cutting sheet, including on vertical parts.
export function artLines(layer) {
  const source = layer.lines ?? inkOf(layer.text)
  if (!source.length) return []
  const { x, y, w, h } = bounds(source)
  const factor = layer.size / Math.max(w, h, 0.001),
    a = (layer.angle * Math.PI) / 180
  const c = factor * Math.cos(a),
    s = factor * Math.sin(a)
  return source.map((g) =>
    g.map(([u, v]) => {
      const dx = (u - x - w / 2) * (layer.scaleX ?? 1),
        dy = (v - y - h / 2) * (layer.scaleY ?? 1)
      return [round(layer.x + dx * c - dy * s), round(layer.y + dy * c + dx * s)]
    }),
  )
}
export const flatten = (q, paths) =>
  q.axis === 1 ? paths : paths.map((g) => g.map(([x, y]) => [x, round(q.h - y)]).reverse())
export function templateMarks(q, masks = q.masks) {
  if (!masks?.length) return q.originalMarks
  return clipArt(
    q.originalMarks,
    masks.map(([x, y, w, h]) => rect(x * q.w, y * q.h, w * q.w, h * q.h)),
    true,
  )
}
export function clipArt(paths, shape, subtract = false) {
  if (!paths.length || !shape.length) return []
  const c = new C.Clipper(),
    tree = new C.PolyTree()
  // An open path can have consecutive points that coincide after rounding.
  // Remove zero-length edges before passing paths into Clipper.
  const clean = paths
    .map((path) => vec(path).filter(({ X, Y }, i, g) => !i || X !== g[i - 1].X || Y !== g[i - 1].Y))
    .filter((g) => g.length > 1)
  if (!c.AddPaths(clean, C.PolyType.ptSubject, false)) return []
  c.AddPaths(shape.map(vec), C.PolyType.ptClip, true)
  c.Execute(
    subtract ? C.ClipType.ctDifference : C.ClipType.ctIntersection,
    tree,
    C.PolyFillType.pftNonZero,
    C.PolyFillType.pftNonZero,
  )
  return C.Clipper.OpenPathsFromPolyTree(tree).map(mm)
}
function finish(q, p) {
  const base = q.outline || [rounded(0, 0, q.w, q.h, q.r)]
  const body = boolean(base, q.notches)
  const holes = q.cuts.map(cutPath)
  const mountingHole = (c) => c.axle !== undefined || c.magnet !== undefined
  if (q.cuts.some(mountingHole)) {
    const material = body.filter((path) => area(path) > 0)
    const discs = [
      ...body.filter((path) => area(path) < 0),
      ...holes.filter((_, i) => !mountingHole(q.cuts[i])),
    ]
    q.cuts.forEach((c, i) => {
      if (!mountingHole(c)) return
      const hole = holes[i],
        rim = offset([hole], 0.05)
      if (
        boolean(rim, material).length ||
        (discs.length && boolean(rim, discs, C.ClipType.ctIntersection).length)
      )
        throw Error(
          (c.magnet === undefined ? 'Ось' : 'Магнит') + ' вне материала или на вырезе · ' + q.name,
        )
      discs.push(hole)
    })
  }
  if (
    holes.some(
      (hole) => q.notches.length && boolean([hole], q.notches, C.ClipType.ctIntersection).length,
    )
  ) {
    q.warnings.push('Вырез пересекает стык')
  }
  q.slits = q.bend ? slots(q, p) : []
  q.paths = boolean(body, [...holes, ...q.slits])
  // Morphological opening removes narrow necks, webs and isolated thin strips.
  const limit = p.weak / 2 - 0.005
  const core = offset(q.paths, -limit)
  const restored = offset(core, limit + 0.02)
  const diff = new C.Clipper(),
    out = []
  diff.AddPaths(q.paths.map(vec), C.PolyType.ptSubject, true)
  diff.AddPaths(restored.map(vec), C.PolyType.ptClip, true)
  diff.Execute(C.ClipType.ctDifference, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
  q.risks = out.map(mm).filter((g) => Math.abs(area(g)) > 0.15)
  if (q.risks.length) q.warnings.push('Перемычка тоньше ' + p.weak + ' мм')
  if (holes.some((g) => !boolean([g], body, C.ClipType.ctIntersection).length))
    q.warnings.push('Вырез вне детали')
  if (q.paths.filter((g) => area(g) > 0).length > 1) q.warnings.push('Деталь распалась на части')
  q.tool = offset(q.paths, p.kerf / 2)
  q.flatTool = flatten(q, q.tool)
  q.flatRisks = flatten(q, q.risks)
  if (q.framed) {
    const frames = [1.35, 2.2].flatMap((d) =>
      offset(q.outline, (-d * p.diameter) / 50).map((g) => [...g, g[0]]),
    )
    q.engrave = clipArt([...frames, ...q.engrave], q.paths)
  }
  if ((q.fine || q.kitPart || (q.clipFace && !q.framed)) && q.engrave?.length)
    q.engrave = clipArt(q.engrave, flatten(q, q.paths))
  q.originalMarks = q.engrave || []
  if (q.art?.length || q.hideMarks || q.masks?.length) {
    const custom = clipArt((q.art || []).flatMap(artLines), flatten(q, q.paths))
    q.engrave = [...(q.hideMarks ? [] : templateMarks(q)), ...custom]
    if (q.art?.length && !custom.length) q.warnings.push('Гравировка вне материала')
  }
  if (!q.tool.length || q.tool.length !== q.paths.length)
    q.warnings.push('Контур исчез при компенсации реза')
  q.warnings = [...new Set(q.warnings)]
  q.cnt = q.paths.filter((g) => area(g) < 0).length
  q.len = q.tool.reduce(
    (s, g) =>
      s +
      g.reduce((sum, [x, y], i) => {
        const [a, b] = g[(i + 1) % g.length]
        return sum + Math.hypot(x - a, y - b)
      }, 0),
    0,
  )
  return q
}
export function panelRisks(p) {
  return counterParts(p, panel, rounded, true).flatMap(
    (q) => finish({ ...q, notches: [], warnings: [], framed: false }, p).risks,
  )
}
export function compute(p) {
  const parts = partsOf(p)
  mountAxles(parts, p, basis)
  mountMagnets(parts, p, basis)
  configureMotion(parts, p)
  const loose = parts.filter((q) => !q.managed)
  loose.forEach((a, i) => loose.slice(i + 1).forEach((b) => joint(a, b, p)))
  for (const q of parts) finish(q, p)
  return parts
}
export function layout(parts, width, height) {
  const sheets = [[]],
    gap = 4
  let x = gap,
    y = gap,
    row = 0
  for (const q of [...parts].sort((a, b) => b.h - a.h)) {
    if (!q.tool.length) throw Error('Пустая деталь «' + q.name + '»')
    const box = bounds(q.flatTool)
    if (box.w + 2 * gap > width || box.h + 2 * gap > height)
      throw Error('Увеличьте лист для детали «' + q.name + '»')
    if (x + box.w + gap > width) {
      x = gap
      y += row + gap
      row = 0
    }
    if (y + box.h + gap > height) {
      sheets.push([])
      x = y = gap
      row = 0
    }
    sheets.at(-1).push({ q, x: round(x - box.x), y: round(y - box.y) })
    x += box.w + gap
    row = Math.max(row, box.h)
  }
  return sheets
}

export function gauge(t, kerf) {
  const p = preset('blank')
  const pitch = Math.max(10, t + 5)
  const w = 8 * pitch
  const cuts = Array.from({ length: 7 }, (_, i) => ({
    kind: 'rect',
    x: (i + 1) * pitch,
    y: 5,
    w: round(t + (i - 3) * 0.05),
    h: 16,
  }))
  // Round index hole marks the narrowest slot, even if the piece is flipped.
  cuts.push({ kind: 'circle', x: 6, y: 20, w: 3, h: 3 })
  Object.assign(p, {
    name: 'Калибр ' + t + ' мм',
    t,
    kerf,
    sheetW: w + 10,
    sheetH: 55,
    extra: [
      panel('comb', 'Калибр', 1, [0, 0, 0], w, 26, { cuts }),
      panel('sample', 'Образец', 1, [0, 0, 32], 30, 14),
    ],
  })
  return p
}

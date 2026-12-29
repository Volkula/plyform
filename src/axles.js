import { hingeLine } from './motion.js'
// A journal rotates about the panel normal. Its optional stationary mate
// receives a coaxial clearance hole in the same flat coordinate system.
export const canPivot = (q) =>
  q && !q.managed && !q.pivot && !q.bend && !q.counter && !q.anchor && !q.id.startsWith('lug')
export function mountAxles(parts, p, basis) {
  for (const [index, a] of (p.axles || []).entries()) {
    const moving = parts.find((q) => q.id === a.part),
      base = a.base && parts.find((q) => q.id === a.base)
    if (
      !canPivot(moving) ||
      (a.base &&
        (!canPivot(base) ||
          base.axis !== moving.axis ||
          Math.abs(base.pos[base.axis] - moving.pos[moving.axis]) < p.t - 0.001))
    )
      throw Error('Для оси нужны параллельные детали в разных слоях. Измените или снимите ось.')
    const [u, v, n] = basis[moving.axis]
    const loc = [...moving.pos]
    loc[u] += a.x
    loc[v] += a.y
    const add = (q, gap) => {
      const w = a.diameter + gap
      q.cuts = [
        ...q.cuts,
        { kind: 'circle', x: loc[u] - q.pos[u], y: loc[v] - q.pos[v], w, h: w, auto: true, axle: index },
      ]
    }
    add(moving, 0.45)
    if (base) add(base, 0.15)
    const end = base ? base.pos[n] : loc[n]
    const length = Math.abs(loc[n] - end) + p.t + 2
    loc[n] = Math.min(loc[n], end) - 1
    moving.journal = { ...a, index, loc, length }
  }
}
export function mountMagnets(parts, p, basis) {
  for (const [index, m] of (p.magnetPairs || []).entries()) {
    const a = parts.find((q) => q.id === m.part),
      b = m.base && parts.find((q) => q.id === m.base)
    if (
      !canPivot(a) ||
      a.journal ||
      (m.base &&
        (!canPivot(b) ||
          b.journal ||
          a.axis !== b.axis ||
          Math.abs(a.pos[a.axis] - b.pos[a.axis]) < p.t - 0.001))
    )
      throw Error('Для магнитов нужны плоские параллельные детали в разных слоях')
    const [u, v] = basis[a.axis]
    for (const q of b ? [a, b] : [a]) {
      const w = m.diameter + m.gap
      q.cuts = [
        ...q.cuts,
        {
          kind: 'circle',
          x: a.pos[u] + m.x - q.pos[u],
          y: a.pos[v] + m.y - q.pos[v],
          w,
          h: w,
          auto: true,
          magnet: index,
        },
      ]
    }
  }
}
// Guide holes for a fixed pin. Recompute the projection through intermediate
// parallel panels every time either endpoint or the thickness changes.
export function mountDowels(parts, p, basis) {
  for (const [index, d] of (p.dowels || []).entries()) {
    const a = parts.find((q) => q.id === d.part),
      b = d.base ? parts.find((q) => q.id === d.base) : a
    if (
      !canPivot(a) ||
      !canPivot(b) ||
      a.axis !== b.axis ||
      (d.base && Math.abs(a.pos[a.axis] - b.pos[a.axis]) < p.t - 0.001)
    )
      throw Error('Для штифта нужны параллельные панели в разных слоях')
    const [u, v, n] = basis[a.axis],
      loc = a.pos.slice(),
      w = d.diameter + d.gap
    loc[u] += d.x
    loc[v] += d.y
    loc[n] = Math.min(a.pos[n], b.pos[n])
    const end = Math.max(a.pos[n], b.pos[n]) + p.t
    for (const q of parts) {
      if (
        q !== a &&
        q !== b &&
        (q.pos[n] >= end - 0.001 ||
          q.end[n] <= loc[n] + 0.001 ||
          [u, v].some((k) => q.pos[k] > loc[k] + w / 2 || q.end[k] < loc[k] - w / 2))
      )
        continue
      if (
        !canPivot(q) ||
        q.axis !== n ||
        q.journal ||
        q.swing ||
        q.pos[n] < loc[n] - 0.001 ||
        q.end[n] > end + 0.001
      )
        throw Error('Штифт пересекает неподходящую деталь · ' + q.name)
      q.cuts = [
        ...q.cuts,
        {
          kind: 'circle',
          x: loc[u] - q.pos[u],
          y: loc[v] - q.pos[v],
          w,
          h: w,
          auto: true,
          dowel: index,
        },
      ]
    }
    ;(a.pins ??= []).push({ index, loc, diameter: d.diameter, length: end - loc[n] })
  }
}
export function rods(parts, p, basis) {
  const rods = []
  function add(q, point, d, length) {
    const pos = point.slice(),
      size = []
    const [u, v, n] = basis[q.axis]
    pos[u] -= d / 2
    pos[v] -= d / 2
    size[u] = size[v] = d
    size[n] = length
    const profile = Array.from({ length: 32 }, (_, i) => [
      (d / 2) * (1 + Math.cos((i * Math.PI) / 16)),
      (d / 2) * (1 + Math.sin((i * Math.PI) / 16)),
    ])
    rods.push({
      id: 'pin-' + q.id,
      owner: q.id,
      pos,
      size,
      axis: n,
      w: d,
      h: d,
      length,
      paths: [profile],
      metal: true,
      risks: [],
    })
  }
  for (const q of parts) {
    if (q.hidden) continue
    for (const pin of q.pins || []) add(q, pin.loc, pin.diameter, pin.length)
    if (q.swing?.pin) {
      const { alongY, axis, z } = hingeLine(q, p.t),
        [u, v, n] = basis[q.axis],
        point = q.pos.slice()
      point[alongY ? u : v] += axis
      point[n] += z
      add({ id: q.id, axis: alongY ? v : u }, point, q.swing.pin, alongY ? q.h : q.w)
    }
    if (q.journal) add(q, q.journal.loc, q.journal.diameter, q.journal.length)
    if (q.timewheel) add(q, [0, q.pos[1] + q.h / 2, -1.5 * p.t - 1.3], p.bore ?? 3, 3 * p.t + 2.6)
    if (q.wheel !== undefined)
      add(q, [q.pos[0] + q.w / 2, -1, q.pos[2] + q.h / 2], p.axle, p.t * 3 + p.gap + 2)
    if (p.type === 'hinge' && q.id === 'lug0')
      add(q, [p.w * 0.22 - 2 * p.t, 24, p.d + 13], p.bore - 0.25, p.w * 0.56 + 4 * p.t)
  }
  return rods
}

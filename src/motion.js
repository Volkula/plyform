export const edges = ['left', 'right', 'top', 'bottom']
export const edgeNames = ['Слева', 'Справа', 'Сверху', 'Снизу']
export function defaultSwing(q) {
  return {
    edge: q.axis === 1 ? 'top' : 'left',
    angle: 0,
    low: 0,
    high: 120,
    inset: 0,
    offset: 0,
    pin: 0,
  }
}
export const canSwing = (q) =>
  q && !q.bend && !q.fold && !q.pivot && !q.journal && !q.timewheel && q.wheel === undefined
export function configureMotion(parts, p) {
  for (const q of parts) {
    if (!canSwing(q)) {
      if (q.swing)
        throw Error('Сначала снимите другую ось или отключите гибку у детали «' + q.name + '».')
      continue
    }
    const auto = q.gate || (q.id === 'top' && p.lid)
    if (q.swing === undefined && auto) q.swing = defaultSwing(q)
  }
}
// The hinge line is parallel to a local edge. A positive opening moves
// the opposite edge towards the engraved side, regardless of the panel plane.
export function hingeLine(q, t) {
  const { edge, inset, offset } = q.swing
  const alongY = edge === 'left' || edge === 'right'
  const high = edge === 'right' || edge === (q.axis === 1 ? 'bottom' : 'top')
  const size = alongY ? q.w : q.h
  return { alongY, axis: high ? size - inset : inset, sign: high ? -1 : 1, z: t + offset }
}
export function dragAngle(q, dx, dy, p) {
  const delta = Math.abs(dx) >= Math.abs(dy) ? dx : -dy
  if (q.timewheel) {
    const n = p.hours || 24
    return ((((p.hour || 0) + Math.round(delta / 14)) % n) + n) % n
  }
  const a = q.swing || q.fold || q.pivot || q.journal
  return Math.min(
    a.high ?? (q.fold ? 145 : 180),
    Math.max(a.low ?? (q.journal ? -180 : 0), Math.round(a.angle + delta * 0.55)),
  )
}
export function poseParts(parts, q, angle, p) {
  return parts.map((b) => {
    if (q.fold && b.fold) return { ...b, fold: { ...b.fold, angle } }
    if (q.pivot && b.pivot) return { ...b, pivot: { ...b.pivot, angle } }
    if (b !== q) return b
    if (q.timewheel) return { ...b, turn: (angle * 2 * Math.PI) / (p.hours || 24) }
    if (q.swing) return { ...b, swing: { ...b.swing, angle } }
    if (q.journal) return { ...b, journal: { ...b.journal, angle } }
    return b
  })
}

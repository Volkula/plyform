import { round } from './model.js'

// Invert the orthographic camera on the work plane. A nearly edge-on floor
// would amplify tiny pointer movements, so switch to the facing wall there.
export function dragDelta(camera, dx, dy, axis = null) {
  const { right, down, scale, eye } = camera
  const motion = [0, 0, 0]
  if (axis !== null) {
    const x = right[axis],
      y = down[axis]
    const n = x * x + y * y
    motion[axis] = (n < 0.025 ? -dy : (dx * x + dy * y) / n) / scale
    return { motion, axes: [axis] }
  }
  const axes = Math.abs(eye[1]) >= 0.22 ? [0, 2] : Math.abs(eye[2]) >= Math.abs(eye[0]) ? [0, 1] : [2, 1]
  const [u, v] = axes
  const det = (right[u] * down[v] - right[v] * down[u]) * scale
  motion[u] = (dx * down[v] - dy * right[v]) / det
  motion[v] = (dy * right[u] - dx * down[u]) / det
  return { motion, axes }
}

const overlaps = (part, pos, target, i) =>
  Math.min(pos[i] + part.size[i], target.end[i]) - Math.max(pos[i], target.pos[i])

// A finger joint needs a whole sheet thickness of intersection. Align the
// outer planes, not the gap between them. Do not magnetise onto occupied slots.
export function place(part, parts, delta, scale, magnetic = true) {
  const { motion, axes } = delta
  const raw = part.pos.map((x, i) => (motion[i] ? Math.round((x + motion[i]) * 10) / 10 : x))
  const free = { pos: raw, locks: [] }
  if (!magnetic || part.outline || part.bend || part.pivot) return free
  const radius = Math.min(18, 14 / scale)
  const fixed = new Set([part.id])
  for (const q of parts) if (fixed.has(q.anchor?.parent)) fixed.add(q.id)
  const others = parts.filter((q) => !fixed.has(q.id) && !q.hidden && !q.pivot)
  let best = null
  for (const q of others) {
    if (q.axis === part.axis || q.bend || q.outline) continue
    const pos = raw.slice(),
      locks = []
    let cost = 0
    for (const i of axes) {
      const a = q.pos[i],
        b = q.end[i] - part.size[i]
      const options = [a, b, (a + b) / 2]
      const value = options.sort((s, t) => Math.abs(raw[i] - s) - Math.abs(raw[i] - t))[0]
      const dist = Math.abs(value - raw[i])
      if (dist <= radius) {
        pos[i] = round(value)
        cost += dist
        locks.push(i)
      }
    }
    if (!locks.length) continue
    const k = 3 - q.axis - part.axis
    if (
      [q.axis, part.axis].some(
        (i) => overlaps(part, pos, q, i) < Math.min(part.size[i], q.size[i]) - 0.001,
      ) ||
      overlaps(part, pos, q, k) < Math.min(4 * part.size[part.axis], part.size[k], q.size[k]) - 0.001
    )
      continue
    if (
      others.some(
        (o) => o.axis === part.axis && [0, 1, 2].every((i) => overlaps(part, pos, o, i) > 0.001),
      )
    )
      continue
    const score = locks.length * radius * 2 - cost
    if (!best || score > best.score) best = { pos, locks, target: q.id, score }
  }
  return best || free
}

export function handlePoints(q, camera) {
  const [x, y] = camera.screen(q.pos.map((v, i) => v + q.size[i] / 2))
  return [0, 1, 2].map((i) => {
    const u = camera.right[i],
      v = camera.down[i],
      len = Math.hypot(u, v)
    return { x, y, dx: len < 0.15 ? 44 : (58 * u) / len, dy: len < 0.15 ? -44 : (58 * v) / len }
  })
}

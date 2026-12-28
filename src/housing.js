// Imported outlines are stored in mm. Only the editor's grid uses 50 units per nominal disc.
export const minRadius = 16,
  edgeGap = 1.5,
  runningGap = 1.5
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function projection([x, y], [u, v], [a, b]) {
  const dx = a - u,
    dy = b - v,
    t = Math.max(0, Math.min(1, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1)))
  return [u + t * dx, v + t * dy]
}
export function clearance(pt, path) {
  const [x, y] = pt
  let inside = false,
    d = Infinity,
    near
  let a = path.at(-1)
  for (const b of path) {
    if (b[1] > y !== a[1] > y && x < ((a[0] - b[0]) * (y - b[1])) / (a[1] - b[1]) + b[0])
      inside = !inside
    const q = projection(pt, a, b),
      s = (q[0] - x) ** 2 + (q[1] - y) ** 2
    if (s < d) {
      near = q
      d = s
    }
    a = b
  }
  return { distance: (inside ? 1 : -1) * Math.sqrt(d), near }
}
const cross = ([x, y], [u, v], [a, b]) => (u - x) * (b - y) - (v - y) * (a - x)
export function validOutline(path) {
  if (
    !Array.isArray(path) ||
    path.length < 3 ||
    path.length > 1000 ||
    !path.every(
      (pt) =>
        Array.isArray(pt) &&
        pt.length === 2 &&
        pt.every((n) => Number.isFinite(n) && Math.abs(n) <= 420),
    )
  )
    return false
  let area = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i],
      b = path[(i + 1) % path.length]
    area += a[0] * b[1] - a[1] * b[0]
    if (dist(a, b) < 0.002) return false
    const prev = path.at(i - 1)
    if (Math.abs(cross(prev, a, b)) < 1e-8 && dist(prev, b) < Math.max(dist(prev, a), dist(a, b)))
      return false
    for (let j = i + 2; j < path.length; j++) {
      if (!i && j === path.length - 1) continue
      const c = path[j],
        d = path[(j + 1) % path.length]
      if (
        [0, 1].some(
          (k) =>
            Math.max(a[k], b[k]) < Math.min(c[k], d[k]) || Math.max(c[k], d[k]) < Math.min(a[k], b[k]),
        )
      )
        continue
      if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) return false
    }
  }
  return Math.abs(area) > 2
}
export function dimensions(path) {
  const xs = path.map((pt) => pt[0]),
    ys = path.map((pt) => pt[1])
  const x = Math.min(...xs),
    y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
export function prepareOutline(path, tolerance = 0.03) {
  if (path.length < 3) throw Error('Нужно хотя бы три точки.')
  const { x, y, w, h } = dimensions(path)
  if (!w || !h) throw Error('Контур не имеет площади.')
  // Reduce successive straight segments without rounding off tight corners.
  const pts = path.map(([a, b]) => [a - x - w / 2, b - y - h / 2])
  const out = []
  for (const pt of pts) {
    if (out.length && dist(out.at(-1), pt) < tolerance) continue
    if (out.length > 1 && dist(out.at(-1), projection(out.at(-1), out.at(-2), pt)) < tolerance) out.pop()
    out.push(pt)
  }
  if (out.length > 1 && dist(out.at(-1), out[0]) < tolerance) out.pop()
  if (!validOutline(out))
    throw Error('Проверьте самопересечения и масштаб. До 1000 вершин, не более 840 × 840 мм.')
  return out
}
export function fitDiscs(centers, outline, nominal, auto, confined) {
  const margins = centers.map((pt) => clearance(pt, outline))
  const radii = centers.map((pt, i) => {
    if (!auto) return nominal / 2
    const max = Math.min(
      38,
      margins[i].distance - edgeGap,
      ...centers.map((q, j) => (i === j ? Infinity : (dist(pt, q) - runningGap) / 2)),
    )
    return Math.max(minRadius, Math.floor(max * 20 + 1e-6) / 20)
  })
  const issues = [],
    bad = new Set(),
    contacts = []
  for (const [i, pt] of centers.entries()) {
    if ((confined || auto) && margins[i].distance < radii[i] + edgeGap - 1e-5) {
      bad.add(i)
      contacts.push([pt, margins[i].near])
      issues.push(
        '№ ' +
          (i + 1) +
          ' · до края не хватает ' +
          Math.ceil((radii[i] + edgeGap - margins[i].distance) * 10) / 10 +
          ' мм',
      )
    }
    for (let j = 0; j < i; j++) {
      const gap = auto || confined ? runningGap : nominal * 0.03
      const missing = radii[i] + radii[j] + gap - dist(pt, centers[j])
      if (missing > 1e-5) {
        bad.add(i)
        bad.add(j)
        contacts.push([pt, centers[j]])
        issues.push(
          '№ ' + (j + 1) + ' и ' + (i + 1) + ' · раздвиньте на ' + Math.ceil(missing * 10) / 10 + ' мм',
        )
      }
    }
  }
  return { factors: radii.map((r) => r / 25), issues, bad, contacts }
}
// Try centred rows and columns first. On asymmetric shells also fit a grid of
// candidate centres by adding the point with the largest remaining clearance.
export function arrangeInside(path, slots, k) {
  const { x, y, w, h } = dimensions(path)
  const n = slots.length
  let best = null,
    score = -Infinity
  function consider(pts) {
    if (pts.length !== n) return
    const radii = pts.map((p, i) =>
      Math.min(
        38,
        clearance(p, path).distance - edgeGap,
        ...pts.map((q, j) => (i === j ? Infinity : (dist(p, q) - runningGap) / 2)),
      ),
    )
    const s = Math.min(...radii) + 0.001 * radii.reduce((a, b) => a + b, 0)
    if (s > score) {
      score = s
      best = pts
    }
  }
  for (let rows = 1; rows <= n; rows++) {
    const cols = Math.ceil(n / rows)
    consider(
      slots.map((_, i) => [
        x + (w * ((i % cols) + 0.5)) / cols,
        y + (h * (Math.floor(i / cols) + 0.5)) / rows,
      ]),
    )
  }
  const grid = [],
    step = Math.max(2, Math.max(w, h) / 55)
  for (let u = x + w / 2 - Math.floor(w / 2 / step) * step; u < x + w; u += step)
    for (let v = y + h / 2 - Math.floor(h / 2 / step) * step; v < y + h; v += step) {
      const pt = [u, v],
        d = clearance(pt, path).distance - edgeGap
      if (d > 0) grid.push({ pt, d })
    }
  for (const cap of [38, 28, 20, minRadius]) {
    const pts = []
    for (let i = 0; i < n; i++) {
      let pick,
        max = -Infinity
      for (const { pt, d } of grid) {
        const s = Math.min(cap, d, ...pts.map((q) => (dist(pt, q) - runningGap) / 2)) + 0.001 * d
        if (s > max) {
          max = s
          pick = pt
        }
      }
      if (!pick) break
      pts.push(pick)
    }
    consider(pts.sort((a, b) => a[0] - b[0]))
  }
  return best.map(([a, b], i) => [a / k, b / k, ...slots[i].slice(2)])
}

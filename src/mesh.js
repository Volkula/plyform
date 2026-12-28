import { hingeLine } from './motion.js'
import { foldPoint } from './master.js'
import { ShapeUtils, Vector2, Vector3 } from 'three'
import { basis, bendInfo, islands } from './model.js'
import { rotatePoint } from './counter.js'

export function world(q, point, t) {
  const [u, v, n] = basis[q.axis],
    out = q.pos.slice()
  let [x, y, z] = point
  if (q.journal)
    [x, y] = rotatePoint([x, y], q.journal.x, q.journal.y, (q.journal.angle * Math.PI) / 180)
  if (q.turn) [x, y] = rotatePoint([x, y], q.w / 2, q.h / 2, q.turn)
  if (q.bend) {
    const { start, end, radius } = q.curve || bendInfo(q)
    const s = Math.min(end, Math.max(start, x)),
      a = (s - start) / radius
    const r = radius - z + t / 2
    z = radius + t / 2 - Math.cos(a) * r + (x - s) * Math.sin(a)
    x = start + Math.sin(a) * r + (x - s) * Math.cos(a)
  }
  if (q.swing?.angle) {
    const h = hingeLine(q, t)
    const angle = (h.sign * q.swing.angle * Math.PI) / 180
    if (h.alongY) [x, z] = rotatePoint([x, z], h.axis, h.z, angle)
    else [y, z] = rotatePoint([y, z], h.axis, h.z, angle)
  }
  out[u] += x
  out[v] += y
  out[n] += z
  if (q.fold) [out[0], out[2]] = foldPoint(out[0], out[2], q.fold)
  if (q.pivot) {
    const a = (q.pivot.angle * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a)
    const dy = out[1] - q.pivot.y,
      dz = out[2] - q.pivot.z
    out[1] = q.pivot.y + dy * c + dz * s
    out[2] = q.pivot.z + dz * c - dy * s
  }
  return out
}

// Earcut can bridge several aligned holes with one long triangle edge.
// Restore intermediate vertices so each edge in the STL has exactly two faces.
function conform(faces, pts) {
  const index = new Map()
  function key(a, b) {
    return Math.min(a, b) * pts.length + Math.max(a, b)
  }
  for (const f of faces)
    for (let i = 0; i < 3; i++) {
      const k = key(f[i], f[(i + 1) % 3])
      if (index.has(k)) index.delete(k)
      else index.set(k, [f[i], f[(i + 1) % 3]])
    }
  const candidates = [...new Set([...index.values()].flat())]
  const sorted = [0, 1].map((k) => [...candidates].sort((a, b) => pts[a][k] - pts[b][k]))
  const output = []
  const queue = [...faces]
  outer: while (queue.length) {
    const f = queue.pop()
    for (let i = 0; i < 3; i++) {
      const a = f[i],
        b = f[(i + 1) % 3],
        c = f[(i + 2) % 3]
      if (!index.has(key(a, b))) continue
      const [x, y] = pts[a],
        dx = pts[b][0] - x,
        dy = pts[b][1] - y
      const k = Math.abs(dx) > Math.abs(dy) ? 0 : 1
      const list = sorted[k],
        lo = Math.min(pts[a][k], pts[b][k]),
        hi = Math.max(pts[a][k], pts[b][k])
      let left = 0,
        right = list.length
      while (left < right) {
        const mid = (left + right) >> 1
        if (pts[list[mid]][k] <= lo) left = mid + 1
        else right = mid
      }
      for (let j = left; j < list.length && pts[list[j]][k] < hi; j++) {
        const m = list[j],
          [u, v] = pts[m]
        if (m === c || Math.abs((u - x) * dy - (v - y) * dx) > 1e-8) continue
        index.set(key(a, m), true)
        index.set(key(m, b), true)
        queue.push([a, m, c], [m, b, c])
        continue outer
      }
    }
    output.push(f)
  }
  return output
}

// Split both skins and all cut walls at identical stations along the bend.
function split(poly, x) {
  const l = [],
    r = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length]
    if (a[0] <= x) l.push(a)
    if (a[0] >= x) r.push(a)
    if ((a[0] - x) * (b[0] - x) < 0) {
      const k = (x - a[0]) / (b[0] - a[0])
      const c = [x, a[1] + k * (b[1] - a[1]), a[2] + k * (b[2] - a[2])]
      l.push(c)
      r.push(c)
    }
  }
  return [l, r]
}
export function mesh(q, t) {
  const triangles = [],
    cuts = []
  if (q.bend) {
    q.curve = bendInfo(q)
    const n = Math.ceil(q.bend.angle / 5)
    for (let i = 0; i <= n; i++) cuts.push(q.curve.start + (i * q.curve.length) / n)
  }
  if (q.fold)
    for (const [a, b] of q.fold.zones) {
      for (let i = 0; i <= 12; i++) {
        const x = a - q.pos[0] + ((b - a) * i) / 12
        if (x > 0 && x < q.w) cuts.push(x)
      }
    }
  const fan = (poly, side) => {
    for (let i = 2; i < poly.length; i++) {
      const local = [poly[0], poly[i - 1], poly[i]]
      if (q.axis !== 2) local.reverse()
      const vertices = local.map((p) => world(q, p, t))
      const [a, b, c] = vertices.map((p) => new Vector3(...p))
      const normal = b.sub(a).cross(c.sub(a))
      if (normal.lengthSq() > 1e-16)
        triangles.push({ vertices, normal: normal.normalize().toArray(), local, side })
    }
  }
  function emit(poly, side = false) {
    for (const x of cuts) {
      if (poly.every((p) => p[0] <= x)) break
      if (poly.every((p) => p[0] >= x)) continue
      const [left, right] = split(poly, x)
      fan(left, side)
      poly = right
    }
    fan(poly, side)
  }
  for (const [outer, ...holes] of islands(q.paths)) {
    const v = (g) => g.map((p) => new Vector2(...p))
    const pts = [outer, ...holes].flat()
    for (const f of conform(ShapeUtils.triangulateShape(v(outer), holes.map(v)), pts)) {
      emit(f.map((i) => [...pts[i], t]))
      emit(f.map((i) => [...pts[i], 0]).reverse())
    }
    for (const ring of [outer, ...holes])
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]
        emit(
          [
            [...a, 0],
            [...b, 0],
            [...b, t],
            [...a, t],
          ],
          true,
        )
      })
  }
  return triangles
}
export function stl(parts, t) {
  const tris = parts.flatMap((q) => mesh(q, t))
  const data = new DataView(new ArrayBuffer(84 + 50 * tris.length))
  data.setUint32(80, tris.length, true)
  let at = 84
  for (const tri of tris) {
    for (const [x, y, z] of [tri.normal, ...tri.vertices]) {
      for (const value of [x, -z, y]) {
        data.setFloat32(at, value, true)
        at += 4
      }
    }
    at += 2
  }
  return data.buffer
}

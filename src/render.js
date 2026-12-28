import { rods } from './axles.js'
import { basis } from './model.js'
import { mesh, world } from './mesh.js'
import { round } from './model.js'
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const add = (a, b) => a.map((x, i) => x + b[i])
const sub = (a, b) => a.map((x, i) => x - b[i])
const mul = (a, f) => a.map((x) => x * f)
const zero = () => [0, 0, 0]
export const viewDefault = () => ({
  az: 0.59,
  el: 0.53,
  zoom: 1,
  pan: [0, 0],
  spread: 0,
  dimensions: true,
})
export function prepare(parts, p) {
  const wood = parts.filter((q) => !q.hidden).map((q) => ({ q, tris: mesh(q, p.t) }))
  return wood.concat(rods(parts, p, basis).map((q) => ({ q, tris: mesh(q, q.length) })))
}
function box(items) {
  const min = [Infinity, Infinity, Infinity],
    max = mul(min, -1)
  for (const { tris } of items)
    for (const tri of tris)
      for (const p of tri.vertices) {
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], p[i])
          max[i] = Math.max(max[i], p[i])
        }
      }
  if (!isFinite(min[0])) return { min: zero(), max: zero(), center: zero() }
  return { min, max, center: mul(add(min, max), 0.5) }
}
// Fixed seed keeps the grain anchored to each panel while the camera moves.
const grain = new Float32Array(1024 * 512)
let seed = 71
function noise() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647 - 0.5
}
for (let y = 0; y < 512; y++) {
  let line = noise() * 6
  for (let x = 0; x < 1024; x++) {
    const u = x * 0.007,
      v = y + 6 * Math.sin(u * 0.6 + y * 0.023) + 3 * Math.cos(u + y * 0.01)
    line = 0.965 * line + noise() * 1.4
    grain[x + 1024 * y] =
      line +
      noise() * 10 +
      Math.sin(v * 0.19) * 3 +
      Math.cos(v * 0.67) * 1.7 -
      Math.pow(0.5 + 0.5 * Math.sin(v * 0.32 + 2 * Math.sin(u * 0.5)), 18) * 6
  }
}
function raster(tri, vertices, env) {
  const { width: w, height: h, depth, ids, rgba, index, t, eye, selected } = env
  const normal = tri.normal
  if (dot(normal, eye) <= 0) return
  const [[x, y, z], [b, c, d], [e, f, g]] = vertices
  const x0 = Math.max(0, Math.ceil(Math.min(x, b, e))),
    x1 = Math.min(w - 1, Math.floor(Math.max(x, b, e)))
  const y0 = Math.max(0, Math.ceil(Math.min(y, c, f))),
    y1 = Math.min(h - 1, Math.floor(Math.max(y, c, f)))
  const det = (b - x) * (f - y) - (c - y) * (e - x)
  if (Math.abs(det) < 1e-8) return
  const [A, B, D] = tri.local
  const light = 0.86 + 0.18 * dot(normal, [-0.52, 0.93, 0.35])
  const a = (f - y) / det,
    l = (x - e) / det,
    m = (y - c) / det,
    n = (b - x) / det
  for (let j = y0; j <= y1; j++) {
    let u = (x0 - x) * a + (j - y) * l,
      v = (x0 - x) * m + (j - y) * n
    for (let i = x0; i <= x1; i++, u += a, v += m) {
      if (u < -0.000001 || v < -0.000001 || u + v > 1.000001) continue
      const at = j * w + i,
        r = 1 - u - v,
        Z = z * r + d * u + g * v
      if (Z < depth[at]) continue
      depth[at] = Z
      ids[at] = index
      const s = A[0] * r + B[0] * u + D[0] * v,
        k = A[1] * r + B[1] * u + D[1] * v
      const tex = grain[(Math.floor(s * 4) & 1023) + 1024 * (Math.floor(k * 5 + index * 83) & 511)]
      const h0 = tri.side ? (A[2] * r + B[2] * u + D[2] * v) / t : 0
      const shade = tri.side ? tex + 9 * Math.sin(h0 * 23) + (h0 < 0.09 || h0 > 0.91 ? -21 : 0) : tex
      const o = at * 4
      rgba[o] = light * (tri.side ? 139 : 247) + shade
      rgba[o + 1] = light * (tri.side ? 84 : 199) + shade - (selected ? 16 : 0)
      rgba[o + 2] = light * (tri.side ? 45 : 139) + shade - (selected ? 22 : 0)
      if (env.metal) {
        rgba[o] = light * 87
        rgba[o + 1] = light * 112
        rgba[o + 2] = light * 135
      }
      rgba[o + 3] = 255
    }
  }
}
function shade(env, scale, chosen) {
  const { width: w, height: h, depth, ids, rgba } = env
  const samples = []
  for (const r of [1, 3, 7, 14, 25]) {
    for (let i = 0; i < 8; i++) {
      const x = Math.round(r * Math.cos(i * 0.7854)),
        y = Math.round(r * Math.sin(i * 0.7854))
      samples.push([x + y * w, r])
    }
  }
  for (let k = 0; k < ids.length; k++) {
    const id = ids[k]
    if (!id) continue
    let occlusion = 0,
      edge = false
    for (let i = 0; i < samples.length; i++) {
      const off = samples[i][0],
        r = samples[i][1],
        other = k + off,
        d = depth[other] - depth[k]
      if (i < 8 && (id !== ids[other] || d < -3)) edge = true
      if (d > r * 0.9 && d < scale * 130 && ids[other] !== id)
        occlusion += (1 - r / 38) * Math.min(1, d / (r * 3))
    }
    const s = (edge ? 0.77 : 1) * Math.max(0.52, 1 - occlusion * 0.021)
    if (edge && id === chosen) {
      rgba[k * 4] = 249
      rgba[k * 4 + 1] = 89
      rgba[k * 4 + 2] = 23
    } else for (let j = 0; j < 3; j++) rgba[k * 4 + j] *= s
  }
}
// Test line samples against the same depth/part buffers as the mesh. A dial
// under a cover is visible only through its window and along its exposed rim.
function drawMarkings(ctx, items, env, project, scale, ratio) {
  const { width, height, ids, depth } = env
  ctx.save()
  ctx.strokeStyle = '#502607'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  items.forEach(({ q, shift }, i) => {
    if (!q.engrave || (!q.swing && !q.fold && !q.pivot && !q.bend && env.eye[q.axis] <= 0)) return
    ctx.lineWidth = Math.max(0.8 * ratio, (q.wheel !== undefined ? 0.48 : 0.26) * scale)
    ctx.beginPath()
    for (const line of q.engrave) {
      let pen = false,
        prev
      for (const [a, b] of line) {
        const v = project(world(q, [a, q.axis === 1 ? b : q.h - b, env.t], env.t), shift)
        if (prev) {
          const n = Math.max(1, Math.ceil(Math.hypot(v[0] - prev[0], v[1] - prev[1])))
          for (let j = 0; j <= n; j++) {
            const f = j / n,
              x = prev[0] + f * (v[0] - prev[0]),
              y = prev[1] + f * (v[1] - prev[1])
            const at = Math.round(x) + width * Math.round(y)
            const visible =
              x >= 0 &&
              x < width &&
              y >= 0 &&
              y < height &&
              ids[at] === i + 1 &&
              depth[at] < prev[2] + f * (v[2] - prev[2]) + 2
            if (visible) {
              if (pen) ctx.lineTo(x, y)
              else ctx.moveTo(x, y)
            }
            pen = visible
          }
        }
        prev = v
      }
    }
    ctx.stroke()
  })
  ctx.restore()
}
export function render(canvas, items, p, view, active, ratio = 1, fast = false, toolbarWidth = 0) {
  const w = canvas.width,
    h = canvas.height,
    ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  const { az, el, zoom, pan, spread } = view
  const sa = Math.sin(az),
    ca = Math.cos(az),
    se = Math.sin(el),
    ce = Math.cos(el)
  const right = [ca, 0, -sa],
    down = [sa * se, -ce, ca * se],
    eye = [sa * ce, se, ca * ce]
  const bounds = box(items)
  const { min, max } = bounds,
    { center } = view.frame || bounds
  const delta = sub(max, min)
  const fit = view.frame ? sub(view.frame.max, view.frame.min) : delta
  const extent = (axis) => dot(axis.map(Math.abs), delta)
  // Leave space on both sides for the extension lines and dimension labels.
  const inset = toolbarWidth * ratio
  const available = Math.max(w * 0.35, Math.min(w * 0.76, w - inset - 116 * ratio))
  const centerX = (w + inset) / 2 + pan[0] * ratio
  const centerY = h * 0.48 + pan[1] * ratio
  const scale =
    (Math.min(
      available / Math.max(1, dot(right.map(Math.abs), fit)),
      (h * 0.68) / Math.max(1, dot(down.map(Math.abs), fit)),
    ) *
      zoom) /
    (1 + spread * 0.65)
  const project = (p, shift = zero()) => {
    const v = sub(add(p, shift), center)
    return [centerX + scale * dot(v, right), centerY + scale * dot(v, down), scale * dot(v, eye)]
  }
  const image = ctx.createImageData(w, h)
  const env = {
    width: w,
    height: h,
    depth: new Float32Array(w * h).fill(-Infinity),
    ids: new Uint16Array(w * h),
    rgba: image.data,
    t: p.t,
    eye,
  }
  let chosen = 0
  items.forEach((item, i) => {
    const { q, tris } = item
    const dv = sub(add(q.pos, mul(q.size, 0.5)), center)
    const shift = mul(dv, spread * 0.9)
    if (q.counter && spread)
      shift[1] += (q.id === 'face' ? 1 : q.id === 'rear' ? -1 : 0) * spread * p.diameter * 0.63
    if (q.id === active) chosen = i + 1
    item.shift = shift
    env.index = i + 1
    env.selected = q.id === active
    env.metal = q.metal
    for (const tri of tris)
      raster(
        tri,
        tri.vertices.map((pt) => project(pt, shift)),
        env,
      )
  })
  if (!fast) shade(env, scale, chosen)
  ctx.putImageData(image, 0, 0)
  drawMarkings(ctx, items, env, project, scale, ratio)
  ctx.save()
  if (items.length && el > 0) {
    ctx.globalCompositeOperation = 'destination-over'
    const [x, y] = project([bounds.center[0], min[1], bounds.center[2]])
    ctx.translate(x, y)
    ctx.scale(
      Math.max(1, scale * extent(right) * 0.66),
      Math.max(1, scale * (extent(down) - ce * delta[1]) * 0.65),
    )
    const shadow = ctx.createRadialGradient(0, 0, 0.15, 0, 0, 1)
    shadow.addColorStop(0, '#40261855')
    shadow.addColorStop(1, '#40261800')
    ctx.fillStyle = shadow
    ctx.fillRect(-1, -1, 2, 2)
  }
  ctx.restore()
  for (const { q, shift } of items)
    for (const path of q.risks) {
      ctx.beginPath()
      for (const [x, y] of path) {
        const a = world(q, [x, y, eye[q.axis] > 0 ? p.t : 0], p.t)
        const [u, v] = project(a, shift)
        ctx.lineTo(u, v)
      }
      ctx.closePath()
      ctx.strokeStyle = '#ed3838'
      ctx.lineWidth = ratio * 3
      ctx.stroke()
    }
  const labels = []
  if (view.moving) {
    const moving = items.find((item) => item.q.id === active)?.q
    ctx.save()
    for (const { q } of items) {
      if (!moving?.links.includes(q.id)) continue
      const a = q.pos.map((v, i) => Math.max(v, moving.pos[i]))
      const b = q.end.map((v, i) => Math.min(v, moving.end[i]))
      for (const i of [moving.axis, q.axis]) a[i] = b[i] = (a[i] + b[i]) / 2
      const [x, y] = project(a),
        [u, v] = project(b)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(u, v)
      ctx.lineWidth = 5 * ratio
      ctx.strokeStyle = '#ffffffbb'
      ctx.stroke()
      ctx.lineWidth = 2.8 * ratio
      ctx.strokeStyle = '#008c70'
      ctx.stroke()
    }
    ctx.restore()
  }
  if (items.length && view.dimensions && !spread && !view.moving) {
    const nearX = sa > 0 ? max[0] : min[0],
      nearZ = ca > 0 ? max[2] : min[2]
    const farX = sa > 0 ? min[0] : max[0],
      farZ = ca > 0 ? min[2] : max[2]
    const origin = [nearX, min[1], nearZ]
    function dim(start, finish, length) {
      const [x, y] = project(start),
        [a, b] = project(finish)
      const L = Math.hypot(x - a, y - b)
      if (L < 64 * ratio || length < 1) return
      let dx = (b - y) / L,
        dy = (x - a) / L
      if (dx * (x + a - 2 * centerX) + dy * (y + b - 2 * centerY) < 0) {
        dx *= -1
        dy *= -1
      }
      const d = 27 * ratio
      ctx.lineWidth = ratio
      ctx.strokeStyle = '#839098'
      ctx.beginPath()
      for (const [i, j] of [
        [x, y],
        [a, b],
      ]) {
        ctx.moveTo(i + dx * 6 * ratio, j + dy * 6 * ratio)
        ctx.lineTo(i + dx * (d + 5 * ratio), j + dy * (d + 5 * ratio))
        ctx.moveTo(i + dx * d + 3 * ratio, j + dy * d - 3 * ratio)
        ctx.lineTo(i + dx * d - 3 * ratio, j + dy * d + 3 * ratio)
      }
      ctx.moveTo(x + dx * d, y + dy * d)
      ctx.lineTo(a + dx * d, b + dy * d)
      ctx.stroke()
      labels.push({
        x: ((x + a) / 2 + dx * d) / ratio,
        y: ((y + b) / 2 + dy * d) / ratio,
        value: round(length),
      })
    }
    dim(origin, [farX, min[1], nearZ], delta[0])
    dim(origin, [nearX, min[1], farZ], delta[2])
    dim([farX, min[1], nearZ], [farX, max[1], nearZ], delta[1])
  }
  return {
    labels,
    bounds,
    right,
    down,
    eye,
    screen: (pt) => project(pt).map((v) => v / ratio),
    pick: (x, y) => {
      const q = items[env.ids[Math.floor(x * ratio) + Math.floor(y * ratio) * w] - 1]?.q
      return q?.owner || q?.id
    },
    scale: scale / ratio,
  }
}

const mm = (v) => Math.round(v * 1000) / 1000
export function measureCut(c) {
  if (c.kind !== 'path')
    return { x: c.x, y: c.y, w: c.w, h: c.kind === 'circle' ? c.w : c.h, kind: c.kind }
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity
  for (const [x, y] of c.points) {
    l = Math.min(x, l)
    r = Math.max(x, r)
    t = Math.min(t, y)
    b = Math.max(y, b)
  }
  return { x: (l + r) / 2, y: (t + b) / 2, w: r - l, h: b - t, kind: c.kind }
}
function transformCut(c, scaleX, scaleY, d, resize) {
  const a = measureCut(c)
  const kind = d?.kind ?? a.kind,
    w = d?.w ?? a.w * (resize ? scaleX : 1),
    h = kind === 'circle' ? w : (d?.h ?? a.h * (resize ? scaleY : 1))
  const x = d?.x ?? a.x * scaleX,
    y = d?.y ?? a.y * scaleY
  if (kind === 'path') {
    const points = c.points.map(([u, v]) => [
      x + ((u - a.x) * w) / (a.w || 1),
      y + ((v - a.y) * h) / (a.h || 1),
    ])
    return { kind, points, auto: true }
  }
  return { kind, x, y, w, h, auto: true }
}
// Keep manual cuts, axle holes and magnetic pairs under their own respective editors.
// A template cut retains its generator coordinates until that property is overridden.
export function detailed(q, fine = q.fine, showDisabled = false) {
  if (!fine) return q
  const w = fine.w ?? q.w,
    h = fine.h ?? q.h,
    sx = w / q.w,
    sy = h / q.h
  const out = { ...q, w, h, r: fine.r ?? q.r }
  if (sx !== 1 || sy !== 1) {
    if (q.outline) out.outline = q.outline.map((g) => g.map(([x, y]) => [x * sx, y * sy]))
  }
  if (q.engrave) {
    const a = ((fine.turn || 0) * Math.PI) / 180,
      cos = Math.cos(a),
      sin = Math.sin(a)
    out.engrave = q.engrave.map((g) =>
      g.map(([x, y]) => {
        const u = (x * sx - w / 2) * (fine.inkX ?? 1),
          v = (y * sy - h / 2) * (fine.inkY ?? 1)
        return [
          mm(w / 2 + u * cos - v * sin + (fine.dx || 0)),
          mm(h / 2 + u * sin + v * cos + (fine.dy || 0)),
        ]
      }),
    )
  }
  out.cuts = []
  let index = 0
  for (const c of q.cuts) {
    if (!c.auto) {
      out.cuts.push(c)
      continue
    }
    const key = String(index++),
      d = fine.holes?.[key]
    if (d?.disabled && !showDisabled) continue
    const item = transformCut(c, sx, sy, d, fine.resize)
    if (showDisabled) Object.assign(item, { key, disabled: d?.disabled, source: c.kind })
    out.cuts.push(item)
  }
  for (const [i, c] of (fine.more || []).entries()) {
    const item = transformCut(c, 1, 1, null, false)
    if (showDisabled) Object.assign(item, { key: '+' + i, source: c.kind })
    out.cuts.push(item)
  }
  return out
}
export function checkDetail(f, check, n) {
  check(f && typeof f === 'object' && !Array.isArray(f))
  for (const k of Object.keys(f)) {
    if (k === 'w' || k === 'h') n(f[k], 1, 5000)
    else if (k === 'r') n(f[k], 0, 2500)
    else if (k === 'dx' || k === 'dy') n(f[k], -5000, 5000)
    else if (k === 'inkX' || k === 'inkY') n(f[k], 0.01, 20)
    else if (k === 'turn') n(f[k], -360, 360)
    else if (k === 'resize') check(typeof f[k] === 'boolean')
    else check(k === 'holes' || k === 'more')
  }
  const validate = (c, extra) => {
    check(c && typeof c === 'object' && !Array.isArray(c))
    for (const key of ['x', 'y', 'w', 'h'])
      if (extra || key in c) n(c[key], ['x', 'y'].includes(key) ? -5000 : 0.1, 5000)
    if (extra || 'kind' in c) check(['circle', 'rect', 'slot'].includes(c.kind))
    if ('disabled' in c) check(!extra && typeof c.disabled === 'boolean')
  }
  if ('holes' in f) {
    check(f.holes && typeof f.holes === 'object' && !Array.isArray(f.holes))
    for (const [key, c] of Object.entries(f.holes)) {
      check(/^(0|[1-9]\d{0,3})$/.test(key))
      validate(c, false)
    }
  }
  if ('more' in f) {
    check(Array.isArray(f.more) && f.more.length <= 150)
    f.more.forEach((c) => validate(c, true))
  }
}

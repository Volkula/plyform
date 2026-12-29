// A stepped upright locks into the floor, carries the perforated tray on
// its first shoulders and locates the removable cover on its second pair.
function inside(x, y, poly, edge) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[j],
      [c, d] = poly[i],
      dx = c - a,
      dy = d - b
    if (b > y !== d > y && x < a + (dx * (y - b)) / dy) hit = !hit
    const k = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)))
    if ((x - a - k * dx) ** 2 + (y - b - k * dy) ** 2 < edge ** 2) return false
  }
  return hit
}
function anchors(w, h, poly, holes, t, fit) {
  const candidates = []
  const margin = 2.25 + fit / 2
  // Scan in both directions. The long side of the tongue must leave wood
  // between its slot and the cut edge, including the circular dice openings.
  const step = Math.max(1, Math.max(w, h) / 190)
  for (let x = 4; x <= w - 4; x += step)
    for (let y = 4; y <= h - 4; y += step) {
      if (
        holes.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < (c.w / 2 + margin + Math.min(3, t / 2)) ** 2)
      )
        continue
      for (const along of [true, false]) {
        const u = along ? 3 : t / 2,
          v = along ? t / 2 : 3
        if (
          holes.some(
            (c) =>
              Math.max(0, Math.abs(c.x - x) - u) ** 2 + Math.max(0, Math.abs(c.y - y) - v) ** 2 <
              (c.w / 2 + margin) ** 2,
          )
        )
          continue
        let ok = true
        for (const a of [-1, 0, 1])
          for (const b of [-1, 0, 1]) if (ok && !inside(x + u * a, y + v * b, poly, margin)) ok = false
        if (ok) candidates.push({ x, y, along })
      }
    }
  const out = []
  for (const [a, b] of [
    [0, 0],
    [w, h],
    [w, 0],
    [0, h],
  ]) {
    let best,
      cost = Infinity
    for (const c of candidates) {
      if (out.some((d) => Math.hypot(d.x - c.x, d.y - c.y) < 13)) continue
      const dist = (c.x - a) ** 2 + (c.y - b) ** 2
      if (dist < cost) {
        best = c
        cost = dist
      }
    }
    if (best) out.push(best)
  }
  // A long, thin case needs support along its span as well as at its ends.
  for (let i = 1; i < Math.ceil(w / 145); i++) {
    const k = i / Math.ceil(w / 145)
    const nearby = candidates.filter(
      (c) => Math.abs(c.x - w * k) < 45 && out.every((d) => Math.hypot(d.x - c.x, d.y - c.y) > 42),
    )
    if (nearby.length) out.push(nearby.sort((a, b) => Math.abs(a.x - w * k) - Math.abs(b.x - w * k))[0])
  }
  return out
}
export function framedCase(p, add, w, h, body, holes, marks, rounded) {
  const { depth, t, fit } = p
  if (depth < t + 4)
    throw Error(
      'Для стоек нужна глубина от ' + (t + 4) + ' мм. Выберите слоёный корпус или увеличьте глубину.',
    )
  const points = anchors(w, h, body.outline?.[0] || rounded(0, 0, w, h, body.r), holes, t, fit)
  if (points.length < 3)
    throw Error('Недостаточно места для стоек. Увеличьте гнездо или выберите слоёный корпус.')
  const makeSlots = (width, gap) =>
    points.map(({ x, y, along }) => ({
      kind: 'rect',
      x,
      y,
      w: (along ? width : t) + gap,
      h: (along ? t : width) + gap,
      auto: true,
    }))
  const shelf = t + (depth - t) / 2,
    top = t + depth
  const tab = { ...body, managed: true }
  add('floor', 'Основание', 1, [0, 0, 0], w, h, { ...tab, cuts: makeSlots(6, fit) })
  add('layer1', 'Кассета для кубиков', 1, [0, shelf, 0], w, h, {
    ...tab,
    cuts: [...holes, ...makeSlots(6, fit)],
  })
  const half = [
    [3, 0],
    [3, t],
    [5.5, t],
    [5.5, shelf],
    [3, shelf],
    [3, top],
    [1.5, top],
    [1.5, top + t],
  ]
  const shape = [
    ...half,
    ...half
      .slice()
      .reverse()
      .map(([a, b]) => [-a, b]),
  ].map(([a, b]) => [a + 5.5, b])
  points.forEach(({ x, y, along }, i) =>
    add(
      'post' + i,
      'Стойка ' + (i + 1),
      along ? 2 : 0,
      [x - (along ? 5.5 : t / 2), 0, y - (along ? t / 2 : 5.5)],
      11,
      top + t,
      { managed: true, outline: [shape] },
    ),
  )
  add('cover', 'Съёмная крышка', 1, [0, top, 0], w, h, {
    ...tab,
    cuts: makeSlots(3, Math.max(0.2, fit)),
    engrave: marks,
  })
}

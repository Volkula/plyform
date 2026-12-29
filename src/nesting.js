export const formats = { A5: [210, 148], A4: [297, 210], A3: [420, 297], A2: [594, 420] }
export const spacing = (p) => ({
  gap: p.sheetGap ?? 3,
  margin: p.sheetMargin ?? 4,
  turn: p.sheetTurn !== false,
})
const um = (n) => Math.round(n * 1000)
const mm = (n) => n / 1000
// Maximal empty rectangles may overlap one another. Subtract each occupied
// footprint from every free rectangle, keeping only non-contained pieces.
function occupy(free, x, y, w, h) {
  const next = [],
    x2 = x + w,
    y2 = y + h
  for (const r of free) {
    const a = r.x + r.w,
      b = r.y + r.h
    if (x >= a || x2 <= r.x || y >= b || y2 <= r.y) {
      next.push(r)
      continue
    }
    if (x > r.x) next.push({ ...r, w: x - r.x })
    if (x2 < a) next.push({ ...r, x: x2, w: a - x2 })
    if (y > r.y) next.push({ ...r, h: y - r.y })
    if (y2 < b) next.push({ ...r, y: y2, h: b - y2 })
  }
  return next.filter(
    (a, i) =>
      !next.some(
        (b, j) =>
          i !== j &&
          a.x >= b.x &&
          a.y >= b.y &&
          a.x + a.w <= b.x + b.w &&
          a.y + a.h <= b.y + b.h &&
          (a.w !== b.w || a.h !== b.h || i > j),
      ),
  )
}
function pack(sorted, W, H, gap, canTurn, mode) {
  const sheets = []
  for (const item of sorted) {
    let best
    for (let n = 0; n <= sheets.length; n++) {
      let sheet = sheets[n]
      if (!sheet) {
        sheet = { free: [{ x: 0, y: 0, w: W + gap, h: H + gap }], items: [], usedW: 0, usedH: 0 }
        sheets.push(sheet)
      }
      for (const r of sheet.free) {
        for (const shape of item.shapes) {
          if (shape.turned && !canTurn) continue
          const w = shape.w + gap,
            h = shape.h + gap
          const dx = r.w - w,
            dy = r.h - h
          if (dx < 0 || dy < 0) continue
          const cost =
            mode === 0
              ? Math.min(dx, dy) * 1e7 + Math.max(dx, dy)
              : mode === 1
                ? r.w * r.h - w * h
                : (r.y + h) * 1e7 + r.x
          if (!best || cost < best.cost) best = { sheet, cost, x: r.x, y: r.y, w, h, shape }
        }
      }
      if (best) break
      if (!sheet.items.length) return null
    }
    const { sheet, x, y, w, h, shape } = best
    sheet.free = occupy(sheet.free, x, y, w, h)
    sheet.items.push({ q: item.q, x, y, shape })
    sheet.usedW = Math.max(sheet.usedW, x + w - gap)
    sheet.usedH = Math.max(sheet.usedH, y + h - gap)
  }
  return sheets
}
// Rotated copies are for the sheet only. Never change the assembly, flat
// engraving orientation relative to the cuts, or the machining order.
function onSheet({ q, x, y, shape }, margin) {
  if (shape.turned) {
    const rotate = (paths) => paths?.map((g) => g.map(([a, b]) => [-b, a]))
    q = {
      ...q,
      flatTool: rotate(q.flatTool),
      flatRisks: rotate(q.flatRisks),
      engrave: rotate(q.engrave),
    }
  }
  return { q, x: mm(x + margin - shape.x), y: mm(y + margin - shape.y), rotation: shape.turned ? 90 : 0 }
}
export function nest(parts, width, height, settings, bounds) {
  const options = spacing(settings)
  const margin = um(options.margin),
    gap = um(options.gap),
    W = um(width) - 2 * margin,
    H = um(height) - 2 * margin
  if (![W, H, gap, margin].every(Number.isFinite) || gap < 0 || margin < 0 || W <= 0 || H <= 0)
    throw Error('Проверьте размер листа, поля и зазор')
  if (!parts.length) return [[]]
  const items = parts.map((q) => {
    if (!q.flatTool?.length) throw Error('Пустая деталь «' + q.name + '»')
    const b = bounds(q.flatTool),
      x = um(b.x),
      y = um(b.y),
      w = um(b.w),
      h = um(b.h)
    const shapes = [{ x, y, w, h }]
    if (options.turn && w !== h) shapes.push({ x: -y - h, y: x, w: h, h: w, turned: true })
    if (!shapes.some((a) => a.w <= W && a.h <= H))
      throw Error(
        '«' +
          q.name +
          '» · ' +
          b.w +
          ' × ' +
          b.h +
          ' мм. Не помещается на лист с полями.' +
          (!options.turn && w <= H && h <= W
            ? ' Разрешите поворот на 90°.'
            : ' Выберите больший формат.'),
      )
    return { q, w, h, shapes }
  })
  const orders = [(a) => a.h, (a) => a.w * a.h, (a) => Math.max(a.w, a.h)]
  let best,
    score = Infinity
  for (const [i, key] of orders.entries()) {
    const ordered = items.slice().sort((a, b) => key(b) - key(a))
    for (const mode of items.length > 450 ? [i] : [i, (i + 1) % 3]) {
      const trial = pack(ordered, W, H, gap, options.turn && !(i === 0 && mode === 0), mode)
      if (!trial) continue
      const last = trial.at(-1)
      const value = trial.length + Math.min(last.usedW / W, last.usedH / H) * 0.9
      if (value < score) {
        best = trial
        score = value
      }
    }
  }
  if (!best) throw Error('Не удалось разложить детали')
  return best.map((s) => s.items.map((item) => onSheet(item, margin)))
}
export function compareSheets(parts, settings, layout) {
  const result = []
  for (const [key, [w, h]] of Object.entries(formats)) {
    for (const [width, height] of settings.sheetTurn === false
      ? [
          [w, h],
          [h, w],
        ]
      : [[w, h]]) {
      try {
        const count = layout(parts, width, height, settings).length
        result.push({ key, width, height, count, area: count * width * height })
      } catch {
        /* The largest part may require a larger sheet. */
      }
    }
  }
  return result.sort((a, b) => a.area - b.area || a.count - b.count)
}

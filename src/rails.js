// Fasteners pass through the same XY coordinates on every horizontal layer.
// Keep each rail independently nestable so the middle of the tile is usable stock.
export function tileRails(p, add, X, Y, Z, s, upper, bottom, pockets, polarity, elevated) {
  const { t, board: b } = p
  const rail = 7.5,
    diameter = p.pinD ?? 2.5
  const hole = (x, y) => ({ kind: 'circle', x, y, w: diameter, h: diameter, auto: true })
  const fixed = [...upper, ...bottom, ...pockets],
    pins = []
  function safe(x, y) {
    const limit = diameter / 2 + 2.04
    return !fixed.some(
      (c) =>
        Math.hypot(Math.max(0, Math.abs(c.x - x) - c.w / 2), Math.max(0, Math.abs(c.y - y) - c.h / 2)) <
        limit,
    )
  }
  if (p.light && b.magnets) {
    // Do not split a pocket at the butt joint between long and short rails.
    const clear = (s * (b.magInset ?? 27)) / 100 - (b.block + b.clearance) / 2 - rail
    if (clear < 2 || b.depth + b.clearance / 2 > rail - 2)
      throw Error('Увеличьте отступ магнитов от угла, уменьшите магнит или выберите сплошной сердечник.')
    for (let d = 0; d < 4; d++) {
      const along = d % 2 === 0,
        low = d === 0 || d === 3
      const start = along ? 0 : rail,
        length = s - 2 * start,
        side = low ? 0 : s - rail
      const dx = along ? start : side,
        dy = along ? side : start
      const cuts = pockets.slice(d * 2, d * 2 + 2).map((c) => ({ ...c, x: c.x - dx, y: c.y - dy }))
      const marks = polarity[d].map((g) => g.map(([x, y]) => [x - dx, y - dy]))
      if (p.autoPins)
        for (const far of [false, true]) {
          let found = false
          for (let i = start + 3.75; i <= s / 2 - 3.3 && !found; i += 0.25) {
            for (const inset of [3.75, 4.1, 3.4]) {
              const v = low ? inset : s - inset,
                at = far ? s - i : i
              const x = along ? at : v,
                y = along ? v : at
              if (!safe(x, y)) continue
              pins.push(hole(x, y))
              cuts.push(hole(x - dx, y - dy))
              found = true
              break
            }
          }
          if (!found)
            throw Error(
              'Штифт не помещается на рейке. Увеличьте клетку или уменьшите отверстие под штифт.',
            )
        }
      add(
        'rail' + d,
        'Магнитная рейка · ' + ['С', 'В', 'Ю', 'З'][d],
        1,
        [X + dx, Y + t, Z + dy],
        along ? length : rail,
        along ? rail : length,
        { magnetFrame: true, cuts, engrave: marks },
      )
    }
  } else if (p.autoPins && (elevated || !p.light)) {
    for (const x of [3.6, s - 3.6])
      for (const y of [3.6, s - 3.6]) {
        if (!safe(x, y)) throw Error('Штифт рядом с пазом. Уменьшите отверстие или ширину шипа.')
        pins.push(hole(x, y))
      }
  }
  upper.push(...pins)
  if (!p.light) {
    add('base', 'Низ', 1, [X, Y, Z], s, s, { cuts: [...bottom, ...pins] })
    add('core', b.magnets ? 'Магнитная рамка' : 'Сердечник', 1, [X, Y + t, Z], s, s, {
      cuts: [...pockets, ...pins],
      engrave: polarity.flat(),
      magnetFrame: true,
    })
  } else if (elevated)
    add('base', 'Опора верхнего этажа', 1, [X, Y + (b.magnets ? 0 : t), Z], s, s, {
      cuts: [...bottom, ...pins],
    })
}

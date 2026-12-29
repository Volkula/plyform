import { checkTuning } from './tuning.js'
import { checkDetail } from './detail.js'
import { edges } from './motion.js'
import { validateBoard } from './board.js'
import { validOutline } from './housing.js'
import { shapedSize } from './sculpt.js'
import { counts, validLabel } from './glyphs.js'
import { recipe, kitRange, crests } from './kits.js'
import { arrangements, shells, collision } from './sculpt.js'
import { weight } from './counter.js'
import { preset, compute } from './model.js'
export function parseProject(text) {
  const p = JSON.parse(text)
  function check(condition) {
    if (!condition) throw Error('Некорректный файл проекта Plyform')
  }
  function n(value, min = -500000, max = 500000) {
    check(Number.isFinite(value) && value >= min && value <= max)
  }
  function image(lines) {
    check(Array.isArray(lines) && lines.length > 0 && lines.flat().length <= 18000)
    for (const line of lines) {
      check(Array.isArray(line) && line.length >= 2)
      for (const pt of line) {
        check(Array.isArray(pt) && pt.length === 2)
        n(pt[0])
        n(pt[1])
      }
    }
  }
  function id(value) {
    check(
      typeof value === 'string' && /^[a-zA-Z0-9-]{1,90}$/.test(value) && !(value in Object.prototype),
    )
  }
  const label = (v) => check(typeof v === 'string' && v.length <= 200)
  function path(g) {
    check(Array.isArray(g) && g.length >= 3)
    for (const pt of g) {
      check(Array.isArray(pt) && pt.length === 2)
      n(pt[0])
      n(pt[1])
    }
  }
  function inspect(q, extra) {
    for (const k of Object.keys(q))
      check(
        [
          'id',
          'name',
          'axis',
          'pos',
          'w',
          'h',
          'r',
          'cuts',
          'outline',
          'bend',
          'deleted',
          'hidden',
          'anchor',
          'art',
          'hideMarks',
          'masks',
          'swing',
          'fine',
        ].includes(k),
      )
    if ('fine' in q) {
      check(!extra)
      checkDetail(q.fine, check, n)
    }
    if (q.swing !== undefined && q.swing !== false) {
      const a = q.swing
      check(!extra && edges.includes(a?.edge))
      n(a.low, -180, 180)
      n(a.high, a.low, 180)
      n(a.angle, a.low, a.high)
      n(a.inset, -5000, 5000)
      n(a.offset, -500, 500)
      n(a.pin, 0, 30)
    }
    if ('hideMarks' in q) check(typeof q.hideMarks === 'boolean')
    if ('masks' in q) {
      check(Array.isArray(q.masks) && q.masks.length <= 100)
      for (const m of q.masks) {
        check(Array.isArray(m) && m.length === 4)
        m.forEach((x) => n(x, 0, 1))
      }
    }
    if ('art' in q) {
      check(Array.isArray(q.art) && q.art.length <= 60)
      for (const a of q.art) {
        n(a.x, -10000, 10000)
        n(a.y, -10000, 10000)
        n(a.size, 0.1, 5000)
        for (const k of ['scaleX', 'scaleY']) if (k in a) n(a[k], 0.01, 20)
        n(a.angle, -360, 360)
        if ('lines' in a) {
          check(Array.isArray(a.lines) && a.lines.length > 0 && a.lines.flat().length <= 18000)
          for (const g of a.lines) {
            check(Array.isArray(g) && g.length >= 2)
            for (const pt of g) {
              check(Array.isArray(pt) && pt.length === 2)
              n(pt[0], -1e6, 1e6)
              n(pt[1], -1e6, 1e6)
            }
          }
        } else label(a.text)
      }
    }
    if (q.anchor) {
      id(q.anchor.parent)
      check([0, 1, 2, 3].includes(q.anchor.edge))
    }
    if (!extra) check(!('id' in q))
    if (extra || 'name' in q) label(q.name)
    if (extra || 'axis' in q) check([0, 1, 2].includes(q.axis))
    if (extra || 'pos' in q) {
      check(Array.isArray(q.pos) && q.pos.length === 3)
      q.pos.forEach((x) => n(x))
    }
    for (const k of ['w', 'h']) if (extra || k in q) n(q[k], 1, 5000)
    if (extra || 'r' in q) n(q.r, 0, 2500)
    if (q.outline) {
      check(Array.isArray(q.outline))
      q.outline.forEach(path)
    }
    if (q.bend) {
      n(q.bend.angle, 5, 180)
      n(q.bend.radius, 3, 500)
      n(q.bend.step, 1, 15)
      n(q.bend.bridge, 1, 10)
    }
    if (extra || 'cuts' in q) {
      check(Array.isArray(q.cuts) && q.cuts.length <= 2000)
      for (const c of q.cuts) {
        if (c.kind === 'path') path(c.points)
        else {
          check(['circle', 'rect', 'slot'].includes(c.kind))
          n(c.x)
          n(c.y)
          n(c.w, 0.01, 5000)
          n(c.h, 0.01, 5000)
        }
      }
    }
  }
  check(
    p.version === 1 &&
      ['tray', 'box', 'shelf', 'blank', 'bend', 'hinge', 'counter', 'kit', 'dungeon'].includes(p.type),
  )
  if ('tune' in p) checkTuning(p.tune, check, n)
  if ('light' in p) check(typeof p.light === 'boolean')
  if ('autoPins' in p) check(typeof p.autoPins === 'boolean')
  // Earlier light builds always included registration holes. Keep the
  // original cut plan when loading such projects, even after a mode change.
  else if (p.type === 'dungeon' || (p.type === 'kit' && ['fold', 'tower'].includes(recipe(p.kit)?.kind)))
    p.autoPins = !!p.light
  if ('pinD' in p) n(p.pinD, 1.5, 3.5)
  if ('overlay' in p) check(typeof p.overlay === 'boolean')
  if ('overhang' in p) n(p.overhang, 0, 40)
  if ('lidGap' in p) n(p.lidGap, 0, 10)
  if (p.type === 'dungeon') validateBoard(p.board, p.t)
  if (p.type === 'kit') {
    const k = recipe(p.kit)
    check(k)
    label(p.caption)
    n(p.count, 1, 16)
    check(Number.isInteger(p.count))
    n(p.depth, 3, 50)
    const [lo, hi] = kitRange(k)
    n(p.unit, lo, hi)
    if (k.kind === 'fold') {
      if (p.panels !== undefined) {
        n(p.panels, 2, 5)
        check(Number.isInteger(p.panels))
      }
      for (const [name, min, max] of [
        ['opening', 0, 145],
        ['band', 32, 80],
        ['screenHeight', 85, 275],
        ['flexStep', 3, 7],
      ])
        if (p[name] !== undefined) n(p[name], min, max)
      for (const name of ['flags', 'single'])
        if (p[name] !== undefined) check(typeof p[name] === 'boolean')
    }
    if (k.kind === 'clock') {
      if (p.hours !== undefined) check([12, 24].includes(p.hours))
      if (p.hour !== undefined) {
        n(p.hour, 0, (p.hours || 24) - 1)
        check(Number.isInteger(p.hour))
      }
      if (p.bore !== undefined) n(p.bore, 2, 6)
    }
    if (['rack', 'tower', 'fold'].includes(k.kind)) {
      if (p.turn !== undefined) check(Number.isInteger(p.turn) && p.turn >= 0 && p.turn < p.count)
      if (p.team !== undefined) {
        check(
          Array.isArray(p.team) &&
            p.team.length === p.count &&
            new Set(p.team.map((a) => a.id)).size === p.count,
        )
        for (const member of p.team) {
          if (member.lines !== undefined) image(member.lines)
          if (
            p.kit === 'spire' &&
            member.id === 3 &&
            member.name === 'БАРД' &&
            member.icon === 'ghost' &&
            !member.lines &&
            !member.manualIcon
          )
            member.icon = 'lyre'
          check(Number.isInteger(member.id) && member.id >= 0 && member.id < 16)
          check(
            typeof member.name === 'string' &&
              member.name.length <= 22 &&
              Object.hasOwn(crests, member.icon),
          )
        }
      }
    }
  }
  if (p.type === 'counter') {
    check(Number.isInteger(p.digits) && p.digits >= 1 && p.digits <= 7)
    if (p.scales !== undefined)
      check(
        Array.isArray(p.scales) &&
          p.scales.length === p.digits &&
          p.scales.every((n) => Number.isInteger(n) && n >= 2 && n <= 10),
      )
    if (p.glyphs !== undefined) {
      check(Array.isArray(p.glyphs) && p.glyphs.length === p.digits)
      p.glyphs.forEach((row, i) => {
        check(Array.isArray(row?.labels) && row.labels.length === counts(p)[i])
        for (const item of row.labels)
          if (typeof item === 'string') check(validLabel(item))
          else image(item?.lines)
        if (row.badge !== undefined) image(row.badge)
      })
    }
    check(Number.isInteger(p.value))
    n(p.value, 0, weight(p) - 1)
    n(p.diameter, 44, 76)
    n(p.axle, 2, 5)
    n(p.gap, 0.2, 2)
    check(['plain', 'dragon', 'crystals', 'compass'].includes(p.design))
    check(typeof p.shell === 'string' && Object.hasOwn(shells, p.shell))
    if (p.arrangement !== undefined)
      check(typeof p.arrangement === 'string' && Object.hasOwn(arrangements, p.arrangement))
    if (p.bands !== undefined) check([2, 3, 4].includes(p.bands))
    if (p.autoSize !== undefined) check(typeof p.autoSize === 'boolean')
    if (p.housing !== undefined) check(p.arrangement === 'custom' && validOutline(p.housing))
    if (p.arrangement === 'custom') {
      check(Array.isArray(p.placements) && p.placements.length === p.digits)
      for (const pt of p.placements) {
        check(Array.isArray(pt) && pt.length === 4)
        n(pt[0], -500, 500)
        n(pt[1], -500, 500)
        n(pt[2], -7, 7)
        n(pt[3], 16, 18.5)
      }
      if (!p.autoSize && !p.housing) check(!collision(p.placements))
    }
    if (p.housing || p.autoSize) {
      const error = shapedSize(p).issues[0]
      if (error) throw Error(error + ' · измените расстановку или размер корпуса.')
    }
    check(typeof p.grip === 'boolean' && typeof p.caption === 'string' && p.caption.length <= 20)
    for (const [id, change] of Object.entries(p.changes)) {
      if (['face', 'rear'].includes(id) || /^wheel\d+$/.test(id))
        check(
          Object.keys(change).every((key) =>
            ['hidden', 'art', 'hideMarks', 'masks', 'swing', 'fine'].includes(key),
          ),
        )
    }
  }
  if (p.type === 'hinge') {
    n(p.angle, 0, 180)
    n(p.bore, 1, 12)
  }
  for (const k of Object.keys(preset())) check(typeof p[k] === typeof preset()[k])
  label(p.name)
  for (const k of ['w', 'd', 'h']) n(p[k], 40, 2000)
  for (const k of ['cols', 'rows']) {
    n(p[k], 0, 10)
    check(Number.isInteger(p[k]))
  }
  n(p.t, 1, 12)
  n(p.fit, 0, 0.8)
  n(p.kerf, 0, 0.8)
  n(p.pitch, 3, 80)
  n(p.weak, 0.5, 12)
  if ('sheetTurn' in p) check(typeof p.sheetTurn === 'boolean')
  if ('sheetMargin' in p) n(p.sheetMargin, 0, 100)
  if ('sheetGap' in p) n(p.sheetGap, 0.1, 100)
  n(p.sheetW, 50, 5000)
  n(p.sheetH, 50, 5000)
  for (const name of ['magnetPairs', 'dowels'])
    if (p[name] !== undefined) {
      check(Array.isArray(p[name]) && p[name].length <= 100)
      for (const m of p[name]) {
        id(m.part)
        if (m.base !== '') id(m.base)
        n(m.x, 0, 5000)
        n(m.y, 0, 5000)
        n(m.diameter, name === 'dowels' ? 1 : 2, 25)
        n(m.gap, name === 'dowels' ? -0.2 : 0, 0.8)
      }
    }
  if (p.axles !== undefined) {
    check(Array.isArray(p.axles) && p.axles.length <= 100)
    const moving = new Set()
    for (const a of p.axles) {
      id(a.part)
      if (a.base !== '') id(a.base)
      check(!moving.has(a.part))
      moving.add(a.part)
      n(a.x, 0, 5000)
      n(a.y, 0, 5000)
      n(a.diameter, 1, 12)
      n(a.angle, -180, 180)
    }
    check(p.axles.every((a) => !moving.has(a.base)))
  }
  check(Array.isArray(p.extra) && p.extra.length <= 180)
  check(new Set(p.extra.map((q) => q.id)).size === p.extra.length)
  check(p.changes && !Array.isArray(p.changes))
  for (const q of p.extra) {
    id(q.id)
    inspect(q, true)
  }
  for (const [key, q] of Object.entries(p.changes)) {
    id(key)
    inspect(q, false)
  }
  if (
    p.dowels?.length ||
    p.axles?.length ||
    p.magnetPairs?.length ||
    Object.values(p.changes).some((q) => q.swing)
  )
    compute(p)
  return p
}

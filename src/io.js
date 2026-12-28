import { area, round, bounds, normalize, islands, panel } from './model.js'

export const pathData = (paths, dx = 0, dy = 0) =>
  paths.map((g) => 'M' + g.map(([x, y]) => round(x + dx) + ' ' + round(y + dy)).join('L') + 'Z').join('')
export const strokeData = (paths, dx = 0, dy = 0) =>
  paths.map((g) => 'M' + g.map(([x, y]) => round(x + dx) + ' ' + round(y + dy)).join('L')).join('')
function engraving(sheet) {
  return sheet.flatMap(({ q, x, y }) =>
    (q.engrave || []).map((path) => path.map(([u, v]) => [round(u + x), round(v + y)])),
  )
}
function trajectories(sheet) {
  return sheet
    .flatMap(({ q, x, y }) =>
      q.flatTool.map((g) => ({
        inner: area(g) < 0,
        pts: g.map(([a, b]) => [round(a + x), round(b + y)]),
      })),
    )
    .sort((a, b) => Number(b.inner) - Number(a.inner))
}
export function svg(sheet, w, h) {
  const marks = engraving(sheet)
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    'mm" height="' +
    h +
    'mm" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '">\n' +
    (marks.length
      ? '<g id="ENGRAVE" fill="none" stroke="#0000ff" stroke-width="0.1"><path d="' +
        strokeData(marks) +
        '"/></g>\n'
      : '') +
    '<g id="CUT">\n' +
    trajectories(sheet)
      .map(
        ({ pts }) =>
          '<path d="' + pathData([pts]) + '" fill="none" stroke="#ff0000" stroke-width="0.01"/>',
      )
      .join('\n') +
    '\n</g>\n</svg>'
  )
}
export function dxf(sheet, w, h) {
  const lines = [
    0,
    'SECTION',
    2,
    'HEADER',
    9,
    '$ACADVER',
    1,
    'AC1015',
    9,
    '$INSUNITS',
    70,
    4,
    0,
    'ENDSEC',
    0,
    'SECTION',
    2,
    'ENTITIES',
  ]
  function line(pts, layer, closed, color) {
    lines.push(
      0,
      'LWPOLYLINE',
      100,
      'AcDbEntity',
      8,
      layer,
      62,
      color,
      100,
      'AcDbPolyline',
      90,
      pts.length,
      70,
      closed,
    )
    for (const [x, y] of pts) lines.push(10, x, 20, round(h - y))
  }
  for (const pts of engraving(sheet)) line(pts, 'ENGRAVE', 0, 5)
  for (const { pts } of trajectories(sheet)) line(pts, 'CUT', 1, 1)
  return [...lines, 0, 'ENDSEC', 0, 'EOF', ''].join('\r\n')
}
function arc(x, y, r, a, b) {
  const count = Math.min(512, Math.max(4, Math.ceil((b - a) * Math.sqrt(r / 0.2))))
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = a + ((b - a) * i) / count
    return [x + r * Math.cos(angle), y + r * Math.sin(angle)]
  })
}
async function readDXF(text, art) {
  const { default: Parser } = await import('dxf-parser')
  const drawing = new Parser().parseSync(text),
    scale = { 0: 1, 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 }[drawing.header?.$INSUNITS ?? 0]
  if (!scale) throw Error('Переведите DXF в миллиметры')
  return drawing.entities
    .filter((e) => art || e.layer !== 'ENGRAVE')
    .map((e) => {
      let pts
      if (e.type === 'CIRCLE' || e.type === 'ARC') {
        let start = e.startAngle || 0,
          end = e.endAngle ?? Math.PI * 2
        if (end <= start) end += Math.PI * 2
        pts = arc(e.center.x, e.center.y, e.radius, start, end)
      } else if (['LINE', 'POLYLINE', 'LWPOLYLINE'].includes(e.type)) {
        if (e.vertices.some((p) => p.bulge)) throw Error('Разбейте дуги полилиний DXF на отрезки')
        pts = e.vertices.map((p) => [p.x, p.y])
        if (e.shape) pts.push(pts[0])
      } else throw Error('Не поддерживается DXF ' + e.type + '. Разбейте объект на линии.')
      return pts.map(([x, y]) => [x * scale, -y * scale])
    })
}
function mmUnit(value) {
  const m = value?.trim().match(/^([0-9.]+)(mm|cm|in|pt|px)?$/i)
  if (m)
    return (
      Number(m[1]) *
      { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, px: 25.4 / 96 }[m[2]?.toLowerCase() || 'px']
    )
}
async function readSVG(text, art) {
  const { SVGLoader } = await import('three/addons/loaders/SVGLoader.js')
  const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
  if (
    root.localName !== 'svg' ||
    root.querySelector('use,image,script,foreignObject,text,mask,clipPath,pattern,svg')
  )
    throw Error('Нужен SVG с простыми контурами. Преобразуйте текст и экземпляры в кривые.')
  const vb = root.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number)
  const sx = mmUnit(root.getAttribute('width')) / vb?.[2],
    sy = mmUnit(root.getAttribute('height')) / vb?.[3]
  const scale = sx || sy || 25.4 / 96
  if (sx && sy && Math.abs(1 - sx / sy) > 0.002) throw Error('Пропорции viewBox и листа SVG различаются')
  const loader = new SVGLoader()
  loader.defaultDPI = 96
  return loader
    .parse(text)
    .paths.filter((p) => art || !p.userData.node.closest('#ENGRAVE'))
    .flatMap((p) =>
      p.subPaths.map((s) => {
        const points = s.getPoints(32).map(({ x, y }) => [x * scale, y * scale])
        if (s.autoClose && points.length) points.push(points[0])
        return points
      }),
    )
}
function join(chains) {
  const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01
  const closed = []
  while (chains.length) {
    const pts = chains.pop()
    while (!close(pts[0], pts.at(-1))) {
      const i = chains.findIndex((c) => close(c[0], pts.at(-1)) || close(c.at(-1), pts.at(-1)))
      if (i < 0) throw Error('Есть незамкнутые линии. Замкните контур перед импортом.')
      const next = chains.splice(i, 1)[0]
      if (!close(next[0], pts.at(-1))) next.reverse()
      pts.push(...next.slice(1))
    }
    if (pts.length > 3) closed.push(pts.slice(0, -1))
  }
  return closed
}
export async function readVector(text, ext, art = false) {
  if (text.length > 4e6) throw Error('Файл больше 4 МБ')
  const paths = ext === 'svg' ? await readSVG(text, art) : await readDXF(text, art)
  if (
    paths.flat().length > 60000 ||
    paths.some(
      (g) => !g.length || g.some((pt) => pt.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)),
    )
  )
    throw Error('Некорректные или слишком сложные контуры')
  if (art) {
    const lines = paths.filter((g) => g.length > 1)
    if (!lines.length || lines.flat().length > 18000) throw Error('Нужно от 2 до 18 000 точек рисунка')
    return lines
  }
  const result = islands(normalize(join(paths)))
  if (!result.length || result.length > 80) throw Error('Нужно от 1 до 80 замкнутых деталей')
  return result
}
export function imported(group, id, name, pos) {
  const { x, y, w, h } = bounds(group)
  if (w < 1 || h < 1 || w > 5000 || h > 5000)
    throw Error('Проверьте единицы файла. Габариты должны быть от 1 до 5000 мм.')
  return panel(id, name, 1, pos, w, h, {
    outline: group.map((g) => g.map(([a, b]) => [round(a - x), round(b - y)])),
  })
}

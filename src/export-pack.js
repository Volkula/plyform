import { lightSteps } from './assembly-notes.js'
import { recipe } from './kits.js'
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js'
import { spacing } from './nesting.js'
import { svg, dxf } from './io.js'
import { countMagnets, connections, location, segments, borders, surfaces } from './board.js'

export function exportPack(p, sheets) {
  if (!sheets.length) throw Error('Сначала настройте листы раскроя')
  const files = { 'project.json': strToU8(JSON.stringify(p, null, 2)) }
  const notes = [
    p.name,
    `Фанера ${p.t} мм · ${sheets.length} л. ${p.sheetW} × ${p.sheetH} мм`,
    `Поле ${spacing(p).margin} мм · между деталями ${spacing(p).gap} мм. Координаты задают перенос начала детали после поворота по часовой стрелке.`,
    `Ширина реза ${p.kerf} мм уже учтена. Сначала ENGRAVE, затем CUT. Для каждого листа используйте один формат.`,
    '',
  ]
  notes.push(...(lightSteps(p, p.type === 'kit' ? recipe(p.kit).kind : p.type) || []))
  if (p.type === 'dungeon') {
    const b = p.board
    notes.push(
      `Плиток ${b.tiles.length}, стыков в плане ${connections(b)}, клетка ${b.cell} мм, модуль ${2 * b.cell} мм.`,
    )
    if (b.magnets)
      notes.push(
        `На все грани ${countMagnets(b)} магнитов ${b.block} × ${p.t >= 3 ? 3 : 2} × ${b.depth} мм. Метка N или S обозначает полюс, обращённый наружу. Проверьте пробную пару перед фиксацией.`,
      )
    notes.push('Стороны в порядке север, восток, юг, запад.')
    for (const c of b.tiles.slice().sort((a, b) => a.l - b.l || a.z - b.z || a.x - b.x)) {
      notes.push(
        `${location(c)} · ${surfaces[c.kind]}${c.kind === 'stairs' ? ' ' + '↑→↓←'[c.rot] : ''} · ${segments(
          b,
          c,
        )
          .map((s) => borders[s] || '—')
          .join(' / ')}`,
      )
    }
  }
  const lengths = new Map(
    sheets.flat().flatMap(({ q }) => (q.pins || []).map((v) => [v.index, v.length])),
  )
  for (const [i, d] of (p.dowels || []).entries())
    notes.push(
      'Штифт ' +
        (i + 1) +
        ' · Ø ' +
        d.diameter +
        ' × ' +
        Math.round(lengths.get(i) * 1000) / 1000 +
        ' мм · ' +
        d.part +
        ' ' +
        d.base,
    )
  for (const m of p.magnetPairs || [])
    notes.push(`Магнит Ø ${m.diameter} мм · ${m.base ? 2 : 1} шт. · ${m.part} ${m.base}`)
  sheets.forEach((sheet, i) => {
    const name = 'sheet-' + String(i + 1).padStart(3, '0')
    files[name + '.svg'] = strToU8(svg(sheet, p.sheetW, p.sheetH))
    files[name + '.dxf'] = strToU8(dxf(sheet, p.sheetW, p.sheetH))
    notes.push(
      '',
      name,
      ...sheet.map(
        ({ q, x, y, rotation }) =>
          `${q.name} · ${q.id} · ${rotation || 0}° · X ${x} Y ${y} мм${q.warnings.length ? ' · ' + q.warnings.join(', ') : ''}`,
      ),
    )
  })
  files['parts.txt'] = strToU8(notes.join('\r\n'))
  return zipSync(files, { level: 5 })
}

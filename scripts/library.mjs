import { compareSheets } from '../src/nesting.js'
import { lightSteps } from '../src/assembly-notes.js'
import { writeFileSync } from 'node:fs'
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js'
import { catalogue, example } from '../src/examples.js'
import { compute, layout } from '../src/model.js'
import { svg, dxf } from '../src/io.js'
const files = {},
  sized = {},
  index = ['Проект;Толщина, мм;Формат;Листов;Ширина, мм;Высота, мм;Папка']
const guide = [
  'Plyform · ' + catalogue.length + ' проектов для фанеры 3 и 4 мм',
  'https://volkula.github.io/plyform/',
  'Для изменения размеров откройте JSON. Векторные листы рассчитаны на рез 0,15 мм. Не компенсируйте его дважды. Проверьте реальную толщину и сделайте пробу. Сначала ENGRAVE (синий), затем CUT (красный).',
  '',
]
for (const [i, k] of catalogue.entries()) {
  const dir = String(i + 1).padStart(2, '0') + '-' + k.id
  guide.push(dir + ' · ' + k.name, k.tip, '')
  for (const t of [3, 4]) {
    const p = example(k.id, t),
      base = t + 'mm/' + dir + '/' + k.id + '-' + t + 'mm'
    files[base + '.json'] = strToU8(JSON.stringify(p, null, 2))
    const parts = compute(p)
    const notes = lightSteps(p, k.type === 'kit' ? k.kind : k.type)
    if (notes) guide.push(t + ' мм · ' + notes.join(' '), '')
    const [format] = compareSheets(parts, p, layout)
    if (!format) throw Error('Габариты за пределами A2 · ' + k.id)
    const { key, width, height, count } = format
    const folder = t + 'mm/' + key + '/' + dir
    const placed = layout(parts, width, height, p)
    index.push([p.name, t, key, count, width, height, folder].join(';'))
    sized[folder + '/project.json'] = strToU8(
      JSON.stringify({ ...p, sheetW: width, sheetH: height }, null, 2),
    )
    sized[folder + '/notes.txt'] = strToU8(
      [
        p.name,
        t + ' мм · ' + key + ' · ' + width + ' × ' + height + ' мм · ' + count + ' л.',
        ...(notes || [k.tip]),
        guide[2],
      ].join('\r\n'),
    )
    placed.forEach((sheet, j) => {
      const stem = folder + '/sheet-' + String(j + 1).padStart(2, '0')
      sized[stem + '.svg'] = strToU8(svg(sheet, width, height))
      sized[stem + '.dxf'] = strToU8(dxf(sheet, width, height))
    })
    const sheets = layout(parts, p.sheetW, p.sheetH, p)
    sheets.forEach((sheet, j) => {
      const stem = base + '-' + (j + 1)
      files[stem + '.svg'] = strToU8(svg(sheet, p.sheetW, p.sheetH))
      files[stem + '.dxf'] = strToU8(dxf(sheet, p.sheetW, p.sheetH))
    })
  }
}
files['README.txt'] = strToU8(guide.join('\r\n'))
writeFileSync('dist/Plyform-examples.zip', zipSync(files, { level: 5 }))
console.log(Object.keys(files).length + ' files in library archive')
sized['index.csv'] = strToU8('\ufeff' + index.join('\r\n'))
writeFileSync('dist/Plyform-A.zip', zipSync(sized, { level: 5 }))

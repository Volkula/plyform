import { writeFileSync } from 'node:fs'
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js'
import { catalogue, example } from '../src/examples.js'
import { compute, layout } from '../src/model.js'
import { svg, dxf } from '../src/io.js'
const files = {}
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
    const sheets = layout(compute(p), p.sheetW, p.sheetH, p)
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

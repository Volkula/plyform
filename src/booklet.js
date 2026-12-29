import { lightSteps } from './assembly-notes.js'
import { scaleName } from './glyphs.js'
import { zlibSync, strToU8 } from 'three/addons/libs/fflate.module.js'
import { round, flatten } from './model.js'
import { counterSize, scales } from './counter.js'
import { recipe, isRack } from './kits.js'
import { prepare, render, viewDefault } from './render.js'

// Lossless 242 dpi A4. Page pixels are embedded directly so Cyrillic and
// the user's engraving look identical offline, in the preview and in a PDF reader.
export function pdfDocument(pages, paint) {
  const chunks = [],
    offsets = [0]
  let size = 0
  function append(v) {
    const b = typeof v === 'string' ? strToU8(v) : v
    chunks.push(b)
    size += b.length
  }
  function obj(id, body, stream) {
    offsets[id] = size
    append(id + ' 0 obj\n<< ' + body)
    if (stream) {
      append(' /Length ' + stream.length + ' >>\nstream\n')
      append(stream)
      append('\nendstream')
    } else append(' >>')
    append('\nendobj\n')
  }
  append('%PDF-1.4\n')
  obj(1, '/Type /Catalog /Pages 2 0 R')
  obj(
    2,
    '/Type /Pages /Count ' +
      pages +
      ' /Kids [' +
      Array.from({ length: pages }, (_, i) => i * 3 + 3 + ' 0 R').join(' ') +
      ']',
  )
  for (let i = 0; i < pages; i++) {
    const id = i * 3 + 3,
      canvas = paint(i),
      { width: w, height: h } = canvas
    const data = canvas.getContext('2d').getImageData(0, 0, w, h).data
    const rgb = new Uint8Array(w * h * 3)
    for (let j = 0, k = 0; j < data.length; j += 4) {
      rgb[k++] = data[j]
      rgb[k++] = data[j + 1]
      rgb[k++] = data[j + 2]
    }
    obj(
      id,
      `/Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Art ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R`,
    )
    obj(
      id + 1,
      `/Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode`,
      zlibSync(rgb, { level: 4 }),
    )
    obj(id + 2, '', strToU8('q 595.28 0 0 841.89 0 0 cm /Art Do Q'))
  }
  const start = size
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n')
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, '0') + ' 00000 n \n')
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  const result = new Uint8Array(size)
  let i = 0
  for (const c of chunks) {
    result.set(c, i)
    i += c.length
  }
  return result
}

const ink = '#203139',
  teal = '#096962',
  rust = '#aa461f',
  muted = '#52666e',
  paper = '#f3f6f4'
export const pageCount = (parts) => 1 + Math.ceil(parts.length / 12)
const makeCanvas = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function guidePage(p, parts, page, create = makeCanvas) {
  const canvas = create(2000, 2828),
    ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  function box(x, y, w, h, col) {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  function text(str, x, y, size = 20, color = ink, bold = false, maxW = 880, align = 'left') {
    ctx.fillStyle = color
    ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif'
    ctx.textAlign = align
    ctx.fillText(str, x, y, maxW)
  }
  function wrap(str, x, y, w, sz = 20) {
    ctx.font = sz + 'px Arial, sans-serif'
    let line = ''
    for (const word of str.split(' ')) {
      if (ctx.measureText(line + word).width > w && line) {
        text(line, x, y, sz, ink, false, w)
        line = ''
        y += sz * 1.27
      }
      line += word + ' '
    }
    text(line, x, y, sz, ink, false, w)
  }
  function trace(paths, fill, stroke, width, close) {
    ctx.beginPath()
    for (const path of paths) {
      path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      if (close) ctx.closePath()
    }
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill('evenodd')
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  function tag(n, x, y, color = teal, r = 17) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    text(String(n), x, y + r * 0.37, r * 1.06, 'white', true, r * 1.8, 'center')
  }
  function flat(q, x, y, s, squash = 1, depth = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s * squash)
    const shape = flatten(q, q.paths)
    if (depth) {
      ctx.save()
      ctx.translate(0, depth / s / squash)
      trace(shape, '#ae7247', '#85542e', 1.2 / s, true)
      ctx.restore()
    }
    trace(shape, q.wheel === undefined ? '#f6d9a8' : '#f3b970', '#784720', 1.4 / s, true)
    trace(q.engrave || [], null, '#603817', Math.max(0.75 / s, 0.17))
    ctx.restore()
  }
  function counter() {
    const g = counterSize(p)
    const xmin = Math.min(0, ...g.centers.map((c) => c[0] - g.r))
    const max = Math.max(g.w, ...g.centers.map((c) => c[0] + g.r))
    const s = Math.min(652 / (max - xmin), 192 / (0.58 * Math.max(g.h, 2 * g.r)))
    const x = 590 - ((max + xmin) / 2) * s,
      ys = [306, 546, 786],
      sy = s * 0.58
    const point = (q, i) => [x + q.pos[0] * s, ys[i] + (q.pos[2] - g.h / 2) * sy]
    const wheels = parts.filter((q) => q.wheel !== undefined)
    for (const [u, v] of g.centers) {
      const px = x + u * s,
        dy = (v - g.h / 2) * sy
      ctx.setLineDash([6, 6])
      trace(
        [
          [
            [px, ys[0] + dy],
            [px, ys[2] + dy],
          ],
        ],
        null,
        teal,
        1.6,
      )
      ctx.setLineDash([])
    }
    for (const [i, group] of [
      [2, [parts.find((q) => q.id === 'rear')]],
      [1, wheels],
      [0, [parts.find((q) => q.id === 'face')]],
    ]) {
      for (const q of group) flat(q, ...point(q, i), s, 0.58, Math.max(4, Math.min(11, p.t * s * 0.65)))
    }
    for (const [i, [u, v]] of g.centers.entries()) {
      const px = x + u * s,
        dy = (v - g.h / 2) * sy
      const m = Math.min(13, s * g.r * 0.29)
      tag(i + 1, px, ys[1] + dy, teal, m)
      const y = ys[0] + dy
      trace(
        [
          [
            [px, y - 18],
            [px, y],
          ],
        ],
        null,
        teal,
        3,
      )
      ctx.beginPath()
      ctx.ellipse(px, y - 18, m * 0.8, m * 0.4, 0, 0, Math.PI * 2)
      ctx.fillStyle = teal
      ctx.fill()
    }
    ;[
      ['Крышка', 1],
      ['Диски', p.digits],
      ['Основание', 1],
    ].forEach(([title, count], i) => {
      tag(3 - i, 90, ys[i], rust)
      text(title, 118, ys[i] + 5, 20, ink, true, 128)
      text(count + ' шт.', 118, ys[i] + 36, 18, muted)
    })
    text('Шкалы по номерам дисков', 78, 924, 18, muted)
    text(
      scales(p)
        .map((n, i) => i + 1 + ' • ' + scaleName(p, i))
        .join('    '),
      925,
      924,
      19,
      teal,
      true,
      462,
      'right',
    )
  }
  function assembly() {
    const all = parts.map((q) => ({ ...q, hidden: false })),
      rack = isRack(p) && recipe(p.kit).kind === 'rack'
    const v = {
      ...viewDefault(),
      dimensions: false,
      zoom: 1.18,
      az: rack ? 0.22 : 0.52,
      el: rack ? 0.33 : 0.56,
      spread: rack ? 0 : 0.65,
    }
    if (all.every((q) => q.axis === 1 && !q.pivot)) {
      v.az = 0.15
      v.el = 0.92
    }
    if (rack)
      for (const q of all) if (q.id.startsWith('piece')) q.pos = [q.pos[0], q.pos[1] + 24, q.pos[2]]
    const pic = create(1712, 1120)
    const items = prepare(all, p)
    const camera = render(pic, items, p, v, null, 2)
    ctx.drawImage(pic, 72, 224, 856, 560)
    if (rack) {
      for (const q of all.filter((q) => q.id.startsWith('piece'))) {
        const cx = q.pos[0] + q.w / 2,
          cz = q.pos[2] + p.t / 2
        const [u, a] = camera.screen([cx, q.pos[1], cz]),
          [v, b] = camera.screen([cx, p.t, cz])
        const px = 72 + v,
          py = 224 + b
        ctx.setLineDash([4, 4])
        trace(
          [
            [
              [72 + u, 224 + a],
              [px, py],
            ],
          ],
          null,
          teal,
          2,
        )
        ctx.setLineDash([])
        trace(
          [
            [
              [px - 5, py - 8],
              [px, py],
              [px + 5, py - 8],
            ],
          ],
          null,
          teal,
          2,
        )
        tag(all.indexOf(q) + 1, u + 72, 224 + camera.screen([cx, q.h + q.pos[1], cz])[1] - 17, teal, 13)
      }
      text('№ 1   Основание', 84, 842, 23, ink, true)
      text('Язычок ' + round(p.unit * 0.46) + ' × ' + p.t + ' мм', 84, 881, 21, muted)
      text(
        'Паз ' + round(p.unit * 0.46 + p.fit) + ' × ' + round(p.t + p.fit) + ' мм',
        84,
        913,
        21,
        teal,
        true,
      )
      // Cross-section at the tab. The fit is exaggerated for clarity.
      box(458, 900, 137, 30, '#c58c52')
      box(715, 900, 137, 30, '#c58c52')
      box(495, 796, 320, 42, '#e6b67b')
      box(602, 838, 106, 46, '#e6b67b')
      for (const px of [602, 708]) {
        ctx.setLineDash([5, 4])
        trace(
          [
            [
              [px, 884],
              [px, 938],
            ],
          ],
          null,
          teal,
          2,
        )
        ctx.setLineDash([])
      }
      trace(
        [
          [
            [655, 850],
            [655, 914],
          ],
          [
            [647, 906],
            [655, 914],
            [663, 906],
          ],
        ],
        null,
        teal,
        3,
      )
    } else {
      text('Разнесённый вид', 85, 840, 23, ink, true)
      text('Ориентируйтесь по контурам и названиям на следующих листах.', 85, 882, 21, muted)
    }
  }
  function step(i, title, desc) {
    const y = 1013 + i * 101
    tag(i + 1, 80, y - 7)
    text(title, 112, y, 23, teal, true)
    wrap(desc, 112, y + 31, 814, 20)
  }
  function instructions() {
    step(
      0,
      'Подготовка',
      `Фанера ${p.t} мм. Проверьте посадку на образце. Сначала гравировка ENGRAVE, затем рез CUT. Ширина реза ${p.kerf} мм уже учтена при экспорте. `,
    )
    if (p.type === 'counter') {
      step(
        1,
        'Оси и диски',
        `Оси Ø ${p.axle} мм, ${p.digits} шт. Отверстия в крышках Ø ${round(p.axle + (p.tune?.capFit ?? 0.15))} мм, в дисках Ø ${round(p.axle + (p.tune?.discFit ?? 0.45))} мм. Уложите диски метками вверх и совместите первые знаки с окнами.`,
      )
      step(
        2,
        'Крепление',
        `Между головками осей ${round(3 * p.t + p.gap)} мм, включая зазор ${p.gap} мм. ${counterSize(p).slots ? 'Крутите диски через прорези на обороте.' : 'Проворачивайте диски за выступающие края.'} Оси и шайбы подберите отдельно.`,
      )
    } else {
      const kind = p.type === 'kit' ? recipe(p.kit).kind : p.type
      const instructions = {
        dungeon: [
          p.board?.magnets
            ? 'Сверьте пробную пару. Вклейте прямоугольные магниты в средний слой по меткам наружных полюсов N и S. Закройте плитку верхней и нижней панелями.'
            : 'Склейте по координатам низ, сердечник и верх с пазами. Не заполняйте пазы клеем.',
          'Соберите поле снизу вверх. Установите стены и арки в пазы. Приклейте ступени к паре косоуров. Совместите низ верхнего этажа с шипами опор. Двери оставьте съёмными.',
        ],
        tower: [
          'Совместите ярусы основания. Вклейте гребёнку между накладками и установите стойку в паз.',
          'Вставляйте имена слева, номера справа. Проверьте посадку таблички до сборки, при необходимости добавьте бумажные прокладки между слоями.',
        ],
        fold: [
          (p.single ?? p.kit === 'folio')
            ? 'Сделайте пробный гиб. Осторожно согните лист по полосам прорезей гармошкой.'
            : 'Приклейте края каждой гибкой ленты сзади с нахлёстом 12 мм. Оставьте зону гиба свободной.',
          p.flags === false
            ? 'Проверьте устойчивость на столе.'
            : 'Склейте пары флажков через проставку у верхнего края. Добавьте прокладки для зазора. Наденьте на створки по меткам.',
        ],
        clock: [
          'Примерьте стойки к общей прорези. Установите между ними колесо на разъёмную ось Ø ' +
            (p.bore ?? 3) +
            ' мм.',
          'Выставьте зазор шайбами, закрепите стойки в основании и верхней планке. Сверьте метки в обоих окнах.',
        ],
        rack: [
          'Вставьте язычки в пазы по номерам. Направьте имена к игрокам. Клей не нужен, таблички должны переставляться.',
          'Переставьте таблички в порядке инициативы. Проверьте, что они не задевают друг друга.',
        ],
        screen: [
          'Совместите отверстия соседних створок. Свяжите их шнуром, оставив свободные петли.',
          'Поставьте створки зигзагом и убедитесь, что ширма складывается в обе стороны.',
        ],
        vault: [
          'Склейте рамки с основанием. Совместите стенки всех гнёзд. Не приклеивайте крышку.',
          'Проверьте глубину и посадку костей. Удерживайте крышку съёмной резинкой.',
        ],
        hinge: [
          'Соберите проушины со створками, совместив отверстия. Вставьте подходящий стержень.',
          'Проверьте ход створки и оставьте место для свободного поворота.',
        ],
        bend: [
          'Сначала проверьте гиб на обрезке с тем же направлением волокон.',
          'Гните постепенно. Выберите радиус по результатам пробного гиба.',
        ],
        socket: [
          'Совместите внешний контур оправы и основания. Склейте плоскости.',
          'После высыхания проверьте, что кубик свободно помещается в гнездо.',
        ],
        ring: ['Отделите сердцевины от колец.', 'Сверьте внутренний диаметр с основанием миниатюры.'],
        coin: [
          'Разложите готовые жетоны по типам и проверьте гравировку.',
          'Очистите края и проверьте количество жетонов.',
        ],
        blank: ['Сверьте ориентацию и размеры деталей с ведомостью.', 'Проверьте все стыки до склейки.'],
      }
      const steps =
        lightSteps(p, kind) ||
        instructions[kind] ||
        (['scenery', 'pawn'].includes(kind)
          ? [
              'Установите каждый силуэт язычком в паз своей подставки.',
              'Проверьте устойчивость. Для разборных фигурок не используйте клей.',
            ]
          : [
              'Соберите перегородки, если они есть. Примерьте дно и стенки по шипам и пазам.',
              'Установите остальные панели. Проверьте прямые углы и посадку перед склейкой.',
            ])
      step(1, 'Сборка', steps[0])
      step(2, 'Проверка', steps[1])
    }
  }
  box(0, 0, 1000, 1414, 'white')
  box(55, 52, 9, 31, rust)
  text('PLYFORM     /     ' + (page ? 'ДЕТАЛИ' : 'СХЕМА СБОРКИ'), 80, 77, 22, teal, true)
  text(`${p.t} мм   /   ${parts.length} дет.`, 943, 77, 22, ink, true, 300, 'right')
  text(p.name, 54, 148, 43, ink, true, 885)
  if (page === 0) {
    box(55, 186, 890, 770, paper)
    if (p.type === 'counter') counter()
    else assembly()
    instructions()
  } else {
    parts.slice((page - 1) * 12, page * 12).forEach((q, i) => {
      const x = 55 + (i % 3) * 300,
        y = 188 + Math.floor(i / 3) * 278
      box(x, y, 288, 264, paper)
      tag(i + 1 + (page - 1) * 12, x + 25, y + 24, teal, 15)
      const s = Math.min(237 / q.w, 150 / q.h)
      flat(q, x + (288 - q.w * s) / 2, y + 109 - (q.h * s) / 2, s)
      const title = q.wheel === undefined ? q.name : `Диск ${q.wheel + 1}  /  ${scaleName(p, q.wheel)}`
      text(title, x + 15, y + 215, 20, ink, true, 258)
      text(`${round(q.w)} × ${round(q.h)} мм`, x + 15, y + 244, 18, muted)
    })
  }
  if (p.type === 'counter' && page === 1 && parts.length <= 9) {
    box(55, 1030, 890, 254, paper)
    text('Разрез по оси', 82, 1076, 23, ink, true)
    for (let j = 0; j < 3; j++) {
      const y = 1107 + 51 * j
      box(131, y, 315, 36, j === 1 ? '#dd9953' : '#e9c58c')
      box(272, y, j === 1 ? 33 : 26, 36, paper)
      text(['Крышка', 'Диск', 'Основание'][j] + '   ·   ' + p.t + ' мм', 486, y + 26, 19, ink, true)
    }
    box(278, 1087, 20, 177, teal)
    box(247, 1091, 82, 16, teal)
    box(247, 1245, 82, 16, teal)
    trace(
      [
        [
          [97, 1107],
          [97, 1245],
        ],
        [
          [89, 1107],
          [106, 1107],
        ],
        [
          [89, 1245],
          [106, 1245],
        ],
      ],
      null,
      teal,
      2,
    )
    text('Ось Ø ' + p.axle + ' мм', 700, 1133, 20, teal, true)
    text('Зазор ' + p.gap + ' мм', 700, 1184, 20, teal, true)
    text('Пакет ' + round(p.t * 3 + p.gap) + ' мм', 700, 1235, 20, teal, true)
  }
  const warnings = parts.filter((q) => q.warnings.length).length
  if (warnings) text('Проверьте предупреждения в редакторе · ' + warnings, 56, 1325, 18, rust, true)
  box(55, 1340, 890, 2, '#c8d5d4')
  text(
    'Сборочный вид · без масштаба · для резки используйте SVG или DXF',
    55,
    1374,
    18,
    muted,
    false,
    770,
  )
  text(`${page + 1}  /  ${pageCount(parts)}`, 944, 1374, 20, teal, true, 120, 'right')
  return canvas
}

import { supportedText } from './lettering.js'
// [key, label, default, min, max, step, unit]. Text entries are comma-separated by position.
export const tuning = {
  counter: [
    ['capFit', 'Припуск Ø крышек', 0.15, 0, 2, 0.05],
    ['discFit', 'Припуск Ø диска', 0.45, 0, 2, 0.05],
    ['teeth', 'Число насечек', 40, 8, 120, 1, 'шт'],
    ['toothDepth', 'Глубина насечки', 0.95, 0.1, 2.5, 0.05],
    ['markScale', 'Размер знаков', 100, 20, 160, 1, '%'],
    ['lineStart', 'Начало делений', 51.2, 15, 90, 0.1, '% R'],
    ['lineEnd', 'Конец делений', 86.8, 15, 98, 0.1, '% R'],
  ],
  tower: [
    ['slotHeight', 'Высота гнезда', 15, 12, 21, 0.1],
    ['spacing', 'Между гнёздами', 4, 3, 14, 0.1],
    ['tagFit', 'Зазор таблички', 0.35, 0.1, 1.5, 0.05],
    ['rankWidth', 'Длина номера', 46, 32, 110, 0.1],
    ['tagHeight', 'Высота имени', 5.1, 2, 10, 0.1],
    ['crestSize', 'Размер герба', 9, 3, 11, 0.1],
    ['rankHeight', 'Высота номера', 7, 2, 10, 0.1],
    ['baseRadius', 'Радиус опоры', 54, 34, 115, 0.1],
    ['rays', 'Лучи основания', 16, 4, 32, 1, 'шт'],
    ['ranks', 'Места по порядку', '', '1, 2, 3, 4…'],
  ],
  clock: [
    ['clockGap', 'Зазор колеса', 0.6, 0.1, 2, 0.05],
    ['dialText', 'Высота цифр', 5.6, 2, 8, 0.1],
    ['dayStart', 'Рассвет', 25, 0, 99, 1, '%'],
    ['nightStart', 'Закат', 75, 1, 100, 1, '%'],
    ['day', 'День', 'Д', 'Д'],
    ['night', 'Ночь', 'Н', 'Н'],
    ['hoursText', 'Метки от нуля', '', '24, 1, 2, 3…'],
  ],
}
export function checkTuning(t, check, n) {
  check(t && typeof t === 'object' && !Array.isArray(t))
  for (const key of Object.keys(t)) {
    const rule = Object.values(tuning)
      .flat()
      .find((v) => v[0] === key)
    check(rule)
    const [, , def, min, max, step] = rule,
      v = t[key]
    if (typeof def === 'number') {
      n(v, min, max)
      if (step === 1) check(Number.isInteger(v))
    } else {
      check(typeof v === 'string' && v.length <= 200)
      if (!supportedText(v.split(',').join('')))
        throw Error('Для этого символа загрузите рисунок в разделе «Гравировка»')
    }
  }
  if ((t.lineStart ?? 51.2) > (t.lineEnd ?? 86.8))
    throw Error('Начало деления должно быть ближе к центру')
  if ((t.dayStart ?? 25) >= (t.nightStart ?? 75)) throw Error('Закат должен следовать за рассветом')
}
export const symbolAt = (text, i, fallback) => text?.split(',')[i]?.trim() || String(fallback)

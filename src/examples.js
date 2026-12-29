import { rooms } from './rooms.js'
import { scalesLibrary } from './scale-examples.js'
import { preset } from './model.js'
import { kits, recipe, emblem } from './kits.js'
const examples = kits.map((k) => ({ ...k, type: 'kit' }))
for (const [id, name, caption, digits, design, shell, value, scales, arrangement, bands] of [
  ['lotus', 'Лотос судьбы', 'СУДЬБА', 3, 'crystals', 'bloom', 357, undefined, 'ring'],
  ['paws', 'Трилистник · HP', 'ЖИЗНЬ', 3, 'dragon', 'paw', 125, undefined, 'ring'],
  ['spirit', 'Кошачий дух', 'ДЕВЯТЬ ЖИЗНЕЙ', 2, 'dragon', 'cat', 9],
  ['watch', 'Часовой механизм', 'ВРЕМЯ', 6, 'compass', 'cog', 54423, [3, 10, 6, 10, 6, 10], 'ring'],
  ['regent', 'Королевская казна', 'КОРОНА', 4, 'crystals', 'crown', 3066, undefined, 'grid'],
  ['wings', 'Ночной страж', 'СУМЕРКИ', 2, 'dragon', 'bat', 46],
  ['castle', 'Оборона крепости', 'ОСАДА', 6, 'compass', 'citadel', 70002, undefined, 'grid', 3],
  ['honour', 'Герб рыцаря', 'ЧЕСТЬ', 3, 'dragon', 'shield', 147, undefined, 'grid'],
  ['beetle', 'Амулет скарабея', 'СОЛНЦЕ', 4, 'crystals', 'scarab', 3312, undefined, 'ring'],
  ['aurora', 'Северная дуга', 'СЕВЕР', 5, 'compass', 'paw', 38721, undefined, 'arc'],
  ['hive', 'Семь печатей', 'ПЕЧАТЬ', 7, 'crystals', 'bloom', 560422, undefined, 'ring'],
  ['wisp', 'Лесной огонёк', 'МАНА', 1, 'compass', 'bloom', 7],
  ['hp', 'Глаз дракона · HP', 'ЖИЗНЬ', 2, 'dragon', 'round', 46],
  ['mana', 'Кристаллы · мана', 'МАНА', 3, 'crystals', 'facet', 128],
  ['clock', 'Время · ММ СС', 'МИНУТЫ / СЕКУНДЫ', 4, 'compass', 'round', 745, [6, 10, 6, 10]],
  ['score', 'Табло турнира', 'СЧЁТ', 4, 'plain', 'facet', 1832],
  ['xp', 'Опыт героя', 'ОПЫТ', 5, 'dragon', 'scroll', 51432],
  ['quest', 'Этап квеста', 'ЭТАП', 1, 'plain', 'round', 3, [6]],
  ['rest', 'Запас заклинаний', 'I     II     III', 3, 'compass', 'facet', 42, [5, 4, 3]],
  ['bosslife', 'Рейдовый босс', 'ЗДОРОВЬЕ', 3, 'dragon', 'scroll', 650],
  ['party', 'Ресурсы отряда', 'ОГОНЬ / ВОДА / ЗЕМЛЯ', 6, 'crystals', 'scroll', 153422],
  ['bank', 'Казна гильдии', 'ЗОЛОТО', 7, 'compass', 'facet', 125799],
  ['rounds', 'Раунд боя', 'РАУНД', 2, 'compass', 'scroll', 9],
  ['bits', 'Код замка', 'КОД', 5, 'plain', 'round', 23, [2, 2, 2, 2, 2]],
])
  examples.push({
    id,
    name,
    category: 'Счётчики',
    type: 'counter',
    tip: 'Понадобятся оси и шайбы. Поворачивайте диски нажатием на цифры. В генераторе можно изменить количество дисков и шкалу каждого.',
    params: { caption, digits, design, shell, value, scales, arrangement, bands },
  })
for (const [id, name, type, w, d, h, cols, rows, handle = false] of [
  ['mimic', 'Сундук-мимик', 'box', 145, 92, 80, 0, 0],
  ['cards', 'Картотека заклинаний', 'tray', 236, 112, 71, 2, 0],
  ['tavern', 'Поднос таверны', 'tray', 255, 176, 47, 0, 0, true],
  ['arena', 'Арена для бросков', 'tray', 180, 180, 42, 0, 0],
  ['duel', 'Дуэльная арена', 'tray', 300, 150, 42, 1, 0],
  ['cache', 'Ящик для жетонов', 'tray', 186, 135, 46, 3, 2],
  ['travel', 'Походный органайзер', 'tray', 280, 215, 82, 2, 1, true],
  ['paint', 'Полка красок', 'shelf', 242, 60, 195, 4, 1],
  ['cabinet', 'Витрина фигурок', 'shelf', 264, 72, 225, 3, 2],
  ['scrollbox', 'Пенал для кистей', 'box', 235, 58, 46, 0, 0],
  ['stock', 'Склад компонентов', 'shelf', 320, 105, 264, 1, 3],
  ['rings', 'Коробка колец', 'box', 166, 115, 60, 2, 1],
  ['leaf', 'Откидная подставка', 'hinge', 190, 100, 80, 0, 0],
  ['flex', 'Гнутый корешок', 'bend', 200, 120, 80, 0, 0],
])
  examples.push({
    id,
    name,
    category: type === 'hinge' || type === 'bend' ? 'Механизмы' : 'Органайзеры',
    type,
    params: { w, d, h, cols, rows, handle },
    tip:
      type === 'hinge'
        ? 'Для механизма нужен стержень. Проверьте угол в редакторе.'
        : type === 'bend'
          ? 'Проверьте направление волокон и гиб на обрезке.'
          : type === 'box'
            ? 'Соберите стенки на шипах. Крышка входит в верхние пазы, петля не предусмотрена.'
            : 'Сначала соберите внутреннюю решётку, затем установите стенки и основание. Проверьте посадку на образце.',
  })
examples.push(...scalesLibrary, ...rooms)
const picks = [
  'vaultstairs',
  'crypt',
  'fortress',
  'causeway',
  'watchpost',
  'labyrinth',
  'spire',
  'folio',
  'daywheel',
  'ribbon',
  'oaktower',
  'sentinel',
  'alchemy',
  'forecast',
  'cipher',
  'paws',
  'order',
  'cathedral',
  'dahlia',
  'raven',
  'portal',
  'flask',
  'lynx',
  'wings',
  'lotus',
  'watch',
  'regent',
  'castle',
  'aurora',
  'honey',
  'hp',
  'night',
  'mimic',
  'blade',
  'danger',
  'pine',
  'clock',
  'mage',
  'barrel',
  'inspire',
]
export const catalogue = [
  ...picks.map((id) => examples.find((k) => k.id === id)),
  ...examples.filter((k) => !picks.includes(k.id)),
]
export function example(id, t = 3) {
  const k = catalogue.find((k) => k.id === id)
  if (!k) throw Error('Нет такого примера')
  const p = { ...preset(k.type), ...structuredClone(k.params), name: k.name, t }
  if (k.type === 'dungeon') Object.assign(p, { light: true, autoPins: false })
  if (k.type === 'kit') {
    const { caption, count, unit } = recipe(id)
    if (recipe(id).kind === 'fold')
      p.team = ['Маг', 'Воин', 'Друид', 'Бард', 'Вор', 'Монах', 'Гоблин', 'Грифон', 'Страж']
        .slice(0, count)
        .map((name, id) => ({
          id,
          name,
          icon: name === 'Бард' ? 'lyre' : ['star', 'shield', 'gem', 'heart', 'night', 'orbit'][id % 6],
        }))
    if (['tower', 'vault', 'fold', 'socket'].includes(k.kind)) p.light = true
    if (['tower', 'fold'].includes(k.kind)) p.autoPins = false
    Object.assign(p, { kit: id, caption, count, unit, depth: 23, handle: false, cols: 0, rows: 0 })
  }
  if (id === 'mimic') {
    const teeth = Array.from({ length: 10 }, (_, i) => [
      [i * 12 - 60, 15],
      [i * 12 - 54, i % 2 ? 24 : 29],
      [i * 12 - 48, 15],
    ])
    p.changes.front = {
      art: [
        {
          lines: [...emblem('night', 0, -8, 27), ...teeth],
          x: p.w / 2,
          y: p.h / 2,
          size: 116,
          angle: 0,
        },
      ],
    }
    p.changes.top = { art: [{ text: 'НЕ ОТКРЫВАТЬ', x: p.w / 2, y: p.d / 2, size: 91, angle: 0 }] }
  }
  return p
}

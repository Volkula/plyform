import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createCanvas } from '@napi-rs/canvas'

// Exercise the production bundle in an isolated DOM without a network or a GPU.
const html = readFileSync('dist/index.html', 'utf8')
const { window } = new JSDOM(html, { url: 'https://example.invalid/plyform/', pretendToBeVisual: true })
for (const k of [
  'document',
  'localStorage',
  'DOMParser',
  'MutationObserver',
  'devicePixelRatio',
  'requestAnimationFrame',
  'window',
  'SVGElement',
  'Element',
]) {
  globalThis[k] = window[k]
}
globalThis.ResizeObserver = class {
  observe() {}
}
const $ = (s) => document.querySelector(s)
const canvas = $('canvas')
window.HTMLCanvasElement.prototype.getContext = function () {
  return createCanvas(this.width, this.height).getContext('2d')
}
const surface = createCanvas(384, 300)
canvas.getContext = () => surface.getContext('2d')
for (const el of [canvas, $('#flat')]) {
  Object.defineProperties(el, { clientWidth: { value: 320 }, clientHeight: { value: 250 } })
  el.setPointerCapture = () => {}
}
const dialog = $('dialog')
dialog.showModal = () => (dialog.open = true)
dialog.close = () => (dialog.open = false)
const studio = $('#studio')
studio.showModal = () => (studio.open = true)
studio.close = () => (studio.open = false)
const op = (id) => studio.querySelector('[data-op="' + id + '"]').click()
const source = $('script').textContent
assert.ok(source.length > 50000)
assert.equal($('script[src],link[rel=stylesheet]'), null)
try {
  await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
} catch (err) {
  throw Error(err.message + ' ' + err.stack.slice(-100))
}
function click(a) {
  const el = $((dialog.open ? 'dialog ' : '') + '[data-do="' + a + '"]')
  assert.ok(el, 'Missing action ' + a)
  el.click()
}
function set(key, v) {
  const input = $('[data-key="' + key + '"]')
  assert.ok(input, key)
  input.value = v
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
}
const state = () => JSON.parse(localStorage.getItem('plyform:v1'))
assert.equal(document.querySelectorAll('.treeList .item').length, 8)
assert.ok(surface.getContext('2d').getImageData(192, 150, 1, 1).data[3])
click('thick:3')
set('w', 260)
assert.equal(state().w, 260)
click('part:front')
click('edit')
click('hole:circle')
$('#flat').onpointerdown(
  new window.MouseEvent('pointerdown', { clientX: 170, clientY: 140, bubbles: true }),
)
set('c.w', 12)
assert.equal(state().changes.front.cuts[0].w, 12)
click('undo')
assert.notEqual(state().changes.front.cuts[0].w, 12)
click('redo')
click('sheet')
click('stock:A5')
assert.equal(state().sheetW, 210)
click('chooseStock')
click('stock:420x297')
assert.equal(state().sheetH, 297)
click('swapStock')
assert.equal(state().sheetW, 297)
set('sheetGap', 2)
assert.equal(state().sheetGap, 2)
set('sheetW', 600)
set('sheetH', 400)
assert.ok($('#flat [data-select]'))
click('export')
assert.ok($('dialog [data-do="save:stl"]'))
click('close')
click('home')
click('projects')
click('store:star')
click('renameCopy:0')
$('#copyName').value = 'My template'
click('saveName:0')
click('close')
assert.ok(!document.querySelector('#tree [data-do="counters"]'))
assert.ok(!document.querySelector('#tree [data-do="initiative"]'))
assert.ok(document.querySelector('#tree [data-do="reopen:0"]'))
click('templates')
click('pin:preset.box')
assert.ok(document.querySelector('#tree [data-do="preset:box"]'))
assert.ok(dialog.textContent.includes('My template'))
click('preset:blank')
click('part:start')
click('dowel:-1')
op('apply')
assert.equal(state().dowels[0].diameter, 3)
click('dowel:0')
op('delete')
assert.equal(state().dowels.length, 0)
click('socket:-1')
op('apply')
assert.equal(state().magnetPairs[0].diameter, 6)
click('socket:0')
op('delete')
assert.equal(state().magnetPairs.length, 0)
click('pivot')
op('apply')
assert.equal(state().axles.length, 1)
const rotate = { clientX: 160, clientY: 125, button: 0, pointerId: 37 }
canvas.onpointerdown(rotate)
canvas.onpointermove({ ...rotate, clientX: 200 })
await new Promise((resolve) => window.requestAnimationFrame(resolve))
canvas.onpointerup({ ...rotate, clientX: 200 })
assert.equal(state().axles[0].angle, 22)
click('pivot')
op('delete')
assert.equal(state().axles.length, 0)
click('swings')
op('side-left')
op('open')
op('shut')
op('apply')
assert.equal(state().changes.start.swing.edge, 'left')
canvas.onpointerdown(rotate)
canvas.onpointermove({ ...rotate, clientY: 45 })
await new Promise((resolve) => window.requestAnimationFrame(resolve))
canvas.onpointerup({ ...rotate, clientY: 45 })
assert.equal(state().changes.start.swing.angle, 44)
click('swingShut:start')
click('swings')
op('remove')
assert.equal(state().changes.start.swing, false)
click('attach')
click('snap:0')
assert.equal(state().extra.length, 2)
assert.equal(document.querySelectorAll('[data-axis]').length, 3)
const arm = document.querySelector('[data-axis="1"]')
const origin = { clientX: 100, clientY: 100, button: 0, pointerId: 7 }
$('#labels').onpointerdown({ ...origin, target: arm, preventDefault() {} })
canvas.onpointermove({ ...origin, clientY: 72 })
await new Promise((resolve) => window.requestAnimationFrame(resolve))
assert.ok($('.dragReadout'))
canvas.onpointerup({ ...origin, clientY: 72 })
const moved = state().extra[1].id
assert.ok(state().changes[moved].pos[1] > 0)
click('undo')
assert.equal(state().changes[moved], undefined)
click('templates')
click('preset:bend')
assert.ok(state().extra[0].bend)
click('shape')
assert.ok($('#flat path.shape').getAttribute('d').length > 1000)
click('templates')
click('counters')
click('counter:dragon')
assert.equal(state().type, 'counter')
assert.equal(document.querySelectorAll('.numeral').length, 2)
click('wheel:0')
assert.equal(state().value, 56)
click('digits:3')
set('value', 999)
click('step:1')
assert.equal(state().value, 0)
set('caption', 'Жизнь')
set('design', 'compass')
assert.equal(state().caption, 'Жизнь')
click('sheet')
assert.equal(document.querySelectorAll('#flat [data-select]').length, 5)
click('model')
click('digits:5')
set('scale.1', 6)
assert.equal(state().scales[1], 6)
set('tune.teeth', 55)
assert.equal(state().tune.teeth, 55)
click('resetTune')
assert.equal(state().tune, undefined)
click('fine')
const fineField = (key, value) => {
  const input = $('[data-fine=' + key + ']')
  input.value = value
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
}
fineField('cw', 4.125)
op('newHole')
fineField('cx', 23)
op('saveFine')
assert.equal(state().changes.face.fine.holes[0].w, 4.125)
assert.equal(state().changes.face.fine.more[0].x, 23)
click('undo')
globalThis.DOMPoint = class {
  constructor(x, y) {
    this.x = x
    this.y = y
  }
  matrixTransform() {
    return this
  }
}
click('art')
op('crop')
const inkPaper = $('.paper')
inkPaper.setPointerCapture = () => {}
inkPaper.getScreenCTM = () => ({ inverse: () => null })
inkPaper.onpointerdown({ clientX: 0, clientY: 0, pointerId: 1 })
inkPaper.onpointermove({ clientX: 999, clientY: 999, pointerId: 1 })
inkPaper.onpointerup()
op('sign♥')
op('keep')
assert.equal(state().changes.face.masks.length, 1)
assert.equal(state().changes.face.art[0].text, '♥')
click('undo')
click('art')
op('text')
op('sign★')
op('asText')
const caption = $('.editLayer input')
caption.value = 'Маг'
caption.dispatchEvent(new window.Event('input', { bubbles: true }))
op('keep')
assert.equal(state().changes.face.art[0].text, 'Маг')
click('undo')
assert.equal(state().changes.face, undefined)
click('symbols')
op('letters')
op('dial-1')
op('signs')
const svgFile = async (selector, body) => {
  const input = $(selector)
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [
      {
        name: 'a.svg',
        text: async () =>
          `<svg xmlns="http://www.w3.org/2000/svg" width="180mm" height="112mm" viewBox="0 0 180 112">${body}</svg>`,
      },
    ],
  })
  await input.onchange()
}
op('upload-1')
await svgFile('.pictureInput', '<path d="M0 0 L5 10 L10 0"/>')
op('apply')
assert.ok(state().glyphs[1].labels[1].lines.length)
assert.equal(state().glyphs[0].labels[0], 'А')
assert.equal(state().glyphs[1].labels[0], '♥')
click('dialEditor')
op('preset-ring')
op('apply')
assert.equal(state().arrangement, 'custom')
assert.equal(state().placements.length, 5)
click('digits:6')
assert.equal(state().placements.length, 6)
click('dialEditor')
op('import')
await svgFile('.svgFile', '<rect width="180" height="112" rx="12"/>')
assert.ok($('.autoSize').checked, $('.fitMessage').textContent)
op('apply')
assert.ok(state().housing?.length > 4, $('.fitMessage').textContent)
assert.equal(state().autoSize, true)
click('dialEditor')
op('draw')
const paper = $('.dialMap')
paper.setPointerCapture = () => {}
paper.getScreenCTM = () => ({ inverse: () => null })
for (const [x, y] of [
  [-108, -60],
  [108, -60],
  [108, 60],
  [-108, 60],
]) {
  paper.onpointerdown({ target: paper, button: 0, pointerId: 1, clientX: x, clientY: y })
  paper.onpointerup({ pointerId: 1 })
}
op('finish')
op('apply')
assert.equal(state().housing.length, 4)
click('undo')
click('undo')
set('shell', 'cog')
assert.equal(state().shell, 'cog')
click('assembly')
assert.ok($('.pageStage canvas'))
op('next')
assert.equal($('.pageno').textContent, '2 / 2')
op('close')
for (const name of ['tray-4mm.json', 'gauge-4mm.svg', 'gauge-3mm.dxf']) {
  const file = { name, text: async () => readFileSync('examples/' + name, 'utf8') }
  const before = JSON.stringify(state())
  await $('#file').onchange({ target: { files: [file] } })
  assert.equal(JSON.stringify(state()), before)
  assert.ok(studio.open, $('#toast').textContent)
  if (name.endsWith('json')) {
    op('flat')
    assert.ok($('.preview svg'))
    op('open')
  } else {
    op('none')
    assert.ok($('[data-op=add]').disabled)
    op('all')
    op('model')
    assert.ok($('.preview canvas'))
    op('add')
  }
  assert.equal($('#toast').classList.contains('warn'), false)
  if (name.endsWith('json')) assert.equal(state().type, 'tray')
  else
    assert.ok(
      state().extra.some((q) => q.name.startsWith(name)),
      $('#toast').textContent,
    )
}
click('library')
assert.ok(document.querySelectorAll('.openCard').length >= 60)
op('star-honey')
assert.ok(document.querySelector('#tree [data-do="sample:honey"]'))
op('f1')
assert.equal(document.querySelectorAll('.openCard').length, 1)
op('view-honey')
op('t4')
op('flat')
assert.ok($('.preview svg path'))
op('open')
assert.equal(state().kit, 'honey')
assert.equal(state().t, 4)
assert.equal(state().light, true)
assert.equal(document.querySelectorAll('.treeList .item').length, 7)
const lite = $('[data-key="light"]')
lite.click()
assert.equal(state().light, false)
set('depth', 28)
assert.equal(document.querySelectorAll('.treeList .item').length, 9)
click('thick:3')
assert.equal(document.querySelectorAll('.treeList .item').length, 12)
click('templates')
click('initiative')
op('enemy')
op('up:5')
op('apply')
assert.equal(state().team[4].icon, 'ghost')
click('advance:1')
assert.equal(state().turn, 1)
click('templates')
click('sample:spire')
assert.equal(state().kit, 'spire')
click('templates')
click('initiative')
op('up:2')
op('apply')
assert.equal(state().team[1].id, 2)
click('templates')
click('sample:folio')
set('opening', 90)
assert.equal(state().opening, 90)
click('templates')
click('sample:daywheel')
click('hour:1')
assert.equal(state().hour, 1)
click('templates')
click('dungeon')
op('empty')
assert.equal($('.autoPins').checked, false)
$('.autoPins').click()
assert.equal($('.pinDiameter').hidden, false)
$('.lightBoard').click()
assert.equal($('.autoPins').checked, true)
$('.lightBoard').click()
assert.equal($('.autoPins').checked, true)
let grid = $('.mapPaper')
grid.setPointerCapture = () => {}
$('.baseMap').getScreenCTM = () => ({ inverse: () => null })
const tap = (x, z, x2, z2) => {
  const e = { button: 0, pointerId: 77, clientX: x, clientY: z }
  grid.onpointerdown(e)
  if (x2 !== undefined) {
    e.clientX = x2
    e.clientY = z2
    grid.onpointermove(e)
  }
  grid.onpointerup(e)
}
tap(4.5, 6.5, 6.5, 6.5)
op('brush-d')
tap(4.5, 6.98)
op('iso')
assert.ok($('.baseMap').getAttribute('transform').startsWith('matrix'))
op('rot-1')
tap(5.5, 6.5)
op('whole')
op('undo')
op('redo')
op('ply-4')
$('.m-tongue').value = '5'
$('.m-tongue').dispatchEvent(new window.Event('change', { bubbles: true }))
op('apply')
assert.equal(state().light, true)
assert.equal(state().board.tongue, 5)
assert.equal(state().autoPins, true)
$('[data-key="autoPins"]').click()
assert.equal(state().autoPins, false)
assert.equal(state().light, true)
assert.equal($('[data-key="pinD"]'), null)
assert.equal(state().board.tiles.length, 4)
assert.equal(state().board.tiles[0].sides[2], 'd')
assert.equal(state().type, 'dungeon')
assert.equal(state().t, 4)
click('export')
assert.ok($('[data-do="save:zip"]'))
click('close')
click('doors')
assert.equal(state().changes['map-0-4-6-gate2'].hidden, true)
click('templates')
click('dungeon')
assert.equal($('.autoPins').checked, false)
grid = $('.mapPaper')
grid.setPointerCapture = () => {}
$('.baseMap').getScreenCTM = () => ({ inverse: () => null })
op('brush-move')
tap(4.5, 6.5, 4.5, 7.5)
op('apply')
assert.ok(state().board.tiles.some((c) => c.z === 7))

click('help')
click('license')
assert.match(dialog.textContent, /Manrope Project Authors/)
console.log('Standalone editor smoke test passed')
window.close()

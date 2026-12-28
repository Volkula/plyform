import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { guidePage, pageCount, pdfDocument } from '../src/booklet.js'
import { example } from '../src/examples.js'
import { compute } from '../src/model.js'
test('A4 booklet pages and cross reference table', () => {
  for (const id of ['paws', 'order', 'cache']) {
    const p = example(id, 3),
      parts = compute(p)
    const bytes = pdfDocument(pageCount(parts), (i) => guidePage(p, parts, i, createCanvas))
    const data = Buffer.from(bytes).toString('latin1')
    assert.ok(data.startsWith('%PDF-1.4'))
    assert.ok(data.includes('/Count 2'))
    assert.equal(data.match(/\/MediaBox/g).length, 2)
    const pos = Number(data.split('startxref\n').at(-1).split('\n')[0])
    const table = data.slice(pos).split('\n')
    assert.equal(table[0], 'xref')
    for (let i = 1; i <= 8; i++)
      assert.equal(data.slice(+table[2 + i].slice(0, 10), +table[2 + i].slice(0, 10) + 7), i + ' 0 obj')
  }
  assert.equal(pageCount(Array(25)), 4)
})

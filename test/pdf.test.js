import test from 'node:test'
import assert from 'node:assert/strict'
import { writePdf } from '../pdf.js'

const jpeg = (fill, length) => Uint8Array.from([0xff, 0xd8, ...new Array(length).fill(fill), 0xff, 0xd9])

const page = (fill, length, extra = {}) => ({
  jpeg: jpeg(fill, length),
  pixelWidth: 40,
  pixelHeight: 30,
  width: 595.28,
  height: 841.89,
  image: { x: 24, y: 215.69, width: 547.28, height: 410.46 },
  ...extra,
})

function build(pages) {
  const bytes = Buffer.concat(writePdf(pages))
  return { bytes, text: bytes.toString('latin1') }
}

function crossReference(text) {
  const start = Number(text.match(/startxref\n(\d+)\n%%EOF\n$/)[1])
  const [, size] = text.slice(start).match(/^xref\n0 (\d+)\n/)
  const first = start + `xref\n0 ${size}\n`.length
  const entries = Array.from({ length: Number(size) }, (_, index) => text.slice(first + index * 20, first + index * 20 + 20))
  return { start, size: Number(size), entries, after: text.slice(first + Number(size) * 20) }
}

test('the file starts and ends like a PDF', () => {
  const { bytes, text } = build([page(1, 10)])
  assert.ok(text.startsWith('%PDF-1.4\n%'))
  assert.ok(bytes[10] > 127 && bytes[11] > 127)
  assert.ok(text.endsWith('\n%%EOF\n'))
})

test('every entry of the cross-reference table points at its object', () => {
  const { text } = build([page(1, 10), page(2, 700), page(3, 33)])
  const { size, entries, after } = crossReference(text)
  assert.equal(size, 1 + 2 + 3 * 3)
  assert.equal(entries[0], '0000000000 65535 f \n')
  for (let number = 1; number < size; number++) {
    assert.match(entries[number], /^\d{10} 00000 n \n$/)
    assert.ok(text.startsWith(`${number} 0 obj\n`, Number(entries[number].slice(0, 10))), `object ${number}`)
  }
  assert.ok(after.startsWith(`trailer\n<< /Size ${size} /Root 1 0 R >>\n`))
})

test('the JPEG bytes are put in untouched with their exact length', () => {
  const pages = [page(0x0a, 500), page(0xc3, 77)]
  const { bytes, text } = build(pages)
  const images = [...text.matchAll(/\/Subtype \/Image [^>]*\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/g)]
  assert.equal(images.length, 2)
  images.forEach((found, index) => {
    const from = found.index + found[0].length
    const to = from + Number(found[1])
    assert.deepEqual(new Uint8Array(bytes.subarray(from, to)), pages[index].jpeg)
    assert.ok(text.startsWith('\nendstream\nendobj\n', to))
  })
  assert.match(text, /\/Width 40 \/Height 30 \/ColorSpace \/DeviceRGB \/BitsPerComponent 8/)
})

test('there is one page per photo, in order, each with its own size', () => {
  const wide = { width: 841.89, height: 595.28, image: { x: 0, y: 0, width: 841.89, height: 595.28 } }
  const { text } = build([page(1, 10), page(2, 10, wide)])
  assert.match(text, /\/Type \/Pages \/Kids \[3 0 R 6 0 R\] \/Count 2/)
  const boxes = [...text.matchAll(/\/MediaBox \[([^\]]+)\]/g)].map((found) => found[1])
  assert.deepEqual(boxes, ['0 0 595.28 841.89', '0 0 841.89 595.28'])
  assert.ok(text.includes('q 547.28 0 0 410.46 24 215.69 cm /Im0 Do Q'))
})

test('the length of each drawing instruction is right', () => {
  const { text } = build([page(1, 10)])
  const [, length, stream] = text.match(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/)
  assert.equal(stream.length, Number(length))
})

test('numbers are never written with an exponent or endless decimals', () => {
  const { text } = build([page(1, 10, { image: { x: 1e-9, y: 1 / 3, width: 100 / 3, height: 2e-7 } })])
  assert.ok(text.includes('q 33.333 0 0 0 0 0.333 cm'))
})

test('many pages keep correct positions', () => {
  const { text } = build(Array.from({ length: 300 }, (_, index) => page(index % 200, 50)))
  const { size, entries } = crossReference(text)
  assert.equal(size, 903)
  assert.ok(text.startsWith('902 0 obj\n', Number(entries[902].slice(0, 10))))
  assert.match(text, /\/Count 300/)
})

test('a PDF without pages is refused', () => {
  assert.throws(() => writePdf([]), /page/)
})

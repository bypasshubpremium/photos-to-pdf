const encoder = new TextEncoder()

const header = Uint8Array.from([...encoder.encode('%PDF-1.4\n%'), 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])

const number = (value) => String(Number(value.toFixed(3)))

function pageObjects(page, first) {
  const { x, y, width, height } = page.image
  const draw = `q ${number(width)} 0 0 ${number(height)} ${number(x)} ${number(y)} cm /Im0 Do Q`
  return [
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(page.width)} ${number(page.height)}] /Resources << /XObject << /Im0 ${first + 2} 0 R >> >> /Contents ${first + 1} 0 R >>`],
    [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`],
    [`<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`, page.jpeg, '\nendstream'],
  ]
}

function crossReference(offsets, start) {
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
  const size = offsets.length + 1
  return `xref\n0 ${size}\n0000000000 65535 f \n${entries.join('')}trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`
}

/**
 * Writes a PDF with one JPEG per page. Sizes and positions are in points, counted from the bottom left.
 * @param {Array<{ jpeg: Uint8Array, pixelWidth: number, pixelHeight: number, width: number, height: number,
 *   image: { x: number, y: number, width: number, height: number } }>} pages
 * @returns {Uint8Array[]} the file in pieces, in order
 */
export function writePdf(pages) {
  if (!pages.length) throw new Error('A PDF needs at least one page.')
  const kids = pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ')
  const objects = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    [`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`],
    ...pages.flatMap((page, index) => pageObjects(page, 3 + index * 3)),
  ]
  const parts = [header]
  const offsets = []
  let length = header.length
  const add = (piece) => {
    const bytes = typeof piece === 'string' ? encoder.encode(piece) : piece
    parts.push(bytes)
    length += bytes.length
  }
  for (const [index, body] of objects.entries()) {
    offsets.push(length)
    for (const piece of [`${index + 1} 0 obj\n`, ...body, '\nendobj\n']) add(piece)
  }
  add(crossReference(offsets, length))
  return parts
}

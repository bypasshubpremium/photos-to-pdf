const a4 = Object.freeze({ short: 595.28, long: 841.89 })

/** Longest side, in pixels, that a photo keeps in the PDF: A4 at 300 dots per inch. */
export const maxSide = 3508

function a4Page(pixelWidth, pixelHeight) {
  const landscape = pixelWidth > pixelHeight
  const width = landscape ? a4.long : a4.short
  const height = landscape ? a4.short : a4.long
  const scale = Math.min((width - 48) / pixelWidth, (height - 48) / pixelHeight)
  return { width, height, scale }
}

function photoPage(pixelWidth, pixelHeight) {
  const scale = a4.long / Math.max(pixelWidth, pixelHeight)
  return { width: Math.max(3, pixelWidth * scale), height: Math.max(3, pixelHeight * scale), scale }
}

/**
 * Where a photo goes on its page, in points.
 * @param {number} pixelWidth
 * @param {number} pixelHeight
 * @param {'a4' | 'photo'} mode A4 with a margin, or a page with the shape of the photo
 * @returns {{ width: number, height: number, image: { x: number, y: number, width: number, height: number } }}
 */
export function pageLayout(pixelWidth, pixelHeight, mode) {
  if (!(pixelWidth > 0 && pixelHeight > 0)) throw new Error('The photo has no size.')
  const { width, height, scale } = mode === 'a4' ? a4Page(pixelWidth, pixelHeight) : photoPage(pixelWidth, pixelHeight)
  const image = { width: pixelWidth * scale, height: pixelHeight * scale }
  return { width, height, image: { x: (width - image.width) / 2, y: (height - image.height) / 2, ...image } }
}

/**
 * @param {number} width
 * @param {number} height
 * @param {number} [limit] longest side allowed
 * @returns {{ width: number, height: number }} whole pixels, never larger than the input
 */
export function cappedSize(width, height, limit = maxSide) {
  const ratio = Math.min(1, limit / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) }
}

/**
 * @template T
 * @param {T[]} list
 * @param {number} index
 * @param {-1 | 1} step
 * @returns {T[]} a new list with the item moved one place, or unchanged at an end
 */
export function moveItem(list, index, step) {
  const result = [...list]
  const target = index + step
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return result
  result[index] = list[target]
  result[target] = list[index]
  return result
}

/**
 * @param {number} pages
 * @param {number} bytes
 * @returns {string} for example "3 pages, 45.6 KB"
 */
export function outputSummary(pages, bytes) {
  const count = `${pages} ${pages === 1 ? 'page' : 'pages'}`
  if (bytes < 1000) return `${count}, ${bytes} bytes`
  if (bytes < 1000000) return `${count}, ${(Math.floor(bytes / 100) / 10).toFixed(1)} KB`
  return `${count}, ${(Math.floor(bytes / 10000) / 100).toFixed(2)} MB`
}

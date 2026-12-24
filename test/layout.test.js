import test from 'node:test'
import assert from 'node:assert/strict'
import { cappedSize, moveItem, outputSummary, pageLayout } from '../layout.js'

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not ${expected}`)

test('an A4 page turns to match the photo', () => {
  const tall = pageLayout(1000, 2000, 'a4')
  const wide = pageLayout(2000, 1000, 'a4')
  const square = pageLayout(500, 500, 'a4')
  assert.deepEqual([tall.width, tall.height], [595.28, 841.89])
  assert.deepEqual([wide.width, wide.height], [841.89, 595.28])
  assert.deepEqual([square.width, square.height], [595.28, 841.89])
})

test('on A4 the photo fills the space inside a 24 point margin and is centred', () => {
  const { image } = pageLayout(1000, 2000, 'a4')
  near(image.height, 793.89)
  near(image.width, 396.945)
  near(image.x, 99.1675)
  near(image.y, 24)
})

test('a fitted page has the shape of the photo and no border', () => {
  const layout = pageLayout(4000, 3000, 'photo')
  near(layout.width, 841.89)
  near(layout.height, 631.4175)
  near(layout.image.width, 841.89)
  near(layout.image.height, 631.4175)
  assert.deepEqual([layout.image.x, layout.image.y], [0, 0])
})

test('a very long strip still gets a page that readers accept', () => {
  const layout = pageLayout(100000, 10, 'photo')
  assert.equal(layout.height, 3)
  near(layout.image.height, 0.0842)
  near(layout.image.y, 1.4579)
})

test('a photo without a size is refused', () => {
  for (const [width, height] of [[0, 10], [10, -1], [NaN, 10]]) assert.throws(() => pageLayout(width, height, 'a4'), /size/)
})

test('very large photos are scaled to 3508 pixels on the long side', () => {
  assert.deepEqual(cappedSize(8000, 6000), { width: 3508, height: 2631 })
  assert.deepEqual(cappedSize(6000, 8000), { width: 2631, height: 3508 })
  assert.deepEqual(cappedSize(800, 600), { width: 800, height: 600 })
  assert.deepEqual(cappedSize(100000, 2), { width: 3508, height: 1 })
})

test('moving an item returns a new list and stops at both ends', () => {
  const list = ['a', 'b', 'c']
  assert.deepEqual(moveItem(list, 1, -1), ['b', 'a', 'c'])
  assert.deepEqual(moveItem(list, 1, 1), ['a', 'c', 'b'])
  assert.deepEqual(moveItem(list, 0, -1), ['a', 'b', 'c'])
  assert.deepEqual(moveItem(list, 2, 1), ['a', 'b', 'c'])
  assert.deepEqual(moveItem(list, 7, -1), ['a', 'b', 'c'])
  assert.deepEqual(list, ['a', 'b', 'c'])
})

test('the summary counts pages and gives the size', () => {
  assert.equal(outputSummary(1, 900), '1 page, 900 bytes')
  assert.equal(outputSummary(3, 45678), '3 pages, 45.6 KB')
  assert.equal(outputSummary(12, 2456789), '12 pages, 2.45 MB')
})

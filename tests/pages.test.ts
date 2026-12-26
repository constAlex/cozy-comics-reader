import { expect, test } from 'vitest'
import { comparePaths, isPage, titleFromFileName } from '../src/lib/pages'
import { sizeFromHeader } from '../src/lib/imageSize'
import { buildSpreads, sideToStep, spreadOf, swipeSide, turn } from '../src/lib/spreads'

const P = { w: 2, h: 3 }
const L = { w: 3, h: 2 }

test('sorts digits as numbers, folder by folder', () => {
  const files = ['ch10/1.jpg', 'ch2/10.jpg', 'ch2/2.jpg', 'ch2/1.jpg']
  expect(files.sort(comparePaths)).toEqual(['ch2/1.jpg', 'ch2/2.jpg', 'ch2/10.jpg', 'ch10/1.jpg'])
})

test('keeps only real page images', () => {
  expect(['a/1.JPG', '2.avif', '3.webp'].every(isPage)).toBe(true)
  expect(['__MACOSX/1.jpg', 'a/._1.jpg', '.hidden/1.png', 'ComicInfo.xml', 'jpg', 'Thumbs.db'].some(isPage)).toBe(false)
})

test('makes a title from the file name', () => {
  expect(titleFromFileName('Moon_Fox__01.cbz')).toBe('Moon Fox 01')
  expect(titleFromFileName('Moon Fox 02.CBR')).toBe('Moon Fox 02')
})

test('spreads: cover alone, then pairs', () => {
  expect(buildSpreads([P, P, P, P, P], 'spread')).toEqual([[0], [1, 2], [3, 4]])
  expect(buildSpreads([P, P, P, P], 'spread')).toEqual([[0], [1, 2], [3]])
  expect(buildSpreads([P], 'spread')).toEqual([[0]])
  expect(buildSpreads([], 'spread')).toEqual([])
})

test('spreads: landscape pages stand alone, unknown sizes pair up', () => {
  expect(buildSpreads([P, P, L, P, P], 'spread')).toEqual([[0], [1], [2], [3, 4]])
  expect(buildSpreads([P, null, P, L], 'spread')).toEqual([[0], [1, 2], [3]])
})

test('single and scroll show one page each', () => {
  expect(buildSpreads([P, L, P], 'single')).toEqual([[0], [1], [2]])
  expect(buildSpreads([P, L], 'scroll')).toEqual([[0], [1]])
})

test('turning moves by spread and stops at the ends', () => {
  const s = buildSpreads([P, P, P, P, P], 'spread')
  expect(spreadOf(s, 2)).toBe(1)
  expect(turn(s, 2, 1)).toBe(3)
  expect(turn(s, 3, -1)).toBe(1)
  expect(turn(s, 0, -1)).toBeNull()
  expect(turn(s, 4, 1)).toBeNull()
})

test('right-to-left flips the sides', () => {
  expect(sideToStep('right', false)).toBe(1)
  expect(sideToStep('left', false)).toBe(-1)
  expect(sideToStep('left', true)).toBe(1)
  expect(sideToStep('right', true)).toBe(-1)
})

test('reads JPEG size past other segments', () => {
  const jpeg = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc2, 0, 17, 8, 0x03, 0x20, 0x02, 0x58, 3, 0, 0, 0]
  expect(sizeFromHeader(new Uint8Array(jpeg))).toEqual({ w: 600, h: 800 })
  expect(sizeFromHeader(new Uint8Array([1, 2, 3]))).toBeNull()
})

test('a swipe brings in the page from the side it uncovers', () => {
  expect(swipeSide(-120, 10)).toBe('right')
  expect(swipeSide(120, -10)).toBe('left')
  expect(sideToStep(swipeSide(-120, 0)!, true)).toBe(-1)
})

test('short, vertical and slanted moves are not swipes', () => {
  expect(swipeSide(-30, 0)).toBeNull()
  expect(swipeSide(20, 200)).toBeNull()
  expect(swipeSide(-100, 90)).toBeNull()
})

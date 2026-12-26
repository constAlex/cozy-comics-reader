import { expect, test } from 'vitest'
import { basisFor, lastFreeYear, parseItems, pickFree, searchUrl } from '../src/lib/freeComics'

const PD = 'http://creativecommons.org/publicdomain/mark/1.0/'
const comics = ['comics_inbox', 'comics']
const basis = (item: object) => basisFor({ identifier: 'x', collection: comics, ...item }, 1930)

test('the public domain year moves on every January', () => {
  expect(lastFreeYear(new Date(2026, 11, 31))).toBe(1930)
  expect(lastFreeYear(new Date(2027, 0, 1))).toBe(1931)
})

test('lists old works that are marked public domain', () => {
  expect(basis({ title: 'Foxy Grandpa', year: '1905', licenseurl: PD })).toBe('age')
  expect(basis({ title: 'Old', year: 1930, licenseurl: 'http://creativecommons.org/licenses/publicdomain/' })).toBe('age')
})

test('a public domain label alone is not enough', () => {
  expect(basis({ title: 'The Complete Fables Issues 1-150', year: '2002', licenseurl: PD })).toBeNull()
  expect(basis({ title: 'Manga 2024 Digital Pack 5', licenseurl: PD })).toBeNull()
  expect(basis({ title: 'The Amazing Spider Man # 003 ( July 1963)', year: '1963', licenseurl: PD })).toBeNull()
})

test('an old year alone is not enough either', () => {
  expect(basis({ title: 'Unmarked', year: '1920' })).toBeNull()
  expect(basis({ title: 'Noncommercial', year: '1920', licenseurl: 'https://creativecommons.org/licenses/by-nc-nd/4.0/' })).toBeNull()
})

test('rejects items whose name shows a later year than their date', () => {
  expect(basis({ title: 'Magazine 1925-1938', year: '1925', licenseurl: PD })).toBeNull()
  expect(basis({ title: 'Covers from the 1930s', year: '1930', licenseurl: PD })).toBeNull()
  expect(basis({ identifier: 'comic-1995', title: 'Reprint', year: '1920', licenseurl: PD })).toBeNull()
  expect(basis({ identifier: 'comic_202201', title: 'Upload date is not a year', year: '1926', licenseurl: PD })).toBe('age')
})

test('accepts hand-checked sources, but not later items filed there', () => {
  expect(basis({ collection: ['ace-comics', 'comics'], title: 'Web of Mystery Issue 01' })).toBe('ace')
  expect(basis({ collection: 'ace-comics', title: 'Tribute 1998' })).toBeNull()
  expect(basis({ identifier: 'peppercarrot-en', title: 'Pepper and carrot' })).toBe('open')
  expect(basis({ identifier: 'peppercarrot-fake', title: 'Pepper and carrot' })).toBeNull()
})

test('copes with untidy answers', () => {
  expect(parseItems('{"response":{"docs":[{"identifier":"a","title":"x\u0001y"}]}}')).toHaveLength(1)
  expect(() => parseItems('{"error":"[BACKEND_ERROR]"}')).toThrow()
  expect(pickFree([{}, { identifier: 'peppercarrot-en', title: ['A', 'B'] }], 1930)).toEqual([
    { id: 'peppercarrot-en', title: 'A', creator: '', year: null, basis: 'open' },
  ])
  expect(searchUrl(1930)).toContain('1930')
})

import { compareTitles } from './pages'

/*
 * Finds comics on the Internet Archive that are free to use.
 *
 * Uploaders choose the license label themselves, and it is often wrong: in-copyright
 * comics are regularly marked "public domain". So a label is never enough here.
 * An item is listed only if it is also old enough, or comes from a source checked by hand.
 */

export type Basis = 'age' | 'ace' | 'open'

export interface FreeComic {
  id: string
  title: string
  creator: string
  year: number | null
  basis: Basis
}

/** An item as the Archive's search returns it: any field can be missing or a list. */
export interface ArchiveItem {
  identifier?: string
  title?: string | string[]
  creator?: string | string[]
  year?: string | number
  licenseurl?: string | string[]
  collection?: string | string[]
}

/** Shared by their creator under an open license, confirmed at the source. */
const OPEN = new Set(['peppercarrot-en']) // CC BY 4.0, see peppercarrot.com

/** Ace closed its comics line in the 1950s; its comics are widely treated as public domain. */
const ACE = 'ace-comics'

/** US copyright lasts 95 years from publication, to the end of that year. */
export const lastFreeYear = (today = new Date()) => today.getFullYear() - 96

const list = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v])

/** Latest year named in a text. "1930s" counts as 1939, since the item may run that long. */
function latestYear(text: string): number {
  const years = [...text.matchAll(/(?<!\d)(1[5-9]\d\d|20\d\d)(s?)(?![\da-z])/gi)]
  return Math.max(0, ...years.map((m) => Number(m[1]) + (m[2] ? 9 : 0)))
}

export function basisFor(item: ArchiveItem, lastYear = lastFreeYear()): Basis | null {
  const id = item.identifier ?? ''
  if (OPEN.has(id)) return 'open'
  const collections = list(item.collection)
  const named = latestYear(`${list(item.title).join(' ')} ${id}`)
  const year = Number(item.year) || 0
  if (collections.includes(ACE)) return Math.max(named, year) < 1964 ? 'ace' : null
  const marked = list(item.licenseurl).some((l) => /creativecommons\.org\/(licenses\/)?publicdomain\//.test(l))
  // The year field can be the start of a series, so the title must not name a later one.
  return marked && year > 0 && year <= lastYear && named <= lastYear ? 'age' : null
}

export function searchUrl(lastYear = lastFreeYear()): string {
  const query =
    'format:("Comic Book ZIP" OR "Comic Book RAR") AND (' +
    `(collection:comics AND licenseurl:*publicdomain* AND year:[1500 TO ${lastYear}]) OR ` +
    `collection:${ACE} OR identifier:(${[...OPEN].join(' OR ')})) ` +
    'AND -collection:(deemphasize OR no-preview)'
  const params = new URLSearchParams({
    q: query,
    fl: 'identifier,title,creator,year,licenseurl,collection',
    rows: '1000',
    output: 'json',
  })
  return `https://archive.org/advancedsearch.php?${params}`
}

/** Applies the rules again to whatever the Archive returned. */
export function pickFree(items: ArchiveItem[], lastYear = lastFreeYear()): FreeComic[] {
  const out: FreeComic[] = []
  for (const item of items) {
    const basis = basisFor(item, lastYear)
    if (!basis || !item.identifier) continue
    out.push({
      id: item.identifier,
      title: list(item.title)[0]?.trim() || item.identifier,
      creator: list(item.creator).join(', ').trim(),
      year: Number(item.year) || null,
      basis,
    })
  }
  return out.sort((a, b) => compareTitles(a.title, b.title))
}

/** The Archive sometimes sends raw control characters, which are not valid JSON. */
export function parseItems(text: string): ArchiveItem[] {
  const items = JSON.parse(text.replace(/[\u0000-\u001f]/g, ' '))?.response?.docs
  if (!Array.isArray(items)) throw new Error('The Archive did not return a list')
  return items
}

let loaded: Promise<FreeComic[]> | undefined

/** One request per visit. Searching happens in the app, so search words are never sent. */
export function loadFreeComics(): Promise<FreeComic[]> {
  loaded ??= (async () => {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(searchUrl(), {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(20_000),
        })
        if (!res.ok) throw new Error(`The Archive answered ${res.status}`)
        return pickFree(parseItems(await res.text()))
      } catch (e) {
        // Its search fails now and then and works a moment later.
        if (attempt === 3) throw e
        await new Promise((r) => setTimeout(r, 1500))
      }
    }
  })()
  loaded.catch(() => (loaded = undefined))
  return loaded
}

export const itemUrl = (id: string) => `https://archive.org/details/${encodeURIComponent(id)}`
export const thumbUrl = (id: string) => `https://archive.org/services/img/${encodeURIComponent(id)}`

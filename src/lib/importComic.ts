import { Archive, ComicError } from './cbz'
import { addComic } from './db'
import { place } from './desktop'
import { readImageSize, shrink } from './imageSize'
import { titleFromFileName } from './pages'
import { isRar, rarToZip } from './rar'
import { settings } from './settings.svelte'
import type { Comic, PageSize } from './types'

export async function importComic(file: File, onProgress: (share: number) => void): Promise<Comic> {
  if (!/\.(cbz|cbr|zip|rar)$/i.test(file.name)) throw new ComicError('is not a .cbz or .cbr file.')

  // Go by the contents: plenty of .cbr files are really ZIPs, and the other way round.
  const rar = await isRar(file)
  const packed = rar ? await rarToZip(file, (share) => onProgress(share / 2)) : file
  const archive = await Archive.open(packed)
  try {
    const sizes: (PageSize | null)[] = []
    let cover: Blob | null = null
    for (let i = 0; i < archive.count; i++) {
      let blob: Blob | null = null
      try {
        blob = await archive.page(i)
        sizes.push(await readImageSize(blob))
      } catch {
        sizes.push(null) // one bad page should not reject the whole comic
      }
      if (i === 0 && blob) cover = await shrink(blob, 480)
      const share = (i + 1) / archive.count
      onProgress(rar ? 0.5 + share / 2 : share)
    }
    if (sizes.every((s) => s === null)) throw new ComicError('is damaged: none of its pages can be opened.')

    const comic: Comic = {
      id: crypto.randomUUID(),
      title: titleFromFileName(file.name),
      fileName: file.name,
      fileSize: file.size,
      addedAt: Date.now(),
      lastReadAt: 0,
      sizes,
      page: 0,
      offset: 0,
      atEnd: false,
      finished: false,
      mode: settings.mode,
      rtl: false,
      fit: settings.fit,
    }
    try {
      await addComic(comic, packed, cover)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        throw new ComicError(`did not fit: the ${place} has run out of storage. Remove a comic or free up disk space.`)
      }
      throw new ComicError(`could not be saved in the ${place}.`)
    }
    return comic
  } finally {
    archive.close()
  }
}

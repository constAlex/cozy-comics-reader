import { BlobReader, BlobWriter, ZipReader, configure, type FileEntry } from '@zip.js/zip.js'
import { comparePaths, imageType, isPage } from './pages'

configure({ useWebWorkers: false })

/** An error whose message is written for the reader, not for developers. */
export class ComicError extends Error {}

export class Archive {
  private constructor(
    private zip: ZipReader<Blob>,
    private entries: FileEntry[],
  ) {}

  static async open(file: Blob): Promise<Archive> {
    const magic = new TextDecoder('latin1').decode(await file.slice(0, 4).arrayBuffer())
    if (magic === 'Rar!') throw new ComicError('is a RAR archive, not a ZIP. Only .cbz files work here.')

    const zip = new ZipReader(new BlobReader(file))
    let all
    try {
      all = await zip.getEntries()
    } catch {
      throw new ComicError('is damaged or is not a real .cbz file.')
    }
    const entries = all
      .filter((e): e is FileEntry => !e.directory && isPage(e.filename))
      .sort((a, b) => comparePaths(a.filename, b.filename))
    if (!entries.length) throw new ComicError('has no pictures inside.')
    if (entries.some((e) => e.encrypted)) throw new ComicError('is password-protected.')
    return new Archive(zip, entries)
  }

  get count() {
    return this.entries.length
  }

  page(index: number): Promise<Blob> {
    const entry = this.entries[index]
    return entry.getData(new BlobWriter(imageType(entry.filename)))
  }

  close() {
    void this.zip.close().catch(() => {})
  }
}

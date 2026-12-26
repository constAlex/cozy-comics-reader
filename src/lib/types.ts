export type Mode = 'single' | 'spread' | 'scroll'
export type Fit = 'page' | 'width' | 'original'

export interface PageSize {
  w: number
  h: number
}

export interface Comic {
  id: string
  title: string
  fileName: string
  fileSize: number
  addedAt: number
  /** 0 until first opened. */
  lastReadAt: number
  /** One entry per page; null when the size could not be read. */
  sizes: (PageSize | null)[]
  page: number
  /** How far into the page, 0..1. Only used by vertical scroll. */
  offset: number
  /** The last page is on screen at the saved position. */
  atEnd: boolean
  /** Has been read to the end at least once. */
  finished: boolean
  mode: Mode
  rtl: boolean
  fit: Fit
}

import { SvelteMap } from 'svelte/reactivity'
import type { Archive } from './cbz'

export type PageImage = { url: string } | { error: true }

const AHEAD = 4
const BEHIND = 2
const KEEP = 7

/** Keeps pages near the reader ready to show and lets go of distant ones. */
export class PageCache {
  /** Reactive: views re-render as pages arrive. */
  readonly pages = new SvelteMap<number, PageImage>()
  private loading = new Set<number>()
  private first = 0
  private last = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private closed = false

  constructor(private archive: Archive) {}

  /** `visible` loads first, then the pages after and before it. */
  focus(visible: number[]) {
    const first = visible[0]
    const last = visible[visible.length - 1]
    this.first = first
    this.last = last
    for (const [i, img] of this.pages) {
      if (i < first - KEEP || i > last + KEEP) {
        if ('url' in img) URL.revokeObjectURL(img.url)
        this.pages.delete(i)
      }
    }
    for (const i of visible) void this.load(i)
    // Neighbours wait a moment, so dragging the slider does not load every page it passes.
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      for (let d = 1; d <= AHEAD; d++) {
        void this.load(last + d)
        if (d <= BEHIND) void this.load(first - d)
      }
    }, 80)
  }

  private async load(i: number) {
    if (this.closed || i < 0 || i >= this.archive.count || this.pages.has(i) || this.loading.has(i)) return
    this.loading.add(i)
    let url: string | undefined
    let result: PageImage
    try {
      url = URL.createObjectURL(await this.archive.page(i))
      const img = new Image()
      img.src = url
      await new Promise((ok, fail) => {
        img.onload = ok
        img.onerror = fail
      })
      img.decode().catch(() => {}) // warms the decoder; turning works without it
      result = { url }
    } catch {
      if (url) URL.revokeObjectURL(url)
      url = undefined
      result = { error: true }
    }
    this.loading.delete(i)
    if (this.closed || i < this.first - KEEP || i > this.last + KEEP) {
      if (url) URL.revokeObjectURL(url)
      return
    }
    this.pages.set(i, result)
  }

  close() {
    this.closed = true
    clearTimeout(this.timer)
    for (const img of this.pages.values()) if ('url' in img) URL.revokeObjectURL(img.url)
    this.pages.clear()
  }
}

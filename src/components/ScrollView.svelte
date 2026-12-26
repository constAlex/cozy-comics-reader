<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import type { PageCache } from '../lib/pageCache'
  import { clampZoom, pinch } from '../lib/pinch'
  import type { Fit, PageSize } from '../lib/types'
  import PageImage from './PageImage.svelte'

  let {
    cache,
    sizes,
    page,
    offset,
    fit,
    zoom = $bindable(),
    onmove,
    onmiddle,
  }: {
    cache: PageCache
    sizes: (PageSize | null)[]
    /** Starting position; later moves go through goTo(). */
    page: number
    offset: number
    fit: Fit
    zoom: number
    onmove: (at: { page: number; offset: number; atEnd: boolean }) => void
    onmiddle: () => void
  } = $props()

  let view: HTMLElement
  let strip: HTMLElement
  let W = $state(0)
  let H = $state(0)
  let top = $state(0)

  // Webtoon strips flow without gaps; ordinary pages get a little air.
  const gap = $derived.by(() => {
    const tall = sizes.filter((s) => s && s.h / s.w > 2).length
    return tall > sizes.length / 2 ? 0 : 14
  })

  const layout = $derived.by(() => {
    const widths: number[] = []
    const heights: number[] = []
    const tops: number[] = []
    let y = 0
    for (const s of sizes) {
      const { w, h } = s ?? { w: 1000, h: 1500 }
      const base = fit === 'original' ? w : fit === 'width' ? W : Math.min(W, 820)
      const width = Math.max(1, Math.floor(base * zoom))
      const height = Math.max(1, Math.round((width * h) / w))
      widths.push(width)
      heights.push(height)
      tops.push(y)
      y += height + gap
    }
    return { widths, heights, tops, width: Math.max(W, ...widths), height: y - gap, viewport: H }
  })
  type Layout = typeof layout

  /** Page under a given height in the strip. */
  function pageAt(l: Layout, y: number): number {
    let i = l.tops.length - 1
    while (i > 0 && l.tops[i] > y) i--
    return i
  }

  const near = $derived.by(() => {
    const from = pageAt(layout, top - H)
    const to = pageAt(layout, top + H * 2)
    return Array.from({ length: to - from + 1 }, (_, k) => from + k)
  })

  $effect(() => {
    const pages = near
    if (W) untrack(() => cache.focus(pages))
  })

  let ready = false
  let shown: Layout | null = null
  /** Set by goTo, so landing on a short page does not report its neighbour. */
  let landing: { top: number; page: number } | null = null

  function report() {
    const y = view.scrollTop
    top = y
    if (!ready) return
    let current: number
    if (landing && Math.abs(landing.top - y) < 2) current = landing.page
    else {
      landing = null
      current = pageAt(layout, y + H * 0.35)
    }
    const atEnd = y + H >= layout.height - 4
    if (atEnd && !landing) current = sizes.length - 1
    onmove({ page: current, offset: (y - layout.tops[current]) / layout.heights[current], atEnd })
  }

  function place(p: number, share: number) {
    view.scrollTop = layout.tops[p] + share * layout.heights[p]
    landing = { top: view.scrollTop, page: p }
    report()
  }

  // On resize, zoom or fit change, keep whatever is mid-screen in place.
  $effect(() => {
    const next = layout
    untrack(() => {
      if (!next.viewport || !W) return
      // Size the strip now: until it is tall enough, the browser clamps scrollTop.
      strip.style.width = `${next.width}px`
      strip.style.height = `${next.height}px`
      if (!shown) {
        ready = true
        view.scrollLeft = (next.width - W) / 2
        place(page, offset)
      } else if (shown !== next) {
        const y = top + shown.viewport / 2
        const i = pageAt(shown, y)
        const share = (y - shown.tops[i]) / shown.heights[i]
        view.scrollTop = next.tops[i] + share * next.heights[i] - next.viewport / 2
        view.scrollLeft = (next.width - W) / 2
        landing = null
        report()
      }
      shown = next
    })
  })

  onMount(() => view.focus({ preventScroll: true }))

  export function goTo(p: number) {
    place(p, 0)
  }

  export function scrollStep(step: 1 | -1, share: number): boolean {
    const room = step > 0 ? view.scrollHeight - view.clientHeight - view.scrollTop : view.scrollTop
    if (room < 2) return false
    view.scrollBy({ top: step * H * share, behavior: 'smooth' })
    return true
  }

  export async function zoomBy(factor: number) {
    zoom = clampZoom(zoom * factor)
    await tick()
  }

  let press: { x: number; y: number; left: number; top: number; moved: boolean } | null = null
</script>

<!-- Clicks and drags here have keyboard equivalents, handled in Reader. -->
<div
  class="view"
  bind:this={view}
  bind:clientWidth={W}
  bind:clientHeight={H}
  role="presentation"
  tabindex="-1"
  onscroll={report}
  onpointerdown={(e) => {
    if (e.button !== 0 || e.offsetX > view.clientWidth) return
    if (!e.isPrimary) return void (press = null) // a second finger means a pinch
    press = { x: e.clientX, y: e.clientY, left: view.scrollLeft, top: view.scrollTop, moved: false }
    if (e.pointerType === 'mouse') view.setPointerCapture(e.pointerId)
  }}
  onpointermove={(e) => {
    if (!press) return
    const dx = e.clientX - press.x
    const dy = e.clientY - press.y
    if (Math.hypot(dx, dy) > 5) press.moved = true
    if (press.moved && e.pointerType === 'mouse') {
      view.scrollLeft = press.left - dx
      view.scrollTop = press.top - dy
    }
  }}
  onpointerup={() => {
    if (press && !press.moved) onmiddle()
    press = null
  }}
  onpointercancel={() => (press = null)}
  {@attach pinch((f) => zoomBy(f))}
>
  <div class="strip" bind:this={strip}>
    {#each near as i (i)}
      <div
        class="page"
        style:width={`${layout.widths[i]}px`}
        style:height={`${layout.heights[i]}px`}
        style:top={`${layout.tops[i]}px`}
        style:left={`${(layout.width - layout.widths[i]) / 2}px`}
      >
        <PageImage {cache} index={i} />
      </div>
    {/each}
  </div>
</div>

<style>
  .view {
    position: absolute;
    inset: 0;
    overflow: auto;
    outline: 0;
    overflow-anchor: none;
    scrollbar-width: thin;
    scrollbar-color: var(--line) transparent;
    touch-action: pan-x pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .strip {
    position: relative;
  }
  .page {
    position: absolute;
  }
</style>

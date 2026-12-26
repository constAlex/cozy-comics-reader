<script lang="ts">
  import { tick, untrack } from 'svelte'
  import type { PageCache } from '../lib/pageCache'
  import { clampZoom, pinch } from '../lib/pinch'
  import { swipeSide } from '../lib/spreads'
  import type { Fit, PageSize } from '../lib/types'
  import PageImage from './PageImage.svelte'

  let {
    cache,
    sizes,
    visible,
    rtl,
    fit,
    zoom = $bindable(),
    onside,
    onmiddle,
  }: {
    cache: PageCache
    sizes: (PageSize | null)[]
    visible: number[]
    rtl: boolean
    fit: Fit
    zoom: number
    onside: (side: 'left' | 'right') => void
    onmiddle: () => void
  } = $props()

  let view: HTMLElement
  let sheet: HTMLElement
  let W = $state(0)
  let H = $state(0)
  let side = $state<'left' | 'right' | null>(null)
  let dragging = $state(false)
  let startAtBottom = false

  const order = $derived(rtl ? [...visible].reverse() : visible)
  const layout = $derived.by(() => {
    const real = order.map((i) => sizes[i] ?? { w: 1000, h: 1500 })
    const ratios = real.map((s) => s.w / s.h)
    const total = ratios.reduce((a, b) => a + b, 0)
    // Pages in a spread share one height, whatever their scan sizes.
    const base =
      fit === 'original' ? Math.max(...real.map((s) => s.h)) : fit === 'width' ? W / total : Math.min(H, W / total)
    const height = Math.floor(base * zoom)
    return { height, widths: ratios.map((r) => Math.floor(height * r)) }
  })
  const wide = $derived(layout.widths.reduce((a, b) => a + b, 0) > W)
  const pannable = $derived(wide || layout.height > H)

  const measured = $derived(W > 0 && H > 0)

  // Each page opens at its reading start, once its new size is on screen.
  $effect(() => {
    void [visible, rtl, fit, measured]
    untrack(async () => {
      const bottom = startAtBottom
      startAtBottom = false
      await tick()
      if (!view) return
      view.scrollTop = bottom ? view.scrollHeight : 0
      view.scrollLeft = rtl ? view.scrollWidth : 0
    })
  })

  /** Scrolls within a tall page. Returns false when there is nothing left in that direction. */
  export function scrollStep(step: 1 | -1, share: number): boolean {
    const room = step > 0 ? view.scrollHeight - view.clientHeight - view.scrollTop : view.scrollTop
    if (room < 2) return false
    view.scrollBy({ top: step * H * share, behavior: 'smooth' })
    return true
  }

  /** The next page change opens at the bottom, for reading backwards. */
  export function openAtBottom() {
    startAtBottom = true
  }

  /** Zooms while keeping the point under the pointer still. */
  export async function zoomBy(factor: number, x?: number, y?: number) {
    const box = view.getBoundingClientRect()
    x ??= box.left + box.width / 2
    y ??= box.top + box.height / 2
    const before = sheet.getBoundingClientRect()
    const fx = (x - before.left) / before.width
    const fy = (y - before.top) / before.height
    zoom = clampZoom(zoom * factor)
    await tick()
    const after = sheet.getBoundingClientRect()
    view.scrollLeft += after.left + fx * after.width - x
    view.scrollTop += after.top + fy * after.height - y
  }

  let press: { x: number; y: number; left: number; top: number; moved: boolean } | null = null

  function sideAt(x: number): 'left' | 'right' | null {
    const share = (x - view.getBoundingClientRect().left) / W
    return share < 0.3 ? 'left' : share > 0.7 ? 'right' : null
  }

  function down(e: PointerEvent) {
    if (e.button !== 0) return
    if (!e.isPrimary) return void (press = null) // a second finger means a pinch
    press = { x: e.clientX, y: e.clientY, left: view.scrollLeft, top: view.scrollTop, moved: false }
    if (e.pointerType === 'mouse') view.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent) {
    side = sideAt(e.clientX)
    if (!press) return
    const dx = e.clientX - press.x
    const dy = e.clientY - press.y
    if (Math.hypot(dx, dy) > 5) press.moved = true
    if (press.moved && pannable && e.pointerType === 'mouse') {
      dragging = true
      view.scrollLeft = press.left - dx
      view.scrollTop = press.top - dy
    }
  }
  function up(e: PointerEvent) {
    const was = press
    press = null
    dragging = false
    if (!was) return
    if (was.moved) {
      // On a page wider than the screen, a finger moves the page instead.
      const s = e.pointerType !== 'mouse' && !wide ? swipeSide(e.clientX - was.x, e.clientY - was.y) : null
      if (s) onside(s)
      return
    }
    const s = sideAt(e.clientX)
    if (s) onside(s)
    else onmiddle()
  }
</script>

<!-- Clicks and drags here have keyboard equivalents, handled in Reader. -->
<div
  class={['view', { wide, grab: pannable && !side, side: !!side, dragging }]}
  bind:this={view}
  bind:offsetWidth={W}
  bind:offsetHeight={H}
  role="presentation"
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={() => {
    press = null
    dragging = false
  }}
  {@attach pinch((f, x, y) => zoomBy(f, x, y))}
>
  <div class={['sheet', { pair: order.length === 2 }]} bind:this={sheet}>
    {#each order as i, k (i)}
      <div style:width={`${layout.widths[k]}px`} style:height={`${layout.height}px`}>
        <PageImage {cache} index={i} />
      </div>
    {/each}
  </div>
</div>

<style>
  .view {
    position: absolute;
    inset: 0;
    display: flex;
    overflow: auto;
    scrollbar-width: none;
    /* Fingers scroll up and down; sideways is left for swiping, unless the page is wider than the screen. */
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .wide {
    touch-action: pan-x pan-y;
  }
  .view::-webkit-scrollbar {
    display: none;
  }
  .side {
    cursor: pointer;
  }
  .grab {
    cursor: grab;
  }
  .view.dragging {
    cursor: grabbing;
  }
  .sheet {
    position: relative;
    display: flex;
    flex: none;
    margin: auto;
    box-shadow: 0 6px 40px rgb(var(--shadow) / 0.3);
  }
  .sheet > div {
    flex: none;
  }
  /* A soft fold between facing pages. */
  .pair > div:first-child {
    position: relative;
  }
  .pair > div:first-child::after {
    content: '';
    position: absolute;
    z-index: 1;
    top: 0;
    bottom: 0;
    left: calc(100% - 16px);
    width: 32px;
    background: linear-gradient(90deg, transparent, rgb(0 0 0 / 0.16) 50%, transparent);
    pointer-events: none;
  }
</style>

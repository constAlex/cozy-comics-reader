<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { Archive, ComicError } from '../lib/cbz'
  import { getComic, getFile, updateComic } from '../lib/db'
  import { isFullScreen, toggleFullScreen } from '../lib/desktop'
  import { PageCache } from '../lib/pageCache'
  import { settings } from '../lib/settings.svelte'
  import { buildSpreads, sideToStep, spreadOf, turn } from '../lib/spreads'
  import type { Comic, Fit, Mode } from '../lib/types'
  import Dialog from './Dialog.svelte'
  import PagedView from './PagedView.svelte'
  import ReaderControls from './ReaderControls.svelte'
  import ScrollView from './ScrollView.svelte'
  import Thumbnails from './Thumbnails.svelte'

  let { id, onexit }: { id: string; onexit: () => void } = $props()

  let comic = $state.raw<Comic | null>(null)
  let archive = $state.raw<Archive | null>(null)
  let cache = $state.raw<PageCache | null>(null)
  let failure = $state('')

  let page = $state(0)
  let offset = $state(0)
  let mode = $state<Mode>('single')
  let rtl = $state(false)
  let fit = $state<Fit>('page')
  let zoom = $state(1)
  let scrolledToEnd = $state(false)

  let thumbs = $state(false)
  let help = $state(false)
  let theEnd = $state(false)
  let menuOpen = $state(false)

  let paged = $state<PagedView>()
  let strip = $state<ScrollView>()

  const sizes = $derived(comic?.sizes ?? [])
  const spreads = $derived(buildSpreads(sizes, mode))
  const visible = $derived(spreads[spreadOf(spreads, page)] ?? [0])
  const atEnd = $derived(mode === 'scroll' ? scrolledToEnd : visible.includes(sizes.length - 1))

  onMount(() => {
    let gone = false
    void (async () => {
      try {
        const [record, file] = await Promise.all([getComic(id), getFile(id)])
        if (!record || !file) throw new ComicError('This comic is no longer on your shelf.')
        const opened = await Archive.open(file)
        if (gone) return opened.close()
        ;({ page, offset, mode, rtl, fit } = record)
        archive = opened
        cache = new PageCache(opened)
        comic = record
      } catch (e) {
        if (!(e instanceof ComicError)) console.error(e)
        failure = e instanceof ComicError ? e.message : 'This comic could not be opened.'
        if (e instanceof ComicError && !failure.startsWith('This')) failure = `This file ${failure}`
      }
    })()
    return () => {
      gone = true
      save()
      clearTimeout(idleTimer)
      cache?.close()
      archive?.close()
      if (document.fullscreenElement) void document.exitFullscreen()
    }
  })

  $effect(() => {
    const now = visible
    if (mode !== 'scroll') untrack(() => cache?.focus(now))
  })

  // --- Remembering the place ---

  let saveTimer: ReturnType<typeof setTimeout> | undefined

  function save() {
    clearTimeout(saveTimer)
    if (!comic) return
    updateComic(id, {
      page,
      offset: mode === 'scroll' ? offset : 0,
      mode,
      rtl,
      fit,
      atEnd,
      lastReadAt: Date.now(),
      ...(atEnd && { finished: true }),
    }).catch((e) => console.error('Could not save your place:', e))
  }

  $effect(() => {
    void [page, offset, mode, rtl, fit, atEnd, comic]
    clearTimeout(saveTimer)
    saveTimer = setTimeout(save, 250)
  })

  // --- Moving around ---

  function goTo(p: number) {
    theEnd = false
    const target = Math.max(0, Math.min(sizes.length - 1, p))
    if (mode === 'scroll') strip?.goTo(target)
    else page = target
  }

  function step(dir: 1 | -1) {
    if (theEnd) {
      if (dir < 0) theEnd = false
      return
    }
    if (dir > 0 && atEnd) {
      theEnd = true
      return
    }
    const next = turn(spreads, page, dir)
    if (next !== null) goTo(next)
  }

  function side(s: 'left' | 'right') {
    step(sideToStep(s, rtl && mode !== 'scroll'))
  }

  /** Space: move down a tall page first, then turn. */
  function readOn(dir: 1 | -1) {
    if (!theEnd && (mode === 'scroll' ? strip : paged)?.scrollStep(dir, 0.85)) return
    if (mode !== 'scroll' && dir < 0 && turn(spreads, page, -1) !== null) paged?.openAtBottom()
    step(dir)
  }

  function setMode(m: Mode) {
    if (m === mode) return
    theEnd = false
    offset = 0
    scrolledToEnd = false
    zoom = 1
    mode = settings.mode = m
  }

  function setFit(f: Fit) {
    zoom = 1
    fit = settings.fit = f
  }

  function zoomBy(factor: number | null) {
    const f = factor ?? 1 / zoom
    void (mode === 'scroll' ? strip : paged)?.zoomBy(f)
  }

  function keydown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || help) return
    const target = e.target as HTMLElement
    const onSlider = target.matches('input[type=range]')
    const onButton = !!target.closest('button')
    if (e.key === 'Escape') {
      if (document.fullscreenElement) return // the browser uses this one to leave full screen
      e.preventDefault()
      if (isFullScreen()) toggleFullScreen()
      else if (thumbs) thumbs = false
      else if (theEnd) theEnd = false
      else onexit()
      return
    }
    if (!comic) return
    if (onSlider && /^(Arrow|Home|End|Page)/.test(e.key)) return
    if (onButton && (e.key === ' ' || e.key === 'Enter')) return

    const keys: Record<string, () => void> = {
      ArrowRight: () => side('right'),
      ArrowLeft: () => side('left'),
      ArrowDown: () => (mode === 'scroll' ? strip : paged)?.scrollStep(1, 0.2),
      ArrowUp: () => (mode === 'scroll' ? strip : paged)?.scrollStep(-1, 0.2),
      ' ': () => readOn(e.shiftKey ? -1 : 1),
      PageDown: () => readOn(1),
      PageUp: () => readOn(-1),
      Home: () => goTo(0),
      End: () => goTo(sizes.length - 1),
      '+': () => zoomBy(1.2),
      '=': () => zoomBy(1.2),
      '-': () => zoomBy(1 / 1.2),
      '0': () => zoomBy(null),
      f: toggleFullScreen,
      t: () => (thumbs = !thumbs),
      d: () => setMode(mode === 'spread' ? 'single' : 'spread'),
      s: () => setMode(mode === 'scroll' ? 'single' : 'scroll'),
      r: () => mode !== 'scroll' && (rtl = !rtl),
      '?': () => (help = true),
    }
    const action = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (action) {
      e.preventDefault()
      action()
    }
  }

  // --- Controls that fade while reading ---

  let awake = $state(true)
  let hovering = $state(false)
  let focused = $state(false)
  let idleTimer: ReturnType<typeof setTimeout> | undefined
  let quietUntil = 0
  const showControls = $derived(awake || hovering || focused || menuOpen)

  function wake() {
    if (Date.now() < quietUntil) return
    awake = true
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => (awake = false), 2500)
  }
  wake()

  function toggleControls() {
    if (showControls) {
      clearTimeout(idleTimer)
      awake = false
      quietUntil = Date.now() + 500 // ignore the hand settling after the click
    } else wake()
  }

  /** After a mouse click, hand the keyboard back to the page instead of the button. */
  function releaseFocus() {
    const el = document.activeElement
    if (el instanceof HTMLElement && !el.matches(':focus-visible')) el.blur()
  }

  const SHORTCUTS = [
    ['← →', 'Turn the page'],
    ['Space', 'Read on (Shift goes back)'],
    ['↑ ↓', 'Move within a tall page'],
    ['Home End', 'First or last page'],
    ['+ − 0', 'Zoom in, out, reset'],
    ['D', 'Two-page spread'],
    ['S', 'Vertical scroll'],
    ['R', 'Right to left'],
    ['T', 'Pages'],
    ['F', 'Full screen'],
    ['Esc', 'Back to shelf'],
  ]
</script>

<svelte:head><title>{comic?.title ?? 'Comics Reader'}</title></svelte:head>
<svelte:window onkeydown={keydown} onpagehide={save} />

<main class={{ idle: comic && !showControls }} onpointermove={wake}>
  {#if failure}
    <div class="center">
      <h1>{failure}</h1>
      <button class="btn primary" onclick={onexit}>Back to shelf</button>
    </div>
  {:else if comic && archive && cache}
    {#if mode === 'scroll'}
      <ScrollView
        bind:this={strip}
        bind:zoom
        {cache}
        {sizes}
        {page}
        {offset}
        {fit}
        onmove={(at) => {
          page = at.page
          offset = at.offset
          scrolledToEnd = at.atEnd
        }}
        onmiddle={toggleControls}
      />
    {:else}
      <PagedView bind:this={paged} bind:zoom {cache} {sizes} {visible} {rtl} {fit} onside={side} onmiddle={toggleControls} />
    {/if}

    <div
      class={['controls', { hidden: !showControls }]}
      role="presentation"
      onpointerdown={wake}
      onpointerenter={(e) => (hovering = e.pointerType === 'mouse')}
      onpointerleave={() => (hovering = false)}
      onfocusin={(e) => (focused = (e.target as HTMLElement).matches(':focus-visible'))}
      onfocusout={() => (focused = false)}
      onpointerup={() => setTimeout(releaseFocus)}
    >
      <ReaderControls
        title={comic.title}
        count={sizes.length}
        {visible}
        {mode}
        {rtl}
        {fit}
        {zoom}
        bind:menuOpen
        onmode={setMode}
        onrtl={(on) => (rtl = on)}
        onfit={setFit}
        onzoom={zoomBy}
        ongoto={goTo}
        onside={side}
        onthumbs={() => (thumbs = !thumbs)}
        onhelp={() => (help = true)}
        onfullscreen={toggleFullScreen}
        {onexit}
      />
    </div>

    {#if thumbs}
      <button class="scrim" aria-label="Close pages" tabindex="-1" onclick={() => (thumbs = false)}></button>
      <Thumbnails
        {archive}
        {visible}
        rtl={rtl && mode !== 'scroll'}
        onclose={() => (thumbs = false)}
        onpick={(p) => {
          goTo(p)
          thumbs = false
        }}
      />
    {/if}

    {#if theEnd}
      <div class="end">
        <h1>The end</h1>
        <p>{comic.title}</p>
        <button class="btn primary" onclick={onexit}>Back to shelf</button>
        <button class="btn" onclick={() => goTo(0)}>Read again</button>
        <button class="btn" onclick={() => (theEnd = false)}>Stay on this page</button>
      </div>
    {/if}
  {/if}
</main>

{#if help}
  <Dialog title="Keyboard shortcuts" onclose={() => (help = false)}>
    <dl>
      {#each SHORTCUTS as [key, what] (key)}
        <dt>{#each key.split(' ') as k (k)}<kbd>{k}</kbd>{/each}</dt>
        <dd>{what}</dd>
      {/each}
    </dl>
    <p class="tip">Click or tap the left or right edge to turn the page, or the middle to show and hide the controls. On a touch screen you can also swipe.</p>
  </Dialog>
{/if}

<style>
  main {
    position: fixed;
    inset: 0;
    overflow: hidden;
    background: var(--stage);
  }
  main.idle,
  main.idle :global(*) {
    cursor: none !important;
  }
  .controls {
    transition: opacity 0.25s;
  }
  .controls.hidden {
    opacity: 0;
  }
  .controls.hidden :global(.bar) {
    pointer-events: none;
  }
  .scrim {
    position: absolute;
    inset: 0;
    z-index: 35;
    border: 0;
    background: rgb(0 0 0 / 0.35);
  }
  .center,
  .end {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    padding: 24px;
    text-align: center;
  }
  .center h1 {
    font-size: 23px;
  }
  .end {
    z-index: 30;
    background: color-mix(in srgb, var(--stage) 90%, transparent);
    animation: appear 0.25s;
  }
  .end h1 {
    font-size: 42px;
  }
  .end p {
    margin-bottom: 12px;
    color: var(--muted);
  }
  .end .btn {
    width: 200px;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 9px 20px;
    margin: 0;
  }
  dd {
    margin: 0;
  }
  dt {
    display: flex;
    gap: 4px;
  }
  kbd {
    min-width: 26px;
    padding: 1px 7px;
    border: 1px solid var(--line);
    border-bottom-width: 2px;
    border-radius: 6px;
    background: var(--raised);
    font: 13px/1.5 var(--sans);
    text-align: center;
  }
  .tip {
    margin-top: 18px;
    color: var(--muted);
    font-size: 14px;
  }
</style>

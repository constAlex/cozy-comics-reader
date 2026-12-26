<script lang="ts">
  import { canFullScreen } from '../lib/desktop'
  import type { Fit, Mode } from '../lib/types'
  import Icon, { type IconName } from './Icon.svelte'
  import Popover from './Popover.svelte'
  import ThemePicker from './ThemePicker.svelte'

  let {
    title,
    count,
    visible,
    mode,
    rtl,
    fit,
    zoom,
    menuOpen = $bindable(),
    onmode,
    onrtl,
    onfit,
    onzoom,
    ongoto,
    onside,
    onthumbs,
    onhelp,
    onfullscreen,
    onexit,
  }: {
    title: string
    count: number
    visible: number[]
    mode: Mode
    rtl: boolean
    fit: Fit
    zoom: number
    menuOpen: boolean
    onmode: (m: Mode) => void
    onrtl: (on: boolean) => void
    onfit: (f: Fit) => void
    /** null resets to 100%. */
    onzoom: (factor: number | null) => void
    ongoto: (page: number) => void
    onside: (side: 'left' | 'right') => void
    onthumbs: () => void
    onhelp: () => void
    onfullscreen: () => void
    onexit: () => void
  } = $props()

  const MODES: { id: Mode; name: string; icon: IconName }[] = [
    { id: 'single', name: 'Single', icon: 'single' },
    { id: 'spread', name: 'Spread', icon: 'spread' },
    { id: 'scroll', name: 'Scroll', icon: 'scroll' },
  ]
  const FITS: { id: Fit; name: string }[] = [
    { id: 'page', name: 'Page' },
    { id: 'width', name: 'Width' },
    { id: 'original', name: 'Original' },
  ]

  const flip = $derived(rtl && mode !== 'scroll')
  const label = $derived(visible.map((p) => p + 1).join('–'))
</script>

<div class="bar top">
  <button class="icon-btn" aria-label="Back to shelf" title="Back to shelf (Esc)" onclick={onexit}><Icon name="back" /></button>
  <h1 {title}>{title}</h1>
  <button class="icon-btn" aria-label="Pages" title="Pages (T)" onclick={onthumbs}><Icon name="grid" /></button>
  <Popover icon="sliders" label="Display" bind:open={menuOpen}>
    <h2>Layout</h2>
    <div class="seg" role="group" aria-label="Layout">
      {#each MODES as m (m.id)}
        <button aria-pressed={mode === m.id} onclick={() => onmode(m.id)}><Icon name={m.icon} />{m.name}</button>
      {/each}
    </div>
    <h2>Direction</h2>
    <div class="seg" role="group" aria-label="Direction">
      <button aria-pressed={!rtl} disabled={mode === 'scroll'} onclick={() => onrtl(false)}>Left to right</button>
      <button aria-pressed={rtl} disabled={mode === 'scroll'} onclick={() => onrtl(true)}>Right to left</button>
    </div>
    <h2>Fit</h2>
    <div class="seg" role="group" aria-label="Fit">
      {#each FITS as f (f.id)}
        <button aria-pressed={fit === f.id} onclick={() => onfit(f.id)}>
          {f.id === 'page' && mode === 'scroll' ? 'Column' : f.name}
        </button>
      {/each}
    </div>
    <div class="zoom">
      <h2>Zoom</h2>
      <button class="icon-btn" aria-label="Zoom out" onclick={() => onzoom(1 / 1.2)}><Icon name="minus" size={17} /></button>
      <button class="percent" title="Reset zoom" onclick={() => onzoom(null)}>{Math.round(zoom * 100)}%</button>
      <button class="icon-btn" aria-label="Zoom in" onclick={() => onzoom(1.2)}><Icon name="plus" size={17} /></button>
    </div>
    <h2 class="line">Theme</h2>
    <ThemePicker />
  </Popover>
  <button class="icon-btn" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onclick={onhelp}><Icon name="help" /></button>
  {#if canFullScreen}
    <button class="icon-btn" aria-label="Full screen" title="Full screen (F)" onclick={onfullscreen}><Icon name="full" /></button>
  {/if}
</div>

<div class="bar bottom">
  <button class="icon-btn" aria-label={flip ? 'Next page' : 'Previous page'} onclick={() => onside('left')}><Icon name="left" /></button>
  <input
    type="range"
    dir={flip ? 'rtl' : 'ltr'}
    min="0"
    max={count - 1}
    disabled={count < 2}
    value={visible[0]}
    aria-label="Page"
    aria-valuetext={`Page ${label} of ${count}`}
    oninput={(e) => ongoto(Number(e.currentTarget.value))}
  />
  <span class="count">{label} / {count}</span>
  <button class="icon-btn" aria-label={flip ? 'Previous page' : 'Next page'} onclick={() => onside('right')}><Icon name="right" /></button>
</div>

<style>
  .bar {
    position: absolute;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 8px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: color-mix(in srgb, var(--surface) 94%, transparent);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 8px 30px rgb(var(--shadow) / 0.28);
  }
  .top {
    top: calc(12px + env(safe-area-inset-top));
    left: calc(12px + env(safe-area-inset-left));
    right: calc(12px + env(safe-area-inset-right));
    z-index: 21;
  }
  .bottom {
    bottom: calc(14px + env(safe-area-inset-bottom));
    left: 50%;
    width: min(680px, calc(100% - 24px));
    transform: translateX(-50%);
  }
  h1 {
    flex: 1;
    min-width: 0;
    padding: 0 8px;
    font-size: 17px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h2 {
    margin: 14px 0 7px;
    font-family: var(--sans);
    font-size: 13px;
    color: var(--muted);
  }
  h2:first-child {
    margin-top: 0;
  }
  .line {
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
  .seg {
    display: flex;
    gap: 3px;
    padding: 3px;
    border-radius: 11px;
    background: color-mix(in srgb, var(--ink) 9%, transparent);
  }
  .seg button {
    flex: 1;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 2px;
    padding: 6px 4px;
    border: 0;
    border-radius: 8px;
    background: none;
    font-size: 13.5px;
    white-space: nowrap;
    cursor: pointer;
  }
  .seg button[aria-pressed='true'] {
    background: var(--raised);
    box-shadow: 0 1px 4px rgb(var(--shadow) / 0.3);
    color: var(--accent);
    font-weight: 600;
  }
  .seg button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .zoom {
    display: flex;
    align-items: center;
    margin-top: 12px;
  }
  .zoom h2 {
    flex: 1;
    margin: 0;
  }
  .percent {
    width: 58px;
    border: 0;
    background: none;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
  .bottom input {
    flex: 1;
    min-width: 0;
    margin: 0 8px;
  }
  @media (pointer: coarse) {
    .seg button {
      min-height: 44px;
    }
  }
  .count {
    color: var(--muted);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
</style>

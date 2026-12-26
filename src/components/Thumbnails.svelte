<script lang="ts">
  import { onMount } from 'svelte'
  import type { Archive } from '../lib/cbz'
  import { shrink } from '../lib/imageSize'
  import Icon from './Icon.svelte'

  let {
    archive,
    visible,
    rtl,
    onpick,
    onclose,
  }: { archive: Archive; visible: number[]; rtl: boolean; onpick: (page: number) => void; onclose: () => void } = $props()

  let urls = $state<Record<number, string>>({})
  let panel: HTMLElement
  let closed = false
  const wanted = new Set<number>()
  let busy = false

  /** Makes one thumbnail at a time, skipping any scrolled out of view. */
  async function work() {
    if (busy) return
    busy = true
    while (!closed && wanted.size) {
      const i = wanted.values().next().value!
      wanted.delete(i)
      const small = await archive
        .page(i)
        .then((b) => shrink(b, 200))
        .catch(() => null)
      if (small && !closed) urls[i] = URL.createObjectURL(small)
    }
    busy = false
  }

  onMount(() => {
    const watcher = new IntersectionObserver(
      (seen) => {
        for (const s of seen) {
          const i = Number((s.target as HTMLElement).dataset.page)
          if (s.isIntersecting && !urls[i]) wanted.add(i)
          else wanted.delete(i)
        }
        void work()
      },
      { root: panel, rootMargin: '300px' },
    )
    for (const b of panel.querySelectorAll('[data-page]')) watcher.observe(b)
    const now = panel.querySelector<HTMLElement>('[aria-current]')
    now?.scrollIntoView({ block: 'center' })
    now?.focus({ preventScroll: true })
    return () => {
      closed = true
      watcher.disconnect()
      for (const u of Object.values(urls)) URL.revokeObjectURL(u)
    }
  })
</script>

<aside aria-label="Pages">
  <header>
    <h2>Pages</h2>
    <button class="icon-btn" aria-label="Close pages" onclick={onclose}><Icon name="close" /></button>
  </header>
  <div class="grid" dir={rtl ? 'rtl' : 'ltr'} bind:this={panel}>
    {#each { length: archive.count }, i}
      <button data-page={i} aria-label={`Page ${i + 1}`} aria-current={visible.includes(i) ? 'page' : undefined} onclick={() => onpick(i)}>
        <span class="pic">{#if urls[i]}<img src={urls[i]} alt="" draggable="false" />{/if}</span>
        {i + 1}
      </button>
    {/each}
  </div>
</aside>

<style>
  aside {
    position: absolute;
    inset: 0 auto 0 0;
    padding: env(safe-area-inset-top) 0 0 env(safe-area-inset-left);
    z-index: 40;
    display: flex;
    flex-direction: column;
    width: min(340px, 88vw);
    background: var(--surface);
    border-right: 1px solid var(--line);
    box-shadow: 10px 0 40px rgb(0 0 0 / 0.3);
    animation: slide 0.18s ease-out;
  }
  @keyframes slide {
    from {
      transform: translateX(-24px);
      opacity: 0;
    }
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 12px 10px 20px;
  }
  h2 {
    font-size: 19px;
  }
  .grid {
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-content: start;
    gap: 14px;
    padding: 6px 20px 24px;
    overflow-y: auto;
  }
  .grid button {
    display: block;
    padding: 0 0 4px;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--muted);
    font-size: 13px;
    text-align: center;
    cursor: pointer;
  }
  .pic {
    display: block;
    aspect-ratio: 2 / 3;
    margin-bottom: 5px;
    border-radius: 4px;
    background: var(--raised);
    overflow: hidden;
  }
  .grid button:hover .pic {
    box-shadow: 0 0 0 2px var(--line);
  }
  [aria-current] {
    color: var(--ink) !important;
    font-weight: 700;
  }
  [aria-current] .pic {
    box-shadow: 0 0 0 3px var(--accent) !important;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>

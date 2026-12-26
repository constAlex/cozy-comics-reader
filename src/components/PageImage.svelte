<script lang="ts">
  import type { PageCache } from '../lib/pageCache'
  import { settings } from '../lib/settings.svelte'

  let { cache, index }: { cache: PageCache; index: number } = $props()

  const image = $derived(cache.pages.get(index))
  const warm = $derived(settings.warmth / 100)
</script>

{#if image && 'url' in image}
  <img
    src={image.url}
    alt={`Page ${index + 1}`}
    draggable="false"
    decoding="sync"
    style:filter={warm ? `sepia(${warm * 0.6}) brightness(${1 - warm * 0.14})` : null}
  />
{:else}
  <div class={{ broken: !!image }}>
    {#if image}Page {index + 1} is damaged and can't be shown{/if}
  </div>
{/if}

<style>
  img {
    display: block;
    width: 100%;
    height: 100%;
    user-select: none;
    -webkit-user-drag: none;
  }
  div {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    padding: 20px;
    background: color-mix(in srgb, var(--surface) 60%, var(--stage));
    color: var(--muted);
    text-align: center;
  }
  .broken {
    border: 1px dashed var(--line);
  }
</style>

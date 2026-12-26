<script lang="ts">
  import type { Comic } from '../lib/types'
  import Cover from './Cover.svelte'
  import Icon from './Icon.svelte'

  let { comic, onopen, onremove }: { comic: Comic; onopen: () => void; onremove: () => void } = $props()

  const count = $derived(comic.sizes.length)
  const started = $derived(!comic.atEnd && (comic.page > 0 || comic.offset > 0))
  const status = $derived(
    started ? `Page ${comic.page + 1} of ${count}` : comic.finished ? 'Finished' : `${count} ${count === 1 ? 'page' : 'pages'}`,
  )
</script>

<article>
  <button class="open" onclick={onopen} aria-label={`Read ${comic.title}, ${status}`}>
    <span class="shelf">
      <span class="cover">
        <Cover id={comic.id} title={comic.title} />
        {#if started}
          <span class="bar"><span style:width={`${((comic.page + 1) / count) * 100}%`}></span></span>
        {/if}
        {#if comic.finished}<span class="done">Finished</span>{/if}
      </span>
    </span>
    <span class="title" title={comic.title}>{comic.title}</span>
    <span class="status">{status}</span>
  </button>
  <button class="icon-btn remove" aria-label={`Remove ${comic.title}`} title="Remove from shelf" onclick={onremove}>
    <Icon name="trash" size={17} />
  </button>
</article>

<style>
  article {
    position: relative;
    min-width: 0;
  }
  .open {
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .shelf {
    display: block;
    position: relative;
    padding: 0 14px 10px;
  }
  /* The plank runs under each card; neighbours join into one shelf. */
  .shelf::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 10px;
    background: linear-gradient(var(--plank) 60%, var(--plank-edge) 60%);
    box-shadow: 0 7px 12px -4px rgb(var(--shadow) / 0.35);
  }
  article:last-child .shelf::after {
    right: -100vw;
  }
  .cover {
    display: block;
    position: relative;
    aspect-ratio: 2 / 3;
    border-radius: 3px 5px 0 0;
    overflow: hidden;
    transform-origin: bottom center;
    box-shadow: 0 2px 5px rgb(var(--shadow) / 0.25), 0 8px 20px rgb(var(--shadow) / 0.22);
    transition: transform 0.2s ease;
  }
  .open:hover .cover {
    transform: translateY(-5px);
  }
  .bar {
    position: absolute;
    inset: auto 0 0;
    height: 5px;
    background: rgb(0 0 0 / 0.45);
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .done {
    position: absolute;
    top: 8px;
    left: 8px;
    padding: 2px 9px;
    border-radius: 99px;
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 12px;
    font-weight: 600;
  }
  .title,
  .status {
    display: block;
    padding: 0 14px;
  }
  .title {
    margin-top: 14px;
    font-family: var(--serif);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .status {
    margin-top: 2px;
    color: var(--muted);
    font-size: 13px;
  }
  .remove {
    position: absolute;
    top: 6px;
    right: 20px;
    background: var(--surface);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.3);
    opacity: 0;
  }
  .remove:hover {
    background: var(--raised);
  }
  article:hover .remove,
  .remove:focus-visible {
    opacity: 1;
  }
  @media (hover: none) {
    .remove {
      opacity: 1;
    }
  }
</style>

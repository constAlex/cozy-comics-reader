<script lang="ts" module>
  let savedScroll = 0
</script>

<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import { ComicError } from '../lib/cbz'
  import { listComics, removeComic, updateComic } from '../lib/db'
  import { pickable, place, takeOpenedFiles } from '../lib/desktop'
  import { importComic } from '../lib/importComic'
  import { compareTitles } from '../lib/pages'
  import { settings } from '../lib/settings.svelte'
  import type { Comic } from '../lib/types'
  import ComicCard from './ComicCard.svelte'
  import Cover from './Cover.svelte'
  import Dialog from './Dialog.svelte'
  import Icon from './Icon.svelte'
  import Popover from './Popover.svelte'
  import ThemePicker from './ThemePicker.svelte'

  let { onopen, onfind }: { onopen: (id: string) => void; onfind: () => void } = $props()

  let comics = $state.raw<Comic[]>([])
  let loaded = $state(false)
  let loadError = $state(false)
  let query = $state('')
  let notices = $state<{ id: number; text: string }[]>([])
  let importing = $state<{ name: string; share: number; left: number } | null>(null)
  let removing = $state.raw<Comic | null>(null)
  let dropping = $state(false)
  let picker: HTMLInputElement

  let queue: File[] = []
  let openWhenAdded: File | null = null
  let gone = false
  onDestroy(() => (gone = true))
  let noticeId = 0

  const shown = $derived.by(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const list = comics.filter((c) => words.every((w) => c.title.toLowerCase().includes(w)))
    return list.sort((a, b) => {
      if (settings.sort === 'title') return compareTitles(a.title, b.title)
      if (settings.sort === 'added') return b.addedAt - a.addedAt
      return (b.lastReadAt || b.addedAt) - (a.lastReadAt || a.addedAt)
    })
  })

  const current = $derived(
    comics.filter((c) => c.lastReadAt && !c.atEnd).sort((a, b) => b.lastReadAt - a.lastReadAt)[0] ?? null,
  )

  async function refresh() {
    comics = await listComics()
  }

  refresh()
    .then(async () => {
      loaded = true
      await tick()
      scrollTo(0, savedScroll)
      await addOpened()
    })
    .catch(() => (loadError = true))

  function notify(text: string) {
    notices.push({ id: ++noticeId, text })
  }

  async function add(files: Iterable<File>) {
    queue.push(...files)
    if (importing || !queue.length) return
    void navigator.storage?.persist?.()
    let file: File | undefined
    while ((file = queue.shift())) {
      const { name, size } = file
      importing = { name, share: 0, left: queue.length }
      try {
        const known = comics.find((c) => c.fileName === name && c.fileSize === size)
        const comic = known ?? (await importComic(file, (share) => (importing = { name, share, left: queue.length })))
        if (!known) await refresh()
        if (file === openWhenAdded && !gone) await open(comic)
        else if (known) notify(`“${name}” is already on your shelf.`)
      } catch (e) {
        if (!(e instanceof ComicError)) console.error(e)
        notify(`“${name}” ${e instanceof ComicError ? e.message : 'could not be added.'}`)
      }
    }
    importing = null
  }

  /** One comic opened from Finder goes straight to reading; several are only added. */
  async function addOpened() {
    const opened = await takeOpenedFiles()
    for (const { name, load } of opened) {
      try {
        const file = await load()
        if (opened.length === 1) openWhenAdded = file
        void add([file])
      } catch (e) {
        console.error(e)
        notify(`“${name}” could not be read.`)
      }
    }
  }

  async function open(comic: Comic) {
    savedScroll = scrollY
    // A comic left on its last page starts over; its Finished mark stays.
    if (comic.atEnd) await updateComic(comic.id, { page: 0, offset: 0, atEnd: false })
    onopen(comic.id)
  }

  async function remove(comic: Comic) {
    removing = null
    try {
      await removeComic(comic.id)
      await refresh()
    } catch {
      notify(`“${comic.title}” could not be removed.`)
    }
  }

  const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
</script>

<svelte:head><title>Comics Reader</title></svelte:head>

<svelte:window
  onopenedfiles={() => loaded && addOpened()}
  ondragenter={(e) => hasFiles(e) && (dropping = true)}
  ondragleave={(e) => !e.relatedTarget && (dropping = false)}
  ondrop={(e) => {
    dropping = false
    if (e.dataTransfer?.files.length) void add(e.dataTransfer.files)
  }}
/>

<input
  bind:this={picker}
  type="file"
  accept={pickable}
  multiple
  hidden
  onchange={() => {
    void add([...(picker.files ?? [])])
    picker.value = ''
  }}
/>

<div class="page">
  <header>
    <h1>My comics</h1>
    <div class="tools">
      {#if comics.length}
        <label class="search">
          <Icon name="search" size={17} />
          <input type="search" placeholder="Search" aria-label="Search by title" bind:value={query} />
        </label>
        <select aria-label="Sort by" bind:value={settings.sort}>
          <option value="recent">Recently read</option>
          <option value="title">Title</option>
          <option value="added">Date added</option>
        </select>
      {/if}
      <Popover icon="theme" label="Theme"><ThemePicker /></Popover>
      {#if comics.length}
        <button class="btn" onclick={onfind}>Find free comics</button>
        <button class="btn primary" onclick={() => picker.click()}><Icon name="plus" size={17} /> Add comics</button>
      {/if}
    </div>
  </header>

  <div class="messages" role="status">
    {#if importing}
      <div class="notice">
        <div class="grow">
          Adding “{importing.name}”{importing.left ? `, ${importing.left} more to go` : ''}
          <progress value={importing.share} aria-label="Import progress"></progress>
        </div>
      </div>
    {/if}
    {#each notices as n (n.id)}
      <div class="notice">
        <span class="grow">{n.text}</span>
        <button class="icon-btn" aria-label="Dismiss" onclick={() => (notices = notices.filter((x) => x.id !== n.id))}>
          <Icon name="close" size={16} />
        </button>
      </div>
    {/each}
  </div>

  {#if loadError}
    <div class="empty">
      <h2>Your shelf can't be opened</h2>
      <p>{place === 'app' ? 'Its storage did not answer. Quit the app and open it again.' : 'The browser is blocking storage for this page. Private windows often do this; try a normal window.'}</p>
    </div>
  {:else if loaded && !comics.length}
    <div class="empty">
      <span class="book"><Icon name="book" size={64} /></span>
      <h2>Your shelf is empty</h2>
      <p>Drop .cbz or .cbr files anywhere on this page, or choose them from this device. They stay in this {place}.</p>
      <button class="btn primary" onclick={() => picker.click()}><Icon name="plus" size={17} /> Add comics</button>
      <button class="btn second" onclick={onfind}>Find free comics</button>
    </div>
  {:else if loaded}
    {#if current && !query}
      <button class="continue" onclick={() => open(current)}>
        <span class="mini"><Cover id={current.id} title={current.title} /></span>
        <span class="about">
          <span class="where">Page {current.page + 1} of {current.sizes.length}</span>
          <span class="name">{current.title}</span>
          <span class="track">
            <span style:width={`${((current.page + 1) / current.sizes.length) * 100}%`}></span>
          </span>
          <span class="btn primary go">Continue reading</span>
        </span>
      </button>
    {/if}

    {#if shown.length}
      <div class="grid">
        {#each shown as comic (comic.id)}
          <ComicCard {comic} onopen={() => open(comic)} onremove={() => (removing = comic)} />
        {/each}
      </div>
    {:else}
      <p class="none">No comics match “{query}”.</p>
    {/if}
  {/if}

  {#if loaded}
    <footer><a href="licenses.txt" target="_blank">Open-source licenses</a></footer>
  {/if}
</div>

{#if dropping}
  <div class="drop"><h2>Drop to add to your shelf</h2></div>
{/if}

{#if removing}
  <Dialog title={`Remove “${removing.title}”?`} onclose={() => (removing = null)}>
    <p>This removes the copy and your place in it from this {place}. The original file is not touched.</p>
    <div class="actions">
      <button class="btn" onclick={() => (removing = null)}>Keep it</button>
      <button class="btn primary" onclick={() => removing && remove(removing)}>Remove</button>
    </div>
  </Dialog>
{/if}

<style>
  .page {
    max-width: 1240px;
    margin: 0 auto;
    padding: 36px 32px 80px;
  }
  header {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 28px;
  }
  h1 {
    font-size: 32px;
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
    color: var(--muted);
  }
  .search:focus-within {
    border-color: var(--accent);
  }
  .search input {
    width: 150px;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ink);
  }
  select {
    height: 38px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
  }
  .messages:not(:empty) {
    display: grid;
    gap: 8px;
  }
  .notice {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 52px;
    padding: 8px 10px 8px 16px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--surface);
    overflow-wrap: anywhere;
  }
  .notice:last-child {
    margin-bottom: 24px;
  }
  .grow {
    flex: 1;
    min-width: 0;
  }
  progress {
    display: block;
    width: 100%;
    height: 6px;
    margin-top: 6px;
    accent-color: var(--accent);
  }
  .continue {
    display: flex;
    align-items: center;
    gap: 28px;
    width: 100%;
    margin-bottom: 44px;
    padding: 22px 26px;
    border: 1px solid var(--line);
    border-radius: 18px;
    background: var(--surface);
    text-align: left;
    cursor: pointer;
    transition: border-color 0.15s;
  }
  .continue:hover {
    border-color: var(--accent);
  }
  .mini {
    flex: none;
    width: 118px;
    aspect-ratio: 2 / 3;
    border-radius: 4px;
    overflow: hidden;
    box-shadow: 0 8px 22px rgb(var(--shadow) / 0.35);
  }
  .about {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    flex: 1;
    min-width: 0;
  }
  .where {
    color: var(--muted);
    font-size: 14px;
  }
  .name {
    margin: 2px 0 14px;
    font-family: var(--serif);
    font-size: 25px;
    font-weight: 600;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .track {
    width: min(100%, 340px);
    height: 6px;
    margin-bottom: 18px;
    border-radius: 9px;
    background: var(--line);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(178px, 1fr));
    row-gap: 40px;
    overflow-x: clip;
    padding-top: 8px;
  }
  footer {
    margin-top: 72px;
    text-align: center;
    font-size: 13px;
  }
  footer a {
    color: var(--muted);
  }
  .empty {
    display: grid;
    justify-items: center;
    gap: 14px;
    max-width: 430px;
    margin: 14vh auto 0;
    text-align: center;
  }
  .empty h2 {
    font-size: 25px;
  }
  .empty p,
  .none {
    color: var(--muted);
  }
  .empty .btn {
    margin-top: 8px;
  }
  .empty .second {
    margin-top: 0;
  }
  .book {
    color: var(--accent);
  }
  .drop {
    position: fixed;
    inset: 14px;
    z-index: 50;
    display: grid;
    place-items: center;
    border: 2px dashed var(--accent);
    border-radius: 20px;
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    pointer-events: none;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 22px;
  }
  @media (max-width: 640px) {
    .page {
      padding: 22px 16px 60px;
    }
    .grid {
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    }
    .continue {
      gap: 18px;
      padding: 16px;
    }
    .mini {
      width: 88px;
    }
    .name {
      font-size: 20px;
    }
  }
</style>

<script lang="ts" module>
  // Once connected, coming back to this page does not ask again until the app is reopened.
  let connected = false
</script>

<script lang="ts">
  import { itemUrl, lastFreeYear, loadFreeComics, thumbUrl, type Basis, type FreeComic } from '../lib/freeComics'
  import Icon from './Icon.svelte'

  let { onexit }: { onexit: () => void } = $props()

  let comics = $state.raw<FreeComic[]>([])
  let stage = $state<'ask' | 'loading' | 'ready' | 'failed'>('ask')
  let query = $state('')

  const SECTIONS: { basis: Basis; title: string; note: string }[] = [
    {
      basis: 'open',
      title: 'Shared by their creators',
      note: 'Pepper&Carrot by David Revoy is open for everyone under the Creative Commons Attribution 4.0 license.',
    },
    {
      basis: 'ace',
      title: 'Golden-age comics from Ace',
      note: 'American comics from the 1940s and 50s, widely treated as public domain in the US. They were not checked issue by issue.',
    },
    {
      basis: 'age',
      title: `Published in ${lastFreeYear()} or earlier`,
      note: 'Marked public domain, and old enough to be so in the US. Mostly old books and magazines, with a few early comics. Some scans may be later editions, whose newer covers or artwork can still be protected.',
    },
  ]

  const found = $derived.by(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return comics.filter((c) => {
      const text = `${c.title} ${c.creator} ${c.year ?? ''}`.toLowerCase()
      return words.every((w) => text.includes(w))
    })
  })

  const groups = $derived(
    SECTIONS.map((s) => ({ ...s, items: found.filter((c) => c.basis === s.basis) })).filter((s) => s.items.length),
  )

  async function connect() {
    stage = 'loading'
    try {
      comics = await loadFreeComics()
      connected = true
      stage = 'ready'
    } catch (e) {
      console.warn('Internet Archive search failed:', e)
      stage = 'failed'
    }
  }

  if (connected) void connect()
</script>

<svelte:head><title>Find free comics</title></svelte:head>
<svelte:window onkeydown={(e) => e.key === 'Escape' && !(e.target instanceof HTMLInputElement) && onexit()} />

<div class="page">
  <header>
    <button class="icon-btn" aria-label="Back to shelf" title="Back to shelf (Esc)" onclick={onexit}><Icon name="back" /></button>
    <h1>Find free comics</h1>
    {#if stage === 'ready'}
      <label class="search">
        <Icon name="search" size={17} />
        <input type="search" placeholder="Search these comics" aria-label="Search free comics" bind:value={query} />
      </label>
    {/if}
  </header>

  {#if stage !== 'ready'}
    <div class="intro" role="status">
      {#if stage === 'failed'}
        <h2>The Internet Archive didn't answer</h2>
        <p>Check your connection, or try again in a minute. Its search is sometimes busy.</p>
        <button class="btn primary" onclick={connect}>Try again</button>
      {:else}
        <h2>Free comics from the Internet Archive</h2>
        <p>
          A small list of public-domain and openly licensed comics. Open one, download its .cbz or .cbr file there, then add it
          to your shelf.
        </p>
        <p>This page connects to archive.org for the list and cover pictures. What you type in the search stays on this device.</p>
        <button class="btn primary" onclick={connect} disabled={stage === 'loading'}>
          {stage === 'loading' ? 'Loading…' : 'Show free comics'}
        </button>
      {/if}
    </div>
  {:else}
    <p class="how">
      Open a comic, choose <strong>Comic Book ZIP</strong> or <strong>Comic Book RAR</strong> under Download Options, then drop the file
      on your shelf. Copyright differs between countries, and mistakes happen, so check the comic's page if you plan to share it.
    </p>

    {#each groups as s (s.basis)}
      <section aria-labelledby={`free-${s.basis}`}>
        <h2 id={`free-${s.basis}`}>{s.title} <span class="count">{s.items.length}</span></h2>
        <p class="note">{s.note}</p>
        <ul>
          {#each s.items as c (c.id)}
            <li>
              <a href={itemUrl(c.id)} target="_blank" rel="noopener noreferrer">
                <span class="cover">
                  <img src={thumbUrl(c.id)} alt="" loading="lazy" referrerpolicy="no-referrer" />
                </span>
                <span class="title">{c.title}</span>
                {#if c.creator || c.year}
                  <span class="by">{[c.creator, c.year].filter(Boolean).join(', ')}</span>
                {/if}
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/each}

    {#if !found.length}
      <p class="how">{query ? `No free comics match “${query}”.` : 'The Archive returned no comics this time.'}</p>
    {/if}

    <footer>
      <h2>More places to look</h2>
      <p>
        <a href="https://digitalcomicmuseum.com/" target="_blank" rel="noopener noreferrer">Digital Comic Museum</a> and
        <a href="https://comicbookplus.com/" target="_blank" rel="noopener noreferrer">Comic Book Plus</a> focus on public-domain comics.
        <a href="https://www.peppercarrot.com/" target="_blank" rel="noopener noreferrer">peppercarrot.com</a> has the newest Pepper&Carrot
        episodes.
      </p>
    </footer>
  {/if}
</div>

<style>
  .page {
    max-width: 1240px;
    margin: 0 auto;
    padding: 36px 32px 80px;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;
  }
  h1 {
    flex: 1;
    font-size: 32px;
    white-space: nowrap;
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
    width: 200px;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ink);
  }
  .intro {
    display: grid;
    justify-items: center;
    gap: 14px;
    max-width: 470px;
    margin: 13vh auto 0;
    text-align: center;
  }
  .intro h2 {
    font-size: 25px;
  }
  .intro p,
  .how,
  .note,
  footer p {
    color: var(--muted);
  }
  .intro .btn {
    margin-top: 8px;
  }
  .btn:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .how {
    max-width: 78ch;
  }
  .how strong {
    color: var(--ink);
    font-weight: 600;
  }
  section,
  footer {
    margin-top: 40px;
  }
  section h2,
  footer h2 {
    font-size: 22px;
  }
  .count {
    color: var(--muted);
    font: 15px var(--sans);
  }
  .note,
  footer p {
    max-width: 78ch;
    margin-top: 4px;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 26px 20px;
    margin: 20px 0 0;
    padding: 0;
    list-style: none;
  }
  li a {
    display: block;
    border-radius: 6px;
    color: inherit;
    text-decoration: none;
  }
  .cover {
    display: block;
    aspect-ratio: 2 / 3;
    border-radius: 4px;
    background: var(--raised);
    box-shadow: 0 4px 14px rgb(var(--shadow) / 0.25);
    overflow: hidden;
  }
  .cover img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  li a:hover .title {
    color: var(--accent);
    text-decoration: underline;
  }
  .title {
    margin-top: 10px;
    font-family: var(--serif);
    font-weight: 600;
    line-height: 1.3;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .by {
    display: block;
    color: var(--muted);
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  footer {
    padding-top: 24px;
    border-top: 1px solid var(--line);
  }
  footer a {
    color: var(--accent);
  }
  @media (max-width: 640px) {
    .page {
      padding: 22px 16px 60px;
    }
    h1 {
      font-size: 26px;
    }
    .search {
      width: 100%;
    }
    .search input {
      flex: 1;
    }
    ul {
      grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
    }
  }
</style>

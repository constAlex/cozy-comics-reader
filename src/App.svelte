<script lang="ts">
  import FreeComics from './components/FreeComics.svelte'
  import Library from './components/Library.svelte'
  import Reader from './components/Reader.svelte'
  import { syncSettings } from './lib/settings.svelte'

  syncSettings()

  const readId = () => /^#\/read\/(.+)$/.exec(location.hash)?.[1] ?? null
  const atFree = () => location.hash === '#/free'
  let reading = $state(readId())
  let finding = $state(atFree())
</script>

<!-- Dropping a file outside the shelf must not make the browser leave the app. -->
<svelte:window
  onhashchange={() => {
    reading = readId()
    finding = atFree()
  }}
  onopenedfiles={() => (location.hash = '')}
  ondragover={(e) => e.preventDefault()}
  ondrop={(e) => e.preventDefault()}
/>

{#if reading}
  {#key reading}
    <Reader id={reading} onexit={() => (location.hash = '')} />
  {/key}
{:else if finding}
  <FreeComics onexit={() => (location.hash = '')} />
{:else}
  <Library onopen={(id) => (location.hash = `/read/${id}`)} onfind={() => (location.hash = '/free')} />
{/if}

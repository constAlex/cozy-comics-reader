<script lang="ts">
  import Library from './components/Library.svelte'
  import Reader from './components/Reader.svelte'
  import { syncSettings } from './lib/settings.svelte'

  syncSettings()

  const readId = () => /^#\/read\/(.+)$/.exec(location.hash)?.[1] ?? null
  let reading = $state(readId())
</script>

<!-- Dropping a file outside the shelf must not make the browser leave the app. -->
<svelte:window
  onhashchange={() => (reading = readId())}
  ondragover={(e) => e.preventDefault()}
  ondrop={(e) => e.preventDefault()}
/>

{#if reading}
  {#key reading}
    <Reader id={reading} onexit={() => (location.hash = '')} />
  {/key}
{:else}
  <Library onopen={(id) => (location.hash = `/read/${id}`)} />
{/if}

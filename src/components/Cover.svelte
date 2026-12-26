<script lang="ts">
  import { getCover } from '../lib/db'

  let { id, title }: { id: string; title: string } = $props()
  let url = $state<string | null>(null)

  $effect(() => {
    let made: string | undefined
    let gone = false
    getCover(id)
      .then((blob) => {
        if (blob && !gone) url = made = URL.createObjectURL(blob)
      })
      .catch(() => {}) // the title stands in for a missing cover
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  })
</script>

{#if url}
  <img src={url} alt="" draggable="false" />
{:else}
  <span>{title}</span>
{/if}

<style>
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  span {
    display: grid;
    place-items: center;
    height: 100%;
    padding: 12px;
    background: var(--raised);
    color: var(--muted);
    font-family: var(--serif);
    text-align: center;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
</style>

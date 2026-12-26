<script lang="ts">
  import { THEMES, currentTheme, settings } from '../lib/settings.svelte'
</script>

<div class="themes" role="group" aria-label="Color theme">
  {#each THEMES as t (t.id)}
    <button aria-pressed={currentTheme() === t.id} onclick={() => (settings.theme = t.id)}>
      <span class="swatch" style:background={t.bg}><span style:background={t.accent}></span></span>
      {t.name}
    </button>
  {/each}
</div>

<label class="warmth">
  <span>Page warmth</span>
  <input type="range" min="0" max="100" bind:value={settings.warmth} />
</label>

<style>
  .themes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 7px 9px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: transparent;
    font-size: 13.5px;
    white-space: nowrap;
    cursor: pointer;
  }
  button:hover {
    background: var(--raised);
  }
  button[aria-pressed='true'] {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .swatch {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--ink) 30%, transparent);
  }
  .swatch span {
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }
  .warmth {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-top: 14px;
    font-size: 13.5px;
  }
  .warmth span {
    white-space: nowrap;
  }
  .warmth input {
    flex: 1;
    min-width: 0;
  }
</style>

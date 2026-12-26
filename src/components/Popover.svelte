<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon, { type IconName } from './Icon.svelte'

  let {
    icon,
    label,
    open = $bindable(false),
    children,
  }: { icon: IconName; label: string; open?: boolean; children: Snippet } = $props()

  let root: HTMLElement
  let button: HTMLButtonElement
</script>

<svelte:window
  onpointerdown={(e) => {
    if (open && !root.contains(e.target as Node)) open = false
  }}
/>

<div
  class="wrap"
  bind:this={root}
  role="presentation"
  onkeydown={(e) => {
    if (open && e.key === 'Escape') {
      e.stopPropagation()
      open = false
      button.focus()
    }
  }}
>
  <button
    bind:this={button}
    class="icon-btn"
    aria-label={label}
    title={label}
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <Icon name={icon} />
  </button>
  {#if open}
    <div class="panel" role="group" aria-label={label}>{@render children()}</div>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
  }
  .panel {
    position: absolute;
    top: calc(100% + 12px);
    right: 0;
    z-index: 30;
    width: 304px;
    max-width: calc(100vw - 24px);
    max-height: calc(100dvh - 84px);
    overflow-y: auto;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: 0 16px 44px rgb(var(--shadow) / 0.32);
  }
  /* On narrow windows, line up with the whole toolbar instead of the button. */
  @media (max-width: 640px) {
    .wrap {
      position: static;
    }
  }
</style>

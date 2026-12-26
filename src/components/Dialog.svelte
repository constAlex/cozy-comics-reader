<script lang="ts">
  import type { Snippet } from 'svelte'

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props()
  let el: HTMLDialogElement

  $effect(() => el.showModal())
</script>

<!-- A click on the dialog element itself, not its content, is a click on the backdrop. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={el} {onclose} onclick={(e) => e.target === el && el.close()} aria-labelledby="dialog-title">
  <div class="body">
    <h2 id="dialog-title">{title}</h2>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    outline: 0;
    width: min(440px, calc(100vw - 32px));
    max-height: calc(100dvh - 32px);
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 16px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 24px 70px rgb(0 0 0 / 0.4);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
  }
  .body {
    padding: 24px;
  }
  h2 {
    margin-bottom: 12px;
    font-size: 21px;
    overflow-wrap: anywhere;
  }
</style>

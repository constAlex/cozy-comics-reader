import 'svelte/elements'

declare module 'svelte/elements' {
  interface SvelteWindowAttributes {
    /** Sent by the Mac app when comics are opened from Finder, the Dock or the File menu. */
    onopenedfiles?: (event: Event) => void
  }
}

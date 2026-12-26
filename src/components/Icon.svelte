<script lang="ts" module>
  const PATHS = {
    back: 'M15 5l-7 7 7 7',
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4.5 4.5',
    grid: 'M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z',
    sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
    help: 'M9.2 9a2.9 2.9 0 115 2c-1.2 1-2.2 1.5-2.2 3M12 17.6v.2',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5',
    theme: 'M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z',
    single: 'M7 4h10v16H7z',
    spread: 'M3 5h9v14H3zM12 5h9v14h-9z',
    scroll: 'M7 3v6h10V3M7 21v-8h10v8',
    book: 'M12 7c-2.5-1.800-5.5-2-9-1.5v13c3.5-.5 6.5-.3 9 1.5 2.5-1.800 5.5-2 9-1.5v-13C17.5 5 14.5 5.200 12 7zM12 7v13',
  }
  export type IconName = keyof typeof PATHS
</script>

<script lang="ts">
  let { name, size = 20 }: { name: IconName; size?: number } = $props()
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={PATHS[name]} />
</svg>

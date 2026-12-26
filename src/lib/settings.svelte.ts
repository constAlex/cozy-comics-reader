import type { Fit, Mode } from './types'

export const THEMES = [
  { id: 'paper', name: 'Warm paper', bg: '#f3e9d8', accent: '#a4491f' },
  { id: 'lamplight', name: 'Lamplight', bg: '#241a13', accent: '#f0a848' },
  { id: 'midnight', name: 'Midnight', bg: '#101114', accent: '#9db8e8' },
  { id: 'forest', name: 'Forest', bg: '#1b2a23', accent: '#e0bd6c' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']
export type Sort = 'recent' | 'title' | 'added'

const KEY = 'settings'

// Kept in localStorage, not IndexedDB, so index.html can apply the theme before first paint.
function load() {
  let saved: Record<string, unknown> = {}
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    /* unreadable settings fall back to defaults */
  }
  const isTheme = THEMES.some((t) => t.id === saved.theme)
  return {
    /** null follows the system's light/dark setting. */
    theme: (isTheme ? saved.theme : null) as ThemeId | null,
    warmth: typeof saved.warmth === 'number' ? saved.warmth : 0,
    sort: (['recent', 'title', 'added'].includes(saved.sort as string) ? saved.sort : 'recent') as Sort,
    /** Last used view, given to newly added comics. */
    mode: (['single', 'spread', 'scroll'].includes(saved.mode as string) ? saved.mode : 'single') as Mode,
    fit: (['page', 'width', 'original'].includes(saved.fit as string) ? saved.fit : 'page') as Fit,
  }
}

export const settings = $state(load())

const dark = matchMedia('(prefers-color-scheme: dark)')
const system = $state({ dark: dark.matches })
dark.addEventListener('change', (e) => (system.dark = e.matches))

export function currentTheme(): ThemeId {
  return settings.theme ?? (system.dark ? 'lamplight' : 'paper')
}

/** Call once from the root component. */
export function syncSettings() {
  $effect(() => {
    const theme = currentTheme()
    document.documentElement.dataset.theme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEMES.find((t) => t.id === theme)!.bg)
  })
  $effect(() => {
    const json = JSON.stringify(settings)
    try {
      localStorage.setItem(KEY, json)
    } catch {
      /* settings still apply for this visit */
    }
  })
}

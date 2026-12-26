import type { Mode, PageSize } from './types'

export const isLandscape = (s: PageSize | null | undefined) => !!s && s.w > s.h

/** Groups pages into what is shown together. Pages inside a group stay in reading order. */
export function buildSpreads(sizes: (PageSize | null)[], mode: Mode): number[][] {
  if (mode !== 'spread') return sizes.map((_, i) => [i])
  const out: number[][] = []
  let i = 0
  while (i < sizes.length) {
    const pairs = i > 0 && i + 1 < sizes.length && !isLandscape(sizes[i]) && !isLandscape(sizes[i + 1])
    out.push(pairs ? [i, i + 1] : [i])
    i += pairs ? 2 : 1
  }
  return out
}

export function spreadOf(spreads: number[][], page: number): number {
  return Math.max(0, spreads.findIndex((s) => s.includes(page)))
}

/** First page of the spread `step` away, or null past either end. */
export function turn(spreads: number[][], page: number, step: 1 | -1): number | null {
  return spreads[spreadOf(spreads, page) + step]?.[0] ?? null
}

/** Turns a left/right key or edge click into forward (1) or back (-1). */
export function sideToStep(side: 'left' | 'right', rtl: boolean): 1 | -1 {
  return (side === 'right') !== rtl ? 1 : -1
}

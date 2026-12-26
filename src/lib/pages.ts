const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
}

export function imageType(path: string): string | undefined {
  return IMAGE_TYPES[/\.([^./\\]+)$/.exec(path)?.[1].toLowerCase() ?? '']
}

/** True for page images; false for macOS leftovers, hidden files and anything else. */
export function isPage(path: string): boolean {
  const parts = path.split(/[\\/]/)
  if (parts.some((p) => p === '__MACOSX' || p.startsWith('.'))) return false
  return imageType(path) !== undefined
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

/** Sorts folder by folder, treating digits as numbers (2 before 10). */
export function comparePaths(a: string, b: string): number {
  const pa = a.split(/[\\/]/)
  const pb = b.split(/[\\/]/)
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
    const c = collator.compare(pa[i], pb[i])
    if (c) return c
  }
  return pa.length - pb.length || (a < b ? -1 : a > b ? 1 : 0)
}

export function compareTitles(a: string, b: string): number {
  return collator.compare(a, b)
}

export function titleFromFileName(name: string): string {
  const base = name.replace(/\.(cbz|cbr|zip|rar)$/i, '')
  return base.replace(/_/g, ' ').replace(/\s+/g, ' ').trim() || name
}

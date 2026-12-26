/**
 * Trackpad pinch, as a Svelte attachment. Chrome and Firefox report it as
 * Ctrl+wheel; Safari uses its own gesture events.
 */
export function pinch(onzoom: (factor: number, x: number, y: number) => void) {
  return (node: HTMLElement) => {
    let scale = 1
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const delta = Math.max(-40, Math.min(40, e.deltaY))
      onzoom(Math.exp(-delta * 0.01), e.clientX, e.clientY)
    }
    const start = (e: Event) => {
      e.preventDefault()
      scale = 1
    }
    const change = (e: Event) => {
      e.preventDefault()
      const g = e as Event & { scale: number; clientX: number; clientY: number }
      onzoom(g.scale / scale, g.clientX, g.clientY)
      scale = g.scale
    }
    node.addEventListener('wheel', wheel, { passive: false })
    node.addEventListener('gesturestart', start)
    node.addEventListener('gesturechange', change)
    return () => {
      node.removeEventListener('wheel', wheel)
      node.removeEventListener('gesturestart', start)
      node.removeEventListener('gesturechange', change)
    }
  }
}

export const clampZoom = (z: number) => Math.max(0.25, Math.min(6, z))

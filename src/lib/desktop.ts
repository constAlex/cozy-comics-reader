// The link to the Mac app (desktop/main.swift). In a browser there is no such link.

type Opened = { url: string; name: string }
type Bridge = {
  postMessage(message: 'takeFiles'): Promise<Opened[]>
  postMessage(message: 'toggleFullScreen'): Promise<null>
}

const bridge = (window as { webkit?: { messageHandlers?: { app?: Bridge } } }).webkit?.messageHandlers?.app

/** Where the library lives, for messages. */
export const place = bridge ? 'app' : 'browser'

/** Takes the comics opened from Finder, the Dock or the File menu since the last call. */
export async function takeOpenedFiles(): Promise<{ name: string; load: () => Promise<File> }[]> {
  const opened = (await bridge?.postMessage('takeFiles')) ?? []
  return opened.map(({ url, name }) => ({
    name,
    load: async () => new File([await (await fetch(url)).blob()], name),
  }))
}

export const isFullScreen = () =>
  bridge ? document.documentElement.hasAttribute('data-full-screen') : !!document.fullscreenElement

export function toggleFullScreen() {
  if (bridge) void bridge.postMessage('toggleFullScreen')
  else if (document.fullscreenElement) void document.exitFullscreen()
  else document.documentElement.requestFullscreen?.().catch(() => {})
}

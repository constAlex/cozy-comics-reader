// Serves the built app on a fixed address. The address must not change:
// the browser ties your library to it.
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = 4817
const URL_ = `http://localhost:${PORT}/`
const ROOT = fileURLToPath(new URL('../dist', import.meta.url))
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
}

const openBrowser = () => {
  if (process.argv.includes('--open')) execFile('open', [URL_])
}

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, URL_).pathname)
    const file = normalize(join(ROOT, path === '/' ? 'index.html' : path))
    if (!file.startsWith(ROOT + sep)) throw new Error('outside the app folder')
    const body = await readFile(file)
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(body)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
  }
})

server.on('error', async (e) => {
  if (e.code === 'EADDRINUSE') {
    const other = await fetch(`${URL_}manifest.webmanifest`).then((r) => r.json()).catch(() => null)
    if (other?.name === 'Comics Reader') {
      console.log(`Comics Reader is already running at ${URL_}`)
      openBrowser()
      return
    }
    console.error(`Port ${PORT} is used by another program. Quit that program, then start Comics Reader again.`)
  } else console.error(e.message)
  process.exitCode = 1
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Comics Reader is open at ${URL_}`)
  console.log('Close this window or press Control-C to stop it.')
  openBrowser()
})

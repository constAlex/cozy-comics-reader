import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

/** Emits sw.js with the exact list of built files, so the app opens offline. */
function offline() {
  return {
    name: 'offline-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const publicFiles = readdirSync('public').filter((f) => !f.startsWith('.'))
      const files = [...new Set([...Object.keys(bundle), ...publicFiles])].filter((f) => f !== 'index.html').sort()
      const hash = createHash('sha256').update(files.join('\n')).update(readFileSync('index.html'))
      for (const f of publicFiles) hash.update(readFileSync(`public/${f}`))
      const source = readFileSync('scripts/sw-template.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(['./', ...files]))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  base: './', // the same build works at a site's root, in a folder (GitHub Pages) and in the Mac app
  plugins: [svelte(), offline()],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['libarchive.js'] }, // keeps its .wasm file findable in dev
  server: { port: 5173, strictPort: true },
})

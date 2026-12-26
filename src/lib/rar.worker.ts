import { getWasmModule, type WasmModule } from 'libarchive.js/src/webworker/wasm-module.js'
import { comparePaths, isPage } from './pages'

export type RarProblem = 'damaged' | 'encrypted' | 'empty' | 'too-big'
export type RarMessage =
  /** `order` is the page's place in the comic; `data` is null when the page is broken. */
  | { type: 'page'; order: number; path: string; data: Uint8Array<ArrayBuffer> | null; total: number }
  | { type: 'done' }
  | { type: 'problem'; problem: RarProblem }

const REGULAR_FILE = 0o100000
const send = (m: RarMessage, transfer: Transferable[] = []) => postMessage(m, { transfer })

class Problem extends Error {
  constructor(readonly kind: RarProblem) {
    super(kind)
  }
}

/** Copies the file into the engine's memory piece by piece, so it is not held twice. */
async function load(wasm: WasmModule, file: Blob): Promise<number> {
  const ptr = wasm.runCode.malloc(file.size) >>> 0
  if (!ptr) throw new Problem('too-big')
  let at = ptr
  const reader = file.stream().getReader()
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    wasm.HEAPU8.set(r.value, at)
    at += r.value.length
  }
  return ptr
}

/** Visits every entry in stored order; `position` counts all entries, pages or not. */
function walk(wasm: WasmModule, ptr: number, size: number, visit: (archive: number, entry: number, position: number) => void) {
  const { runCode: run } = wasm
  const archive = run.openArchive(ptr, size, null, 'en_US.UTF-8')
  if (!archive) throw new Problem('damaged')
  try {
    let position = 0
    for (let entry; (entry = run.getNextEntry(archive)); position++) visit(archive, entry, position)
    // The engine ends the list the same way for "finished" and "failed"; only the message differs.
    if (run.hasEncryptedEntries(archive) > 0) throw new Problem('encrypted')
    return run.getError(archive)
  } finally {
    run.closeArchive(archive)
  }
}

async function unpack(wasm: WasmModule, file: Blob) {
  const { runCode: run } = wasm
  const ptr = await load(wasm, file)

  const pages: { position: number; path: string }[] = []
  const error = walk(wasm, ptr, file.size, (archive, entry, position) => {
    if (run.entryIsEncrypted(entry)) throw new Problem('encrypted')
    const path = run.getEntryName(entry)
    if (run.getEntryType(entry) === REGULAR_FILE && isPage(path)) pages.push({ position, path })
    run.skipEntry(archive)
  })
  if (error) throw new Problem('damaged')
  if (!pages.length) throw new Problem('empty')

  pages.sort((a, b) => comparePaths(a.path, b.path) || a.position - b.position)
  const waiting = new Map(pages.map((p, order) => [p.position, { order, path: p.path }]))
  const total = pages.length

  walk(wasm, ptr, file.size, (archive, entry, position) => {
    const page = waiting.get(position)
    if (!page) return void run.skipEntry(archive)
    waiting.delete(position)
    const size = run.getEntrySize(entry)
    const result = run.getFileData(archive, size)
    // Small negative numbers are error codes; large ones are addresses above 2 GB.
    const failed = result === 0 || (result < 0 && result > -4096)
    const at = result >>> 0
    const data = failed ? null : (wasm.HEAPU8.slice(at, at + size) as Uint8Array<ArrayBuffer>)
    if (!failed) run.free(result)
    send({ type: 'page', ...page, data, total }, data ? [data.buffer] : [])
  })
  // Pages the engine never reached still take their place, shown as damaged.
  for (const page of waiting.values()) send({ type: 'page', ...page, data: null, total })
}

onmessage = (e: MessageEvent<Blob>) => {
  getWasmModule(async (wasm) => {
    wasm.printErr = () => {}
    try {
      await unpack(wasm, e.data)
      send({ type: 'done' })
    } catch (err) {
      send({ type: 'problem', problem: err instanceof Problem ? err.kind : 'damaged' })
    }
  })
}

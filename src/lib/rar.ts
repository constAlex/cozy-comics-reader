import { BlobWriter, Uint8ArrayReader, ZipWriter } from '@zip.js/zip.js'
import { ComicError } from './cbz'
import type { RarMessage, RarProblem } from './rar.worker'

const PROBLEMS: Record<RarProblem, string> = {
  damaged: 'is damaged or is not a real .cbr file.',
  encrypted: 'is password-protected.',
  empty: 'has no pictures inside.',
  'too-big': 'is too large to unpack. Try converting it to .cbz.',
}

export async function isRar(file: Blob): Promise<boolean> {
  return new TextDecoder('latin1').decode(await file.slice(0, 4).arrayBuffer()) === 'Rar!'
}

/**
 * Repacks a RAR comic as a ZIP, keeping each picture exactly as it was.
 * RAR often has to be read from the start to reach one page, so doing this
 * once when adding keeps page turns instant.
 */
export async function rarToZip(file: Blob, onProgress: (share: number) => void): Promise<Blob> {
  const worker = new Worker(new URL('./rar.worker.ts', import.meta.url), { type: 'module' })
  const zip = new ZipWriter(new BlobWriter('application/zip'), { level: 0 })
  try {
    await new Promise<void>((resolve, reject) => {
      let writing = Promise.resolve()
      let count = 0
      worker.onerror = () => reject(new ComicError('could not be unpacked.'))
      worker.onmessage = ({ data: m }: MessageEvent<RarMessage>) => {
        if (m.type === 'problem') return reject(new ComicError(PROBLEMS[m.problem]))
        if (m.type === 'done') return void writing.then(resolve, reject)
        // Numbered names keep the order and cannot clash. An empty entry shows as a damaged page.
        const name = String(m.order + 1).padStart(6, '0') + m.path.slice(m.path.lastIndexOf('.'))
        writing = writing.then(async () => {
          await zip.add(name, new Uint8ArrayReader(m.data ?? new Uint8Array()))
          onProgress(++count / m.total)
        })
        writing.catch(reject)
      }
      worker.postMessage(file)
    })
    return await zip.close()
  } finally {
    worker.terminate()
  }
}

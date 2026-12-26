import type { PageSize } from './types'

/** Reads width and height from PNG, GIF or JPEG headers without decoding the picture. */
export function sizeFromHeader(b: Uint8Array): PageSize | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const ok = (w: number, h: number) => (w > 0 && h > 0 ? { w, h } : null)

  if (b.length >= 24 && v.getUint32(0) === 0x89504e47) return ok(v.getUint32(16), v.getUint32(20))
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return ok(v.getUint16(6, true), v.getUint16(8, true))
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null
      const marker = b[i + 1]
      if (marker === 0xff) {
        i++
        continue
      }
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
      if (isFrame) return ok(v.getUint16(i + 7), v.getUint16(i + 5))
      i += 2 + v.getUint16(i + 2)
    }
  }
  return null
}

export async function readImageSize(blob: Blob): Promise<PageSize | null> {
  const size = sizeFromHeader(new Uint8Array(await blob.arrayBuffer()))
  if (size) return size
  try {
    const bmp = await createImageBitmap(blob)
    const out = { w: bmp.width, h: bmp.height }
    bmp.close()
    return out
  } catch {
    return null
  }
}

/** A small JPEG copy for covers and thumbnails, or null if the picture is broken. */
export async function shrink(blob: Blob, width: number): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(blob)
    const scale = Math.min(1, width / bmp.width)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bmp.width * scale))
    // Very long webtoon strips only need their top part.
    canvas.height = Math.max(1, Math.min(Math.round(bmp.height * scale), canvas.width * 2))
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bmp, 0, 0, canvas.width, Math.round(bmp.height * scale))
    bmp.close()
    return await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
  } catch {
    return null
  }
}

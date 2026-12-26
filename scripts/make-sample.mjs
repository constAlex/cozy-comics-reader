// Writes sample .cbz and .cbr files to samples/, drawing every page from scratch.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter, configure } from '@zip.js/zip.js'

configure({ useWebWorkers: false })

// 3x5 glyphs, one octal digit per row
const GLYPHS = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717']

function png(w, h, paint) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  const rect = (x, y, rw, rh, [r, g, b]) => {
    for (let j = Math.max(0, y | 0); j < Math.min(h, (y + rh) | 0); j++)
      for (let i = Math.max(0, x | 0); i < Math.min(w, (x + rw) | 0); i++) raw.set([r, g, b], j * (w * 3 + 1) + 1 + i * 3)
  }
  paint(rect)
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w)
  head.writeUInt32BE(h, 4)
  head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function hue(deg, s, l) {
  const f = (n) => {
    const k = (n + deg / 30) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

function page(n, w, h, tint) {
  return png(w, h, (rect) => {
    const cover = n === 1
    rect(0, 0, w, h, cover ? hue(tint, 0.5, 0.35) : [250, 247, 240])
    const m = w * 0.05
    const rows = cover ? 1 : 3
    for (let r = 0; r < rows; r++) {
      const split = cover ? 1 : 0.35 + ((n * 7 + r * 5) % 4) / 10
      const ph = (h - m * (rows + 1)) / rows
      const y = m + r * (ph + m)
      const parts = split === 1 ? [[m, w - 2 * m]] : [[m, (w - 3 * m) * split], [2 * m + (w - 3 * m) * split, (w - 3 * m) * (1 - split)]]
      parts.forEach(([x, pw], i) => {
        const c = tint + n * 11 + r * 25 + i * 40
        rect(x, y, pw, ph, [40, 32, 30])
        rect(x + 4, y + 4, pw - 8, ph - 8, hue(c % 360, 0.45, 0.72))
        rect(x + 4, y + ph * 0.65, pw - 8, ph * 0.35 - 4, hue((c + 30) % 360, 0.4, 0.48))
        rect(x + pw * 0.6, y + ph * 0.15, pw * 0.2, pw * 0.2, hue(45, 0.8, 0.8))
      })
    }
    const text = String(n)
    const u = Math.round(w / 45)
    const x0 = w / 2 - ((text.length * 4 - 1) * u) / 2
    const y0 = h / 2 - 2.5 * u
    rect(x0 - 2 * u, y0 - 2 * u, (text.length * 4 + 3) * u, 9 * u, [255, 253, 246])
    ;[...text].forEach((d, k) =>
      [...GLYPHS[d]].forEach((row, j) => {
        for (let b = 0; b < 3; b++) if (Number(row) & (4 >> b)) rect(x0 + (k * 4 + b) * u, y0 + j * u, u, u, [40, 32, 30])
      }),
    )
  })
}

async function cbz(name, pages, extra = []) {
  const zip = new ZipWriter(new Uint8ArrayWriter())
  for (const [path, data] of [...pages, ...extra]) await zip.add(path, new Uint8ArrayReader(new Uint8Array(data)))
  writeFileSync(`samples/${name}.cbz`, await zip.close())
  console.log(`samples/${name}.cbz`)
}

/** CRC-checked RAR header block: RAR4 uses the low 16 bits, RAR5 all 32. */
function rar4(pages, { encrypted = false } = {}) {
  const block = (type, flags, rest, data = Buffer.alloc(0)) => {
    const h = Buffer.alloc(7 + rest.length)
    h[2] = type
    h.writeUInt16LE(flags, 3)
    h.writeUInt16LE(h.length, 5)
    rest.copy(h, 7)
    h.writeUInt16LE(crc32(h.subarray(2)) & 0xffff)
    return Buffer.concat([h, data])
  }
  const files = pages.map(([path, data]) => {
    const name = Buffer.from(path)
    const f = Buffer.alloc(25)
    f.writeUInt32LE(data.length, 0)
    f.writeUInt32LE(data.length, 4)
    f[8] = 3 // made on Unix
    f.writeUInt32LE(crc32(data), 9)
    f.writeUInt32LE(0x5a000000, 13)
    f[17] = 20
    f[18] = 0x30 // stored
    f.writeUInt16LE(name.length, 19)
    f.writeUInt32LE(0o100644, 21)
    return block(0x74, 0x8000 | (encrypted ? 4 : 0), Buffer.concat([f, name]), data)
  })
  return Buffer.concat([Buffer.from('Rar!\x1a\x07\x00', 'latin1'), block(0x73, 0, Buffer.alloc(6)), ...files, block(0x7b, 0x4000, Buffer.alloc(0))])
}

function rar5(pages) {
  const vint = (n) => {
    const out = []
    do {
      out.push((n & 0x7f) | (n > 0x7f ? 0x80 : 0))
      n >>>= 7
    } while (n)
    return Buffer.from(out)
  }
  const block = (body, data = Buffer.alloc(0)) => {
    const sized = Buffer.concat([vint(body.length), body])
    const crc = Buffer.alloc(4)
    crc.writeUInt32LE(crc32(sized))
    return Buffer.concat([crc, sized, data])
  }
  const files = pages.map(([path, data]) => {
    const name = Buffer.from(path)
    const crc = Buffer.alloc(4)
    crc.writeUInt32LE(crc32(data))
    // type 2 = file, flag 2 = data follows, file flag 4 = has CRC, compression 0 = stored, OS 1 = Unix
    const head = [2, 2, data.length, 4, data.length, 0o100644].map(vint)
    return block(Buffer.concat([...head, crc, vint(0), vint(1), vint(name.length), name]), data)
  })
  return Buffer.concat([Buffer.from('Rar!\x1a\x07\x01\x00', 'latin1'), block(Buffer.from([1, 0, 0])), ...files, block(Buffer.from([5, 0, 0]))])
}

function save(name, data) {
  writeFileSync(`samples/${name}`, data)
  console.log(`samples/${name}`)
}

const make = (count, tint, size = () => [800, 1200]) =>
  Array.from({ length: count }, (_, i) => [`page${i + 1}.png`, page(i + 1, ...size(i + 1), tint)])

mkdirSync('samples', { recursive: true })
await cbz('The_Lantern_Keeper_01', make(12, 20), [
  ['__MACOSX/._page1.png', Buffer.from('junk')],
  ['ComicInfo.xml', Buffer.from('<ComicInfo/>')],
])
await cbz('Wide Skies', make(11, 190, (n) => (n === 4 || n === 9 ? [1600, 1200] : [800, 1200])))
await cbz('The Long Road Home - The Complete Collected Edition', make(200, 100, () => [400, 600]))
await cbz('Tall Tower Webtoon', make(8, 280, () => [700, 2600]))
const broken = make(5, 330)
broken[2][1] = Buffer.from('not a picture')
await cbz('One Bad Page', broken)
await cbz('No Pictures', [['readme.txt', Buffer.from('hello')]])
writeFileSync('samples/Damaged.cbz', Buffer.from('PK\x03\x04 this is not really a zip file'))

// Out of order on purpose, with a file that is not a page.
const shuffled = (pages) => [['info.txt', Buffer.from('hi')], ...pages.slice(4), ...pages.slice(0, 4)]
save('Harbor Lights (RAR4).cbr', rar4(shuffled(make(14, 240))))
save('Harbor Lights (RAR5).cbr', rar5(shuffled(make(14, 60).map(([p, d]) => [`Été/${p}`, d]))))
save('Locked.cbr', rar4(make(2, 0), { encrypted: true }))
save('Cut Short.cbr', rar5(make(6, 150)).subarray(0, 4500))
save('Really a ZIP.cbr', readFileSync('samples/Wide Skies.cbz'))

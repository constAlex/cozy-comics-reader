import type { Comic } from './types'

// Files and covers live apart from the comic records, so listing the shelf stays fast.
type Store = 'comics' | 'covers' | 'files'

let opening: Promise<IDBDatabase> | undefined

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('cozy-comics', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('comics', { keyPath: 'id' })
      req.result.createObjectStore('covers')
      req.result.createObjectStore('files')
    }
    req.onsuccess = () => {
      const db = req.result
      db.onclose = () => (opening = undefined)
      db.onversionchange = () => {
        db.close()
        opening = undefined
      }
      resolve(db)
    }
    req.onerror = () => {
      opening = undefined
      reject(req.error)
    }
  })
  return opening
}

async function run<T>(
  stores: Store[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode)
    const req = work(tx)
    tx.oncomplete = () => resolve(req ? req.result : (undefined as T))
    tx.onabort = () => reject(tx.error ?? new Error('Storage was interrupted'))
  })
}

export const listComics = () => run<Comic[]>(['comics'], 'readonly', (tx) => tx.objectStore('comics').getAll())

export const getComic = (id: string) =>
  run<Comic | undefined>(['comics'], 'readonly', (tx) => tx.objectStore('comics').get(id))

export const getCover = (id: string) =>
  run<Blob | undefined>(['covers'], 'readonly', (tx) => tx.objectStore('covers').get(id))

export const getFile = (id: string) =>
  run<Blob | undefined>(['files'], 'readonly', (tx) => tx.objectStore('files').get(id))

/** All or nothing: a failed save leaves no half-added comic behind. */
export const addComic = (comic: Comic, file: Blob, cover: Blob | null) =>
  run<void>(['comics', 'covers', 'files'], 'readwrite', (tx) => {
    tx.objectStore('files').put(file, comic.id)
    if (cover) tx.objectStore('covers').put(cover, comic.id)
    tx.objectStore('comics').put(comic)
  })

/** Merges into the stored record; does nothing if the comic was removed meanwhile. */
export const updateComic = (id: string, patch: Partial<Comic>) =>
  run<void>(['comics'], 'readwrite', (tx) => {
    const store = tx.objectStore('comics')
    const req = store.get(id)
    req.onsuccess = () => {
      if (req.result) store.put({ ...req.result, ...patch })
    }
  })

export const removeComic = (id: string) =>
  run<void>(['comics', 'covers', 'files'], 'readwrite', (tx) => {
    for (const s of ['comics', 'covers', 'files']) tx.objectStore(s).delete(id)
  })

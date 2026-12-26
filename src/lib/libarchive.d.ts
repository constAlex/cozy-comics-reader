// The package only types its high-level wrapper, which hides errors. We use the engine beneath it.
declare module 'libarchive.js/src/webworker/wasm-module.js' {
  /** Pointers are plain numbers and turn negative above 2 GB. */
  export interface WasmModule {
    HEAPU8: Uint8Array
    printErr: (...text: unknown[]) => void
    runCode: {
      openArchive(ptr: number, size: number, password: string | null, locale: string): number
      getNextEntry(archive: number): number
      getFileData(archive: number, size: number): number
      skipEntry(archive: number): number
      closeArchive(archive: number): void
      getEntrySize(entry: number): number
      getEntryName(entry: number): string
      getEntryType(entry: number): number
      getError(archive: number): string
      entryIsEncrypted(entry: number): number
      hasEncryptedEntries(archive: number): number
      malloc(size: number): number
      free(ptr: number): void
    }
  }
  export function getWasmModule(ready: (module: WasmModule) => void): void
}

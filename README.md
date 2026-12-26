# Comics Reader

A cozy reader for `.cbz` and `.cbr` comics that runs in your browser. Your comics stay on your Mac.

## Open it

Get a copy first:

```bash
git clone https://github.com/constAlex/cozy-comics-reader.git
```

Double-click **Comics Reader.command**. It needs [Node.js](https://nodejs.org) and builds the app the first time.
Your browser opens `http://localhost:4817`. Drop `.cbz` or `.cbr` files on the page to add them.

To keep it in the Dock, open that address in Safari and choose **File → Add to Dock**, or use **Install** in Chrome's
address bar. After the first visit it also opens without the launcher running.

## Your library

- Added comics are copied into the browser. The original files are never changed.
- The library belongs to one browser and to the address `localhost:4817`. It does not sync, and clearing that
  browser's site data removes it. Safari may clear it after a week without use unless the app is in the Dock.
- A `.cbr` is repacked once when you add it, without changing the pictures, so reading is as fast as with `.cbz`.
- Password-protected and multi-part archives do not work.

## Find free comics

**Find free comics** on the shelf lists comics from the [Internet Archive](https://archive.org) that are free to use. You
download them there and add them to your shelf; the app downloads and hosts nothing itself.

Being on the Archive does not make a comic free, and "public domain" labels there are often wrong. So a label alone is
not enough. The list only has:

- items marked public domain that are also old enough to be so in the US (published more than 95 years ago); some scans may be
  later editions, whose newer covers or artwork can still be protected
- the Archive's collection of 1940s and 50s comics from Ace, widely treated as public domain but not checked issue by issue
- Pepper&Carrot by David Revoy, shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Copyright differs between countries, so check before sharing a comic. If something on the list should not be there,
please open an issue.

The app connects to archive.org only after you press **Show free comics**. Search words are never sent. The rules are in
[src/lib/freeComics.ts](src/lib/freeComics.ts).

## Shortcuts

| Key | Action |
| --- | --- |
| ← → | Turn the page |
| Space, Shift+Space | Read on, go back |
| ↑ ↓ | Move within a tall page |
| Home, End | First or last page |
| + − 0 | Zoom in, out, reset |
| D | Two-page spread |
| S | Vertical scroll |
| R | Right to left |
| T | Pages |
| F | Full screen |
| ? | Shortcut help |
| Esc | Back to shelf |

## Development

```bash
npm run dev      # live-reloading version on port 5173, with its own separate library
npm test         # unit tests
npm run check    # type checks
npm run samples  # writes sample comics to samples/
```

## Built with

[Svelte](https://svelte.dev), [zip.js](https://github.com/gildas-lormeau/zip.js) and
[libarchive.js](https://github.com/nika-begiashvili/libarchivejs), which reads RAR files with
[libarchive](https://www.libarchive.org). Each keeps its own open-source license.

## License

Free to use, change and share under the [MIT License](LICENSE).

No comics are included. The sample comics are simple shapes drawn by a script in this project. Please read only comics
you have the right to use.

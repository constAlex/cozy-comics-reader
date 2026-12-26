# Comics Reader

A cozy reader for `.cbz` comics that runs in your browser. Everything stays on your Mac.

## Open it

Get a copy first:

```bash
git clone https://github.com/constAlex/cozy-comics-reader.git
```

Double-click **Comics Reader.command**. It needs [Node.js](https://nodejs.org) and builds the app the first time.
Your browser opens `http://localhost:4817`. Drop `.cbz` files on the page to add them.

To keep it in the Dock, open that address in Safari and choose **File → Add to Dock**, or use **Install** in Chrome's
address bar. After the first visit it also opens without the launcher running.

## Your library

- Added comics are copied into the browser. The original files are never changed.
- The library belongs to one browser and to the address `localhost:4817`. It does not sync, and clearing that
  browser's site data removes it. Safari may clear it after a week without use unless the app is in the Dock.
- Only `.cbz` works, not `.cbr`.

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

## License

Free to use, change and share under the [MIT License](LICENSE).

No comics are included. The sample comics are simple shapes drawn by a script in this project. Please read only comics
you have the right to use.

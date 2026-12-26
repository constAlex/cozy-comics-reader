# Comics Reader

A cozy reader for `.cbz` and `.cbr` comics, on your Mac, iPad or in any browser. Your comics stay on your device.

**[Open Comics Reader](https://constalex.github.io/cozy-comics-reader/)**, with nothing to install, or set it up on your
[iPad](#use-it-on-an-ipad) or [Mac](#install-the-mac-app).

## Use it on an iPad

1. Open <https://constalex.github.io/cozy-comics-reader/> in Safari.
2. Tap **Share**, then **Add to Home Screen**. Do this before adding comics: Safari and the Home Screen icon keep
   separate libraries.
3. Open **Comics** from the Home Screen while you are online. After that it also works offline.
4. Tap **Add comics** and choose `.cbz` or `.cbr` files from the Files app.

Swipe or tap the edges to turn pages, tap the middle to show or hide the controls, and pinch to zoom. Very large `.cbr`
files may need more memory than an iPad has; convert those to `.cbz` first. Deleting the icon deletes its library.

## Install the Mac app

There is no ready-made download. You build the app on your own Mac, which takes a few commands in Terminal.

**You need** macOS 14 or later, [Node.js](https://nodejs.org), and Apple's Command Line Tools. If you don't have the tools,
install them with:

```bash
xcode-select --install
```

**1. Get the code**

```bash
git clone https://github.com/constAlex/cozy-comics-reader.git
cd cozy-comics-reader
```

**2. Build the app**

```bash
npm install
npm run app
```

**3. Move it to Applications**

```bash
open release
```

Drag **Comics Reader** from that folder to your Applications folder, then open it like any other app. It works offline, with
no server or browser, and you can delete the code folder if you like.

**To open a comic**, drop it on the window, or right-click it in Finder and choose **Open With → Comics Reader**. To open
comics with a double-click, select one in Finder, press Cmd+I, choose Comics Reader under **Open with** and click
**Change All**. Do this once for `.cbz` and once for `.cbr`.

**To update**, quit the app, run `git pull` in the code folder, repeat steps 2 and 3, and choose **Replace**. Your library is
kept.

## Or run it yourself in the browser

This gives you the same reader without relying on the website. Get the code as in step 1. You need Node.js, but not Apple's tools.

Double-click **Comics Reader.command**. It builds the reader the first time.
Your browser opens `http://localhost:4817`. Drop `.cbz` or `.cbr` files on the page to add them.

To keep it in the Dock, open that address in Safari and choose **File → Add to Dock**, or use **Install** in Chrome's
address bar. After the first visit it also opens without the launcher running.

## Your library

- Added comics are copied into the app or browser. The original files are never changed.
- The Mac app, the iPad and each browser have their own separate library. They do not sync.
- In a browser, the library belongs to the address you opened, and clearing that browser's site data removes it.
  Safari may clear it after a week without use unless the app is in the Dock or on the Home Screen.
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
npm run app      # builds the Mac app into release/
npm run samples  # writes sample comics to samples/
```

## Built with

[Svelte](https://svelte.dev), [zip.js](https://github.com/gildas-lormeau/zip.js) and
[libarchive.js](https://github.com/nika-begiashvili/libarchivejs), which reads RAR files with
[libarchive](https://www.libarchive.org). Each keeps its own open-source license, listed in
[licenses.txt](public/licenses.txt).

## License

Free to use, change and share under the [MIT License](LICENSE).

No comics are included. The sample comics are simple shapes drawn by a script in this project. Please read only comics
you have the right to use.

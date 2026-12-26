// The Mac app: one window showing the built reader with the system's own web engine.
// Pages come from inside the app bundle, so there is no server and no browser involved.
import AppKit
import UniformTypeIdentifiers
import WebKit

let scheme = "comics-reader"
let home = URL(string: "\(scheme)://app/")!
let comicExtensions = ["cbz", "cbr"]

/// Serves the built web files, plus comics the user opened from Finder.
final class AppFiles: NSObject, WKURLSchemeHandler {
  private let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
  private let types = [
    "html": "text/html; charset=utf-8", "js": "text/javascript", "css": "text/css", "wasm": "application/wasm",
    "svg": "image/svg+xml", "png": "image/png", "webmanifest": "application/manifest+json",
  ]
  private var opened: [String: URL] = [:]
  private var active = Set<ObjectIdentifier>()

  /// Gives the page an address for one file, without revealing its path.
  func share(_ file: URL) -> [String: String] {
    let id = UUID().uuidString
    opened[id] = file
    return ["url": "/opened/\(id)", "name": file.lastPathComponent]
  }

  func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
    let url = task.request.url!
    let file: URL
    if url.path.hasPrefix("/opened/") {
      guard let shared = opened.removeValue(forKey: url.lastPathComponent) else { return fail(task) }
      file = shared
    } else {
      file = root.appendingPathComponent(url.path == "/" ? "index.html" : url.path).standardizedFileURL
      guard file.path.hasPrefix(root.path + "/") else { return fail(task) }
    }

    guard let handle = try? FileHandle(forReadingFrom: file), let size = try? handle.seekToEnd() else { return fail(task) }
    try? handle.seek(toOffset: 0)
    let headers = [
      "Content-Type": types[file.pathExtension] ?? "application/octet-stream",
      "Content-Length": String(size),
    ]
    let id = ObjectIdentifier(task)
    active.insert(id)
    task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)

    // Read in pieces off the main thread, so a huge comic neither fills memory nor freezes the window.
    DispatchQueue.global(qos: .userInitiated).async {
      var going = true
      while going {
        autoreleasepool {
          let piece = Result { try handle.read(upToCount: 4 << 20) ?? Data() }
          DispatchQueue.main.sync {
            going = self.active.contains(id) // a stopped task must not be touched again
            guard going else { return }
            switch piece {
            case .success(let data) where !data.isEmpty:
              task.didReceive(data)
            case .success:
              going = false
              self.active.remove(id)
              task.didFinish()
            case .failure(let error):
              going = false
              self.active.remove(id)
              task.didFailWithError(error)
            }
          }
        }
      }
      try? handle.close()
    }
  }

  func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
    active.remove(ObjectIdentifier(task))
  }

  private func fail(_ task: WKURLSchemeTask) {
    task.didFailWithError(URLError(.fileDoesNotExist))
  }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
  private let files = AppFiles()
  private var window: NSWindow!
  private var web: WKWebView!
  private var waiting: [URL] = []
  private var watchers: [NSKeyValueObservation] = []

  func applicationWillFinishLaunching(_ notification: Notification) {
    let config = WKWebViewConfiguration()
    config.setURLSchemeHandler(files, forURLScheme: scheme)
    config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "app")

    web = WKWebView(frame: .zero, configuration: config)
    web.uiDelegate = self
    web.navigationDelegate = self

    window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1180, height: 820),
      styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    window.delegate = self
    window.isReleasedWhenClosed = false
    window.tabbingMode = .disallowed
    window.titlebarAppearsTransparent = true
    window.collectionBehavior = .fullScreenPrimary
    window.contentMinSize = NSSize(width: 420, height: 480)
    window.contentView = web
    window.center()
    window.setFrameAutosaveName("Main")

    // The title bar takes the reader's theme color, with text that stays readable on it.
    watchers = [
      web.observe(\.title) { [weak self] web, _ in
        self?.window.title = web.title.flatMap { $0.isEmpty ? nil : $0 } ?? "Comics Reader"
      },
      web.observe(\.themeColor) { [weak self] web, _ in
        guard let color = web.themeColor?.usingColorSpace(.sRGB) else { return }
        let light = 0.3 * color.redComponent + 0.59 * color.greenComponent + 0.11 * color.blueComponent
        self?.window.backgroundColor = color
        self?.window.appearance = NSAppearance(named: light > 0.5 ? .aqua : .darkAqua)
      },
      // The page itself keeps following the system's light or dark setting, not the title bar's.
      NSApp.observe(\.effectiveAppearance, options: .initial) { [weak self] app, _ in
        self?.web.appearance = app.effectiveAppearance
      },
    ]

    NSApp.mainMenu = menu()
    web.load(URLRequest(url: home))
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    window.makeKeyAndOrderFront(nil)
    window.makeFirstResponder(web)
    NSApp.activate()
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

  /// Lets the reader store the current page before the app goes away.
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    web.evaluateJavaScript("dispatchEvent(new Event('pagehide'))")
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { sender.reply(toApplicationShouldTerminate: true) }
    return .terminateLater
  }

  // MARK: Comics opened from Finder, the Dock or the File menu

  func application(_ application: NSApplication, open urls: [URL]) {
    waiting += urls.filter(\.isFileURL)
    // If the page is still loading, it asks for these itself once it is ready.
    web.evaluateJavaScript("dispatchEvent(new Event('openedfiles'))")
    window.makeKeyAndOrderFront(nil)
  }

  func userContentController(
    _ controller: WKUserContentController, didReceive message: WKScriptMessage,
    replyHandler: @escaping (Any?, String?) -> Void
  ) {
    switch message.body as? String {
    case "takeFiles":
      replyHandler(waiting.map(files.share), nil)
      waiting = []
    case "toggleFullScreen":
      window.toggleFullScreen(nil)
      replyHandler(nil, nil)
    default:
      replyHandler(nil, "Unknown message")
    }
  }

  // The page needs to know, so that Esc leaves full screen before it leaves the comic.
  func windowDidEnterFullScreen(_ notification: Notification) { tellFullScreen(true) }
  func windowDidExitFullScreen(_ notification: Notification) { tellFullScreen(false) }

  private func tellFullScreen(_ on: Bool) {
    web.evaluateJavaScript("document.documentElement.toggleAttribute('data-full-screen', \(on))")
  }

  @objc private func addComics() {
    let panel = comicPanel(multiple: true)
    panel.beginSheetModal(for: window) { [weak self] answer in
      if answer == .OK { self?.application(NSApp, open: panel.urls) }
    }
  }

  private func comicPanel(multiple: Bool) -> NSOpenPanel {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = multiple
    panel.allowedContentTypes = comicExtensions.compactMap { UTType(filenameExtension: $0) }
    panel.prompt = "Add"
    return panel
  }

  // MARK: Web view

  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo,
    completionHandler: @escaping ([URL]?) -> Void
  ) {
    let panel = comicPanel(multiple: parameters.allowsMultipleSelection)
    panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
  }

  /// Links out of the app open in the default browser, and the license list in a text editor.
  func webView(
    _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction,
    windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    openOutside(action.request.url)
    return nil
  }

  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
  ) {
    if action.targetFrame == nil || action.request.url?.scheme == scheme { return decisionHandler(.allow) }
    openOutside(action.request.url)
    decisionHandler(.cancel)
  }

  private func openOutside(_ url: URL?) {
    guard let url else { return }
    if url.scheme == "https" {
      NSWorkspace.shared.open(url)
    } else if url.path == "/licenses.txt", let file = Bundle.main.url(forResource: "licenses", withExtension: "txt", subdirectory: "web") {
      NSWorkspace.shared.open(file)
    }
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    webView.reload()
  }

  // MARK: Menu bar

  private func menu() -> NSMenu {
    func item(_ title: String, _ action: Selector?, _ key: String = "", _ flags: NSEvent.ModifierFlags = .command) -> NSMenuItem {
      let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
      item.keyEquivalentModifierMask = flags
      return item
    }
    func submenu(_ title: String, _ items: [NSMenuItem]) -> NSMenuItem {
      let holder = NSMenuItem()
      holder.submenu = NSMenu(title: title)
      items.forEach(holder.submenu!.addItem)
      return holder
    }
    let add = item("Add Comics…", #selector(addComics), "o")
    add.target = self
    let windows = submenu("Window", [
      item("Minimize", #selector(NSWindow.performMiniaturize), "m"),
      item("Zoom", #selector(NSWindow.performZoom)),
    ])
    NSApp.windowsMenu = windows.submenu

    let bar = NSMenu()
    bar.items = [
      submenu("Comics Reader", [
        item("About Comics Reader", #selector(NSApplication.orderFrontStandardAboutPanel(_:))),
        .separator(),
        item("Hide Comics Reader", #selector(NSApplication.hide), "h"),
        item("Hide Others", #selector(NSApplication.hideOtherApplications), "h", [.command, .option]),
        item("Show All", #selector(NSApplication.unhideAllApplications)),
        .separator(),
        item("Quit Comics Reader", #selector(NSApplication.terminate), "q"),
      ]),
      submenu("File", [add, .separator(), item("Close", #selector(NSWindow.performClose), "w")]),
      submenu("Edit", [
        item("Undo", Selector(("undo:")), "z"),
        item("Redo", Selector(("redo:")), "z", [.command, .shift]),
        .separator(),
        item("Cut", #selector(NSText.cut), "x"),
        item("Copy", #selector(NSText.copy(_:)), "c"),
        item("Paste", #selector(NSText.paste), "v"),
        item("Select All", #selector(NSText.selectAll), "a"),
      ]),
      submenu("View", [item("Enter Full Screen", #selector(NSWindow.toggleFullScreen), "f", [.command, .control])]),
      windows,
    ]
    return bar
  }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()

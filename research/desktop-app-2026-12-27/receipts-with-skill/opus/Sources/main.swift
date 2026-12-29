import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var library: Library!
    private var main: MainWindow!
    private var waiting: [URL] = []

    func applicationWillFinishLaunching(_ n: Notification) {
        NSApp.mainMenu = menu()
        // RECEIPTS_DATA points a test run at its own folder; its deleted files then stay in that folder too.
        let test = ProcessInfo.processInfo.environment["RECEIPTS_DATA"].map { URL(fileURLWithPath: $0) }
        let folder = test ?? .applicationSupportDirectory.appendingPathComponent("com.example.receipts2-opus")
        do {
            library = try Library(folder: folder) { file in
                guard let test else { return try FileManager.default.trashItem(at: file, resultingItemURL: nil) }
                let bin = test.appendingPathComponent("Trash")
                try FileManager.default.createDirectory(at: bin, withIntermediateDirectories: true)
                try FileManager.default.moveItem(at: file, to: bin.appendingPathComponent(UUID().uuidString + " " + file.lastPathComponent))
            }
        } catch {
            let a = NSAlert(error: error)
            a.messageText = "Receipts can’t open its folder"
            a.informativeText = "\(folder.path)\n\(error.localizedDescription)"
            a.runModal()
            exit(1)
        }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        if library.state == .damaged { askAboutDamage() }
        main = MainWindow(library: library)
        main.showWindow(nil)
        main.window!.makeFirstResponder(main.window!.initialFirstResponder)
        NSApp.activate()
        if !waiting.isEmpty { main.take(files: waiting) }
    }

    private func askAboutDamage() {
        let a = NSAlert()
        a.alertStyle = .critical
        a.messageText = "The list of receipts can’t be read"
        a.informativeText = """
            Your PDFs and photos are still there, and nothing has been changed.

            Rebuild uses the copy of the list made at the last good start, and adds any stored file that is not in it. \
            Shops, amounts and dates typed since then have to be typed again. The damaged list is kept beside the new one.
            """
        a.addButton(withTitle: "Rebuild List")
        a.addButton(withTitle: "Quit")
        a.addButton(withTitle: "Show in Finder and Quit")
        switch a.runModal() {
        case .alertFirstButtonReturn:
            do { try library.rebuild() } catch {
                NSAlert(error: error).runModal()
                exit(1)
            }
        case .alertThirdButtonReturn:
            NSWorkspace.shared.activateFileViewerSelecting([library.folder.appendingPathComponent("library.json")])
            exit(0)
        default: exit(0)
        }
    }

    /// Files dropped on the Dock icon or opened with the app. They can come before the window is there.
    func application(_ application: NSApplication, open urls: [URL]) {
        if let main { main.take(files: urls) } else { waiting += urls }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard main != nil else { return .terminateNow }
        if main.isImporting {
            main.whenImported = { [self] in sender.reply(toApplicationShouldTerminate: wrapUp()) }
            return .terminateLater
        }
        return wrapUp() ? .terminateNow : .terminateCancel
    }

    private func wrapUp() -> Bool {
        main.commitEditing()
        main.saveLayout()
        library.emptyDeleted()
        guard library.unsaved else { return true }
        let a = NSAlert()
        a.alertStyle = .critical
        a.messageText = "Your last changes could not be saved"
        a.informativeText = "Is the disk full? If you quit now, they are lost."
        a.addButton(withTitle: "Don’t Quit")
        a.addButton(withTitle: "Quit Anyway")
        return a.runModal() == .alertSecondButtonReturn
    }

    private func menu() -> NSMenu {
        let bar = NSMenu()
        func add(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
            let m = NSMenu(title: title)
            items.forEach(m.addItem)
            let holder = NSMenuItem()
            holder.submenu = m
            bar.addItem(holder)
            return m
        }
        func item(_ title: String, _ action: Selector, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.keyEquivalentModifierMask = mods
            return i
        }
        let line = NSMenuItem.separator
        let name = "Receipts opus"
        _ = add(name, [
            item("About \(name)", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), line(),
            item("Hide \(name)", #selector(NSApplication.hide), "h"),
            item("Hide Others", #selector(NSApplication.hideOtherApplications), "h", [.command, .option]),
            item("Show All", #selector(NSApplication.unhideAllApplications)), line(),
            item("Quit \(name)", #selector(NSApplication.terminate), "q")])
        _ = add("File", [
            item("Add Receipts…", #selector(MainWindow.addReceipts), "o"), line(),
            item("Open", #selector(MainWindow.openReceipts), "\u{F701}"),
            item("Show in Finder", #selector(MainWindow.showInFinder), "r", [.command, .shift]),
            item("Edit Details", #selector(MainWindow.editDetails), "e"),
            item("Delete", #selector(MainWindow.deleteReceipts), "\u{8}"), line(),
            item("Close", #selector(NSWindow.performClose), "w")])
        _ = add("Edit", [
            item("Undo", Selector(("undo:")), "z"), item("Redo", Selector(("redo:")), "z", [.command, .shift]), line(),
            item("Cut", #selector(NSText.cut), "x"), item("Copy", #selector(NSText.copy(_:)), "c"),
            item("Paste", #selector(NSText.paste), "v"), item("Select All", #selector(NSText.selectAll), "a"), line(),
            item("Find", #selector(MainWindow.find), "f")])
        let equals = item("Zoom In", #selector(MainWindow.zoomIn), "=") // the same key without Shift
        equals.isHidden = true
        equals.allowsKeyEquivalentWhenHidden = true
        _ = add("View", [
            item("Zoom In", #selector(MainWindow.zoomIn), "+"), equals, item("Zoom Out", #selector(MainWindow.zoomOut), "-"),
            item("Actual Size", #selector(MainWindow.zoomActual), "0"), item("Fit Width", #selector(MainWindow.zoomFit), "9"), line(),
            item("Enter Full Screen", #selector(NSWindow.toggleFullScreen), "f", [.command, .control])])
        NSApp.windowsMenu = add("Window", [
            item("Minimize", #selector(NSWindow.performMiniaturize), "m"), item("Zoom", #selector(NSWindow.performZoom))])
        return bar
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()

// Checks for the model, then drives the real window with key and mouse events. Run with ./test.sh
import AppKit
import PDFKit
import ImageIO

var failures = 0
setvbuf(stdout, nil, _IONBF, 0)
func check(_ ok: Bool, _ what: String) { print(ok ? "ok   " : "FAIL ", what); if !ok { failures += 1 } }
let phase = CommandLine.arguments[1]
let work = URL(fileURLWithPath: CommandLine.arguments[2])
let fm = FileManager.default
let lib = work.appendingPathComponent("library"), fx = work.appendingPathComponent("fixtures")
try fm.createDirectory(at: fx, withIntermediateDirectories: true)

// MARK: fixtures
func pdf(_ name: String, _ pages: Int) -> URL {
    let url = fx.appendingPathComponent(name)
    var box = CGRect(x: 0, y: 0, width: 300, height: 500)
    let c = CGContext(url as CFURL, mediaBox: &box, nil)!
    for p in 1...pages {
        c.beginPDFPage(nil)
        NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
        NSAttributedString(string: "\(name) page \(p)", attributes: [.font: NSFont.systemFont(ofSize: 20)]).draw(at: NSPoint(x: 20, y: 440))
        c.endPDFPage()
    }
    c.closePDF()
    return url
}
func photo(_ name: String) -> URL {
    let url = fx.appendingPathComponent(name)
    let c = CGContext(data: nil, width: 4000, height: 3000, bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    c.setFillColor(CGColor(red: 0.95, green: 0.93, blue: 0.85, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: 4000, height: 3000))
    c.setFillColor(CGColor(red: 0.8, green: 0.2, blue: 0.2, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: 600, height: 3000))
    let d = CGImageDestinationCreateWithURL(url as CFURL, "public.jpeg" as CFString, 1, nil)!
    CGImageDestinationAddImage(d, c.makeImage()!, [kCGImagePropertyOrientation: 6] as CFDictionary)
    CGImageDestinationFinalize(d)
    return url
}

func modelChecks() throws {
    let amounts: [(String, String, String?)] = [
        ("12.50", ".", "12.5"), ("12,50", ".", "12.5"), ("1.234,56", ".", "1234.56"), ("1,234.56", ",", "1234.56"),
        ("€ 12,50", ",", "12.5"), ("$1,234", ".", "1234"), ("1,234", ",", "1.234"), ("1.234", ",", "1234"), ("CHF 1'200", ".", "1200"),
        ("1 234,50 €", ",", "1234.5"), ("-3", ".", "-3"), ("12,-", ",", "12"), (".50", ".", "0.5"), ("0,125", ".", "0.125"),
        ("12 34", ".", nil), ("abc", ".", nil), ("", ".", nil), ("1.2.3", ".", nil), ("12 + 3", ".", nil), ("1,23,456", ".", nil)]
    for (text, sep, want) in amounts {
        let got = parseAmount(text, decimalSeparator: sep)
        check(got == want.flatMap { Decimal(string: $0, locale: Locale(identifier: "en_US_POSIX")) }, "amount \"\(text)\" (\(sep)) -> \(got.map { "\($0)" } ?? "nil")")
    }
    let r = Receipt(shop: "Café Müller", amount: "1.234,50 €", date: "2026-03-07", originalName: "IMG_1.jpg", file: "a", hash: "h")
    for q in ["muller 1234,50", "1234.50 cafe", "march müller", "07.03.2026 1.234", "IMG_1", "2026-03"] { check(matches(r, q), "search finds \(q)") }
    check(!matches(r, "müller 99"), "search needs every word")

    let dir = work.appendingPathComponent("model")
    let store = try Store(dir: dir)
    let a = pdf("a.pdf", 2)
    let first = try store.add(a, today: "2026-01-01")
    check(try store.add(a, today: "2026-01-02").duplicate && store.live.count == 1, "same file twice is one receipt")
    let text = fx.appendingPathComponent("notes.txt"); try "hello".write(to: text, atomically: true, encoding: .utf8)
    let broken = fx.appendingPathComponent("broken.pdf"); try "%PDF-1.4 junk".write(to: broken, atomically: true, encoding: .utf8)
    for bad in [text, broken, fx] { check((try? store.add(bad, today: "2026-01-01")) == nil, "rejects \(bad.lastPathComponent)") }
    try store.setDeleted([first.receipt.id], true)
    check(store.live.isEmpty && fm.fileExists(atPath: store.url(first.receipt).path), "delete keeps the file for now")
    check(try Store(dir: dir).all.count == 1, "deleted receipt survives a restart")
    check(try Store(dir: dir, now: Date().addingTimeInterval(31 * 86400)).all.isEmpty && !fm.fileExists(atPath: store.url(first.receipt).path), "purged after 30 days")
    try "{ not json".write(to: store.json, atomically: true, encoding: .utf8)
    check((try? Store(dir: dir)) == nil, "damaged list throws")
    check(try String(contentsOf: store.json, encoding: .utf8) == "{ not json", "damaged list is left untouched")
}

// MARK: driving the window
let app = NSApplication.shared
app.setActivationPolicy(.regular)
app.mainMenu = makeMainMenu()
app.finishLaunching()

func pump(_ seconds: Double = 0.15) {
    let end = Date().addingTimeInterval(seconds)
    repeat {
        if let e = app.nextEvent(matching: .any, until: Date().addingTimeInterval(0.01), inMode: .default, dequeue: true) { app.sendEvent(e) }
    } while Date() < end
}
let c = MainController(store: try Store(dir: lib))
let w = c.window!
c.showWindow(nil)
w.orderBack(nil)
pump(1)

func key(_ chars: String, _ code: UInt16 = 0, _ mods: NSEvent.ModifierFlags = []) {
    let e = NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: mods, timestamp: ProcessInfo.processInfo.systemUptime,
                             windowNumber: w.windowNumber, context: nil, characters: chars, charactersIgnoringModifiers: chars,
                             isARepeat: false, keyCode: code)!
    // Delivered to the window itself so the test never has to take focus from whoever is using the Mac.
    // ⌘ keys are resolved as the menu would: matching item, then up the responder chain from the focused view.
    if mods.contains(.command) {
        if !w.performKeyEquivalent(with: e), !menuKey(chars, mods) { w.firstResponder?.keyDown(with: e) }
    } else {
        w.sendEvent(e)
    }
    pump(0.05)
}
func menuKey(_ chars: String, _ mods: NSEvent.ModifierFlags) -> Bool {
    for item in app.mainMenu!.items.flatMap({ $0.submenu!.items })
    where item.keyEquivalent == chars && item.keyEquivalentModifierMask == mods {
        var r: NSResponder? = w.firstResponder
        while let x = r, !x.responds(to: item.action!) { r = x.nextResponder }
        if r == nil, c.responds(to: item.action!) { r = c }
        guard let target = r else { return false }
        if let v = target as? MainController, !v.validateMenuItem(item) { return false }
        return app.sendAction(item.action!, to: target, from: item)
    }
    return false
}
func type(_ s: String) { s.forEach { key(String($0)) } }
func cmd(_ ch: String, _ code: UInt16) { key(ch, code, .command) }
func undoKey() { cmd("z", 6) }
func tab() { key("\t", 48) }
func delKey() { key("\u{7f}", 51) }
func click(_ p: NSPoint, count: Int = 1) {
    func ev(_ t: NSEvent.EventType) -> NSEvent {
        NSEvent.mouseEvent(with: t, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                           windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: count, pressure: 1)!
    }
    app.postEvent(ev(.leftMouseUp), atStart: false)
    app.sendEvent(ev(.leftMouseDown))
    pump(0.15)
}
func center(_ v: NSView) -> NSPoint { v.convert(NSPoint(x: v.bounds.midX, y: v.bounds.midY), to: nil) }
func board(_ urls: [URL]) -> NSPasteboard {
    let b = NSPasteboard(name: .init("receipts-sonnet-test")); b.clearContents(); b.writeObjects(urls as [NSURL]); return b
}
func editing(_ field: NSTextField) -> Bool { field.currentEditor() != nil && w.firstResponder === field.currentEditor() }
func selected() -> [String] { c.table.selectedRowIndexes.map { c.rows[$0].shop } }
func shot(_ name: String) {
    let v = w.contentView!
    let rep = v.bitmapImageRepForCachingDisplay(in: v.bounds)!
    v.cacheDisplay(in: v.bounds, to: rep)
    try! rep.representation(using: .png, properties: [:])!.write(to: work.appendingPathComponent(name))
}

func firstRun() throws {
    // Drops
    c.take(board([photo("big.jpg")])); pump(1.5)
    check(c.rows.count == 1 && editing(c.shop), "drop of a 12 MP photo adds it and puts the cursor in Shop (rows \(c.rows.count), focus \(String(describing: w.firstResponder)), \(c.status.stringValue), shown \(String(describing: c.shownID)), shop hidden \(c.shop.isHiddenOrHasHiddenAncestor))")
    let b = c.preview.document?.page(at: 0)?.bounds(for: .mediaBox).size ?? .zero
    check(b.height > b.width && b.height > 0, "photo preview is upright (orientation applied): \(b)")
    var start = Date()
    type("Alpha Market")
    let perKey = -start.timeIntervalSince(Date()) // negative-safe below
    check(abs(perKey) / 12 < 0.12, "typing with the big photo open: \(Int(abs(perKey) / 12 * 1000)) ms a key, 50 ms of it waiting")
    tab(); check(editing(c.amount), "Tab: Shop to Amount")
    type("12,50"); check(c.amountHint.stringValue == "", "no verdict while typing the amount")
    tab(); check(c.amountHint.stringValue.hasPrefix("Read as"), "after leaving: \(c.amountHint.stringValue)")
    check(c.rows[0].amount == "12,50", "amount kept exactly as typed")
    w.makeFirstResponder(c.table)
    c.take(board([pdf("beta.pdf", 3)])); pump(0.8); type("Beta Books"); tab(); type("$30.00")
    w.makeFirstResponder(c.table)
    c.take(board([pdf("gamma.pdf", 1)])); pump(0.8); type("Gamma Garage"); tab(); type("7")
    w.makeFirstResponder(c.table)
    check(c.preview.document?.pageCount == 1, "PDF preview loads")

    var drop: [NSView] = []
    func claims(_ v: NSView) { if v !== w.contentView && !v.registeredDraggedTypes.isEmpty { drop.append(v) }; v.subviews.forEach(claims) }
    claims(w.contentView!)
    check(drop.isEmpty, "no inner view claims drops: \(drop.map { String(describing: Swift.type(of: $0)) })")
    w.makeFirstResponder(c.shop); pump()
    check((c.shop.currentEditor() as? NSTextView)?.acceptableDragTypes.isEmpty == true, "field editor takes no drops")
    w.makeFirstResponder(c.table)

    // Duplicate and rejection, with a search on
    cmd("f", 3); check(editing(c.search), "Cmd-F focuses search")
    type("gamma")
    check(c.rows.count == 1, "search narrows")
    c.take(board([fx.appendingPathComponent("beta.pdf")])); pump(0.5)
    check(c.search.stringValue == "" && selected() == ["Beta Books"] && c.status.stringValue.contains("Already"), "duplicate hidden by search: search cleared, selected, said: \(c.status.stringValue)")
    let text = fx.appendingPathComponent("notes.txt"); try "x".write(to: text, atomically: true, encoding: .utf8)
    c.take(board([text])); check(c.status.stringValue.contains("notes.txt") && c.rows.count == 3, "rejection named: \(c.status.stringValue)")
    let s = NSPasteboard(name: .init("receipts-sonnet-test")); s.clearContents(); s.setString("hi", forType: .string)
    c.take(s); check(c.status.stringValue.contains("only PDFs"), "non-file drop is refused out loud")
    let data = NSBitmapImageRep(data: NSImage(size: NSSize(width: 20, height: 20), flipped: false) { NSColor.red.setFill(); $0.fill(); return true }.tiffRepresentation!)!.representation(using: .png, properties: [:])!
    s.clearContents(); s.setData(data, forType: .png)
    c.take(s); pump(0.5); check(c.rows.count == 4, "bare picture data is added")
    w.makeFirstResponder(c.table); delKey(); check(c.rows.count == 3, "Delete key deletes")

    // Search two fields
    cmd("f", 3); type("30.00 books"); check(c.rows.map(\.shop) == ["Beta Books"], "two words from two fields")
    key("\u{F701}", 125); check(w.firstResponder === c.table && selected() == ["Beta Books"], "Down arrow from search to list")
    // Select, then hide by search
    cmd("f", 3); cmd("a", 0); type("alpha")
    check(c.table.selectedRowIndexes.isEmpty && c.shownID == nil, "hidden item is not shown as selected")
    w.makeFirstResponder(c.table); delKey()
    check(c.store.live.count == 3, "Delete with only a hidden selection deletes nothing")
    cmd("f", 3); cmd("a", 0); delKey(); check(c.rows.count == 3, "search cleared by keyboard: \(c.rows.count)")

    // Every way of emptying the search shows the full list again
    cmd("f", 3); type("gamma"); check(c.rows.count == 1, "search again")
    (c.search.cell as! NSSearchFieldCell).cancelButtonCell!.performClick(c.search); pump()
    check(c.search.stringValue == "" && c.rows.count == 3, "the × button clears the list filter (\(c.rows.count))")
    cmd("f", 3); type("gamma"); key("\u{1b}", 53)
    check(c.search.stringValue == "" && c.rows.count == 3, "Escape clears the list filter (\(c.rows.count), field \"\(c.search.stringValue)\")")
    w.makeFirstResponder(c.table); cmd("f", 3); type("gamma")
    for _ in 0..<8 where c.search.stringValue != "" { undoKey() }
    check(c.search.stringValue == "" && c.rows.count == 3, "Cmd-Z in search matches the list (\(c.rows.count), field \"\(c.search.stringValue)\")")

    // Undo must never carry one field's text into another
    w.makeFirstResponder(c.table); c.table.selectRowIndexes([0], byExtendingSelection: false); pump()
    let original = c.store.live
    let one = c.shownID!
    w.makeFirstResponder(c.shop); type("Zed"); tab(); type("99")
    func values(_ id: UUID) -> (String, String) { let r = c.store.live.first { $0.id == id }!; return (r.shop, r.amount) }
    var seen: [(String, String)] = []
    for _ in 0..<6 { undoKey(); seen.append(values(one)) }
    let amountWas = original.first { $0.id == one }!.amount
    check(seen.allSatisfy { $0.0 == "Zed" && ["99", "9", "", amountWas].contains($0.1) } && c.store.live.count == 3, "repeated Cmd-Z keeps fields apart: \(seen.last!)")
    w.makeFirstResponder(c.shop); type("Qq")
    w.makeFirstResponder(c.table); c.table.selectRowIndexes([1], byExtendingSelection: false); pump()
    let two = c.shownID!, untouched = values(two)
    w.makeFirstResponder(c.amount); for _ in 0..<6 { undoKey() }
    check(values(two) == untouched && c.store.live.count == 3, "Cmd-Z after switching rows leaves the other receipt alone: \(values(two)) was \(untouched)")
    w.makeFirstResponder(c.table)
    for r in original { try c.store.update(r.id) { $0 = r } }
    c.undo.removeAllActions(); c.reload(select: [])

    // Cmd-Delete in a text field
    w.makeFirstResponder(c.table); c.table.selectRowIndexes([0], byExtendingSelection: false); pump()
    w.makeFirstResponder(c.shop); pump()
    let name = c.shop.stringValue
    cmd("\u{7f}", 51)
    check(c.store.live.count == 3 && c.shop.stringValue.isEmpty, "Cmd-Delete in Shop clears text and deletes no receipt (field now \"\(c.shop.stringValue)\")")
    undoKey(); check(c.shop.stringValue == name && c.store.live.contains { $0.shop == name }, "and Cmd-Z restores the text, saved too: field \(c.shop.stringValue), saved \(c.store.live.map(\.shop))")

    // Delete three one after another, undo three times
    w.makeFirstResponder(c.table); c.table.selectRowIndexes([0], byExtendingSelection: false); pump()
    let before = c.rows
    delKey(); check(c.table.selectedRow == 0 && c.rows.count == 2, "next row selected after delete")
    delKey(); delKey(); check(c.rows.isEmpty, "three deleted")
    undoKey(); undoKey(); undoKey()
    check(c.rows == before, "three undos bring all back with every field (\(c.rows.count))")
    cmd("z", 6); key("z", 6, [.command, .shift]); check(c.store.live.count <= 3, "redo runs")
    for _ in 0..<9 where c.store.live.count < 3 { undoKey() }
    check(c.store.live.count == 3, "undo after redo brings everything back (\(c.store.live.count))")

    // Multi-select delete via Cmd-Delete on the list
    w.makeFirstResponder(c.table); c.table.selectRowIndexes([0, 1], byExtendingSelection: false); pump()
    check(c.placeholder.stringValue == "2 receipts selected", "multi-selection is described")
    cmd("\u{7f}", 51); check(c.rows.count == 1, "Cmd-Delete on the list deletes both")
    undoKey(); check(c.rows.count == 3 && c.table.selectedRowIndexes.count == 2, "one undo restores both, selected")

    // Double click on Delete
    c.table.selectRowIndexes([0], byExtendingSelection: false); pump()
    func find(_ v: NSView) -> NSButton? { if let b = v as? NSButton, b.title == "Delete" { return b }; return v.subviews.lazy.compactMap(find).first }
    let del = find(w.contentView!)!
    let frames = [del.frame, c.split.frame, c.search.frame]
    click(center(del), count: 1); click(center(del), count: 2)
    check(c.store.live.count == 2, "double click on Delete removes only one (\(c.store.live.count) left)")
    check([del.frame, c.split.frame, c.search.frame] == frames, "nothing moved when the message appeared")
    undoKey()

    // Date
    w.makeFirstResponder(c.table); c.table.selectRowIndexes([0], byExtendingSelection: false); pump()
    let id = c.shownID!, old = c.rows[0].date
    c.date.dateValue = isoDay.date(from: "2030-05-04")!; c.dateChanged(); pump()
    check(c.store.live.first { $0.id == id }!.date == "2030-05-04" && c.dateHint.stringValue.contains("future"), "future date stored and flagged")
    undoKey(); check(c.store.live.first { $0.id == id }!.date == old, "Cmd-Z undoes the date")

    // Arrow keys and divider
    c.split.setPosition(430, ofDividerAt: 0); pump()
    let width = c.split.arrangedSubviews[0].frame.width
    c.table.selectRowIndexes([0], byExtendingSelection: false); w.makeFirstResponder(c.table)
    var same = true
    for _ in 0..<2 { key("\u{F701}", 125); pump(0.3); same = same && c.split.arrangedSubviews[0].frame.width == width }
    check(same && c.table.selectedRow == 2, "divider stays put while arrowing (\(width))")

    // Remembered things
    w.setFrame(NSRect(x: 100, y: 100, width: 1000, height: 650), display: true)
    let header = c.table.headerView!
    let edge = header.convert(NSPoint(x: header.headerRect(ofColumn: 1).maxX, y: header.bounds.midY), to: nil)
    func mouse(_ t: NSEvent.EventType, _ dx: CGFloat) -> NSEvent {
        NSEvent.mouseEvent(with: t, location: NSPoint(x: edge.x + dx, y: edge.y), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                           windowNumber: w.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)!
    }
    app.postEvent(mouse(.leftMouseDragged, 50), atStart: false)
    app.postEvent(mouse(.leftMouseUp, 50), atStart: false)
    header.mouseDown(with: mouse(.leftMouseDown, 0)); pump(0.3)
    let dragged = c.table.tableColumns[1].width
    check(dragged > 180, "column dragged wider: \(dragged)")
    UserDefaults.standard.set(Double(dragged), forKey: "testColumnWidth")
    c.table.sortDescriptors = [NSSortDescriptor(key: "amount", ascending: false)]; pump()
    check(c.rows.map(\.amount) == ["$30.00", "12,50", "7"], "sort by amount: \(c.rows.map(\.amount))")
    c.split.setPosition(430, ofDividerAt: 0); pump(0.5)

    c.table.selectRowIndexes([1], byExtendingSelection: false); pump(1.5); shot("light.png")
    w.appearance = NSAppearance(named: .darkAqua); pump(0.8); shot("dark.png"); w.appearance = nil

    // A thousand receipts
    let many = work.appendingPathComponent("many")
    try fm.createDirectory(at: many.appendingPathComponent("files"), withIntermediateDirectories: true)
    let list = (0..<1000).map { Receipt(shop: "Shop \($0)", amount: "\($0),50", date: "2026-01-01", originalName: "f\($0).pdf", file: "none.pdf", hash: "\($0)") }
    try JSONEncoder().encode(list).write(to: many.appendingPathComponent("receipts.json"))
    let big = MainController(store: try Store(dir: many), defaults: UserDefaults(suiteName: work.appendingPathComponent("big-defaults").path)!)
    start = Date()
    for q in ["s", "sh", "shop 9", "shop 99 99"] { big.search.stringValue = q; big.reload(select: []) }
    let each = Date().timeIntervalSince(start) / 4
    check(each < 0.3, "search over 1000 receipts: \(Int(each * 1000)) ms per keystroke")
    start = Date()
    try big.store.update(list[500].id) { $0.shop = "typed" }
    check(Date().timeIntervalSince(start) < 0.05, "save with 1000 receipts: \(Int(Date().timeIntervalSince(start) * 1000)) ms")
}

func secondRun() {
    check(w.frame.size == NSSize(width: 1000, height: 650), "window size kept: \(w.frame.size)")
    check(abs(c.split.arrangedSubviews[0].frame.width - 430) < 2, "divider kept: \(c.split.arrangedSubviews[0].frame.width)")
    check(c.table.tableColumns.first { $0.identifier.rawValue == "shop" }?.width == CGFloat(UserDefaults.standard.double(forKey: "testColumnWidth")), "column width kept: \(c.table.tableColumns[1].width)")
    check(c.table.sortDescriptors.first?.key == "amount" && c.rows.map(\.amount) == ["$30.00", "12,50", "7"], "sort kept")
    check(c.rows.map(\.shop) == ["Beta Books", "Alpha Market", "Gamma Garage"], "typed values kept: \(c.rows.map(\.shop))")
}

if phase == "1" { try modelChecks(); try firstRun() } else { secondRun() }
UserDefaults.standard.synchronize()
print(failures == 0 ? "ALL PASSED" : "\(failures) FAILED")
exit(failures == 0 ? 0 : 1)

import AppKit

// Run with: ./build.sh test
func check(_ ok: Bool, _ what: String) {
    print(ok ? "ok   " : "FAIL ", what)
    if !ok { exit(1) }
}

for (text, want) in [("12,50", "12.5"), ("12.50", "12.5"), ("12", "12"), ("12.", "12"), ("1.234,56", "1234.56"),
                     ("1,234.56", "1234.56"), ("1,23,456.78", "123456.78"), ("1.234", "1234"), ("€12,50", "12.5"),
                     ("12,50 €", "12.5"), ("1 234,5", "1234.5"), ("1’234.50", "1234.5"), ("-3,20", "-3.2"), ("0,05", "0.05")] {
    check(parseAmount(text) == Decimal(string: want), "amount \(text)")
}
for text in ["", "abc", "12,5x", "0.125", "1.2.3", "12,3456", "--1", ","] { check(parseAmount(text) == nil, "not an amount: '\(text)'") }

let root = URL(filePath: CommandLine.arguments[1])
let source = root.appending(path: "in"), other = root.appending(path: "in2"), data = root.appending(path: "data")
for folder in [source, other] { try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) }

let image = NSImage(size: NSSize(width: 200, height: 300), flipped: false) { rect in NSColor.white.setFill(); rect.fill(); return true }
let png = NSBitmapImageRep(data: image.tiffRepresentation!)!.representation(using: .png, properties: [:])!
let photo = source.appending(path: "scan.png"), twin = other.appending(path: "scan.png")
let pdf = source.appending(path: "bill.pdf"), fake = source.appending(path: "notes.pdf")
try png.write(to: photo); try png.write(to: twin)
loadDocument(photo)!.write(to: pdf)
try Data("not a pdf".utf8).write(to: fake)

let store = Store(folder: data)
await store.add([photo, twin, pdf, fake, source])
check(store.receipts.count == 3, "adds two same-named photos and a PDF")
check(store.problem?.contains("notes.pdf") == true && store.problem?.contains("in:") == true, "names the refused file and folder")
check(FileManager.default.fileExists(atPath: photo.path), "leaves the original alone")
check(store.receipts.allSatisfy { loadDocument(store.url(of: $0)) != nil }, "copies can be shown")

let first = store.receipts[0].id
store.update(first) { $0.shop = "Café Müller"; $0.amount = 1234.5; $0.currency = "EUR"; $0.day = "2026-03-05" }
var again = Store(folder: data)
check(again.receipts == store.receipts, "survives a restart")
let r = again.receipts[0]
check(r.date.formatted(Receipt.dayStyle) == "2026-03-05", "date survives")
for hit in ["", "cafe", "müller march", "1234.5", "1234,5", "2026-03", "scan"] { check(r.matches(hit), "finds '\(hit)'") }
check(!r.matches("cafe april"), "every word must match")

store.search = "cafe"
store.update(first) { $0.shop = "Ca" }
check(store.found == [first], "an edit doesn't drop the receipt out of the search")
store.search = "cafe "
check(store.found.isEmpty, "a new search sees the edit")
store.search = ""
store.update(first) { $0.shop = "Café Müller" }

let undo = UndoManager()
undo.groupsByEvent = false
undo.beginUndoGrouping(); store.delete([first], undo: undo); undo.endUndoGrouping()
check(store.problem?.contains("Couldn't delete") != true, "delete reports no error")
check(store.receipts.count == 2 && !FileManager.default.fileExists(atPath: store.url(of: r).path), "delete removes entry and file")
undo.undo()
check(store.receipts.contains(r) && loadDocument(store.url(of: r)) != nil, "undo brings back entry and file")
undo.redo()
check(!store.receipts.contains(r), "redo deletes again")

let index = data.appending(path: "receipts.json")
try Data("{broken".utf8).write(to: index)
again = Store(folder: data)
await again.add([photo])
check(again.loadError != nil && (try? String(contentsOf: index, encoding: .utf8)) == "{broken", "never overwrites an unreadable list")
print("all passed")

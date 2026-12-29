import AppKit

// Run by test.sh with a scratch folder as the only argument. Nothing goes to the real Trash.
try MainActor.assumeIsolated {
let fm = FileManager.default
let root = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let library = root.appendingPathComponent("library")
let binned = root.appendingPathComponent("trash")
for dir in ["a", "b", "trash"] {
    try fm.createDirectory(at: root.appendingPathComponent(dir), withIntermediateDirectories: true)
}
let image = NSImage(size: NSSize(width: 40, height: 60), flipped: false) { rect in
    NSColor.white.setFill(); rect.fill(); return true
}
let png = NSBitmapImageRep(data: image.tiffRepresentation!)!.representation(using: .png, properties: [:])!
let page = NSView(frame: NSRect(x: 0, y: 0, width: 200, height: 300))
let pdf = root.appendingPathComponent("a/bill.pdf")
try page.dataWithPDF(inside: page.bounds).write(to: pdf)
let one = root.appendingPathComponent("a/photo.png"), two = root.appendingPathComponent("b/photo.png")
try png.write(to: one); try png.write(to: two)
let text = root.appendingPathComponent("a/notes.txt"), fake = root.appendingPathComponent("a/broken.pdf")
try Data("hi".utf8).write(to: text); try Data("hi".utf8).write(to: fake)

let us = Locale(identifier: "en_US"), de = Locale(identifier: "de_DE")
assert(parseAmount("1,234.50", locale: us) == Decimal(string: "1234.5"))
assert(parseAmount("12,50", locale: de) == Decimal(string: "12.5"))
assert(parseAmount("12.50", locale: de) == nil)
for bad in ["", "12abc", "abc", "1,23", "12."] { assert(parseAmount(bad, locale: us) == nil, bad) }

var trashFails = true
let trash: (URL) throws -> Void = { url in
    if trashFails { throw StoreError(errorDescription: "no trash") }
    try fm.moveItem(at: url, to: binned.appendingPathComponent(url.lastPathComponent))
}
let store = Store(folder: library, trash: trash)
let result = store.add([pdf, one, text, two, fake])
assert(result.added.count == 3 && result.failures.count == 2, "\(result)")
assert(fm.fileExists(atPath: one.path), "original must stay")
assert(Set(store.receipts.map(\.fileName)).count == 3)

var r = store.receipts[0]
r.shop = "Corner Bakery"; r.amount = Decimal(string: "19.99")
r.date = Calendar.current.date(from: DateComponents(year: 2026, month: 3, day: 5))!
try store.update(r)
let reloaded = Store(folder: library, trash: trash)
assert(reloaded.receipts == store.receipts, "round trip")
assert(reloaded.receipts[0].amount == Decimal(string: "19.99"))
assert(reloaded.receipts[1].amount == nil)
for q in ["bakery", "19.99", "2026-03-05", "March", "Mar 5", "3/5/2026", "bill.pdf"] {
    assert(reloaded.matching(q, locale: us).map(\.id) == [r.id], q)
}
assert(reloaded.matching("zzz").isEmpty)

assert((try? reloaded.delete(r.id)) == nil && reloaded.receipts.count == 3, "failed trash keeps the record")
trashFails = false
try reloaded.delete(r.id)
assert(reloaded.receipts.count == 2 && Store(folder: library).receipts.count == 2)
let trashed = try fm.contentsOfDirectory(atPath: binned.path)
assert(trashed == [r.fileName])

let index = library.appendingPathComponent("receipts.json")
try Data("{corrupt".utf8).write(to: index)
let broken = Store(folder: library, trash: trash)
assert(broken.loadError != nil && broken.add([pdf]).added.isEmpty)
assert((try? broken.delete(UUID())) == nil)
let after = try String(contentsOf: index, encoding: .utf8)
assert(after == "{corrupt")
print("store tests passed")
}

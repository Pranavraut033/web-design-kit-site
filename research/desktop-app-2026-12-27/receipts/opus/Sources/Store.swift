import Foundation
import ImageIO
import Observation
import PDFKit
import UniformTypeIdentifiers

nonisolated struct Receipt: Codable, Identifiable, Hashable {
    var id = UUID()
    /// Our own copy, as "<uuid>/<original name>" inside the Files folder, so it keeps its name in the Trash.
    var file: String
    var originalName: String
    var shop = ""
    var amount: Decimal?
    /// Kept per receipt, so moving the Mac to another region can't turn €12 into $12.
    var currency = Locale.current.currency?.identifier ?? "EUR"
    /// "2026-12-27". A plain day, so changing time zone can't shift it.
    var day = Date.now.formatted(Receipt.dayStyle)

    static var dayStyle: Date.ISO8601FormatStyle {
        Date.ISO8601FormatStyle(timeZone: .current).year().month().day()
    }

    var date: Date {
        get { (try? Receipt.dayStyle.parse(day)) ?? .distantPast }
        set { day = newValue.formatted(Receipt.dayStyle) }
    }

    var title: String { shop.isEmpty ? originalName : shop }
    var amountText: String { amount?.formatted(.currency(code: currency)) ?? "" }
    var amountForSorting: Decimal { amount ?? -.greatestFiniteMagnitude }
    var dateText: String { date.formatted(date: .abbreviated, time: .omitted) }

    /// Every word must appear somewhere, so "rewe dec 12,50" narrows down.
    func matches(_ search: String) -> Bool {
        let plain = amount.map { "\($0)" } ?? ""
        let text = [shop, originalName, amountText, plain, plain.replacing(".", with: ","),
                    dateText, date.formatted(date: .long, time: .omitted), day].joined(separator: "\n")
        return search.split(whereSeparator: \.isWhitespace).allSatisfy { text.localizedStandardContains($0) }
    }
}

/// Reads "12,50", "12.50", "1.234,56", "1,23,456.78" and "€12" the same in any region.
/// A last group of exactly three digits is thousands: "1.234" is 1234.
func parseAmount(_ text: String) -> Decimal? {
    let bare = text.filter { !$0.isWhitespace && !$0.isCurrencySymbol && $0 != "'" && $0 != "’" }
    guard let match = bare.wholeMatch(of: /(-?)([1-9][0-9]{0,2}(?:[.,][0-9]{2,3})*[.,][0-9]{3}|[0-9]+)(?:[.,]([0-9]{0,2}))?/)
    else { return nil }
    let whole = match.2.filter(\.isNumber)
    return Decimal(string: "\(match.1)\(whole).\(match.3 ?? "")0", locale: Locale(identifier: "en_US_POSIX"))
}

/// Photos become a one-page document, so one viewer shows everything.
nonisolated func loadDocument(_ url: URL) -> PDFDocument? {
    if let pdf = PDFDocument(url: url) { return pdf }
    guard let image = NSImage(contentsOf: url), let page = PDFPage(image: image) else { return nil }
    let document = PDFDocument()
    document.insert(page, at: 0)
    return document
}

nonisolated struct ImportError: LocalizedError {
    var errorDescription: String?
}

@Observable
final class Store {
    private(set) var receipts: [Receipt] = []
    /// Set when the saved list exists but can't be read. Nothing is written while it is set.
    private(set) var loadError: String?
    var problem: String?

    var selection: Set<Receipt.ID> = []
    var search = "" { didSet { refreshFound() } }
    /// Not refreshed by edits: correcting a receipt must not make it drop out of the search while you type.
    private(set) var found: Set<Receipt.ID> = []
    var isSearching = false
    var isChoosingFiles = false
    /// The receipt whose Shop field should take the keyboard next.
    var focusShop: Receipt.ID?

    let folder: URL
    private var files: URL { folder.appending(path: "Files") }
    private var index: URL { folder.appending(path: "receipts.json") }

    init(folder: URL = .applicationSupportDirectory.appending(path: "com.example.receipts-opus")) {
        self.folder = folder
        do {
            try FileManager.default.createDirectory(at: files, withIntermediateDirectories: true)
            if FileManager.default.fileExists(atPath: index.path) {
                receipts = try JSONDecoder().decode([Receipt].self, from: Data(contentsOf: index))
            }
        } catch {
            loadError = error.localizedDescription
        }
        refreshFound()
    }

    private func refreshFound() {
        found = Set(receipts.filter { $0.matches(search) }.map(\.id))
    }

    func url(of receipt: Receipt) -> URL { files.appending(path: receipt.file) }

    func add(_ urls: [URL]) async {
        guard loadError == nil else { return }
        var added: [Receipt] = []
        var failed: [String] = []
        let files = files
        for url in urls {
            let name = "\(UUID().uuidString)/\(url.lastPathComponent)"
            do {
                try await Task.detached { try copyReceipt(from: url, to: files.appending(path: name)) }.value
                added.append(Receipt(file: name, originalName: url.lastPathComponent))
            } catch {
                failed.append("\(url.lastPathComponent): \(error.localizedDescription)")
            }
        }
        if let first = added.first {
            receipts += added
            save()
            search = ""
            selection = [first.id]
            focusShop = first.id
        }
        if !failed.isEmpty { problem = "Not added:\n" + failed.joined(separator: "\n") }
    }

    func update(_ id: Receipt.ID, _ change: (inout Receipt) -> Void) {
        guard let i = receipts.firstIndex(where: { $0.id == id }) else { return }
        change(&receipts[i])
        save()
    }

    /// Moves the files to the Trash. Undo puts them back.
    func delete(_ ids: Set<Receipt.ID>, undo: UndoManager?) {
        var removed: [(Receipt, Data?)] = []
        for receipt in receipts where ids.contains(receipt.id) {
            let url = url(of: receipt)
            do {
                // Undo writes these bytes back: macOS may refuse to let an app read the Trash.
                var data: Data?
                if FileManager.default.fileExists(atPath: url.path) {
                    data = try Data(contentsOf: url)
                    try FileManager.default.trashItem(at: url, resultingItemURL: nil)
                }
                removed.append((receipt, data))
            } catch {
                problem = "Couldn't delete “\(receipt.title)”: \(error.localizedDescription)"
            }
        }
        guard !removed.isEmpty else { return }
        let gone = Set(removed.map(\.0.id))
        receipts.removeAll { gone.contains($0.id) }
        selection.subtract(gone)
        save()
        undo?.registerUndo(withTarget: self) { store in
            MainActor.assumeIsolated { store.restore(removed, undo: undo) }
        }
        undo?.setActionName(removed.count == 1 ? "Delete Receipt" : "Delete Receipts")
    }

    private func restore(_ removed: [(Receipt, Data?)], undo: UndoManager?) {
        var back: Set<Receipt.ID> = []
        for (receipt, data) in removed {
            do {
                let url = url(of: receipt)
                try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
                try data?.write(to: url, options: .atomic)
                receipts.append(receipt)
                back.insert(receipt.id)
            } catch {
                problem = "Couldn't put back “\(receipt.title)”. Its file is still in the Trash. \(error.localizedDescription)"
            }
        }
        refreshFound()
        selection = back
        save()
        undo?.registerUndo(withTarget: self) { store in
            MainActor.assumeIsolated { store.delete(back, undo: undo) }
        }
    }

    private func save() {
        guard loadError == nil else { return }
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            try encoder.encode(receipts).write(to: index, options: .atomic)
        } catch {
            problem = "Couldn't save your receipts: \(error.localizedDescription)"
        }
    }
}

nonisolated func copyReceipt(from source: URL, to target: URL) throws {
    // Read the content, not the extension, so a renamed text file is refused.
    let isImage = CGImageSourceCreateWithURL(source as CFURL, nil).map { CGImageSourceGetCount($0) > 0 } ?? false
    guard isImage || PDFDocument(url: source) != nil else {
        throw ImportError(errorDescription: "This isn’t a PDF or photo that can be opened.")
    }
    try FileManager.default.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
    try FileManager.default.copyItem(at: source, to: target)
}

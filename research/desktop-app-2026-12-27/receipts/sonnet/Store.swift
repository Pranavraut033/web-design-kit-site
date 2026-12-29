import AppKit
import Observation
import PDFKit
import UniformTypeIdentifiers

struct Receipt: Codable, Identifiable, Equatable {
    var id = UUID()
    var shop = ""
    var amount: Decimal?
    var date = Date()
    var originalName: String
    var fileName: String
    /// Missing amounts sort below every real one.
    var sortAmount: Decimal { amount ?? -Decimal.greatestFiniteMagnitude }
}

/// Strict parse: nil for anything that is not entirely a number in this locale.
/// Decimal(string:) alone reads "12abc" as 12, and "12.50" as 1250 in a comma locale.
func parseAmount(_ text: String, locale: Locale = .current) -> Decimal? {
    let point = locale.decimalSeparator ?? "."
    let group = locale.groupingSeparator ?? ","
    let p = NSRegularExpression.escapedPattern(for: point)
    let g = NSRegularExpression.escapedPattern(for: group)
    let text = text.trimmingCharacters(in: .whitespaces)
    let pattern = "^-?([0-9]+|[0-9]{1,3}(\(g)[0-9]{3})+)(\(p)[0-9]+)?$"
    guard text.range(of: pattern, options: .regularExpression) != nil else { return nil }
    let plain = text.replacingOccurrences(of: group, with: "").replacingOccurrences(of: point, with: ".")
    return Decimal(string: plain, locale: Locale(identifier: "en_US_POSIX"))
}

func formatAmount(_ amount: Decimal, locale: Locale = .current) -> String {
    amount.formatted(.number.grouping(.never).precision(.fractionLength(2...8)).locale(locale))
}

struct StoreError: LocalizedError {
    var errorDescription: String?
}

@MainActor @Observable
final class Store {
    private(set) var receipts: [Receipt] = []
    /// Set when an existing index cannot be read; nothing is written while it is set.
    private(set) var loadError: String?
    let folder: URL
    private let trash: (URL) throws -> Void
    private var index: URL { folder.appendingPathComponent("receipts.json") }
    private var files: URL { folder.appendingPathComponent("files", isDirectory: true) }

    init(folder: URL, trash: @escaping (URL) throws -> Void = {
        try FileManager.default.trashItem(at: $0, resultingItemURL: nil)
    }) {
        self.folder = folder
        self.trash = trash
        do {
            receipts = try JSONDecoder().decode([Receipt].self, from: Data(contentsOf: index))
        } catch CocoaError.fileReadNoSuchFile {
            // first launch
        } catch {
            loadError = "The receipt list at \(index.path) could not be read, so nothing will be changed. Repair or move that file, then reopen the app. (\(error.localizedDescription))"
        }
    }

    func url(of receipt: Receipt) -> URL { files.appendingPathComponent(receipt.fileName) }

    private func save(_ new: [Receipt]) throws {
        if let loadError { throw StoreError(errorDescription: loadError) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try JSONEncoder().encode(new).write(to: index, options: .atomic)
    }

    /// Copies each PDF or image into the library. Good files are kept even if others fail.
    func add(_ urls: [URL]) -> (added: [UUID], failures: [String]) {
        if let loadError { return ([], [loadError]) }
        var added: [UUID] = [], failures: [String] = []
        for source in urls {
            let name = source.lastPathComponent
            do {
                let type = UTType(filenameExtension: source.pathExtension)
                let readable = if type?.conforms(to: .pdf) == true {
                    PDFDocument(url: source) != nil
                } else if type?.conforms(to: .image) == true {
                    NSImage(contentsOf: source)?.isValid == true
                } else {
                    false
                }
                guard readable else { throw StoreError(errorDescription: "not a readable PDF or image") }
                var receipt = Receipt(originalName: name, fileName: "")
                receipt.fileName = receipt.id.uuidString + "." + source.pathExtension.lowercased()
                try FileManager.default.createDirectory(at: files, withIntermediateDirectories: true)
                // Read and write rather than copy, so a symlink is stored as its contents.
                try Data(contentsOf: source).write(to: url(of: receipt), options: .atomic)
                do {
                    try save(receipts + [receipt])
                } catch {
                    try? FileManager.default.removeItem(at: url(of: receipt))
                    throw error
                }
                receipts.append(receipt)
                added.append(receipt.id)
            } catch {
                failures.append("\(name): \(error.localizedDescription)")
            }
        }
        return (added, failures)
    }

    func update(_ receipt: Receipt) throws {
        guard let i = receipts.firstIndex(where: { $0.id == receipt.id }), receipts[i] != receipt else { return }
        var new = receipts
        new[i] = receipt
        try save(new)
        receipts = new
    }

    func delete(_ id: UUID) throws {
        if let loadError { throw StoreError(errorDescription: loadError) }
        guard let receipt = receipts.first(where: { $0.id == id }) else { return }
        // A file that is already gone must not make its record undeletable.
        if FileManager.default.fileExists(atPath: url(of: receipt).path) {
            try trash(url(of: receipt))
        }
        let new = receipts.filter { $0.id != id }
        try save(new)
        receipts = new
    }

    func matching(_ query: String, locale: Locale = .current) -> [Receipt] {
        let query = query.trimmingCharacters(in: .whitespaces)
        if query.isEmpty { return receipts }
        return receipts.filter { r in
            let day = r.date.formatted(Date.ISO8601FormatStyle(timeZone: .current).year().month().day())
            var fields = [r.shop, r.originalName, day] + [Date.FormatStyle.DateStyle.numeric, .abbreviated, .long].map {
                r.date.formatted(Date.FormatStyle(date: $0, time: .omitted, locale: locale))
            }
            if let amount = r.amount {
                fields += [formatAmount(amount, locale: locale), amount.formatted(.number.locale(locale))]
            }
            return fields.contains { $0.localizedStandardContains(query) }
        }
    }
}

import CryptoKit
import Foundation
import ImageIO
import PDFKit
import UniformTypeIdentifiers

struct Receipt: Codable, Equatable {
    var id = UUID()
    var file: String
    var hash: String
    var added = Date()
    var shop = ""
    var amount: Money?
    /// What was typed when it could not be read as an amount. Kept so that nothing typed is ever lost.
    var amountTyped: String?
    var day: String?
    var dayTyped: String?
    /// Deleted in this session. The file goes to the Trash on quitting; until then undo only clears this.
    var deleted = false

    var title: String { shop.isEmpty ? file : shop }
    var amountText: String { amount?.text() ?? amountTyped ?? "" }
    var dayText: String { day.map { Day.text($0) } ?? dayTyped ?? "" }

    var searchText: String {
        var parts = [shop, file, amountText, dayText]
        if let amount {
            let plain = NSDecimalNumber(decimal: abs(amount.value)).doubleValue
            let dot = String(format: "%.2f", plain)
            parts += [dot, dot.replacingOccurrences(of: ".", with: ","), amount.currency ?? ""]
        }
        if let day {
            parts += [day, Day.text(day, "full"), Day.text(day, "d MMMM yyyy", locale: Locale(identifier: "en")),
                      Day.text(day, "dd.MM.yyyy"), Day.text(day, "d.M.yyyy"), Day.text(day, "dd/MM/yyyy")]
        }
        return fold(parts.joined(separator: "\n"))
    }
}

struct Refusal: LocalizedError {
    let errorDescription: String?
    init(_ text: String) { errorDescription = text }
}

/// The receipts on disk: library.json, and each file under its own name in Files/<id>/.
final class Library {
    enum State { case ready, damaged }

    let folder: URL
    private(set) var all: [UUID: Receipt] = [:]
    private(set) var state = State.ready
    private(set) var unsaved = false
    private let trash: (URL) throws -> Void

    private var list: URL { folder.appendingPathComponent("library.json") }
    private var backup: URL { folder.appendingPathComponent("library-backup.json") }
    private var files: URL { folder.appendingPathComponent("Files") }
    private let fm = FileManager.default

    init(folder: URL, trash: @escaping (URL) throws -> Void) throws {
        self.folder = folder
        self.trash = trash
        try? fm.removeItem(at: folder.appendingPathComponent("Incoming")) // half-received files of an earlier run
        try fm.createDirectory(at: files, withIntermediateDirectories: true)
        do {
            all = try Self.read(list)
            try? Data(contentsOf: list).write(to: backup, options: .atomic)
        } catch CocoaError.fileReadNoSuchFile where storedFolders().isEmpty {
            // First start.
        } catch {
            state = .damaged
        }
        if state == .ready { emptyDeleted() }
    }

    private static func read(_ url: URL) throws -> [UUID: Receipt] {
        let receipts = try JSONDecoder().decode([Receipt].self, from: Data(contentsOf: url))
        return Dictionary(receipts.map { ($0.id, $0) }, uniquingKeysWith: { $1 })
    }

    private func storedFolders() -> [UUID] {
        ((try? fm.contentsOfDirectory(atPath: files.path)) ?? []).compactMap(UUID.init(uuidString:))
    }

    func url(_ r: Receipt) -> URL {
        files.appendingPathComponent(r.id.uuidString).appendingPathComponent(r.file)
    }

    /// Sets the damaged list aside, takes the last good one, and lists every stored file it doesn't know.
    func rebuild() throws {
        if fm.fileExists(atPath: list.path) {
            let stamp = Date().formatted(.iso8601.timeSeparator(.omitted))
            try fm.moveItem(at: list, to: folder.appendingPathComponent("library damaged \(stamp).json"))
        }
        all = ((try? Self.read(backup)) ?? [:]).filter { fm.fileExists(atPath: url($0.value).path) }
        for id in storedFolders() where all[id] == nil {
            let place = files.appendingPathComponent(id.uuidString)
            guard let name = try? fm.contentsOfDirectory(atPath: place.path).first(where: { !$0.hasPrefix(".") }),
                  let data = try? Data(contentsOf: place.appendingPathComponent(name)) else { continue }
            all[id] = Receipt(id: id, file: name, hash: Self.hash(data))
        }
        state = .ready
        try save()
    }

    func save() throws {
        guard state == .ready else { return }
        unsaved = true
        let e = JSONEncoder()
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        try e.encode(all.values.sorted { $0.added < $1.added }).write(to: list, options: .atomic)
        unsaved = false
    }

    func put(_ receipts: [Receipt]) throws {
        for r in receipts { all[r.id] = r }
        try save()
    }

    /// Moves the files of deleted receipts to the Trash, then forgets them.
    func emptyDeleted() {
        for r in all.values where r.deleted {
            let place = url(r)
            if fm.fileExists(atPath: place.path) {
                guard (try? trash(place)) != nil else { continue } // stays marked, tried again next time
            }
            try? fm.removeItem(at: place.deletingLastPathComponent())
            all[r.id] = nil
        }
        try? save()
    }

    // MARK: Adding

    static func hash(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }

    /// The file type when this is a PDF or picture that can be shown.
    static func type(of data: Data) -> UTType? {
        if data.prefix(1024).range(of: Data("%PDF".utf8)) != nil {
            guard let pdf = PDFDocument(data: data), pdf.isLocked || pdf.pageCount > 0 else { return nil }
            return .pdf
        }
        guard let source = CGImageSourceCreateWithData(data as CFData, nil), let name = CGImageSourceGetType(source),
              let info = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              info[kCGImagePropertyPixelWidth] != nil else { return nil }
        return UTType(name as String)
    }

    /// Checks and stores one file. Safe off the main thread: it touches nothing but the new folder.
    func store(name: String, data: Data, hash: String) throws -> Receipt {
        guard let type = Self.type(of: data) else { throw Refusal("“\(name)” is not a PDF or photo that can be read") }
        var name = name.replacingOccurrences(of: "/", with: "-")
        if (name as NSString).pathExtension.isEmpty, let ext = type.preferredFilenameExtension { name += "." + ext }
        let r = Receipt(file: name, hash: hash)
        try fm.createDirectory(at: url(r).deletingLastPathComponent(), withIntermediateDirectories: true)
        do { try data.write(to: url(r), options: .atomic) } catch {
            try? fm.removeItem(at: url(r).deletingLastPathComponent())
            throw error
        }
        return r
    }
}

/// Every word has to appear somewhere: shop, file name, amount or date, in any order.
func matches(_ query: String, _ haystack: String) -> Bool {
    fold(query).split(whereSeparator: \.isWhitespace).allSatisfy { haystack.contains($0) }
}

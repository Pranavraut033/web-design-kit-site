import Foundation
import CryptoKit
import ImageIO
import PDFKit
import UniformTypeIdentifiers

struct Receipt: Codable, Hashable {
    var id = UUID()
    var shop = ""
    var amount = ""          // exactly as typed; numbers are only derived from it
    var date: String         // yyyy-MM-dd, so a time zone change never moves a receipt
    var originalName: String
    var file: String
    var hash: String
    var deletedAt: Date?
}

enum ImportError: Error { case notAReceipt }

final class Store {
    let dir: URL
    private(set) var all: [Receipt] = []
    var live: [Receipt] { all.filter { $0.deletedAt == nil } }
    var json: URL { dir.appendingPathComponent("receipts.json") }
    private var files: URL { dir.appendingPathComponent("files") }

    /// Throws if a saved list exists but cannot be read: the caller must not carry on and overwrite it.
    init(dir: URL, now: Date = Date()) throws {
        self.dir = dir
        try FileManager.default.createDirectory(at: files, withIntermediateDirectories: true)
        guard FileManager.default.fileExists(atPath: json.path) else { return }
        all = try JSONDecoder().decode([Receipt].self, from: Data(contentsOf: json))
        // Deleted receipts are kept 30 days, then removed for good.
        let old = all.filter { $0.deletedAt.map { now.timeIntervalSince($0) > 30 * 86400 } ?? false }
        if !old.isEmpty {
            all.removeAll { r in old.contains { $0.id == r.id } }
            try save()
            old.forEach { try? FileManager.default.removeItem(at: url($0)) }
        }
    }

    func url(_ r: Receipt) -> URL { files.appendingPathComponent(r.file) }

    func save() throws { try JSONEncoder().encode(all).write(to: json, options: .atomic) }

    /// Copies a PDF or picture into the library. An identical file already listed is returned instead.
    func add(_ source: URL, today: String) throws -> (receipt: Receipt, duplicate: Bool) {
        var isDir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: source.path, isDirectory: &isDir), !isDir.boolValue
        else { throw ImportError.notAReceipt }
        let data = try Data(contentsOf: source)
        let ext: String
        if data.prefix(1024).range(of: Data("%PDF".utf8)) != nil, let pdf = PDFDocument(data: data), pdf.isLocked || pdf.pageCount > 0 {
            ext = "pdf"
        } else if let img = CGImageSourceCreateWithData(data as CFData, nil), let type = CGImageSourceGetType(img),
                  let ut = UTType(type as String), ut.conforms(to: .image),
                  CGImageSourceCopyPropertiesAtIndex(img, 0, nil).map({ ($0 as NSDictionary)[kCGImagePropertyPixelWidth] != nil }) == true {
            ext = ut.preferredFilenameExtension ?? "img"
        } else { throw ImportError.notAReceipt }
        let hash = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
        if let same = live.first(where: { $0.hash == hash }) { return (same, true) }
        let id = UUID()
        let r = Receipt(id: id, date: today, originalName: source.lastPathComponent, file: "\(id.uuidString).\(ext)", hash: hash)
        try data.write(to: url(r), options: .atomic)
        all.append(r)
        do { try save() } catch {
            all.removeLast()
            try? FileManager.default.removeItem(at: url(r))
            throw error
        }
        return (r, false)
    }

    func update(_ id: UUID, _ change: (inout Receipt) -> Void) throws {
        guard let i = all.firstIndex(where: { $0.id == id }) else { return }
        change(&all[i])
        try save()
    }

    func setDeleted(_ ids: Set<UUID>, _ deleted: Bool) throws {
        let before = all
        for i in all.indices where ids.contains(all[i].id) { all[i].deletedAt = deleted ? Date() : nil }
        do { try save() } catch { all = before; throw error }
    }
}

// MARK: - Amounts

private let money = "(?:[€$£¥₹]|[A-Za-z]{3})?"
private let amountPattern = try! NSRegularExpression(pattern:
    "^([-+−])?\\s*\(money)\\s*([-+−])?\\s*([.,]?[0-9](?:[0-9.,'’\\s]*[0-9])?)(?:[.,][-–])?\\s*\(money)$")

/// Reads "12,50", "1.234,56", "$1,234.56", "CHF 1'200", "-3 €", "12,-". nil when unsure it is a number.
func parseAmount(_ text: String, decimalSeparator: String = Locale.current.decimalSeparator ?? ".") -> Decimal? {
    let s = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard let m = amountPattern.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) else { return nil }
    func group(_ i: Int) -> String? { Range(m.range(at: i), in: s).map { String(s[$0]) } }
    if group(1) != nil && group(2) != nil { return nil }
    let negative = ["-", "−"].contains(group(1) ?? group(2) ?? "")
    let n = group(3)!.replacingOccurrences(of: "[\\s’]", with: "'", options: .regularExpression)

    var decimalSep: Character?
    let dots = n.filter { $0 == "." }.count, commas = n.filter { $0 == "," }.count
    if dots > 0 && commas > 0 {
        decimalSep = n.last { $0 == "." || $0 == "," }
    } else if dots == 1 || commas == 1 {
        let sep: Character = dots == 1 ? "." : ","
        let parts = n.split(separator: sep, omittingEmptySubsequences: false)
        // "1,234" or "1.234": only the Mac's own region can say which was meant.
        let ambiguous = parts[1].count == 3 && (1...3).contains(parts[0].count) && parts[0] != "0"
        if !ambiguous || String(sep) == decimalSeparator { decimalSep = sep }
    }
    var whole = n, fraction = ""
    if let d = decimalSep {
        let parts = n.split(separator: d, omittingEmptySubsequences: false)
        guard parts.count == 2, parts[1].allSatisfy(\.isNumber) else { return nil }
        whole = String(parts[0]); fraction = String(parts[1])
    }
    // Grouping must be one kind of mark with three digits after each.
    let marks = Set(whole.filter { !$0.isNumber })
    if !marks.isEmpty {
        let groups = whole.split(separator: marks.first!, omittingEmptySubsequences: false)
        guard marks.count == 1, (1...3).contains(groups[0].count), groups.dropFirst().allSatisfy({ $0.count == 3 }) else { return nil }
        whole = groups.joined()
    }
    return Decimal(string: (negative ? "-" : "") + (whole.isEmpty ? "0" : whole) + (fraction.isEmpty ? "" : "." + fraction),
                   locale: Locale(identifier: "en_US_POSIX"))
}

func formatAmount(_ d: Decimal, locale: Locale = .current) -> String {
    amountFormatter(locale).string(from: d as NSDecimalNumber) ?? "\(d)"
}

private func amountFormatter(_ locale: Locale, grouping: Bool = true) -> NumberFormatter {
    let f = NumberFormatter()
    f.locale = locale
    f.numberStyle = .decimal
    f.usesGroupingSeparator = grouping
    f.minimumFractionDigits = 2
    f.maximumFractionDigits = 8
    return f
}

// MARK: - Dates

func dayFormatter(_ format: String, locale: String = "en_US_POSIX") -> DateFormatter {
    let f = DateFormatter()
    f.locale = Locale(identifier: locale)
    f.calendar = Calendar(identifier: .gregorian)
    f.timeZone = TimeZone(identifier: "UTC")
    f.dateFormat = format
    return f
}
let isoDay = dayFormatter("yyyy-MM-dd")
func todayString(_ now: Date = Date()) -> String {
    let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: now)
    return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
}
private let mediumDay: DateFormatter = {
    let f = DateFormatter()
    f.timeZone = TimeZone(identifier: "UTC")
    f.dateStyle = .medium
    return f
}()
func displayDay(_ day: String) -> String { isoDay.date(from: day).map(mediumDay.string) ?? day }

// MARK: - Search and sort

private let searchDateFormats: [DateFormatter] = ["dd.MM.yyyy", "d.M.yyyy", "dd/MM/yyyy", "MM/dd/yyyy", "d MMMM yyyy", "MMM d yyyy"]
    .map { dayFormatter($0) } + ["d MMMM yyyy", "d MMM yyyy"].map { dayFormatter($0, locale: Locale.current.identifier) }

private func fold(_ s: String) -> String { s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .current) }

private let searchAmountFormats = ["en_US_POSIX", "de_DE", "en_US"].flatMap { id in
    [false, true].map { amountFormatter(Locale(identifier: id), grouping: $0) }
}
// Main thread only. Keyed by the whole record, so an edit simply misses.
private var searchText: [Receipt: String] = [:]

private func searchable(_ r: Receipt) -> String {
    if let s = searchText[r] { return s }
    var fields = [r.shop, r.amount, r.originalName, r.date, displayDay(r.date)]
    if let a = parseAmount(r.amount) { fields += searchAmountFormats.compactMap { $0.string(from: a as NSDecimalNumber) } }
    if let d = isoDay.date(from: r.date) { fields += searchDateFormats.map { $0.string(from: d) } }
    let s = fold(fields.joined(separator: "\n"))
    searchText[r] = s
    return s
}

/// Every word must be found somewhere: shop, amount, date or file name.
func matches(_ r: Receipt, _ query: String) -> Bool {
    let words = fold(query).split(whereSeparator: \.isWhitespace)
    if words.isEmpty { return true }
    let hay = searchable(r)
    return words.allSatisfy { hay.contains($0) }
}

/// Rows without a readable amount go last in both directions.
func sorted(_ list: [Receipt], by key: String, ascending: Bool) -> [Receipt] {
    let values = key == "amount" ? Dictionary(uniqueKeysWithValues: list.compactMap { r in parseAmount(r.amount).map { (r.id, $0) } }) : [:]
    return list.sorted { a, b in
        if key == "amount" {
            switch (values[a.id], values[b.id]) {
            case let (x?, y?) where x != y: return ascending ? x < y : x > y
            case (_?, nil): return true
            case (nil, _?): return false
            default: break
            }
        } else {
            let (x, y) = key == "shop" ? (a.shop, b.shop) : (a.date, b.date)
            let c = x.localizedStandardCompare(y)
            if c != .orderedSame { return (c == .orderedAscending) == ascending }
        }
        return a.id.uuidString < b.id.uuidString
    }
}

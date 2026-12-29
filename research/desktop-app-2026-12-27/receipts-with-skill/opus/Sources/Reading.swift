import Foundation

// Reads amounts and dates the way people write them, and writes them back in the user's own format.

struct Money: Codable, Equatable {
    var value: Decimal
    /// As the person typed it: "€", "kr", "CHF". Nil when they typed only a number.
    var currency: String?

    private enum Keys: String, CodingKey { case value, currency }
    init(value: Decimal, currency: String?) { self.value = value; self.currency = currency }
    // The number is stored as text so that no step can round it.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Keys.self)
        let text = try c.decode(String.self, forKey: .value)
        guard let v = Decimal(string: text, locale: Locale(identifier: "en_US_POSIX")) else {
            throw DecodingError.dataCorruptedError(forKey: .value, in: c, debugDescription: "not a number")
        }
        value = v
        currency = try c.decodeIfPresent(String.self, forKey: .currency)
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: Keys.self)
        try c.encode(NSDecimalNumber(decimal: value).description(withLocale: Locale(identifier: "en_US_POSIX")), forKey: .value)
        try c.encodeIfPresent(currency, forKey: .currency)
    }

    static func decimals(for currency: String?) -> Int {
        guard let currency else { return 2 }
        if currency == "¥" { return 0 }
        guard isCode(currency) else { return 2 }
        let f = NumberFormatter()
        f.numberStyle = .currency
        f.currencyCode = currency
        return f.maximumFractionDigits
    }
    static func isCode(_ s: String) -> Bool { Locale.commonISOCurrencyCodes.contains(s) }

    func text(locale: Locale = .current) -> String {
        let f = NumberFormatter()
        f.locale = locale
        f.numberStyle = .decimal
        f.minimumFractionDigits = Self.decimals(for: currency)
        f.maximumFractionDigits = 3
        let number = f.string(from: abs(value) as NSDecimalNumber) ?? "\(abs(value))"
        let sign = value < 0 ? "-" : ""
        guard let currency else { return sign + number }
        let isSymbol = currency.unicodeScalars.contains { $0.properties.generalCategory == .currencySymbol }
        return isSymbol ? sign + currency + number : "\(sign)\(number) \(currency)"
    }

    private static let localNames: Set<String> = ["kr", "kr.", "zł", "zl", "kč", "kc", "ft", "lei", "rs", "rs.", "fr", "fr.",
        "sfr", "sfr.", "tl", "лв", "руб", "руб.", "r$", "us$", "a$", "au$", "c$", "ca$", "nz$", "s$", "hk$", "euro", "euros"]

    private static func currency(_ s: String) -> String? {
        if isCode(s.uppercased()) { return s.uppercased() }
        if localNames.contains(s.lowercased()) { return s }
        if s.unicodeScalars.count == 1, s.unicodeScalars.first!.properties.generalCategory == .currencySymbol { return s }
        return nil
    }

    static func read(_ typed: String) -> Money? {
        var s = plainDigits(typed)
        for (a, b) in [("−", "-"), ("–", "-"), ("—", "-"), ("٫", "."), ("٬", ","), ("’", "'"), ("\u{66b}", "."), ("\u{2019}", "'")] {
            s = s.replacingOccurrences(of: a, with: b)
        }
        s = String(s.map { $0.isWhitespace ? " " : $0 }).trimmingCharacters(in: .whitespaces)
        // sign, currency, sign, number (with an optional ",-" for "no cents"), sign, currency
        let shape = /^(-?) ?([^\d\-., ']+\.?)? ?(-?) ?(\.?\d[\d., ']*?)([.,]-+)?(-?) ?([^\d\-., ']+\.?)?$/
        guard let m = s.wholeMatch(of: shape) else { return nil }
        let signs = [m.1, m.3, m.6].filter { !$0.isEmpty }.count
        guard signs <= 1 else { return nil }

        var unit: String?
        for piece in [m.2, m.7] {
            guard let piece else { continue }
            guard let c = currency(String(piece)) else { return nil }
            // "$12.50 CAD": the code says more than the symbol.
            if let u = unit, !(isCode(c) && !isCode(u)) { return nil }
            unit = c
        }
        guard var v = number(String(m.4).trimmingCharacters(in: .whitespaces), wholeOnly: m.5 != nil,
                             decimals: max(2, decimals(for: unit))) else { return nil }
        if signs == 1 { v.negate() }
        return Money(value: v, currency: unit)
    }

    private static func number(_ s: String, wholeOnly: Bool, decimals: Int) -> Decimal? {
        var whole = s, fraction = ""
        let marks = s.filter { $0 == "." || $0 == "," }
        if let last = marks.last, let at = s.lastIndex(of: last) {
            let after = String(s[s.index(after: at)...])
            let before = String(s[..<at])
            let alone = marks.filter { $0 == last }.count == 1
            // Nobody writes a price with three decimals, unless the currency has them: 1,234 and 1.234 are both 1234.
            let isGroup = !alone || (marks.count == 1 && after.count == 3 && decimals < 3
                                     && before.count <= 3 && !before.hasPrefix("0") && !before.isEmpty)
            if !isGroup { whole = before; fraction = after }
        }
        guard fraction.allSatisfy(\.isNumber), fraction.count <= decimals, !(wholeOnly && !fraction.isEmpty) else { return nil }
        let separators = Set(whole.filter { !$0.isNumber })
        guard separators.count <= 1 else { return nil }
        if let separator = separators.first {
            let groups = whole.split(separator: separator, omittingEmptySubsequences: false)
            // Middle groups of two are how India writes lakhs: 1,23,456.
            guard (1...3).contains(groups[0].count), groups.last!.count == 3,
                  groups.dropFirst().allSatisfy({ (2...3).contains($0.count) }) else { return nil }
        }
        let digits = whole.filter(\.isNumber)
        guard digits.count <= 12, !(digits + fraction).isEmpty else { return nil }
        return Decimal(string: "\(digits.isEmpty ? "0" : digits).\(fraction.isEmpty ? "0" : fraction)",
                       locale: Locale(identifier: "en_US_POSIX"))
    }
}

func plainDigits(_ s: String) -> String {
    String(s.map { c in
        guard !c.isASCII, let n = c.wholeNumberValue, n < 10, c.unicodeScalars.first!.properties.numericType == .decimal else { return c }
        return Character("\(n)")
    })
}

func fold(_ s: String) -> String {
    s.folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive], locale: nil)
}

/// A calendar day, kept as "2026-12-24" so that travelling cannot shift it.
enum Day {
    static let calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "UTC")!
        return c
    }()

    static func today() -> String {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: Date())
        return make(c.year!, c.month!, c.day!)!
    }

    static func make(_ y: Int, _ m: Int, _ d: Int) -> String? {
        let parts = DateComponents(calendar: calendar, year: y, month: m, day: d)
        guard y >= 1900, y < 2200, parts.isValidDate else { return nil }
        return String(format: "%04d-%02d-%02d", y, m, d)
    }

    static func date(_ day: String) -> Date? {
        let p = day.split(separator: "-").compactMap { Int($0) }
        return p.count == 3 ? calendar.date(from: DateComponents(year: p[0], month: p[1], day: p[2], hour: 12)) : nil
    }

    private static var formatters: [String: DateFormatter] = [:]
    static func formatter(_ locale: Locale, _ set: String) -> DateFormatter {
        let key = locale.identifier + set
        if let f = formatters[key] { return f }
        let f = DateFormatter()
        f.calendar = calendar
        f.timeZone = calendar.timeZone
        f.locale = locale
        switch set {
        case "medium": f.dateStyle = .medium
        case "full": f.dateStyle = .full
        default: f.dateFormat = set
        }
        formatters[key] = f
        return f
    }
    static func text(_ day: String, _ set: String = "medium", locale: Locale = .current) -> String {
        date(day).map { formatter(locale, set).string(from: $0) } ?? day
    }

    /// Every month name, in the user's language and the common ones on European receipts.
    private static func months(_ locale: Locale) -> [String: Set<Int>] {
        var all: [String: Set<Int>] = [:]
        for l in [locale] + ["en", "de", "fr", "es", "it", "nl", "pt"].map(Locale.init(identifier:)) {
            let f = formatter(l, "yyyy")
            for names in [f.monthSymbols, f.shortMonthSymbols, f.standaloneMonthSymbols, f.shortStandaloneMonthSymbols] {
                for (i, name) in (names ?? []).enumerated() {
                    all[fold(name).trimmingCharacters(in: CharacterSet(charactersIn: ".")), default: []].insert(i + 1)
                }
            }
        }
        return all
    }

    static func read(_ typed: String, today: String = Day.today(), locale: Locale = .current) -> String? {
        let s = fold(plainDigits(typed)).trimmingCharacters(in: .whitespacesAndNewlines)
        let relative = ["today": 0, "heute": 0, "yesterday": -1, "gestern": -1, "tomorrow": 1, "morgen": 1]
        if let shift = relative[s] {
            let d = calendar.dateComponents([.year, .month, .day], from: calendar.date(byAdding: .day, value: shift, to: date(today)!)!)
            return make(d.year!, d.month!, d.day!)
        }
        guard s.allSatisfy({ $0.isLetter || $0.isNumber || " .,/-'\u{a0}\u{202f}".contains($0) }), !s.hasPrefix("-") else { return nil }

        let ignored: Set<String> = ["st", "nd", "rd", "th", "de", "del", "of", "den", "the", "le", "el", "年", "月", "日"]
        var numbers: [String] = [], month: Int?
        let names = months(locale)
        for token in s.matches(of: /\d+|\p{L}+/).map({ String($0.output) }) {
            if token.first!.isNumber { numbers.append(token); continue }
            if ignored.contains(token) { continue }
            var found = names[token] ?? []
            if found.isEmpty, token.count >= 3 {
                found = names.filter { $0.key.hasPrefix(token) }.reduce(into: []) { $0.formUnion($1.value) }
            }
            if found.count == 1, month == nil { month = found.first; continue }
            let weekdays = [locale, Locale(identifier: "en"), Locale(identifier: "de")].flatMap { l -> [String] in
                let f = formatter(l, "yyyy")
                return (f.weekdaySymbols + f.shortWeekdaySymbols).map { fold($0).trimmingCharacters(in: CharacterSet(charactersIn: ".")) }
            }
            guard weekdays.contains(token) else { return nil }
        }

        let nowYear = Int(today.prefix(4))!
        func year(_ t: String) -> Int? {
            guard let n = Int(t) else { return nil }
            if t.count == 4 { return n }
            return t.count == 2 ? (2000 + n <= nowYear + 1 ? 2000 + n : 1900 + n) : nil
        }
        /// No year typed: the last time that day came round.
        func latest(_ m: Int, _ d: Int) -> String? {
            (0...8).lazy.compactMap { make(nowYear - $0, m, d) }.first { $0 <= today }
        }
        let n = numbers.compactMap { Int($0) }
        guard n.count == numbers.count else { return nil }

        if let month {
            switch n.count {
            case 1: return numbers[0].count <= 2 ? latest(month, n[0]) : nil
            case 2:
                if numbers[0].count == 4 { return make(n[0], month, n[1]) }
                return year(numbers[1]).flatMap { make($0, month, n[0]) }
            default: return nil
            }
        }
        if n.count == 1, numbers[0].count == 8 { return make(n[0] / 10000, n[0] / 100 % 100, n[0] % 100) }
        if n.count == 3, numbers[0].count == 4 { return make(n[0], n[1], n[2]) }
        guard n.count == 2 || n.count == 3, numbers[0].count <= 2, numbers[1].count <= 2 else { return nil }
        let order = DateFormatter.dateFormat(fromTemplate: "yMd", options: 0, locale: locale) ?? "dMy"
        let monthFirst = !s.contains(".") && (order.firstIndex(of: "M")! < order.firstIndex(of: "d")!)
        var (d, m) = monthFirst ? (n[1], n[0]) : (n[0], n[1])
        if m > 12, d <= 12 { swap(&d, &m) }
        if n.count == 2 { return latest(m, d) }
        return year(numbers[2]).flatMap { make($0, m, d) }
    }
}

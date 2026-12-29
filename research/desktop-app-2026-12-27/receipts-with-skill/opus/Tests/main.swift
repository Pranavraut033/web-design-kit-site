import AppKit
import PDFKit

// Reading, searching and storing, checked without a window. Run by build.sh test.
var failures = 0
func check(_ ok: Bool, _ what: String) { if !ok { failures += 1; print("FAIL", what) } }

let de = Locale(identifier: "de_DE"), us = Locale(identifier: "en_US")
let amounts: [(String, String?, String?)] = [
    ("12.50", "12.5", nil), ("12,50", "12.5", nil), ("€12,50", "12.5", "€"), ("12,50 €", "12.5", "€"), ("$ 12", "12", "$"),
    ("1.234,56", "1234.56", nil), ("1,234.56", "1234.56", nil), ("1 234,56", "1234.56", nil), ("1\u{202f}234,56 €", "1234.56", "€"),
    ("1'234.50 CHF", "1234.5", "CHF"), ("CHF 12.–", "12", "CHF"), ("12,-", "12", nil), ("1,23,456.50", "123456.5", nil),
    ("₹1,23,456", "123456", "₹"), ("1,234", "1234", nil), ("1.234", "1234", nil), ("1.234.567", "1234567", nil), ("0.505", nil, nil),
    ("KWD 12.505", "12.505", "KWD"), ("12.50 usd", "12.5", "USD"), ("$12.50 CAD", "12.5", "CAD"), ("-5,00", "-5", nil), ("−€5", "-5", "€"),
    ("5,00-", "-5", nil), ("49 kr", "49", "kr"), ("R$ 10,00", "10", "R$"), (".50", "0.5", nil), ("١٢٫٥٠", "12.5", nil), ("0", "0", nil),
    ("", nil, nil), ("abc", nil, nil), ("12.50 lunch", nil, nil), ("12 50", nil, nil), ("24.12.2026", nil, nil), ("12,505.5.5", nil, nil),
    ("--5", nil, nil), ("12.50.30", nil, nil), ("1.23.456,00", "123456", nil), ("€ $5", nil, nil), ("5 + 5", nil, nil),
]
for (typed, value, unit) in amounts {
    let m = Money.read(typed)
    check(m?.value == value.flatMap { Decimal(string: $0) } && m?.currency == unit, "amount \(typed) -> \(String(describing: m))")
    if let m { for l in [de, us, Locale(identifier: "de_CH"), Locale(identifier: "fr_FR"), Locale(identifier: "en_IN"), .current] {
        check(Money.read(m.text(locale: l)) == m, "round trip \(m.text(locale: l)) in \(l.identifier)")
    } }
}
let days: [(String, Locale, String?)] = [
    ("2026-12-24", de, "2026-12-24"), ("24.12.2026", us, "2026-12-24"), ("24.12.26", de, "2026-12-24"), ("12/24/2026", us, "2026-12-24"),
    ("12/24/2026", de, "2026-12-24"), ("24/12/2026", us, "2026-12-24"), ("03/04/2026", us, "2026-03-04"), ("03/04/2026", de, "2026-04-03"),
    ("03.04.2026", us, "2026-04-03"), ("24 Dec 2026", de, "2026-12-24"), ("December 24th, 2026", de, "2026-12-24"),
    ("24. Dezember 2026", us, "2026-12-24"), ("3. März 2026", us, "2026-03-03"), ("24 de diciembre de 2026", us, "2026-12-24"),
    ("Thu, 24 Dec 2026", us, "2026-12-24"), ("24 Dec", us, "2026-12-24"), ("28 Dec", us, "2025-12-28"), ("24.12.", de, "2026-12-24"),
    ("20261224", us, "2026-12-24"), ("2026年12月24日", us, "2026-12-24"), ("yesterday", us, "2026-12-26"), ("Dec 2026", us, nil),
    ("31.02.2026", de, nil), ("12,50", de, nil), ("soon", us, nil), ("", us, nil), ("24", us, nil), ("5.5.1998", de, "1998-05-05"),
    ("5.5.98", de, "1998-05-05"), ("29 Feb", us, "2024-02-29"),
]
for (typed, l, want) in days {
    let got = Day.read(typed, today: "2026-12-27", locale: l)
    check(got == want, "date \(typed) in \(l.identifier) -> \(got ?? "nil")")
    if let got { for l in [de, us, Locale(identifier: "fr_FR"), Locale(identifier: "ja_JP"), .current] {
        check(Day.read(Day.text(got, locale: l), locale: l) == got, "round trip \(Day.text(got, locale: l))")
    } }
}

var r = Receipt(file: "IMG_1.jpg", hash: "x", shop: "Café Müller", amount: Money(value: 12.5, currency: "€"), day: "2026-12-24")
for q in ["muller 12,50", "12.50 cafe", "december müller", "2026-12-24 img", "24.12.2026 €"] { check(matches(q, r.searchText), "search \(q)") }
check(!matches("muller 13", r.searchText), "search must need every word")

// Storing: delete, undo, restart, damage.
let dir = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent(UUID().uuidString)
var binned: [String] = []
let bin: (URL) throws -> Void = { binned.append($0.lastPathComponent); try FileManager.default.removeItem(at: $0) }
let pdf = PDFDocument(); pdf.insert(PDFPage(), at: 0)
let data = pdf.dataRepresentation()!
let lib = try Library(folder: dir, trash: bin)
let a = try lib.store(name: "a.pdf", data: data, hash: Library.hash(data)), b = try lib.store(name: "b", data: data, hash: "b")
check(b.file == "b.pdf", "extension added")
check((try? lib.store(name: "x.pdf", data: Data("%PDF junk".utf8), hash: "")) == nil, "broken PDF refused")
check((try? lib.store(name: "x.txt", data: Data("hi".utf8), hash: "")) == nil, "text refused")
r = a; r.shop = "Kiosk"; r.amount = Money(value: Decimal(string: "1234567.89")!, currency: "€"); r.amountTyped = nil
var gone = b; gone.deleted = true
try lib.put([r, gone])
check(try Library(folder: dir, trash: bin).all == [r.id: r], "reload keeps values, drops deleted")
check(binned == ["b.pdf"], "deleted file trashed once")
let list = dir.appendingPathComponent("library.json")
_ = try Library(folder: dir, trash: bin)
try Data("{oops".utf8).write(to: list)
let hurt = try Library(folder: dir, trash: bin)
check(hurt.state == .damaged, "damage noticed")
try hurt.save()
check(try Data(contentsOf: list) == Data("{oops".utf8), "damaged file untouched")
try hurt.rebuild()
check(hurt.all == [r.id: r], "rebuilt from backup")
check(try FileManager.default.contentsOfDirectory(atPath: dir.path).contains { $0.hasPrefix("library damaged") }, "damaged file kept")
try FileManager.default.removeItem(at: dir)
print(failures == 0 ? "All checks passed" : "\(failures) failed")
exit(failures == 0 ? 0 : 1)

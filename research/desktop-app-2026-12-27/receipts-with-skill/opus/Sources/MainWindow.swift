import AppKit
import PDFKit
import UniformTypeIdentifiers

/// How the window was left. Kept beside the receipts, in layout.json.
private struct Layout: Codable {
    var frame: String
    var divider: Double
    var columns: [String]
    var widths: [Double]
    var sort: String
    var ascending: Bool
}

typealias Incoming = (name: String, load: () throws -> Data)

final class MainWindow: NSWindowController, NSWindowDelegate, NSTableViewDataSource, NSTableViewDelegate, NSTextFieldDelegate,
    NSSplitViewDelegate, NSToolbarDelegate, NSMenuItemValidation, NSToolbarItemValidation, NSSearchFieldDelegate {
    private let library: Library
    private let undo = UndoManager()
    private var rows: [UUID] = []
    private var haystacks: [UUID: String] = [:]
    /// The receipt whose values are in the fields. Text is always saved to this one, whatever is selected by then.
    private var shown: UUID?
    private var reloading = false

    private let table = ReceiptTable()
    private let split = NSSplitView()
    private let listMessage = NSTextField(wrappingLabelWithString: "")
    private let detail = NSView()
    private let detailMessage = NSTextField(labelWithString: "")
    private let shop = NSTextField(), amount = NSTextField(), day = NSTextField()
    private let amountHint = NSTextField(labelWithString: ""), dayHint = NSTextField(labelWithString: "")
    private let fileName = NSTextField(labelWithString: "")
    private let preview = Preview()
    private let status = NSTextField(labelWithString: ""), counter = NSTextField(labelWithString: "")
    private let searchItem = NSSearchToolbarItem(itemIdentifier: .init("search"))
    private let fieldEditor = FieldEditor()

    private let importQueue = DispatchQueue(label: "import", qos: .userInitiated)
    private var importing = 0
    private var arrived: [Incoming] = []
    var whenImported: (() -> Void)?
    var isImporting: Bool { importing > 0 || !arrived.isEmpty }

    init(library: Library) {
        self.library = library
        let w = DropWindow(contentRect: NSRect(x: 0, y: 0, width: 980, height: 660),
                           styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: true)
        super.init(window: w)
        w.title = "Receipts"
        w.minSize = NSSize(width: 720, height: 460)
        w.isRestorable = false
        w.tabbingMode = .disallowed
        w.delegate = self
        fieldEditor.isFieldEditor = true
        build(w)
        w.acceptDrops()
        w.dropped = { [weak self] in self?.take($0, dragged: true) }
        w.center()
        restoreLayout()
        reload(refilter: true)
        w.initialFirstResponder = table
    }
    required init?(coder: NSCoder) { fatalError() }

    // MARK: Building the window

    private func build(_ w: NSWindow) {
        for (id, title, width, ascending) in [("shop", "Shop", 180.0, true), ("amount", "Amount", 100, false), ("date", "Date", 120, false)] {
            let c = NSTableColumn(identifier: .init(id))
            c.title = title
            c.width = width
            c.minWidth = 60
            c.sortDescriptorPrototype = NSSortDescriptor(key: id, ascending: ascending)
            if id == "amount" { c.headerCell.alignment = .right }
            table.addTableColumn(c)
        }
        table.sortDescriptors = [NSSortDescriptor(key: "date", ascending: false)]
        table.allowsMultipleSelection = true
        table.columnAutoresizingStyle = .firstColumnOnlyAutoresizingStyle
        table.dataSource = self
        table.delegate = self
        table.target = self
        table.doubleAction = #selector(openClicked)
        table.onDelete = { [weak self] in self?.delete(self?.selection ?? []) }
        table.onReturn = { [weak self] in self?.editDetails(nil) }
        table.setAccessibilityLabel("Receipts")
        let menu = NSMenu()
        for (title, action) in [("Open", #selector(openReceipts)), ("Show in Finder", #selector(showInFinder)),
                                ("", nil), ("Delete", #selector(deleteReceipts))] as [(String, Selector?)] {
            let item = action == nil ? NSMenuItem.separator() : NSMenuItem(title: title, action: action, keyEquivalent: "")
            item.target = self
            item.tag = 1 // from the right-click menu: act on the clicked row
            menu.addItem(item)
        }
        table.menu = menu

        let scroll = NSScrollView()
        scroll.documentView = table
        scroll.hasVerticalScroller = true
        scroll.hasHorizontalScroller = true
        scroll.autohidesScrollers = true
        listMessage.alignment = .center
        listMessage.textColor = .secondaryLabelColor
        let left = NSView()
        fill(left, with: scroll)
        listMessage.translatesAutoresizingMaskIntoConstraints = false
        left.addSubview(listMessage)

        func label(_ s: String) -> NSTextField {
            let l = NSTextField(labelWithString: s)
            l.alignment = .right
            return l
        }
        for (field, name) in [(shop, "Shop"), (amount, "Amount"), (day, "Date")] {
            field.delegate = self
            field.usesSingleLineMode = true
            field.lineBreakMode = .byTruncatingTail
            field.cell?.isScrollable = true
            field.setAccessibilityLabel(name)
        }
        shop.placeholderString = "Where you bought it"
        amount.placeholderString = "For example " + Money(value: 12.5, currency: nil).text()
        day.placeholderString = "For example " + Day.text(Day.today())
        for hint in [amountHint, dayHint] {
            hint.font = .systemFont(ofSize: NSFont.smallSystemFontSize)
            hint.lineBreakMode = .byTruncatingTail
            hint.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
            // Always takes its line, so nothing moves when words appear.
            hint.heightAnchor.constraint(equalToConstant: 16).isActive = true
        }
        fileName.lineBreakMode = .byTruncatingMiddle
        fileName.textColor = .secondaryLabelColor
        fileName.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        let form = NSGridView(views: [[label("Shop:"), shop], [label("Amount:"), amount], [NSView(), amountHint],
                                      [label("Date:"), day], [NSView(), dayHint], [label("File:"), fileName]])
        form.rowSpacing = 4
        form.columnSpacing = 8
        form.column(at: 0).xPlacement = .trailing
        form.column(at: 0).width = 60
        form.column(at: 1).xPlacement = .fill
        form.rowAlignment = .firstBaseline
        form.row(at: 1).topPadding = 6
        for v in [form, preview, detailMessage] {
            v.translatesAutoresizingMaskIntoConstraints = false
            detail.addSubview(v)
        }
        detailMessage.textColor = .secondaryLabelColor

        split.isVertical = true
        split.dividerStyle = .thin
        split.delegate = self
        split.addArrangedSubview(left)
        split.addArrangedSubview(detail)
        split.setHoldingPriority(.init(260), forSubviewAt: 0)
        split.setHoldingPriority(.init(240), forSubviewAt: 1)

        let bar = NSView()
        let line = NSBox()
        line.boxType = .separator
        status.lineBreakMode = .byTruncatingTail
        status.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        counter.textColor = .secondaryLabelColor
        for v in [line, status, counter] {
            v.translatesAutoresizingMaskIntoConstraints = false
            bar.addSubview(v)
        }
        let content = NSView()
        for v in [split, bar] {
            v.translatesAutoresizingMaskIntoConstraints = false
            content.addSubview(v)
        }
        w.contentView = content
        NSLayoutConstraint.activate([
            split.topAnchor.constraint(equalTo: content.safeAreaLayoutGuide.topAnchor),
            split.leadingAnchor.constraint(equalTo: content.leadingAnchor), split.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            split.bottomAnchor.constraint(equalTo: bar.topAnchor),
            bar.leadingAnchor.constraint(equalTo: content.leadingAnchor), bar.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            bar.bottomAnchor.constraint(equalTo: content.bottomAnchor), bar.heightAnchor.constraint(equalToConstant: 30),
            line.topAnchor.constraint(equalTo: bar.topAnchor), line.leadingAnchor.constraint(equalTo: bar.leadingAnchor),
            line.trailingAnchor.constraint(equalTo: bar.trailingAnchor),
            status.leadingAnchor.constraint(equalTo: bar.leadingAnchor, constant: 14), status.centerYAnchor.constraint(equalTo: bar.centerYAnchor),
            counter.trailingAnchor.constraint(equalTo: bar.trailingAnchor, constant: -14), counter.centerYAnchor.constraint(equalTo: bar.centerYAnchor),
            status.trailingAnchor.constraint(lessThanOrEqualTo: counter.leadingAnchor, constant: -12),
            left.widthAnchor.constraint(greaterThanOrEqualToConstant: 280), detail.widthAnchor.constraint(greaterThanOrEqualToConstant: 340),
            listMessage.centerYAnchor.constraint(equalTo: left.centerYAnchor),
            listMessage.leadingAnchor.constraint(equalTo: left.leadingAnchor, constant: 24),
            listMessage.trailingAnchor.constraint(equalTo: left.trailingAnchor, constant: -24),
            form.topAnchor.constraint(equalTo: detail.topAnchor, constant: 14),
            form.leadingAnchor.constraint(equalTo: detail.leadingAnchor, constant: 14),
            form.trailingAnchor.constraint(equalTo: detail.trailingAnchor, constant: -14),
            preview.topAnchor.constraint(equalTo: form.bottomAnchor, constant: 12),
            preview.leadingAnchor.constraint(equalTo: detail.leadingAnchor), preview.trailingAnchor.constraint(equalTo: detail.trailingAnchor),
            preview.bottomAnchor.constraint(equalTo: detail.bottomAnchor),
            detailMessage.centerXAnchor.constraint(equalTo: detail.centerXAnchor), detailMessage.centerYAnchor.constraint(equalTo: detail.centerYAnchor),
        ])

        searchItem.searchField.placeholderString = "Shop, amount or date"
        searchItem.searchField.delegate = self
        let bar2 = NSToolbar(identifier: "main")
        bar2.delegate = self
        bar2.displayMode = .iconOnly
        w.toolbar = bar2

        table.nextKeyView = shop
        shop.nextKeyView = amount
        amount.nextKeyView = day
        day.nextKeyView = searchItem.searchField
        searchItem.searchField.nextKeyView = table
    }

    private func fill(_ outer: NSView, with v: NSView) {
        v.frame = outer.bounds
        v.autoresizingMask = [.width, .height]
        outer.addSubview(v)
    }

    private let toolbarItems: [NSToolbarItem.Identifier] =
        [.init("add"), .init("delete"), .init("finder"), .flexibleSpace, .init("zoom"), .init("search")]
    func toolbarAllowedItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] { toolbarItems }
    func toolbarDefaultItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] { toolbarItems }
    func toolbar(_ toolbar: NSToolbar, itemForItemIdentifier id: NSToolbarItem.Identifier, willBeInsertedIntoToolbar flag: Bool) -> NSToolbarItem? {
        func symbol(_ name: String, _ label: String) -> NSImage { NSImage(systemSymbolName: name, accessibilityDescription: label)! }
        func button(_ label: String, _ name: String, _ tip: String, _ action: Selector) -> NSToolbarItem {
            let item = NSToolbarItem(itemIdentifier: id)
            item.label = label
            item.toolTip = tip
            item.image = symbol(name, label)
            item.isBordered = true
            item.target = self
            item.action = action
            return item
        }
        switch id.rawValue {
        case "add": return button("Add", "plus", "Add receipts (⌘O)", #selector(addReceipts))
        case "delete": return button("Delete", "trash", "Delete (⌘⌫)", #selector(deleteReceipts))
        case "finder": return button("Show in Finder", "folder", "Show in Finder (⇧⌘R)", #selector(showInFinder))
        case "search": return searchItem
        case "zoom":
            let labels = ["Zoom Out", "Fit Width", "Zoom In"]
            let images = zip(["minus.magnifyingglass", "arrow.left.and.right.square", "plus.magnifyingglass"], labels).map(symbol)
            let group = NSToolbarItemGroup(itemIdentifier: id, images: images, selectionMode: .momentary, labels: labels,
                                           target: self, action: #selector(zoomPressed))
            group.label = "Zoom"
            for (item, tip) in zip(group.subitems, ["Zoom out (⌘-)", "Fit width (⌘9)", "Zoom in (⌘+)"]) { item.toolTip = tip }
            return group
        default: return nil
        }
    }

    // MARK: Layout between sessions

    private var layoutFile: URL { library.folder.appendingPathComponent("layout.json") }

    func saveLayout() {
        guard let w = window, let s = table.sortDescriptors.first else { return }
        let l = Layout(frame: NSStringFromRect(w.frame), divider: split.arrangedSubviews[0].frame.width,
                       columns: table.tableColumns.map(\.identifier.rawValue), widths: table.tableColumns.map { Double($0.width) },
                       sort: s.key!, ascending: s.ascending)
        try? JSONEncoder().encode(l).write(to: layoutFile, options: .atomic)
    }

    private func restoreLayout() {
        window!.layoutIfNeeded()
        guard let data = try? Data(contentsOf: layoutFile), let l = try? JSONDecoder().decode(Layout.self, from: data) else {
            split.setPosition(440, ofDividerAt: 0)
            window!.layoutIfNeeded()
            table.sizeToFit()
            return
        }
        // On a screen that is gone, keep the centred default.
        let frame = NSRectFromString(l.frame)
        if NSScreen.screens.contains(where: { $0.visibleFrame.intersection(frame).width > 200 && $0.visibleFrame.intersection(frame).height > 200 }) {
            window!.setFrame(frame, display: false)
        }
        window!.layoutIfNeeded()
        split.setPosition(l.divider, ofDividerAt: 0)
        window!.layoutIfNeeded()
        for (i, (id, width)) in zip(l.columns, l.widths).enumerated() {
            let from = table.column(withIdentifier: .init(id))
            guard from >= 0 else { continue }
            table.moveColumn(from, toColumn: i)
            table.tableColumns[i].width = width
        }
        if ["shop", "amount", "date"].contains(l.sort) {
            table.sortDescriptors = [NSSortDescriptor(key: l.sort, ascending: l.ascending)]
        }
    }

    // MARK: The list

    private var query: String { searchItem.searchField.stringValue }
    private var selection: [UUID] { table.selectedRowIndexes.map { rows[$0] } }

    private func haystack(_ r: Receipt) -> String {
        if let h = haystacks[r.id] { return h }
        let h = r.searchText
        haystacks[r.id] = h
        return h
    }

    /// `refilter` is off after an edit, so a receipt doesn't vanish because the word searched for was just changed.
    private func reload(select: [UUID]? = nil, refilter: Bool, resort: Bool = true) {
        let keep = Set(select ?? selection)
        if refilter {
            rows = library.all.values.filter { !$0.deleted && matches(query, haystack($0)) }.map(\.id)
        } else {
            rows.removeAll { library.all[$0]?.deleted ?? true }
        }
        if resort || refilter { sortRows() }
        reloading = true
        table.reloadData()
        table.selectRowIndexes(IndexSet(rows.indices.filter { keep.contains(rows[$0]) }), byExtendingSelection: false)
        reloading = false
        if select != nil, let first = table.selectedRowIndexes.first { table.scrollRowToVisible(first) }
        let total = library.all.values.filter { !$0.deleted }.count
        counter.stringValue = query.isEmpty ? (total == 1 ? "1 receipt" : "\(total) receipts") : "\(rows.count) of \(total) receipts"
        table.usesAlternatingRowBackgroundColors = !rows.isEmpty // stripes behind the message are hard to read
        listMessage.stringValue = !rows.isEmpty ? "" : total == 0
            ? "Drop receipts here\nPDFs or photos, or press ⌘O" : "No receipt matches “\(query)”"
        showDetail()
    }

    private func sortRows() {
        let by = table.sortDescriptors.first ?? NSSortDescriptor(key: "date", ascending: false)
        // Receipts without the value sort first either way: those are the ones still to fill in.
        func order<T: Comparable>(_ a: T?, _ b: T?) -> Bool? {
            guard a != b else { return nil }
            guard let a else { return true }
            guard let b else { return false }
            return by.ascending ? a < b : a > b
        }
        let all = library.all
        rows.sort { x, y in
            let a = all[x]!, b = all[y]!
            let first: Bool?
            switch by.key {
            case "shop":
                let c = a.title.localizedStandardCompare(b.title)
                first = c == .orderedSame ? nil : (c == .orderedAscending) == by.ascending
            case "amount": first = order(a.amount?.value, b.amount?.value)
            default: first = order(a.day, b.day)
            }
            return first ?? (a.added != b.added ? a.added > b.added : x.uuidString < y.uuidString)
        }
    }

    func numberOfRows(in tableView: NSTableView) -> Int { rows.count }

    func tableView(_ tableView: NSTableView, viewFor column: NSTableColumn?, row: Int) -> NSView? {
        guard let id = column?.identifier, let r = library.all[rows[row]] else { return nil }
        let cell = tableView.makeView(withIdentifier: id, owner: nil) as? NSTableCellView ?? {
            let c = NSTableCellView(), t = NSTextField(labelWithString: "")
            c.identifier = id
            c.textField = t
            t.lineBreakMode = .byTruncatingTail
            t.translatesAutoresizingMaskIntoConstraints = false
            if id.rawValue == "amount" {
                t.alignment = .right
                t.font = .monospacedDigitSystemFont(ofSize: NSFont.systemFontSize, weight: .regular)
            }
            c.addSubview(t)
            NSLayoutConstraint.activate([t.leadingAnchor.constraint(equalTo: c.leadingAnchor, constant: 2),
                                         t.trailingAnchor.constraint(equalTo: c.trailingAnchor, constant: -2),
                                         t.centerYAnchor.constraint(equalTo: c.centerYAnchor)])
            return c
        }()
        let (text, dim): (String, Bool)
        switch id.rawValue {
        case "shop": (text, dim) = (r.title, r.shop.isEmpty)
        case "amount": (text, dim) = (r.amountTyped.map { "⚠︎ " + $0 } ?? r.amountText, false)
        default: (text, dim) = (r.dayTyped.map { "⚠︎ " + $0 } ?? r.dayText, false)
        }
        cell.textField!.stringValue = text
        cell.textField!.toolTip = text
        cell.textField!.textColor = dim ? .secondaryLabelColor : .labelColor
        return cell
    }

    func tableView(_ tableView: NSTableView, sortDescriptorsDidChange old: [NSSortDescriptor]) {
        guard !reloading else { return }
        commitEditing()
        reload(refilter: false)
        if let first = table.selectedRowIndexes.first { table.scrollRowToVisible(first) }
    }

    func tableViewSelectionDidChange(_ notification: Notification) {
        if !reloading { showDetail() }
    }

    // MARK: The details

    private func showDetail() {
        let ids = selection
        let r = ids.count == 1 ? library.all[ids[0]] : nil
        shown = r?.id
        for v in detail.subviews { v.isHidden = (r == nil) != (v === detailMessage) }
        detailMessage.stringValue = ids.isEmpty ? (rows.isEmpty ? "" : "No receipt selected") : "\(ids.count) receipts selected"
        preview.show(r.map(library.url))
        guard let r else { return }
        for (field, text) in [(shop, r.shop), (amount, r.amountText), (day, r.dayText), (fileName, r.file)] where field.stringValue != text {
            field.stringValue = text
        }
        fileName.toolTip = r.file
        hint(amount)
        hint(day)
    }

    /// Says how the typed text is understood, before it is saved. Complaints wait until the person has left the field.
    private func hint(_ field: NSTextField, typing: Bool = false) {
        guard field !== shop else { return }
        let typed = field.stringValue.trimmingCharacters(in: .whitespaces)
        var text = "", bad = false
        if field === amount, !typed.isEmpty {
            if let m = Money.read(typed) {
                text = typing ? "Means " + m.text() : ""
                if m.value < 0 { text = typing ? text + ", money back" : "Money back" }
            } else {
                bad = true
                text = "Not read as an amount. Kept as you typed it."
            }
        } else if field === day, !typed.isEmpty {
            if let d = Day.read(typed) {
                text = (typing ? "Means " : "") + Day.text(d, "full") + (d > Day.today() ? ", still to come" : "")
            } else {
                bad = true
                text = "Not read as a date. Kept as you typed it."
            }
        }
        let label = field === amount ? amountHint : dayHint
        label.stringValue = bad && typing ? "" : text
        label.toolTip = label.stringValue
        label.textColor = bad ? .systemRed : .secondaryLabelColor
    }

    func controlTextDidChange(_ n: Notification) {
        guard let field = n.object as? NSTextField else { return }
        if field === searchItem.searchField { reload(refilter: true) } else { hint(field, typing: true) }
    }

    func controlTextDidEndEditing(_ n: Notification) {
        guard let field = n.object as? NSTextField, field !== searchItem.searchField,
              let id = shown, let old = library.all[id] else { return }
        var r = old
        let typed = field.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        var name = "Change Shop"
        if field === shop {
            r.shop = typed
        } else if field === amount, typed != old.amountText {
            r.amount = Money.read(typed)
            r.amountTyped = r.amount == nil && !typed.isEmpty ? typed : nil
            name = "Change Amount"
        } else if field === day, typed != old.dayText {
            r.day = Day.read(typed)
            r.dayTyped = r.day == nil && !typed.isEmpty ? typed : nil
            name = "Change Date"
        }
        if r != old { apply([r], name) } else { showDetail() }
        if field !== shop, field === amount ? r.amountTyped != nil : r.dayTyped != nil {
            announce((field === amount ? amountHint : dayHint).stringValue)
        }
    }

    func control(_ control: NSControl, textView: NSTextView, doCommandBy selector: Selector) -> Bool {
        if control === searchItem.searchField {
            guard selector == #selector(NSResponder.insertNewline) || selector == #selector(NSResponder.moveDown) else { return false }
            window!.makeFirstResponder(table)
            if table.selectedRow < 0, !rows.isEmpty { table.selectRowIndexes([0], byExtendingSelection: false) }
            return true
        }
        switch selector {
        case #selector(NSResponder.insertNewline):
            window!.makeFirstResponder(control === shop ? amount : control === amount ? day : table)
        case #selector(NSResponder.cancelOperation):
            if let r = shown.flatMap({ library.all[$0] }) {
                textView.string = control === shop ? r.shop : control === amount ? r.amountText : r.dayText
            }
            window!.makeFirstResponder(table)
        default: return false
        }
        return true
    }

    func commitEditing() {
        guard let editor = window?.firstResponder as? NSTextView, let field = editor.delegate as? NSTextField,
              [shop, amount, day].contains(field) else { return }
        window!.makeFirstResponder(table)
    }

    // MARK: Changing receipts. Adding, editing and deleting are all "put these versions", so undo is one thing.

    private func apply(_ new: [Receipt], _ name: String) {
        let old = new.compactMap { library.all[$0.id] }
        undo.registerUndo(withTarget: self) { me in
            me.commitEditing()
            me.apply(old, name)
        }
        undo.setActionName(name)
        if undo.isUndoing || undo.isRedoing { say("\(undo.isUndoing ? "Undone" : "Redone"): \(name)") } else { status.stringValue = "" }
        for r in new { haystacks[r.id] = nil }
        let position = rows.firstIndex { id in new.contains { $0.id == id && $0.deleted } }
        let wasSelected = Set(selection)
        attempt { try library.put(new) }

        if let position {
            // Stay where the deleted rows were: the next one down, or the last one.
            let gone = Set(new.map(\.id))
            let next = rows[position...].first { !gone.contains($0) } ?? rows[..<position].last
            let untouched = wasSelected.subtracting(gone)
            reload(select: untouched.isEmpty ? next.map { [$0] } ?? [] : nil, refilter: false)
            return
        }
        let back = zip(old, new).contains { $0.deleted && !$1.deleted }
        if back || new.contains(where: { !rows.contains($0.id) }) {
            // Never bring something in where a search hides it.
            if new.contains(where: { !matches(query, haystack($0)) }) { searchItem.searchField.stringValue = "" }
            reload(select: new.map(\.id), refilter: true)
        } else if NSApp.currentEvent?.type == .leftMouseDown, !undo.isUndoing, !undo.isRedoing {
            // The edit ended because of a click, perhaps on a row: don't move rows from under the pointer.
            reload(refilter: false, resort: false)
        } else {
            reload(select: new.map(\.id), refilter: false)
        }
    }

    private func attempt(_ work: () throws -> Void) {
        do { try work() } catch {
            let a = NSAlert()
            a.alertStyle = .critical
            a.messageText = "Your last change is not saved yet"
            a.informativeText = "\(error.localizedDescription)\n\nIt is still in the window, and saving is tried again with the next change and when you quit."
            a.beginSheetModal(for: window!)
        }
    }

    private func delete(_ ids: [UUID]) {
        guard !ids.isEmpty else { return NSSound.beep() }
        commitEditing()
        let gone = ids.compactMap { library.all[$0] }.map { r in var r = r; r.deleted = true; return r }
        apply(gone, gone.count == 1 ? "Delete Receipt" : "Delete \(gone.count) Receipts")
        say(gone.count == 1 ? "Deleted “\(gone[0].title)”. ⌘Z brings it back." : "Deleted \(gone.count) receipts. ⌘Z brings them back.")
    }

    private func say(_ text: String) {
        status.stringValue = text
        status.toolTip = text
        announce(text)
    }

    private func announce(_ text: String) {
        NSAccessibility.post(element: window!, notification: .announcementRequested,
                             userInfo: [.announcement: text, .priority: NSAccessibilityPriorityLevel.medium.rawValue])
    }

    // MARK: Taking files in

    func take(files: [URL]) {
        take(files.map { url in (url.lastPathComponent, {
            if (try? url.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true {
                throw Refusal("“\(url.lastPathComponent)” is a folder; drop the files in it instead")
            }
            return try Data(contentsOf: url)
        }) })
    }

    /// One way in for drops and Paste: files, promised files (Photos, Mail), then bare picture data.
    func take(_ board: NSPasteboard, dragged: Bool) {
        // AppKit raises an exception when a promise is called in outside a drag.
        let kinds: [AnyClass] = dragged ? [NSFilePromiseReceiver.self, NSURL.self] : [NSURL.self]
        let objects = board.readObjects(forClasses: kinds, options: [.urlReadingFileURLsOnly: true]) ?? []
        let promises = objects.compactMap { $0 as? NSFilePromiseReceiver }
        let urls = objects.compactMap { $0 as? URL }
        if !urls.isEmpty { take(files: urls) }
        for promise in promises { receive(promise) }
        guard objects.isEmpty else { return }
        let pictures = (board.pasteboardItems ?? []).compactMap { item -> Incoming? in
            guard let type = item.availableType(from: droppedPictureTypes), let data = item.data(forType: type) else { return nil }
            return (type == .pdf ? "Document" : "Picture", { data })
        }
        if pictures.isEmpty { say("Nothing added: that is not a PDF or photo.") } else { take(pictures) }
    }

    private func receive(_ promise: NSFilePromiseReceiver) {
        let place = library.folder.appendingPathComponent("Incoming/\(UUID().uuidString)")
        do { try FileManager.default.createDirectory(at: place, withIntermediateDirectories: true) } catch {
            return say("Nothing added: \(error.localizedDescription)")
        }
        say("Waiting for the file…")
        promise.receivePromisedFiles(atDestination: place, options: [:], operationQueue: .main) { [weak self] url, error in
            guard let self else { return }
            let data = Result { if let error { throw error }; return try Data(contentsOf: url) }
            try? FileManager.default.removeItem(at: url)
            rmdir(place.path) // only once it is empty: one promise can bring several files
            // Several photos arrive one by one; gather them so they are one step, and one undo.
            self.arrived.append((url.lastPathComponent, { try data.get() }))
            let count = self.arrived.count
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                guard self.arrived.count == count else { return }
                let all = self.arrived
                self.arrived = []
                self.take(all)
            }
        }
    }

    private func take(_ incoming: [Incoming]) {
        guard !incoming.isEmpty, library.state == .ready else { return }
        importing += 1
        say(incoming.count == 1 ? "Adding “\(incoming[0].name)”…" : "Adding \(incoming.count) files…")
        importQueue.async { [self] in
            var have = DispatchQueue.main.sync {
                Dictionary(library.all.values.filter { !$0.deleted }.map { ($0.hash, $0.id) }, uniquingKeysWith: { a, _ in a })
            }
            var added: [Receipt] = [], known: [(String, UUID)] = [], problems: [String] = []
            for (name, load) in incoming {
                autoreleasepool {
                    do {
                        let data = try load(), hash = Library.hash(data)
                        if let id = have[hash] { known.append((name, id)); return }
                        let r = try library.store(name: name, data: data, hash: hash)
                        have[hash] = r.id
                        added.append(r)
                    } catch { problems.append(error.localizedDescription.trimmingCharacters(in: CharacterSet(charactersIn: "."))) }
                }
            }
            DispatchQueue.main.async { [self] in
                finish(added, known, problems)
                importing -= 1
                if !isImporting { whenImported?() }
            }
        }
    }

    private func finish(_ added: [Receipt], _ known: [(String, UUID)], _ problems: [String]) {
        commitEditing()
        if !added.isEmpty {
            // First put in as deleted, so that undoing the add is the same step as deleting.
            attempt { try library.put(added.map { var r = $0; r.deleted = true; return r }) }
            apply(added, added.count == 1 ? "Add Receipt" : "Add \(added.count) Receipts")
            window!.makeFirstResponder(added.count == 1 ? shop : table)
        } else if let id = known.first?.1, let r = library.all[id], !r.deleted {
            if !matches(query, haystack(r)) { searchItem.searchField.stringValue = "" }
            reload(select: known.map(\.1), refilter: true)
            window!.makeFirstResponder(table)
        }
        var parts: [String] = []
        if added.count == 1 { parts.append("Added “\(added[0].file)”.") }
        if added.count > 1 { parts.append("Added \(added.count) receipts.") }
        if known.count == 1 { parts.append("“\(known[0].0)” is already here.") }
        if known.count > 1 { parts.append("\(known.count) files are already here.") }
        if !problems.isEmpty { parts.append("Not added: " + problems.joined(separator: "; ") + ".") }
        say(parts.joined(separator: " "))
    }

    // MARK: Commands

    /// From the right-click menu, the clicked row; it counts as the whole selection when it is part of it.
    private func targets(_ sender: Any?) -> [UUID] {
        guard (sender as? NSMenuItem)?.tag == 1, rows.indices.contains(table.clickedRow),
              !table.selectedRowIndexes.contains(table.clickedRow) else { return selection }
        return [rows[table.clickedRow]]
    }

    @objc func addReceipts(_ sender: Any?) {
        guard window!.attachedSheet == nil else { return }
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = true
        panel.allowedContentTypes = [.pdf, .image]
        panel.prompt = "Add"
        panel.beginSheetModal(for: window!) { [weak self] in if $0 == .OK { self?.take(files: panel.urls) } }
    }

    @objc func deleteReceipts(_ sender: Any?) {
        let event = NSApp.currentEvent
        // The second half of a double click would delete the next receipt.
        if let event, event.type == .leftMouseUp || event.type == .leftMouseDown, event.clickCount > 1 { return }
        // ⌘⌫ while typing belongs to the text.
        if event?.type == .keyDown, let text = window!.firstResponder as? NSText {
            return text.doCommand(by: #selector(NSResponder.deleteToBeginningOfLine))
        }
        if event?.type == .keyDown, event!.isARepeat { return }
        delete(targets(sender))
    }

    @objc private func openClicked() {
        if rows.indices.contains(table.clickedRow) { openReceipts(nil) }
    }
    @objc func openReceipts(_ sender: Any?) {
        for id in targets(sender) {
            if let r = library.all[id], !NSWorkspace.shared.open(library.url(r)) { say("“\(r.file)” could not be opened.") }
        }
    }
    @objc func showInFinder(_ sender: Any?) {
        NSWorkspace.shared.activateFileViewerSelecting(targets(sender).compactMap { library.all[$0] }.map(library.url))
    }
    @objc func editDetails(_ sender: Any?) {
        if shown != nil { window!.makeFirstResponder(shop) } else { NSSound.beep() }
    }
    @objc func find(_ sender: Any?) { searchItem.beginSearchInteraction() }
    @objc func paste(_ sender: Any?) { take(.general, dragged: false) }
    @objc func zoomIn(_ sender: Any?) { preview.zoomIn() }
    @objc func zoomOut(_ sender: Any?) { preview.zoomOut() }
    @objc func zoomActual(_ sender: Any?) { preview.actualSize() }
    @objc func zoomFit(_ sender: Any?) { preview.fit() }
    @objc private func zoomPressed(_ sender: NSToolbarItemGroup) {
        [preview.zoomOut, preview.fit, preview.zoomIn][sender.selectedIndex]()
    }

    private func allows(_ action: Selector?, _ sender: Any?) -> Bool {
        switch action {
        case #selector(deleteReceipts), #selector(openReceipts), #selector(showInFinder): return !targets(sender).isEmpty
        case #selector(editDetails): return shown != nil
        case #selector(zoomIn), #selector(zoomOut), #selector(zoomActual), #selector(zoomFit), #selector(zoomPressed):
            return shown != nil && preview.isShowing
        default: return true
        }
    }
    func validateMenuItem(_ item: NSMenuItem) -> Bool { allows(item.action, item) }
    func validateToolbarItem(_ item: NSToolbarItem) -> Bool { allows(item.action, item) }

    // MARK: Window

    func windowWillReturnUndoManager(_ window: NSWindow) -> UndoManager? { undo }
    func windowWillReturnFieldEditor(_ sender: NSWindow, to client: Any?) -> Any? {
        (client as? NSTextField).map { [shop, amount, day].contains($0) } == true ? fieldEditor : nil
    }
    func splitView(_ splitView: NSSplitView, canCollapseSubview subview: NSView) -> Bool { false }
}

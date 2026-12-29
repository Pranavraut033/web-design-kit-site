import AppKit
import PDFKit

/// The whole window takes drops; the views inside are kept from claiming them.
final class DropView: NSView {
    var onDrop: (NSPasteboard) -> Void = { _ in }
    override init(frame: NSRect) {
        super.init(frame: frame)
        registerForDraggedTypes([.fileURL, .URL, .string, .pdf, .png, .tiff, .init("public.jpeg"), .init("public.heic")]
            + NSFilePromiseReceiver.readableDraggedTypes.map { NSPasteboard.PasteboardType($0) })
    }
    required init?(coder: NSCoder) { fatalError() }
    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation { .copy }
    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool { onDrop(sender.draggingPasteboard); return true }
}

/// Otherwise a file dropped on a text field is typed into it as a path.
final class FieldEditor: NSTextView {
    override var acceptableDragTypes: [NSPasteboard.PasteboardType] { [] }
    override func updateDragTypeRegistration() { unregisterDraggedTypes() }
    // The menu's Delete has ⌘⌫ too and would swallow it even while disabled; views are asked first.
    override func performKeyEquivalent(with e: NSEvent) -> Bool {
        guard window?.firstResponder === self, e.keyCode == 51,
              e.modifierFlags.intersection([.command, .option, .control, .shift]) == .command else { return super.performKeyEquivalent(with: e) }
        deleteToBeginningOfLine(nil)
        return true
    }
}

final class ReceiptTable: NSTableView {
    var onDelete: () -> Void = {}
    var onOpen: () -> Void = {}
    override func keyDown(with e: NSEvent) {
        switch e.keyCode {
        case 51, 117: if !e.isARepeat { onDelete() }
        case 36, 76: onOpen()
        default: super.keyDown(with: e)
        }
    }
}

final class MainController: NSWindowController, NSWindowDelegate, NSTableViewDataSource, NSTableViewDelegate,
                            NSSearchFieldDelegate, NSMenuDelegate, NSMenuItemValidation {
    let store: Store
    let defaults: UserDefaults
    let undo = UndoManager()      // deleting and dates
    private let typing = UndoManager()  // text in the field being edited, forgotten when editing ends
    private(set) var rows: [Receipt] = []
    private(set) var shownID: UUID?

    let table = ReceiptTable()
    let search = NSSearchField()
    let shop = NSTextField()
    let amount = NSTextField()
    let date = NSDatePicker()
    let amountHint = NSTextField(labelWithString: "")
    let dateHint = NSTextField(labelWithString: "")
    let status = NSTextField(labelWithString: "Drop PDFs or photos here, or press ⌘O.")
    let placeholder = NSTextField(labelWithString: "")
    let preview = PDFView()
    let split = NSSplitView()
    private let form = NSView()
    private var deleteButton: NSButton!
    private let fieldEditor = FieldEditor()
    private var previewGeneration = 0
    private var reloading = false
    private var shownQuery = ""
    private let incoming: URL
    private let promiseQueue = OperationQueue()

    init(store: Store, defaults: UserDefaults = .standard) {
        self.store = store
        self.defaults = defaults
        incoming = store.dir.appendingPathComponent("incoming")
        let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 920, height: 620),
                              styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        super.init(window: window)
        window.title = "Receipts"
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.contentMinSize = NSSize(width: 700, height: 420)
        fieldEditor.isFieldEditor = true
        fieldEditor.allowsUndo = true
        build()
        window.center()
        window.setFrameAutosaveName("main")
        reload(select: [])
        window.initialFirstResponder = table
        // Undoing typed text changes the field without telling its delegate, so save it from here.
        for name in [Notification.Name.NSUndoManagerDidUndoChange, .NSUndoManagerDidRedoChange] {
            NotificationCenter.default.addObserver(self, selector: #selector(saveFields), name: name, object: typing)
            NotificationCenter.default.addObserver(self, selector: #selector(searchChanged), name: name, object: typing)
        }
    }
    required init?(coder: NSCoder) { fatalError() }

    // MARK: layout

    private func build() {
        let root = DropView(frame: window!.contentLayoutRect)
        root.onDrop = { [weak self] in self?.take($0) }
        window!.contentView = root

        search.placeholderString = "Search shop, amount, date"
        search.delegate = self
        search.target = self
        search.action = #selector(searchChanged)
        search.setAccessibilityLabel("Search receipts")
        let add = NSButton(title: "Add…", target: self, action: #selector(addReceipts(_:)))
        deleteButton = NSButton(title: "Delete", target: self, action: #selector(deleteClicked(_:)))

        for (key, title, width, ascending) in [("date", "Date", 100.0, false), ("shop", "Shop", 150.0, true), ("amount", "Amount", 90.0, false)] {
            let c = NSTableColumn(identifier: .init(key))
            c.title = title; c.width = width; c.minWidth = 60
            c.sortDescriptorPrototype = NSSortDescriptor(key: key, ascending: ascending)
            table.addTableColumn(c)
        }
        table.sortDescriptors = [NSSortDescriptor(key: defaults.string(forKey: "sortKey") ?? "date",
                                                  ascending: defaults.bool(forKey: "sortAscending"))]
        table.dataSource = self
        table.delegate = self
        table.allowsMultipleSelection = true
        table.allowsTypeSelect = false
        table.usesAlternatingRowBackgroundColors = true
        table.columnAutoresizingStyle = .noColumnAutoresizing
        table.target = self
        table.doubleAction = #selector(doubleClicked)
        table.onDelete = { [weak self] in self?.deleteSelected(nil) }
        table.onOpen = { [weak self] in self?.openSelected(nil) }
        table.autosaveName = "receipts"
        table.autosaveTableColumns = true
        table.setAccessibilityLabel("Receipts")
        let menu = NSMenu()
        menu.delegate = self
        table.menu = menu
        let scroll = NSScrollView()
        scroll.documentView = table
        scroll.hasVerticalScroller = true
        scroll.hasHorizontalScroller = true

        shop.placeholderString = "Shop name"
        amount.placeholderString = "e.g. 12.50 or € 12,50"
        shop.delegate = self
        amount.delegate = self
        date.datePickerStyle = .textFieldAndStepper
        date.datePickerElements = .yearMonthDay
        date.timeZone = TimeZone(identifier: "UTC")
        date.calendar = Calendar(identifier: .gregorian)
        date.target = self
        date.action = #selector(dateChanged)
        shop.setAccessibilityLabel("Shop")
        amount.setAccessibilityLabel("Amount")
        date.setAccessibilityLabel("Date")
        for h in [amountHint, dateHint] {
            h.font = .systemFont(ofSize: NSFont.smallSystemFontSize)
            h.textColor = .secondaryLabelColor
            h.lineBreakMode = .byTruncatingTail
            h.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        }
        let labels = ["Shop", "Amount", "Date"].map { NSTextField(labelWithString: $0) }

        preview.autoScales = true
        preview.backgroundColor = .underPageBackgroundColor
        preview.unregisterDraggedTypes()
        placeholder.textColor = .secondaryLabelColor
        placeholder.alignment = .center

        let right = NSView()
        split.isVertical = true
        split.dividerStyle = .thin
        split.addArrangedSubview(scroll)
        split.addArrangedSubview(right)
        split.setHoldingPriority(.defaultLow + 1, forSubviewAt: 0)

        status.lineBreakMode = .byTruncatingTail
        status.textColor = .secondaryLabelColor
        status.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        func put(_ v: NSView, in parent: NSView) { v.translatesAutoresizingMaskIntoConstraints = false; parent.addSubview(v) }
        [search, add, deleteButton, split, status].forEach { put($0, in: root) }
        [form, preview, placeholder].forEach { put($0, in: right) }
        (labels + [shop, amount, date, amountHint, dateHint]).forEach { put($0, in: form) }

        var c: [NSLayoutConstraint] = [
            search.topAnchor.constraint(equalTo: root.topAnchor, constant: 10),
            search.leadingAnchor.constraint(equalTo: root.leadingAnchor, constant: 10),
            search.widthAnchor.constraint(equalToConstant: 300),
            add.centerYAnchor.constraint(equalTo: search.centerYAnchor),
            add.trailingAnchor.constraint(equalTo: root.trailingAnchor, constant: -10),
            deleteButton.centerYAnchor.constraint(equalTo: search.centerYAnchor),
            deleteButton.trailingAnchor.constraint(equalTo: add.leadingAnchor, constant: -8),
            split.topAnchor.constraint(equalTo: search.bottomAnchor, constant: 10),
            split.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            split.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            split.bottomAnchor.constraint(equalTo: status.topAnchor, constant: -6),
            status.leadingAnchor.constraint(equalTo: root.leadingAnchor, constant: 10),
            status.trailingAnchor.constraint(equalTo: root.trailingAnchor, constant: -10),
            status.bottomAnchor.constraint(equalTo: root.bottomAnchor, constant: -6),
            scroll.widthAnchor.constraint(greaterThanOrEqualToConstant: 260),
            right.widthAnchor.constraint(greaterThanOrEqualToConstant: 340),
            form.topAnchor.constraint(equalTo: right.topAnchor),
            form.leadingAnchor.constraint(equalTo: right.leadingAnchor),
            form.trailingAnchor.constraint(equalTo: right.trailingAnchor),
            form.heightAnchor.constraint(equalToConstant: 140),
            preview.topAnchor.constraint(equalTo: form.bottomAnchor),
            preview.leadingAnchor.constraint(equalTo: right.leadingAnchor),
            preview.trailingAnchor.constraint(equalTo: right.trailingAnchor),
            preview.bottomAnchor.constraint(equalTo: right.bottomAnchor),
            placeholder.centerXAnchor.constraint(equalTo: preview.centerXAnchor),
            placeholder.centerYAnchor.constraint(equalTo: preview.centerYAnchor),
        ]
        for (i, field) in [shop, amount, date].enumerated() {
            c += [
                labels[i].leadingAnchor.constraint(equalTo: form.leadingAnchor, constant: 12),
                labels[i].firstBaselineAnchor.constraint(equalTo: field.firstBaselineAnchor),
                field.leadingAnchor.constraint(equalTo: form.leadingAnchor, constant: 78),
            ]
        }
        c += [
            shop.topAnchor.constraint(equalTo: form.topAnchor, constant: 4),
            shop.trailingAnchor.constraint(equalTo: form.trailingAnchor, constant: -12),
            amount.topAnchor.constraint(equalTo: shop.bottomAnchor, constant: 8),
            amount.widthAnchor.constraint(equalToConstant: 160),
            amountHint.topAnchor.constraint(equalTo: amount.bottomAnchor, constant: 2),
            amountHint.leadingAnchor.constraint(equalTo: amount.leadingAnchor),
            amountHint.trailingAnchor.constraint(lessThanOrEqualTo: form.trailingAnchor, constant: -8),
            date.topAnchor.constraint(equalTo: amountHint.bottomAnchor, constant: 8),
            dateHint.topAnchor.constraint(equalTo: date.bottomAnchor, constant: 2),
            dateHint.leadingAnchor.constraint(equalTo: date.leadingAnchor),
            dateHint.trailingAnchor.constraint(lessThanOrEqualTo: form.trailingAnchor, constant: -8),
        ]
        NSLayoutConstraint.activate(c)
        shop.nextKeyView = amount
        amount.nextKeyView = date
        date.nextKeyView = search
        search.nextKeyView = table
        table.nextKeyView = shop

        root.layoutSubtreeIfNeeded()
        if defaults.object(forKey: "NSSplitView Subview Frames main") == nil { split.setPosition(430, ofDividerAt: 0) }
        split.autosaveName = "main"
    }

    // MARK: list

    /// Rebuilds the list. Selection follows the receipts, not row numbers, and never includes hidden ones.
    func reload(select ids: Set<UUID>) {
        let d = table.sortDescriptors.first
        shownQuery = search.currentEditor()?.string ?? search.stringValue
        rows = sorted(store.live.filter { matches($0, shownQuery) }, by: d?.key ?? "date", ascending: d?.ascending ?? false)
        reloading = true
        table.reloadData()
        table.selectRowIndexes(IndexSet(rows.indices.filter { ids.contains(rows[$0].id) }), byExtendingSelection: false)
        reloading = false
        showDetail()
    }

    var selectedIDs: Set<UUID> { Set(table.selectedRowIndexes.filter { $0 < rows.count }.map { rows[$0].id }) }

    func numberOfRows(in tableView: NSTableView) -> Int { rows.count }

    func tableView(_ t: NSTableView, viewFor column: NSTableColumn?, row: Int) -> NSView? {
        let key = column!.identifier
        let cell = (t.makeView(withIdentifier: key, owner: nil) as? NSTableCellView) ?? {
            let cell = NSTableCellView()
            let text = NSTextField(labelWithString: "")
            text.lineBreakMode = .byTruncatingTail
            text.translatesAutoresizingMaskIntoConstraints = false
            cell.addSubview(text)
            cell.textField = text
            cell.identifier = key
            NSLayoutConstraint.activate([text.leadingAnchor.constraint(equalTo: cell.leadingAnchor, constant: 2),
                                         text.trailingAnchor.constraint(equalTo: cell.trailingAnchor, constant: -2),
                                         text.centerYAnchor.constraint(equalTo: cell.centerYAnchor)])
            if key.rawValue == "amount" { text.alignment = .right }
            return cell
        }()
        fill(cell, row: row, key: key.rawValue)
        return cell
    }

    private func fill(_ cell: NSTableCellView, row: Int, key: String) {
        let r = rows[row], text = cell.textField!
        text.textColor = key == "shop" && r.shop.isEmpty ? .secondaryLabelColor : .labelColor
        text.stringValue = key == "date" ? displayDay(r.date) : key == "amount" ? r.amount : r.shop.isEmpty ? r.originalName : r.shop
        cell.toolTip = text.stringValue
    }

    /// Redraws one row in place: no re-sort or re-filter while its values are being typed.
    private func refreshRow(_ id: UUID) {
        guard let i = rows.firstIndex(where: { $0.id == id }), let r = store.all.first(where: { $0.id == id }) else { return }
        rows[i] = r
        for (col, column) in table.tableColumns.enumerated() {
            if let cell = table.view(atColumn: col, row: i, makeIfNecessary: false) as? NSTableCellView {
                fill(cell, row: i, key: column.identifier.rawValue)
            }
        }
    }

    func tableView(_ t: NSTableView, sortDescriptorsDidChange old: [NSSortDescriptor]) {
        guard let d = t.sortDescriptors.first else { return }
        defaults.set(d.key, forKey: "sortKey")
        defaults.set(d.ascending, forKey: "sortAscending")
        reload(select: selectedIDs)
    }

    func tableViewSelectionDidChange(_ notification: Notification) { if !reloading { showDetail() } }

    // MARK: detail

    private var selectedReceipt: Receipt? { table.selectedRowIndexes.count == 1 ? rows[table.selectedRow] : nil }

    private func showDetail() {
        deleteButton.isEnabled = !table.selectedRowIndexes.isEmpty
        let r = selectedReceipt
        form.isHidden = r == nil
        preview.isHidden = r == nil
        placeholder.isHidden = r != nil
        let n = table.selectedRowIndexes.count
        placeholder.stringValue = n > 1 ? "\(n) receipts selected"
            : rows.isEmpty ? (store.live.isEmpty ? "No receipts yet. Drop a PDF or photo here." : "Nothing matches the search.")
            : "Select a receipt"
        let changed = r?.id != shownID
        shownID = r?.id
        if changed { typing.removeAllActions() }
        if let r {
            if changed || shop.currentEditor() == nil { shop.stringValue = r.shop }
            if changed || amount.currentEditor() == nil { amount.stringValue = r.amount; showAmountHint() }
            date.dateValue = isoDay.date(from: r.date) ?? Date()
            showDateHint(r.date)
        }
        if changed { loadPreview(r) }
    }

    private func showAmountHint() {
        let text = amount.stringValue.trimmingCharacters(in: .whitespaces)
        if text.isEmpty { amountHint.stringValue = "No amount entered" }
        else if let v = parseAmount(text) { amountHint.stringValue = "Read as \(formatAmount(v))" }
        else { amountHint.stringValue = "Not read as a number. Kept as typed." }
        amountHint.toolTip = amountHint.stringValue
    }

    private func showDateHint(_ day: String) {
        dateHint.stringValue = day > todayString() ? "This date is in the future." : displayDay(day)
    }

    private func loadPreview(_ r: Receipt?) {
        previewGeneration += 1
        let generation = previewGeneration
        preview.document = nil
        guard let r else { return }
        let url = store.url(r)
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            var doc: PDFDocument?
            if url.pathExtension == "pdf" {
                doc = PDFDocument(url: url)
            } else if let src = CGImageSourceCreateWithURL(url as CFURL, nil),
                      let image = CGImageSourceCreateThumbnailAtIndex(src, 0, [
                        kCGImageSourceCreateThumbnailFromImageAlways: true,
                        kCGImageSourceCreateThumbnailWithTransform: true,
                        kCGImageSourceThumbnailMaxPixelSize: 3000] as CFDictionary),
                      let page = PDFPage(image: NSImage(cgImage: image, size: NSSize(width: image.width, height: image.height))) {
                doc = PDFDocument()
                doc?.insert(page, at: 0)
            }
            DispatchQueue.main.async { [weak self] in
                guard let self, generation == self.previewGeneration else { return }
                self.preview.document = doc
                self.preview.autoScales = true
                self.unregisterDrops(self.preview)
                if doc == nil {
                    self.placeholder.stringValue = "The file for this receipt can’t be shown."
                    self.placeholder.isHidden = false
                }
            }
        }
    }

    private func unregisterDrops(_ v: NSView) {
        v.unregisterDraggedTypes()
        v.subviews.forEach(unregisterDrops)
    }

    // MARK: editing

    private func attempt(_ work: () throws -> Void) {
        do { try work() } catch {
            say("Couldn’t save: \(error.localizedDescription)")
            if window!.isVisible { NSAlert(error: error).beginSheetModal(for: window!) }
        }
    }

    func controlTextDidChange(_ n: Notification) {
        let field = n.object as AnyObject
        if field === search {
            searchChanged()
        } else {
            if field === amount { amountHint.stringValue = "" }
            saveFields()
        }
    }

    // Typing, the × button, Escape and undo all end up here.
    @objc private func searchChanged() {
        let query = search.currentEditor()?.string ?? search.stringValue
        guard query != shownQuery else { return }
        reload(select: selectedIDs)
    }

    @objc private func saveFields() {
        guard let id = shownID, shop.currentEditor() != nil || amount.currentEditor() != nil,
              let r = store.all.first(where: { $0.id == id }) else { return }
        // While a field is edited its editor holds the newest text.
        let newShop = shop.currentEditor()?.string ?? shop.stringValue
        let newAmount = amount.currentEditor()?.string ?? amount.stringValue
        guard (newShop, newAmount) != (r.shop, r.amount) else { return }
        attempt { try store.update(id) { $0.shop = newShop; $0.amount = newAmount } }
        refreshRow(id)
    }

    func controlTextDidEndEditing(_ n: Notification) {
        // All fields share one editor: kept, one field's undo would be applied to the next one's text.
        typing.removeAllActions()
        if n.object as AnyObject === amount { showAmountHint() }
    }

    /// Down arrow or Return in the search field moves into the results.
    func control(_ control: NSControl, textView: NSTextView, doCommandBy sel: Selector) -> Bool {
        guard control === search, sel == #selector(NSResponder.moveDown(_:)) || sel == #selector(NSResponder.insertNewline(_:)),
              !rows.isEmpty else { return false }
        if table.selectedRowIndexes.isEmpty { table.selectRowIndexes([0], byExtendingSelection: false) }
        window!.makeFirstResponder(table)
        return true
    }

    @objc func dateChanged() {
        guard let id = shownID else { return }
        setDate(id, isoDay.string(from: date.dateValue))
    }

    private func setDate(_ id: UUID, _ day: String) {
        guard let old = store.all.first(where: { $0.id == id })?.date, old != day else { return }
        attempt { try store.update(id) { $0.date = day } }
        undo.registerUndo(withTarget: self) { $0.setDate(id, old) }
        undo.setActionName("Change Date")
        refreshRow(id)
        if id == shownID { date.dateValue = isoDay.date(from: day) ?? date.dateValue; showDateHint(day) }
    }

    func windowWillReturnUndoManager(_ window: NSWindow) -> UndoManager? { window.firstResponder === fieldEditor ? typing : undo }
    func windowWillReturnFieldEditor(_ sender: NSWindow, to client: Any?) -> Any? { client is NSDatePicker ? nil : fieldEditor }

    // MARK: adding

    func say(_ message: String) {
        status.stringValue = message
        status.toolTip = message
        NSAccessibility.post(element: status, notification: .announcementRequested,
                             userInfo: [.announcement: message, .priority: NSAccessibilityPriorityLevel.medium.rawValue])
    }

    func add(_ urls: [URL]) {
        var added: [UUID] = [], same: [UUID] = [], rejected: [String] = [], failed: [String] = []
        for url in urls {
            do {
                let result = try store.add(url, today: todayString())
                if result.duplicate { same.append(result.receipt.id) } else { added.append(result.receipt.id) }
            } catch ImportError.notAReceipt {
                rejected.append(url.lastPathComponent)
            } catch {
                failed.append("\(url.lastPathComponent) (\(error.localizedDescription))")
            }
        }
        var parts: [String] = []
        if !rejected.isEmpty { parts.append("Not added, not a PDF or picture: \(rejected.joined(separator: ", ")).") }
        if !failed.isEmpty { parts.append("Couldn’t add: \(failed.joined(separator: ", ")).") }
        if !same.isEmpty { parts.append(same.count == 1 ? "Already in your receipts, now selected." : "\(same.count) were already in your receipts.") }
        if !added.isEmpty { parts.append("Added \(added.count), dated today.") }
        say(parts.joined(separator: " "))

        let targets = Set(added + same)
        guard !targets.isEmpty else { return }
        window!.makeFirstResponder(table)
        if !targets.isSubset(of: Set(store.live.filter { matches($0, search.stringValue) }.map(\.id))) { search.stringValue = "" }
        reload(select: targets)
        if let first = table.selectedRowIndexes.first { table.scrollRowToVisible(first) }
        if added.count == 1 && same.isEmpty { window!.makeFirstResponder(shop) }
    }

    /// Files, then promised files (Photos, Mail), then bare picture or PDF data.
    func take(_ pasteboard: NSPasteboard) {
        if let urls = pasteboard.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL], !urls.isEmpty {
            return add(urls)
        }
        if let promises = pasteboard.readObjects(forClasses: [NSFilePromiseReceiver.self]) as? [NSFilePromiseReceiver], !promises.isEmpty {
            receive(promises)
            return
        }
        for (type, ext) in [("com.adobe.pdf", "pdf"), ("public.jpeg", "jpg"), ("public.heic", "heic"), ("public.png", "png"), ("public.tiff", "tiff")] {
            if let data = pasteboard.data(forType: .init(type)) {
                let url = incoming.appendingPathComponent("Dropped picture.\(ext)")
                attempt {
                    try FileManager.default.createDirectory(at: incoming, withIntermediateDirectories: true)
                    try data.write(to: url)
                    add([url])
                    try? FileManager.default.removeItem(at: url)
                }
                return
            }
        }
        NSSound.beep()
        say("Not added: only PDFs and pictures can be kept here.")
    }

    /// One drop can promise many files: add them together once the last has arrived.
    private func receive(_ promises: [NSFilePromiseReceiver]) {
        say("Receiving…")
        let folder = incoming.appendingPathComponent(UUID().uuidString)
        var urls: [URL] = [], errors: [String] = [], expected = 0
        for (i, promise) in promises.enumerated() {
            let own = folder.appendingPathComponent("\(i)")
            try? FileManager.default.createDirectory(at: own, withIntermediateDirectories: true)
            promise.receivePromisedFiles(atDestination: own, options: [:], operationQueue: promiseQueue) { [weak self] url, error in
                DispatchQueue.main.async {
                    if let error { errors.append(error.localizedDescription) } else { urls.append(url) }
                    guard let self, urls.count + errors.count == expected else { return }
                    self.add(urls)
                    if !errors.isEmpty { self.say("Couldn’t receive \(errors.count): \(errors[0]) " + self.status.stringValue) }
                    try? FileManager.default.removeItem(at: folder)
                }
            }
            expected += max(promise.fileNames.count, 1)
        }
    }

    @objc func addReceipts(_ sender: Any?) {
        guard window!.attachedSheet == nil else { return }
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = true
        panel.allowedContentTypes = [.pdf, .image]
        panel.beginSheetModal(for: window!) { if $0 == .OK { self.add(panel.urls) } }
    }

    // MARK: deleting

    @objc func deleteClicked(_ sender: Any?) {
        // The second half of a double click must not delete the next receipt too.
        if let e = NSApp.currentEvent, e.type == .leftMouseUp || e.type == .leftMouseDown, e.clickCount > 1 { return }
        deleteSelected(sender)
    }

    @objc func deleteSelected(_ sender: Any?) {
        let ids = selectedIDs
        if !ids.isEmpty { setDeleted(ids, true) }
    }

    private func setDeleted(_ ids: Set<UUID>, _ deleted: Bool) {
        let place = table.selectedRowIndexes.first ?? 0
        window!.makeFirstResponder(table)
        var ok = false
        attempt { try store.setDeleted(ids, deleted); ok = true }
        guard ok else { return }
        undo.registerUndo(withTarget: self) { $0.setDeleted(ids, !deleted) }
        undo.setActionName(ids.count == 1 ? "Delete Receipt" : "Delete \(ids.count) Receipts")
        if deleted {
            reload(select: [])
            if !rows.isEmpty {
                let next = min(place, rows.count - 1)
                table.selectRowIndexes([next], byExtendingSelection: false)
                table.scrollRowToVisible(next)
            }
            say("Deleted \(ids.count == 1 ? "1 receipt" : "\(ids.count) receipts"). ⌘Z brings \(ids.count == 1 ? "it" : "them") back.")
        } else {
            if !ids.isSubset(of: Set(store.live.filter { matches($0, search.stringValue) }.map(\.id))) { search.stringValue = "" }
            reload(select: ids)
            if let first = table.selectedRowIndexes.first { table.scrollRowToVisible(first) }
            say("Brought back \(ids.count == 1 ? "1 receipt" : "\(ids.count) receipts").")
        }
    }

    // MARK: other actions

    @objc func openSelected(_ sender: Any?) {
        rows.filter { selectedIDs.contains($0.id) }.forEach { NSWorkspace.shared.open(store.url($0)) }
    }
    @objc private func doubleClicked() { if table.clickedRow >= 0 { openSelected(nil) } }
    @objc func revealSelected(_ sender: Any?) {
        NSWorkspace.shared.activateFileViewerSelecting(rows.filter { selectedIDs.contains($0.id) }.map { store.url($0) })
    }
    @objc func find(_ sender: Any?) { window!.makeFirstResponder(search) }
    @objc func zoomIn(_ sender: Any?) { preview.zoomIn(sender) }
    @objc func zoomOut(_ sender: Any?) { preview.zoomOut(sender) }
    @objc func zoomToFit(_ sender: Any?) { preview.autoScales = true }

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        let row = table.clickedRow
        guard row >= 0 else { menu.addItem(withTitle: "Add…", action: #selector(addReceipts(_:)), keyEquivalent: "").target = self; return }
        if !table.selectedRowIndexes.contains(row) { table.selectRowIndexes([row], byExtendingSelection: false) }
        window!.makeFirstResponder(table)
        for (title, action) in [("Open", #selector(openSelected(_:))), ("Show in Finder", #selector(revealSelected(_:))), ("Delete", #selector(deleteSelected(_:)))] {
            menu.addItem(withTitle: title, action: action, keyEquivalent: "").target = self
        }
    }

    func validateMenuItem(_ item: NSMenuItem) -> Bool {
        switch item.action {
        // While text is being edited, ⌘⌫ belongs to the text.
        case #selector(deleteSelected(_:)): return !(window!.firstResponder is NSText) && window!.firstResponder !== date && !selectedIDs.isEmpty
        case #selector(openSelected(_:)), #selector(revealSelected(_:)): return !selectedIDs.isEmpty
        case #selector(zoomIn(_:)), #selector(zoomOut(_:)), #selector(zoomToFit(_:)): return preview.document != nil
        default: return true
        }
    }
}

func makeMainMenu() -> NSMenu {
    let main = NSMenu()
    func menu(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
        let top = NSMenuItem(), sub = NSMenu(title: title)
        items.forEach { sub.addItem($0) }
        top.submenu = sub
        main.addItem(top)
        return sub
    }
    func item(_ title: String, _ action: String, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
        let i = NSMenuItem(title: title, action: Selector((action)), keyEquivalent: key)
        i.keyEquivalentModifierMask = mods
        return i
    }
    let name = "Receipts sonnet"
    _ = menu(name, [item("About \(name)", "orderFrontStandardAboutPanel:"), .separator(),
                    item("Hide \(name)", "hide:", "h"), item("Hide Others", "hideOtherApplications:", "h", [.command, .option]),
                    item("Show All", "unhideAllApplications:"), .separator(), item("Quit \(name)", "terminate:", "q")])
    _ = menu("File", [item("Add Receipts…", "addReceipts:", "o"), item("Open", "openSelected:", String(UnicodeScalar(NSDownArrowFunctionKey)!)),
                      item("Show in Finder", "revealSelected:", "r", [.command, .shift]), .separator(), item("Close Window", "performClose:", "w")])
    _ = menu("Edit", [item("Undo", "undo:", "z"), item("Redo", "redo:", "z", [.command, .shift]), .separator(),
                      item("Cut", "cut:", "x"), item("Copy", "copy:", "c"), item("Paste", "paste:", "v"),
                      item("Delete", "deleteSelected:", "\u{8}"), item("Select All", "selectAll:", "a"), .separator(), item("Find", "find:", "f")])
    _ = menu("View", [item("Zoom In", "zoomIn:", "+"), item("Zoom Out", "zoomOut:", "-"), item("Zoom to Fit", "zoomToFit:", "0")])
    NSApp.windowsMenu = menu("Window", [item("Minimize", "performMiniaturize:", "m"), item("Zoom", "performZoom:")])
    return main
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var controller: MainController?

    // Loaded here so it exists before files dropped on the Dock icon are delivered.
    func applicationWillFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = makeMainMenu()
        let dir = ProcessInfo.processInfo.environment["RECEIPTS_DATA_DIR"].map { URL(fileURLWithPath: $0) }
            ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent(Bundle.main.bundleIdentifier ?? "com.example.receipts2-sonnet")
        do {
            controller = MainController(store: try Store(dir: dir))
        } catch {
            let alert = NSAlert()
            alert.messageText = "Your receipts list can’t be opened"
            alert.informativeText = "Nothing has been changed. Repair or move receipts.json, then open the app again.\n\n\(error.localizedDescription)"
            alert.addButton(withTitle: "Quit")
            alert.addButton(withTitle: "Show in Finder")
            NSApp.activate()
            if alert.runModal() == .alertSecondButtonReturn {
                NSWorkspace.shared.activateFileViewerSelecting([dir.appendingPathComponent("receipts.json")])
            }
            exit(1)
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        controller?.showWindow(nil)
        NSApp.activate()
    }

    func application(_ sender: NSApplication, open urls: [URL]) {
        controller?.showWindow(nil)
        controller?.add(urls)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

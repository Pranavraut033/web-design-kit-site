import PDFKit
import SwiftUI
import UniformTypeIdentifiers

struct ContentView: View {
    @Bindable var store: Store
    @Environment(\.undoManager) private var undo
    @State private var order = [KeyPathComparator(\Receipt.day, order: .reverse)]
    @State private var isDropTarget = false

    private var shown: [Receipt] {
        store.receipts.filter { store.found.contains($0.id) }.sorted(using: order)
    }

    /// Only what is both selected and visible, so Delete can't reach a row hidden by the search.
    private var selected: [Receipt] { shown.filter { store.selection.contains($0.id) } }

    var body: some View {
        if let error = store.loadError {
            ContentUnavailableView {
                Label("Your receipts couldn’t be opened", systemImage: "exclamationmark.triangle")
            } description: {
                Text("Nothing has been changed or deleted. The saved list may be damaged.\n\(error)")
            } actions: {
                Button("Show in Finder") { NSWorkspace.shared.activateFileViewerSelecting([store.folder]) }
            }
            .frame(minWidth: 500, minHeight: 400)
        } else {
            main
        }
    }

    private var main: some View {
        Group {
            if store.receipts.isEmpty {
                ContentUnavailableView {
                    Label("No receipts yet", systemImage: "receipt")
                } description: {
                    Text("Drop PDFs or photos anywhere in this window.")
                } actions: {
                    Button("Add Receipts…") { store.isChoosingFiles = true }
                }
            } else {
                HSplitView {
                    list.frame(minWidth: 340, idealWidth: 420, maxWidth: .infinity, maxHeight: .infinity)
                    detail.frame(minWidth: 340, idealWidth: 540, maxWidth: .infinity, maxHeight: .infinity)
                }
            }
        }
        .frame(minWidth: 681, maxWidth: .infinity, minHeight: 400, maxHeight: .infinity)
        .searchable(text: $store.search, isPresented: $store.isSearching, prompt: "Shop, amount or date")
        .toolbar {
            Button("Add Receipts", systemImage: "plus") { store.isChoosingFiles = true }
                .help("Add PDFs or photos (⌘O)")
            Button("Delete", systemImage: "trash") { delete(Set(selected.map(\.id))) }
                .help("Move the selected receipts to the Trash")
                .disabled(selected.isEmpty)
        }
        .fileImporter(isPresented: $store.isChoosingFiles, allowedContentTypes: [.pdf, .image],
                      allowsMultipleSelection: true) { result in
            switch result {
            case .success(let urls): Task { await store.add(urls) }
            case .failure(let error): store.problem = error.localizedDescription
            }
        }
        .onDrop(of: [.fileURL, .pdf, .image], isTargeted: $isDropTarget) { providers in
            Task { await drop(providers) }
            return true
        }
        .overlay {
            if isDropTarget {
                RoundedRectangle(cornerRadius: 10)
                    .strokeBorder(.tint, lineWidth: 4)
                    .padding(4)
                    .allowsHitTesting(false)
            }
        }
        .alert("Something went wrong", isPresented: Binding(
            get: { store.problem != nil }, set: { if !$0 { store.problem = nil } }
        )) {} message: { Text(store.problem ?? "") }
    }

    private var list: some View {
        Table(shown, selection: $store.selection, sortOrder: $order) {
            TableColumn("Shop", value: \.title) { receipt in
                Text(receipt.title).foregroundStyle(receipt.shop.isEmpty ? .secondary : .primary)
            }
            TableColumn("Date", value: \.day) { Text($0.dateText).monospacedDigit() }
                .width(min: 80, ideal: 100)
            TableColumn("Amount", value: \.amountForSorting) { receipt in
                Text(receipt.amount == nil ? "–" : receipt.amountText)
                    .monospacedDigit()
                    .accessibilityLabel(receipt.amount == nil ? "No amount" : receipt.amountText)
            }
            .width(min: 70, ideal: 90)
            .alignment(.trailing)
        }
        .contextMenu(forSelectionType: Receipt.ID.self) { ids in
            if !ids.isEmpty {
                Button("Open") { open(ids) }
                Button("Show in Finder") { NSWorkspace.shared.activateFileViewerSelecting(urls(ids)) }
                Divider()
                Button("Delete", role: .destructive) { delete(ids) }
            }
        } primaryAction: { open($0) }
        .onDeleteCommand { delete(Set(selected.map(\.id))) }
        .overlay {
            if shown.isEmpty {
                ContentUnavailableView.search(text: store.search)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(.background)
            }
        }
    }

    @ViewBuilder private var detail: some View {
        if selected.count == 1 {
            DetailView(store: store, receipt: selected[0]).id(selected[0].id)
        } else if selected.count > 1 {
            ContentUnavailableView("\(selected.count) receipts selected", systemImage: "square.stack")
        } else {
            ContentUnavailableView("Select a receipt", systemImage: "receipt")
        }
    }

    private func urls(_ ids: Set<Receipt.ID>) -> [URL] {
        store.receipts.filter { ids.contains($0.id) }.map(store.url)
    }

    private func open(_ ids: Set<Receipt.ID>) {
        for url in urls(ids) where !NSWorkspace.shared.open(url) {
            store.problem = "This receipt’s file couldn’t be opened."
        }
    }

    private func delete(_ ids: Set<Receipt.ID>) { store.delete(ids, undo: undo) }

    /// Finder gives file addresses. Photos and browsers give the picture itself.
    private func drop(_ providers: [NSItemProvider]) async {
        let temporary = URL.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: temporary) }
        var urls: [URL] = []
        var unreadable = 0
        for (i, provider) in providers.enumerated() {
            if let url = await fileURL(from: provider) {
                urls.append(url)
            } else if let url = await copy(of: provider, in: temporary.appending(path: "\(i)")) {
                urls.append(url)
            } else {
                unreadable += 1
            }
        }
        await store.add(urls)
        if unreadable > 0 && store.problem == nil {
            store.problem = "\(unreadable) of the dropped items couldn’t be read. Save them as files first, then add those."
        }
    }

    private func fileURL(from provider: NSItemProvider) async -> URL? {
        guard provider.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) else { return nil }
        return await withCheckedContinuation { done in
            _ = provider.loadObject(ofClass: URL.self) { @Sendable url, _ in done.resume(returning: url) }
        }
    }

    private func copy(of provider: NSItemProvider, in folder: URL) async -> URL? {
        guard let type = [UTType.pdf, .image].first(where: { provider.hasItemConformingToTypeIdentifier($0.identifier) })
        else { return nil }
        return await withCheckedContinuation { done in
            _ = provider.loadFileRepresentation(forTypeIdentifier: type.identifier) { @Sendable source, _ in
                // The source vanishes when this closure returns, so copy it now.
                let target = source.map { folder.appending(path: $0.lastPathComponent) }
                do {
                    guard let source, let target else { return done.resume(returning: nil) }
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    try FileManager.default.copyItem(at: source, to: target)
                    done.resume(returning: target)
                } catch {
                    done.resume(returning: nil)
                }
            }
        }
    }
}

struct DetailView: View {
    let store: Store
    let receipt: Receipt
    @State private var amount: String
    @State private var document: PDFDocument?
    @State private var isLoaded = false
    @FocusState private var focus: Field?
    private enum Field { case shop, amount }

    init(store: Store, receipt: Receipt) {
        self.store = store
        self.receipt = receipt
        _amount = State(initialValue: Self.editable(receipt.amount))
    }

    private static func editable(_ amount: Decimal?) -> String {
        amount?.formatted(.number.precision(.fractionLength(2))) ?? ""
    }

    private var amountIsWrong: Bool {
        !amount.allSatisfy(\.isWhitespace) && parseAmount(amount) == nil
    }

    var body: some View {
        VStack(spacing: 0) {
            Form {
                TextField("Shop:", text: Binding(
                    get: { receipt.shop }, set: { new in store.update(receipt.id) { $0.shop = new } }))
                    .focused($focus, equals: .shop)
                TextField("Amount (\(receipt.currency)):", text: $amount)
                    .focused($focus, equals: .amount)
                    .onSubmit(tidyAmount)
                if amountIsWrong {
                    Text("Not saved. Type a number, such as \(Self.editable(12.5)).")
                        .font(.callout).foregroundStyle(.red)
                }
                DatePicker("Date:", selection: Binding(
                    get: { receipt.date }, set: { new in store.update(receipt.id) { $0.date = new } }),
                    displayedComponents: .date)
            }
            .padding()
            Divider()
            if let document {
                Preview(document: document)
                    .accessibilityLabel("Preview of \(receipt.originalName)")
            } else if !isLoaded {
                Color.clear
            } else {
                ContentUnavailableView("This file can’t be shown", systemImage: "doc.questionmark",
                                       description: Text("“\(receipt.originalName)” is missing or damaged."))
                    .frame(maxHeight: .infinity)
            }
        }
        // Saved on every keystroke, so switching rows or quitting can't lose it.
        .onChange(of: amount) {
            guard !amountIsWrong, parseAmount(amount) != receipt.amount else { return }
            store.update(receipt.id) { $0.amount = parseAmount(amount) }
        }
        .onChange(of: focus) { old, _ in if old == .amount { tidyAmount() } }
        // Here and not in init, which runs again on every keystroke.
        .task {
            document = loadDocument(store.url(of: receipt))
            isLoaded = true
        }
        .task(id: store.focusShop) {
            guard store.focusShop == receipt.id else { return }
            focus = .shop
            store.focusShop = nil
        }
    }

    private func tidyAmount() {
        if !amountIsWrong { amount = Self.editable(parseAmount(amount)) }
    }
}

struct Preview: NSViewRepresentable {
    let document: PDFDocument

    /// PDFView would otherwise catch files meant for the window.
    final class View: PDFView {
        override func registerForDraggedTypes(_ newTypes: [NSPasteboard.PasteboardType]) {}
    }

    func makeNSView(context: Context) -> View {
        let view = View()
        view.unregisterDraggedTypes()
        view.autoScales = true
        view.document = document
        return view
    }

    func updateNSView(_ view: View, context: Context) {}
}

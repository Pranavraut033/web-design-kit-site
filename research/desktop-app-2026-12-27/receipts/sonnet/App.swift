import PDFKit
import SwiftUI
import UniformTypeIdentifiers

@MainActor @Observable
final class Model {
    let store: Store
    var selection: UUID?
    var query = ""
    var pendingDelete: Receipt?
    var message: String?
    /// The newly imported receipt whose shop field should take focus.
    var focusShop: UUID?

    init() {
        let override = ProcessInfo.processInfo.environment["RECEIPTS_LIBRARY"]
        store = Store(folder: override.map { URL(fileURLWithPath: $0, isDirectory: true) }
            ?? URL.applicationSupportDirectory.appendingPathComponent("com.example.receipts-sonnet", isDirectory: true))
        message = store.loadError
    }

    func add(_ urls: [URL]) {
        let result = store.add(urls)
        if let first = result.added.first {
            query = ""
            selection = first
            focusShop = first
        }
        if !result.failures.isEmpty {
            message = "Not added:\n" + result.failures.joined(separator: "\n")
        }
    }

    func choose() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.pdf, .image]
        panel.allowsMultipleSelection = true
        panel.prompt = "Add"
        if panel.runModal() == .OK { add(panel.urls) }
    }

    func askToDelete() {
        pendingDelete = store.receipts.first { $0.id == selection }
    }

    func perform(_ work: () throws -> Void) {
        do { try work() } catch { message = error.localizedDescription }
    }
}

@main
struct ReceiptsApp: App {
    @State private var model = Model()

    var body: some Scene {
        Window("Receipts sonnet", id: "main") {
            ContentView(model: model)
                .frame(minWidth: 690, minHeight: 420)
        }
        .defaultSize(width: 900, height: 580)
        .commands {
            CommandGroup(replacing: .newItem) {
                Button("Add Receipts…") { model.choose() }
                    .keyboardShortcut("o")
                    .disabled(model.store.loadError != nil)
            }
            CommandGroup(after: .pasteboard) {
                Button("Move Receipt to Trash…") {
                    // In a text field Command-Delete keeps its usual editing meaning.
                    if let text = NSApp.keyWindow?.firstResponder as? NSText {
                        text.doCommand(by: #selector(NSResponder.deleteToBeginningOfLine(_:)))
                    } else {
                        model.askToDelete()
                    }
                }
                .keyboardShortcut(.delete)
                .disabled(model.selection == nil)
            }
        }
    }
}

struct ContentView: View {
    @Bindable var model: Model
    @State private var order = [KeyPathComparator(\Receipt.date, order: .reverse)]
    @State private var dropping = false

    var body: some View {
        Group {
            if model.store.receipts.isEmpty {
                ContentUnavailableView {
                    Label("No receipts yet", systemImage: "doc.text")
                } description: {
                    Text("Drop PDFs or photos here.")
                } actions: {
                    Button("Add Receipts…") { model.choose() }
                        .disabled(model.store.loadError != nil)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                HSplitView {
                    list.frame(minWidth: 410, maxWidth: .infinity, maxHeight: .infinity)
                    detail.frame(minWidth: 270, maxWidth: .infinity, maxHeight: .infinity)
                }
            }
        }
        .searchable(text: $model.query, prompt: "Shop, amount, date or file")
        .toolbar {
            Button("Add Receipts…", systemImage: "plus") { model.choose() }
                .help("Add Receipts (⌘O)")
                .disabled(model.store.loadError != nil)
        }
        .dropDestination(for: URL.self) { urls, _ in
            let fileURLs = urls.filter(\.isFileURL)
            model.add(fileURLs)
            return !fileURLs.isEmpty
        } isTargeted: { dropping = $0 }
        .overlay {
            if dropping {
                RoundedRectangle(cornerRadius: 10)
                    .strokeBorder(Color.accentColor, lineWidth: 4)
                    .padding(4)
                    .allowsHitTesting(false)
            }
        }
        .alert("Receipts", isPresented: Binding(get: { model.message != nil }, set: { if !$0 { model.message = nil } })) {
        } message: {
            Text(model.message ?? "")
        }
        .confirmationDialog(
            "Delete the receipt “\(model.pendingDelete.map { $0.shop.isEmpty ? $0.originalName : $0.shop } ?? "")”?",
            isPresented: Binding(get: { model.pendingDelete != nil }, set: { if !$0 { model.pendingDelete = nil } }),
            presenting: model.pendingDelete
        ) { receipt in
            Button("Move to Trash", role: .destructive) {
                model.perform { try model.store.delete(receipt.id) }
                if model.selection == receipt.id { model.selection = nil }
            }
        } message: { _ in
            Text("Its file goes to the Trash and its details are removed from the list.")
        }
    }

    private var list: some View {
        let rows = model.store.matching(model.query).sorted(using: order)
        return Table(rows, selection: $model.selection, sortOrder: $order) {
            TableColumn("Shop", value: \.shop) { r in
                Text(r.shop.isEmpty ? r.originalName : r.shop)
                    .foregroundStyle(r.shop.isEmpty ? .secondary : .primary)
            }
            .width(min: 80, ideal: 130)
            TableColumn("Date", value: \.date) { r in
                Text(r.date, format: .dateTime.day().month().year())
            }
            .width(min: 90, ideal: 100)
            TableColumn("Amount", value: \.sortAmount) { r in
                Text(r.amount.map { formatAmount($0) } ?? "—")
                    .monospacedDigit()
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
            .width(min: 70, ideal: 90)
        }
        .onDeleteCommand { model.askToDelete() }
        .overlay {
            if rows.isEmpty { ContentUnavailableView.search(text: model.query) }
        }
    }

    @ViewBuilder private var detail: some View {
        if let receipt = model.store.receipts.first(where: { $0.id == model.selection }) {
            // A fresh editor per receipt, so a draft can never be applied to another one.
            Editor(model: model, receipt: receipt).id(receipt.id)
        } else {
            Text("Select a receipt").foregroundStyle(.secondary)
        }
    }
}

struct Editor: View {
    let model: Model
    @State private var draft: Receipt
    @State private var amount: String
    @FocusState private var shopFocused: Bool

    init(model: Model, receipt: Receipt) {
        self.model = model
        _draft = State(initialValue: receipt)
        _amount = State(initialValue: receipt.amount.map { formatAmount($0) } ?? "")
    }

    private var amountInvalid: Bool {
        !amount.trimmingCharacters(in: .whitespaces).isEmpty && parseAmount(amount) == nil
    }

    var body: some View {
        VStack(spacing: 0) {
            Form {
                TextField("Shop", text: $draft.shop).focused($shopFocused)
                TextField("Amount", text: $amount)
                if amountInvalid {
                    Text("Not a number, so it is not saved. Example: \(formatAmount(12.5))")
                        .foregroundStyle(.red)
                }
                DatePicker("Date", selection: $draft.date, displayedComponents: .date)
            }
            .padding()
            preview.frame(maxWidth: .infinity, maxHeight: .infinity)
            HStack {
                Text(draft.originalName).lineLimit(1).truncationMode(.middle).foregroundStyle(.secondary)
                Spacer()
                Button("Open") { NSWorkspace.shared.open(model.store.url(of: draft)) }
                Button("Delete…", role: .destructive) { model.askToDelete() }
            }
            .padding(8)
        }
        // Save on every change: waiting for Return or focus loss loses edits on quit or row switch.
        .onChange(of: draft) { save() }
        .onChange(of: amount) {
            if amountInvalid { return }
            draft.amount = parseAmount(amount)
        }
        .onAppear {
            if model.focusShop == draft.id {
                model.focusShop = nil
                DispatchQueue.main.async { shopFocused = true }
            }
        }
    }

    private func save() {
        model.perform { try model.store.update(draft) }
    }

    @ViewBuilder private var preview: some View {
        let url = model.store.url(of: draft)
        if url.pathExtension == "pdf", FileManager.default.fileExists(atPath: url.path) {
            PDFPreview(url: url)
        } else if let image = NSImage(contentsOf: url) {
            Image(nsImage: image).resizable().scaledToFit()
                .accessibilityLabel("Receipt image \(draft.originalName)")
        } else {
            Text("The file is missing.").foregroundStyle(.secondary)
        }
    }
}

struct PDFPreview: NSViewRepresentable {
    let url: URL

    func makeNSView(context: Context) -> PDFView {
        let view = PDFView()
        view.autoScales = true
        view.document = PDFDocument(url: url)
        view.unregisterDraggedTypes() // let drops reach the window
        return view
    }

    func updateNSView(_ view: PDFView, context: Context) {}
}

import SwiftUI

@main
struct ReceiptsApp: App {
    @State private var store = Store()

    var body: some Scene {
        Window("Receipts opus", id: "main") {
            ContentView(store: store)
        }
        .defaultSize(width: 960, height: 640)
        .commands {
            CommandGroup(replacing: .newItem) {
                Button("Add Receipts…") { store.isChoosingFiles = true }
                    .keyboardShortcut("o")
                    .disabled(store.loadError != nil)
            }
            CommandGroup(after: .textEditing) {
                Button("Find Receipts") { store.isSearching = true }
                    .keyboardShortcut("f")
                    .disabled(store.loadError != nil)
            }
        }
    }
}

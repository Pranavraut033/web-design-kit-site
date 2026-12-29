import AppKit
import PDFKit

let droppedPictureTypes: [NSPasteboard.PasteboardType] = [.pdf, .png, .init("public.jpeg"), .init("public.heic"), .tiff]

/// The window itself takes drops, so every part of it does.
final class DropWindow: NSWindow {
    var dropped: ((NSPasteboard) -> Void)?
    private let outline = Outline()

    func acceptDrops() {
        // Links and text are let in only to be told that they can't be kept.
        registerForDraggedTypes([.fileURL, .URL, .string] + droppedPictureTypes
            + NSFilePromiseReceiver.readableDraggedTypes.map { NSPasteboard.PasteboardType($0) })
        outline.frame = contentView!.bounds
        outline.autoresizingMask = [.width, .height]
        outline.isHidden = true
        contentView!.addSubview(outline)
    }

    @objc func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        guard attachedSheet == nil else { return [] }
        outline.isHidden = false
        return .copy
    }
    @objc func draggingUpdated(_ sender: NSDraggingInfo) -> NSDragOperation { attachedSheet == nil ? .copy : [] }
    @objc func draggingExited(_ sender: NSDraggingInfo?) { outline.isHidden = true }
    @objc func draggingEnded(_ sender: NSDraggingInfo) { outline.isHidden = true }
    @objc func prepareForDragOperation(_ sender: NSDraggingInfo) -> Bool { true }
    @objc func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        outline.isHidden = true
        dropped?(sender.draggingPasteboard)
        return true
    }
}

private final class Outline: NSView {
    override func hitTest(_ point: NSPoint) -> NSView? { nil }
    override func draw(_ dirtyRect: NSRect) {
        NSColor.controlAccentColor.setStroke()
        let line = NSBezierPath(roundedRect: bounds.insetBy(dx: 4, dy: 4), xRadius: 8, yRadius: 8)
        line.lineWidth = 4
        line.stroke()
    }
}

/// Text fields would otherwise take a dropped file as text.
final class FieldEditor: NSTextView {
    override var acceptableDragTypes: [NSPasteboard.PasteboardType] { [] }
    override func updateDragTypeRegistration() { unregisterDraggedTypes() }
}

final class ReceiptTable: NSTableView {
    var onDelete: (() -> Void)?
    var onReturn: (() -> Void)?

    override func keyDown(with event: NSEvent) {
        switch event.specialKey {
        case .delete, .deleteForward, .backspace:
            // A held key must not run through the list.
            if !event.isARepeat { onDelete?() }
        case .carriageReturn, .enter: onReturn?()
        default: super.keyDown(with: event)
        }
    }
}

/// Shows PDFs and photos alike, so both can be zoomed in the same ways.
final class Preview: NSView {
    private final class View: PDFView {
        override func registerForDraggedTypes(_ newTypes: [NSPasteboard.PasteboardType]) {}
    }
    private let pdf = View()
    private let problem = NSTextField(wrappingLabelWithString: "")
    private var shown: URL?
    private static let queue = DispatchQueue(label: "preview", qos: .userInitiated)

    override init(frame: NSRect) {
        super.init(frame: frame)
        pdf.unregisterDraggedTypes()
        pdf.displayMode = .singlePageContinuous
        pdf.setAccessibilityLabel("Receipt")
        problem.alignment = .center
        problem.textColor = .secondaryLabelColor
        for v in [pdf, problem] {
            v.translatesAutoresizingMaskIntoConstraints = false
            addSubview(v)
        }
        NSLayoutConstraint.activate([
            pdf.leadingAnchor.constraint(equalTo: leadingAnchor), pdf.trailingAnchor.constraint(equalTo: trailingAnchor),
            pdf.topAnchor.constraint(equalTo: topAnchor), pdf.bottomAnchor.constraint(equalTo: bottomAnchor),
            problem.centerYAnchor.constraint(equalTo: centerYAnchor),
            problem.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 20),
            problem.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -20),
        ])
    }
    required init?(coder: NSCoder) { fatalError() }

    func show(_ url: URL?) {
        guard url != shown else { return }
        shown = url
        pdf.document = nil
        problem.stringValue = ""
        guard let url else { return }
        Self.queue.async { [weak self] in
            guard let self, DispatchQueue.main.sync(execute: { self.shown == url }) else { return }
            let document = Self.load(url)
            DispatchQueue.main.async {
                guard self.shown == url else { return }
                self.pdf.document = document
                self.fit()
                self.pdf.goToFirstPage(nil)
                if document == nil {
                    self.problem.stringValue = FileManager.default.fileExists(atPath: url.path)
                        ? "This file can’t be shown." : "The file is missing from the Receipts folder."
                }
            }
        }
    }

    private static func load(_ url: URL) -> PDFDocument? {
        if let d = PDFDocument(url: url) { return d }
        guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        let options = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                       kCGImageSourceShouldCacheImmediately: true, kCGImageSourceThumbnailMaxPixelSize: 4096] as CFDictionary
        let document = PDFDocument()
        // A scanned TIFF can hold several pages; in other formats further images are not pages.
        let pages = CGImageSourceGetType(source) as String? == "public.tiff" ? CGImageSourceGetCount(source) : 1
        for i in 0..<pages {
            guard let image = CGImageSourceCreateThumbnailAtIndex(source, i, options),
                  let page = PDFPage(image: NSImage(cgImage: image, size: NSSize(width: image.width / 2, height: image.height / 2)))
            else { continue }
            document.insert(page, at: document.pageCount)
        }
        return document.pageCount > 0 ? document : nil
    }

    var isShowing: Bool { pdf.document != nil }
    func zoomIn() { pdf.zoomIn(nil) }
    func zoomOut() { pdf.zoomOut(nil) }
    func actualSize() { pdf.scaleFactor = 1 }
    func fit() { pdf.autoScales = true }
}

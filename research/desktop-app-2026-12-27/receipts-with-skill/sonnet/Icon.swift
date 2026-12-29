import AppKit

let out = URL(fileURLWithPath: CommandLine.arguments[1])
try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
for base in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let px = base * scale
        let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                                   hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
        let t = NSAffineTransform(); t.scale(by: CGFloat(px) / 1024); t.concat()
        NSColor(red: 0.10, green: 0.52, blue: 0.46, alpha: 1).setFill()
        NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 184, yRadius: 184).fill()
        // paper with a torn lower edge
        let paper = NSBezierPath()
        paper.move(to: NSPoint(x: 302, y: 804))
        paper.line(to: NSPoint(x: 722, y: 804))
        paper.line(to: NSPoint(x: 722, y: 230))
        for i in 0..<6 {
            paper.line(to: NSPoint(x: 687 - i * 70, y: 278))
            paper.line(to: NSPoint(x: 652 - i * 70, y: 230))
        }
        paper.close()
        NSColor.white.setFill(); paper.fill()
        NSColor(white: 0.35, alpha: 1).setFill()
        for (y, w) in [(700, 300), (610, 220), (520, 260)] { NSRect(x: 362, y: y, width: w, height: 40).fill() }
        NSRect(x: 362, y: 370, width: 300, height: 70).fill()
        NSGraphicsContext.current?.flushGraphics()
        let name = "icon_\(base)x\(base)\(scale == 2 ? "@2x" : "").png"
        try rep.representation(using: .png, properties: [:])!.write(to: out.appendingPathComponent(name))
    }
}

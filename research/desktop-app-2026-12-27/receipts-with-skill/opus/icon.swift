import AppKit

// Draws the app icon into the .iconset folder given as the only argument.
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
for (points, scale) in [16, 32, 128, 256, 512].flatMap({ p in [(p, 1), (p, 2)] }) {
    let px = points * scale
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                               hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let t = NSAffineTransform()
    t.scale(by: CGFloat(px) / 1024)
    t.concat()

    let tile = NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 186, yRadius: 186)
    NSGradient(starting: NSColor(srgbRed: 0.10, green: 0.62, blue: 0.52, alpha: 1),
               ending: NSColor(srgbRed: 0.03, green: 0.38, blue: 0.40, alpha: 1))!.draw(in: tile, angle: -90)

    // A paper slip with a torn lower edge, three lines and a total.
    let paper = NSBezierPath()
    paper.move(to: NSPoint(x: 312, y: 806))
    paper.line(to: NSPoint(x: 712, y: 806))
    paper.line(to: NSPoint(x: 712, y: 250))
    for i in 1...8 { paper.line(to: NSPoint(x: 712 - i * 50, y: i % 2 == 1 ? 210 : 250)) }
    paper.close()
    NSColor.white.setFill()
    paper.fill()
    for (y, width, colour) in [(690, 280, 0.72), (600, 280, 0.72), (510, 190, 0.72)] {
        NSColor(white: colour, alpha: 1).setFill()
        NSBezierPath(roundedRect: NSRect(x: 372, y: y, width: width, height: 40), xRadius: 20, yRadius: 20).fill()
    }
    NSColor(srgbRed: 0.03, green: 0.42, blue: 0.42, alpha: 1).setFill()
    NSBezierPath(roundedRect: NSRect(x: 372, y: 330, width: 280, height: 84), xRadius: 24, yRadius: 24).fill()

    let name = "icon_\(points)x\(points)\(scale == 2 ? "@2x" : "").png"
    try rep.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(name))
}

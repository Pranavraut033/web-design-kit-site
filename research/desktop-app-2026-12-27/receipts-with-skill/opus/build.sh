#!/bin/bash
# ./build.sh        builds build/Receipts.app
# ./build.sh test   checks reading, searching and storing
set -euo pipefail
cd "$(dirname "$0")"
work=build/work
mkdir -p "$work"
export TMPDIR="$PWD/$work"
compile() { xcrun swiftc -swift-version 5 -enable-bare-slash-regex -O -target arm64-apple-macosx27.0 -module-cache-path "$work/modules" "$@"; }

if [ "${1:-}" = test ]; then
    compile Sources/Reading.swift Sources/Library.swift Tests/main.swift -o "$work/tests"
    "$work/tests" "$work"
    exit
fi

app=build/Receipts.app
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$work/Receipts.iconset"
compile Sources/*.swift -o "$app/Contents/MacOS/Receipts"
compile icon.swift -o "$work/icon"
"$work/icon" "$work/Receipts.iconset"
iconutil -c icns "$work/Receipts.iconset" -o "$app/Contents/Resources/Receipts.icns"
cp Info.plist "$app/Contents/Info.plist"
codesign --force --sign - "$app"
echo "Built $PWD/$app"

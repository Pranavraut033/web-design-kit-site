#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
app=build/Receipts.app
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" build/tmp
export TMPDIR="$PWD/build/tmp"
swiftc -O -parse-as-library -target arm64-apple-macosx27.0 -module-cache-path build/cache \
    Store.swift App.swift -o "$app/Contents/MacOS/Receipts"
cp Info.plist "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
echo "Built $PWD/$app"

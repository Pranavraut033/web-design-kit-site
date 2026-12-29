#!/bin/sh
# Builds build/Receipts.app. Everything it writes stays under this folder.
set -eu
cd "$(dirname "$0")"
APP=build/Receipts.app
mkdir -p build/tmp build/cache
export TMPDIR="$PWD/build/tmp"
rm -rf "$APP" build/AppIcon.iconset
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
FLAGS="-swift-version 5 -target arm64-apple-macos27.0 -module-cache-path build/cache"
swiftc $FLAGS -O Sources/*.swift -o "$APP/Contents/MacOS/Receipts"
swiftc $FLAGS Icon.swift -o build/makeicon
build/makeicon build/AppIcon.iconset
iconutil -c icns build/AppIcon.iconset -o "$APP/Contents/Resources/AppIcon.icns"
cp Info.plist "$APP/Contents/Info.plist"
codesign --force --sign - "$APP"
codesign --verify --strict "$APP"
echo "Built $PWD/$APP"

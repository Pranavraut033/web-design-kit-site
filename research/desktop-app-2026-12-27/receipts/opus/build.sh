#!/bin/bash
# ./build.sh        builds build/Receipts.app
# ./build.sh test   runs the checks (on a small throwaway disk image, so nothing lands in your Trash)
set -euo pipefail
cd "$(dirname "$0")"
root=$PWD
mkdir -p build/tmp
export TMPDIR=$root/build/tmp/
swift=(xcrun swiftc -O -swift-version 6 -default-isolation MainActor -target arm64-apple-macosx27.0 -module-cache-path build/cache)

if [[ ${1:-} == test ]]; then
	"${swift[@]}" Sources/Store.swift Tests/main.swift -o build/tests
	rm -f build/test.dmg
	mkdir -p build/disk
	hdiutil create -quiet -size 20m -fs APFS -volname ReceiptsTest build/test.dmg
	hdiutil attach -quiet -nobrowse -mountpoint build/disk build/test.dmg
	trap 'hdiutil detach -quiet "$root/build/disk"; rm -f "$root/build/test.dmg"' EXIT
	build/tests "$root/build/disk"
	exit
fi

app=build/Receipts.app
rm -rf "$app"
mkdir -p "$app/Contents/MacOS"
cp Info.plist "$app/Contents/"
"${swift[@]}" -parse-as-library Sources/*.swift -o "$app/Contents/MacOS/Receipts"
codesign --force --sign - "$app"
echo "Built $root/$app"

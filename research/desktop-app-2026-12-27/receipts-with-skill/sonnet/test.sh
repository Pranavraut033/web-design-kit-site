#!/bin/sh
# Model checks plus the real window driven by events. Takes keyboard focus for a few seconds.
set -eu
cd "$(dirname "$0")"
mkdir -p build/tmp build/cache
export TMPDIR="$PWD/build/tmp"
swiftc -swift-version 5 -target arm64-apple-macos27.0 -module-cache-path build/cache -suppress-warnings \
  Sources/Model.swift Sources/App.swift tests/main.swift -o build/receipts-tests
rm -rf build/test-run
mkdir -p build/test-run/home
export CFFIXED_USER_HOME="$PWD/build/test-run/home"
# Window and column autosave go to the real preferences whatever HOME says, so clear the test's own domain.
defaults delete receipts-tests >/dev/null 2>&1 || true
trap 'defaults delete receipts-tests >/dev/null 2>&1; rm -f "$HOME/Library/Preferences/receipts-tests.plist"' EXIT
build/receipts-tests 1 "$PWD/build/test-run"
build/receipts-tests 2 "$PWD/build/test-run"

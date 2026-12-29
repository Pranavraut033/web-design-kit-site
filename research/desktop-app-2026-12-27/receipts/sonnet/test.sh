#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
rm -rf build/test
mkdir -p build/test build/tmp
export TMPDIR="$PWD/build/tmp"
swiftc -Onone -module-cache-path build/cache Store.swift Tests/main.swift -o build/test/run
build/test/run "$PWD/build/test"

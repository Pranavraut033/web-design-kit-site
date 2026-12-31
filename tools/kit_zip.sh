#!/bin/sh
# The kit without the website, research and tests. Usage: sh tools/kit_zip.sh OUT.zip [COMMIT]
set -eu
git archive --format=zip --prefix=web-design-kit/ -o "$1" "${2:-HEAD}" \
  research/master-list.md research/open-items.md \
  .claude-plugin commands entries fonts hooks looks scenes skills vendor .github/banner.webp LICENSE README.md SPEC.md CHANGELOG.md

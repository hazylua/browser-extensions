#!/bin/sh
# Copies SELF Web, the stylesheets and fonts SELF's designs repository writes for HTML, into
# vendor/self-web/ and records the SELF version followed in DESIGN_SYSTEM_VERSION. The server and
# the extension's pages both draw with this one copy.
#
#   scripts/update-self-web.sh <path to a designs checkout>
#
# Check out the release tag first (git -C ../designs checkout v30.0.0), then read SELF's
# CHANGELOG.md from the version in DESIGN_SYSTEM_VERSION on and apply what changed to the
# components in server/src/shared/self/ and extension/src/shared/self.ts before committing.
#
# SELF Web is not MIT: it keeps the designs repository's licenses (PolyForm Noncommercial for
# code, CC BY-NC for content), copied in beside it, and the fonts keep theirs.
set -eu

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <path to a designs checkout>" >&2
  exit 2
fi

source_dir="$1/systems/self/impl/html-css-js"
target_dir="$(dirname "$0")/../vendor/self-web"
root_dir="$(dirname "$0")/.."

if [ ! -f "$source_dir/self-web.css" ]; then
  echo "no SELF Web in $source_dir" >&2
  exit 1
fi

rm -rf "$target_dir"
mkdir -p "$target_dir/fonts"
cp "$source_dir"/self-web.css "$source_dir"/tokens.css "$source_dir"/fonts.css \
  "$source_dir"/base.css "$source_dir"/components.css \
  "$source_dir"/utilities.css "$source_dir"/wordmark.js "$source_dir"/wordmark.d.ts \
  "$source_dir"/wordmark-LICENSE.txt "$target_dir/"
cp "$source_dir"/fonts/* "$target_dir/fonts/"
cp "$1/systems/self/brand/hazylua-icon.svg" "$target_dir/"
cp "$1/LICENSE" "$1/LICENSE-CONTENT" "$target_dir/"
cp "$source_dir/DESIGN_SYSTEM_VERSION" "$root_dir/DESIGN_SYSTEM_VERSION"

echo "SELF Web $(cat "$root_dir/DESIGN_SYSTEM_VERSION") copied to vendor/self-web/"

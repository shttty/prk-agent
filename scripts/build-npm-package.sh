#!/usr/bin/env bash
# Build the prk-agent npm package (.tgz for `npx` or `npm i -g`) from HEAD. Node cannot run TypeScript under
# node_modules, so the package holds compiled JavaScript, the built Web UI and, bundled, the whole locked
# production dependency tree with the Pi SDK patch (scripts/patch-pi.mjs) already applied: npm 12 ignores
# shrinkwrap files and may skip dependency install scripts, so nothing is left for the target to resolve or patch.
# Usage: scripts/build-npm-package.sh [OUT_DIR]   (default: dist/)
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
OUT_ARG=${1:-$ROOT/dist}
OUT=$(mkdir -p "$OUT_ARG" && cd "$OUT_ARG" && pwd)
cd "$ROOT"
[ -z "$(git status --porcelain -- . ':!dist')" ] || { echo "build-npm-package: commit first; the package holds HEAD only" >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
source=$work/source package=$work/package
mkdir -p "$source" "$package"
git archive HEAD | tar -x -C "$source"
# file: dependencies (utok-node) sit beside the checkout; mirror them beside the source and package trees.
node -e 'const { cpSync } = require("node:fs"); const { resolve } = require("node:path"); const [root, source] = process.argv.slice(1);
for (const spec of Object.values(require(`${root}/package.json`).dependencies)) if (spec.startsWith("file:"))
  cpSync(resolve(root, spec.slice(5)), resolve(source, spec.slice(5)), { recursive: true });' "$ROOT" "$source"

# Build in the source tree; the package only receives the output.
(cd "$source" && env -u NODE_ENV npm ci --include=dev --ignore-scripts --no-audit --no-fund)
(cd "$source/web" && env -u NODE_ENV npm ci --include=dev --no-audit --no-fund && env -u NODE_ENV npm run -s build)
(cd "$source" && node_modules/.bin/tsc -p tsconfig.package.json --outDir "$package")
# Python, shell and JSON files the code reads beside its modules, plus the .mjs files tsc leaves out because a
# .d.mts declares them; the .mjs files tsc wrote (with rewritten .ts imports) are kept.
tar -C "$source" -c --exclude='*.ts' --exclude='*.mts' src shared | tar -x --skip-old-files -C "$package"
mkdir -p "$package/web"
cp -a "$source/web/dist" "$package/web/dist"
cp -a "$source/vendor" "$source/browser-extension" "$source/LICENSE" "$source/README.md" "$package/"
cp -a "$source/scripts/prk.sh" "$source/scripts/token-meter.cjs" "$package/scripts/"
if grep -rlE --include='*.js' --include='*.mjs' "^\s*(import|export|\\}).*from\s*['\"]\.{1,2}/[^'\"]*\.ts['\"]" "$package/src" "$package/shared" "$package/scripts"; then
  echo "build-npm-package: the files above still import TypeScript, which Node refuses under node_modules" >&2; exit 1
fi

# rg and fd for a fresh home's local instance (linux x86_64): the official musl releases the artifact store
# already uses, checked against pinned release digests. prk.sh install copies assets/ into a home that has none.
tools=$work/tools-home
add_tool() { # name version url sha256 directory-in-archive
  local archive=$work/$(basename "$3")
  curl -fsSL -o "$archive" "$3"
  echo "$4  $archive" | sha256sum -c --quiet -
  tar -xzf "$archive" -C "$work"
  install -Dm755 "$work/$5/$1" "$tools/assets/bin/$1/linux-x86_64/$1"
  (cd "$source" && node scripts/import-tool-artifacts.mjs --home "$tools" --version "$2" >/dev/null)
  rm -rf "$tools/assets/bin"
  mkdir -p "$package/assets/licenses/$1"
  find "$work/$5" -maxdepth 1 \( -name 'LICENSE*' -o -name COPYING -o -name UNLICENSE \) -exec cp {} "$package/assets/licenses/$1/" \;
}
add_tool rg 15.2.0 https://github.com/BurntSushi/ripgrep/releases/download/15.2.0/ripgrep-15.2.0-x86_64-unknown-linux-musl.tar.gz \
  33e15bcf1624b25cdd2a55813a47a2f95dbe126268203e76aa6a585d1e7b149c ripgrep-15.2.0-x86_64-unknown-linux-musl
add_tool fd 10.5.0 https://github.com/sharkdp/fd/releases/download/v10.5.0/fd-v10.5.0-x86_64-unknown-linux-musl.tar.gz \
  761c72dc8e120d85b22292063be8a796e2eeb20eb3e4f38b8fa2343ccf3514a7 fd-v10.5.0-x86_64-unknown-linux-musl
cp -a "$tools/assets/manifest.json" "$tools/assets/store" "$package/assets/"

# The locked production tree, patched, bundled by `npm pack` (bundleDependencies: true). The checkout stays private
# so that a plain `npm publish` there cannot ship uncompiled sources; the built package is the publishable one.
node -e 'const fs = require("node:fs"); const pkg = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
delete pkg.scripts; delete pkg.private; fs.writeFileSync(process.argv[2], `${JSON.stringify(pkg, null, 2)}\n`);' "$source/package.json" "$package/package.json"
cp "$source/package-lock.json" "$package/"
(cd "$package" && env -u NODE_ENV npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
cp "$source/scripts/patch-pi.mjs" "$package/scripts/"
node "$package/scripts/patch-pi.mjs"
rm "$package/scripts/patch-pi.mjs"
(cd "$package" && npm pack --pack-destination "$OUT" | tail -n 1 | sed "s#^#$OUT/#")

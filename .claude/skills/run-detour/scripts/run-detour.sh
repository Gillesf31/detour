#!/usr/bin/env bash
# run-detour.sh — get Détour ready to serve: dependencies, and with --cms the local Directus, demo places and a site built from it.
# Usage: scripts/run-detour.sh [--cms]   (CMS_DIR=<folder> uses another cms folder, for testing)
set -euo pipefail

CMS=0
for a in "$@"; do
  case "$a" in
    --cms) CMS=1 ;;
    -h|--help) sed -n '2,3p' "$0"; exit 0 ;;
    *) echo "usage: $0 [--cms]" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
CMS_DIR="${CMS_DIR:-$ROOT/cms}"
export CMS_DIR
step() { echo; echo "== $*"; }
die() { echo "ERROR: $*" >&2; exit 1; }
cd "$ROOT"

step "Tools"
command -v node >/dev/null || die "Node.js is missing: install Node 22 or later."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || die "Node $(node -v) is too old: use Node 22 or later."
command -v pnpm >/dev/null || die "pnpm is missing: corepack enable, then run this again."
WANTED="$(node -p 'require("./package.json").packageManager.split("@")[1]')"
[ "$(pnpm -v)" = "$WANTED" ] || echo "Warning: pnpm $(pnpm -v), the repo pins $WANTED (corepack enable)."
echo "node $(node -v), pnpm $(pnpm -v)"

step "Dependencies"
if [ ! -f node_modules/.modules.yaml ] || [ pnpm-lock.yaml -nt node_modules/.modules.yaml ]; then
  pnpm install --frozen-lockfile
else
  echo "node_modules is up to date with pnpm-lock.yaml."
fi

if [ "$CMS" -eq 0 ]; then
  echo
  echo "Ready. Serve the dev site (places.json) with preview_start name \"web\": http://localhost:4200"
  exit 0
fi

"$SCRIPTS/start-cms.sh"

step "Site built from the local Directus (release build, then web:render-published)"
set -a
# shellcheck disable=SC1091
. "$CMS_DIR/build.env"
set +a
[[ "$DIRECTUS_URL" =~ ^http://(localhost|127\.0\.0\.1)(:[0-9]+)?/?$ ]] || die "DIRECTUS_URL is not localhost."
pnpm nx run web:build-angular:release
pnpm nx run web:render-published
[ -f dist/apps/web/browser/fr/index.html ] || die "The build wrote no dist/apps/web/browser/fr/index.html."
compgen -G "dist/apps/web/browser/places/*.webp" >/dev/null || die "The build copied no photo to dist/apps/web/browser/places/."

echo
echo "Ready. Serve the built site with preview_start name \"web-built\": http://localhost:4301"
echo "Directus: http://localhost:8055 (admin sign-in in cms/.env)."

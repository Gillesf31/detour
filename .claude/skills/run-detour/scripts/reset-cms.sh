#!/usr/bin/env bash
# reset-cms.sh — set the local Directus aside for a start from zero: stop it and move its data to cms/backups/<time>/.
# Usage: scripts/reset-cms.sh [--yes]   (dry run unless --yes; CMS_DIR=<folder> uses another cms folder)
set -euo pipefail

YES=0
for a in "$@"; do
  case "$a" in
    --yes) YES=1 ;;
    -h|--help) sed -n '2,3p' "$0"; exit 0 ;;
    *) echo "usage: $0 [--yes]" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
CMS="${CMS_DIR:-$ROOT/cms}"
BACKUP="backups/$(date +%Y%m%d-%H%M%S)"
run() {
  echo "+ $*"
  if [ "$YES" -eq 1 ]; then "$@"; fi
}

cd "$CMS"
# compose.yaml needs .env; without it no container was ever started.
if [ -f .env ]; then run docker compose down; fi
run mkdir -p "$BACKUP"
# The build token belongs to the old database, so it goes with it. .env stays.
for item in database uploads build.env; do
  if [ -e "$item" ]; then run mv "$item" "$BACKUP/"; fi
done
if [ "$YES" -eq 1 ]; then
  echo "Moved to cms/$BACKUP/. Start from zero with scripts/run-detour.sh --cms."
else
  echo "Dry run only. Run again with --yes to act."
fi

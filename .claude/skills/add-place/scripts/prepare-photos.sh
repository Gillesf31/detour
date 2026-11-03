#!/usr/bin/env bash
# prepare-photos.sh — copy a place's photos into cms/drafts/<id>/ as JPEGs at most 2400 px wide, leaving the originals as they are.
# Usage: scripts/prepare-photos.sh <id> <photo or folder>...
set -euo pipefail

case "${1:-}" in -h|--help) sed -n '2,3p' "$0"; exit 0 ;; esac
[ $# -ge 2 ] || { sed -n '3p' "$0" >&2; exit 2; }
ID="$1"; shift
[[ "$ID" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || { echo "id must be a lowercase slug, like mont-pinacle-lookout: $ID" >&2; exit 2; }
command -v sips >/dev/null || { echo "sips is missing: this script needs macOS" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
OUT="$ROOT/cms/drafts/$ID"
mkdir -p "$OUT"

COUNT=0
for source in "$@"; do
  [ -e "$source" ] || { echo "no such photo or folder: $source" >&2; exit 1; }
  while IFS= read -r -d '' photo; do
    name="$(basename "${photo%.*}" | tr '[:upper:] ' '[:lower:]-').jpg"
    sips -s format jpeg -s formatOptions 85 -Z 2400 "$photo" --out "$OUT/$name" >/dev/null
    echo "$OUT/$name"
    COUNT=$((COUNT + 1))
  done < <(find "$source" -maxdepth 1 -type f \
    \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.heic' -o -iname '*.png' -o -iname '*.webp' -o -iname '*.tif' -o -iname '*.tiff' \) -print0 | sort -z)
done
[ "$COUNT" -gt 0 ] || { echo "no photo found in: $*" >&2; exit 1; }
echo "$COUNT photos ready in cms/drafts/$ID/"

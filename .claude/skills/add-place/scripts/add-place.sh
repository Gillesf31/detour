#!/usr/bin/env bash
# add-place.sh — list, show, check, push and publish places in Directus, with the "Places editor" token.
# Usage: scripts/add-place.sh <list|show <id>|check <draft.json>|push <draft.json>|publish <id>|unpublish <id>> [--env local|hosted] [--yes]
#   --env defaults to hosted. push, publish and unpublish only say what they would do unless --yes.
set -euo pipefail

ENV=hosted
YES=0
ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --yes) YES=1 ;;
    --env) ENV="${2:-}"; shift ;;
    -h|--help) sed -n '2,4p' "$0"; exit 0 ;;
    *) ARGS+=("$1") ;;
  esac
  shift
done
[ "${#ARGS[@]}" -ge 1 ] || { sed -n '3,4p' "$0" >&2; exit 2; }
case "$ENV" in local|hosted) ;; *) echo "--env is local or hosted" >&2; exit 2 ;; esac

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
cd "$ROOT"
cli() {
  pnpm --silent tsx --tsconfig tsconfig.base.json \
    libs/website/places/adapters/directus/scripts/edit-places.ts "$@"
}

COMMAND="${ARGS[0]}"
case "$COMMAND" in
  list|show) cli "${ARGS[@]}" --env "$ENV" ;;
  check) cli "${ARGS[@]}" ;;
  push|publish|unpublish)
    if [ "$YES" -eq 1 ]; then
      cli "${ARGS[@]}" --env "$ENV"
    else
      [ "$COMMAND" = push ] && cli check "${ARGS[@]:1}"
      echo "Dry run: would $COMMAND ${ARGS[*]:1} on the $ENV Directus. Run again with --yes once the user said yes."
    fi
    ;;
  *) sed -n '3,4p' "$0" >&2; exit 2 ;;
esac

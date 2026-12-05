#!/usr/bin/env bash
# Open an issue on Gillesf31/detour. Dry run by default: prints the issue.
# Usage: open-issue.sh --title "<title>" --label <kind> --label "size: <S|M|L|XL>" [--label <label>] --body-file <file> [--yes]
set -euo pipefail

repo="Gillesf31/detour"
title=""
body_file=""
labels=()
yes=false

usage() {
  sed -n '2,3p' "$0" | sed 's/^# //'
  exit "${1:-0}"
}

need_value() {
  [[ $2 -ge 2 ]] || { echo "Missing value for $1" >&2; usage 1; }
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --title) need_value "$1" $#; title="$2"; shift 2 ;;
    --label) need_value "$1" $#; labels+=("$2"); shift 2 ;;
    --body-file) need_value "$1" $#; body_file="$2"; shift 2 ;;
    --yes) yes=true; shift ;;
    -h|--help) usage 0 ;;
    *) echo "Unknown argument: $1" >&2; usage 1 ;;
  esac
done

[[ -n "$title" ]] || { echo "Missing --title" >&2; exit 1; }
[[ ${#labels[@]} -gt 0 ]] || { echo "Missing --label" >&2; exit 1; }
[[ -s "$body_file" ]] || { echo "Missing or empty --body-file: $body_file" >&2; exit 1; }

kinds=0
sizes=0
for label in "${labels[@]}"; do
  case "$label" in
    idea|enhancement|bug) kinds=$((kinds + 1)) ;;
    "size: S"|"size: M"|"size: L"|"size: XL") sizes=$((sizes + 1)) ;;
    documentation|accessibility) ;;
    *) echo "Unknown label: $label (idea, enhancement, bug, size: S|M|L|XL, documentation, accessibility)" >&2; exit 1 ;;
  esac
done
[[ $kinds -eq 1 ]] || { echo "Give exactly one kind label: idea, enhancement or bug" >&2; exit 1; }
[[ $sizes -eq 1 ]] || { echo "Give exactly one size label: \"size: S\", \"size: M\", \"size: L\" or \"size: XL\"" >&2; exit 1; }

# Every link target must be a full URL or an anchor on the issue page.
if grep -noE '\]\([^)]*\)' "$body_file" | grep -vE ':\]\((https?://|#)'; then
  echo "Relative links do not work in an issue: use https://github.com/$repo/blob/main/<path>" >&2
  exit 1
fi
# Template placeholders: several words in angle brackets, or one of the one-word ones.
if grep -niE '<[a-z][^<>"=]* [^<>"=]*>|<(step|path|anchor|title|label|body|file)>' "$body_file"; then
  echo "Template placeholders left in the body (lines above)" >&2
  exit 1
fi

label_list=$(IFS=,; echo "${labels[*]}")

if [[ "$yes" != true ]]; then
  echo "DRY RUN: nothing sent. Add --yes to open it on $repo."
  echo "Title:  $title"
  echo "Labels: $label_list"
  echo "----"
  cat "$body_file"
  exit 0
fi

# A recreated repository has only GitHub's default labels: create the missing ones.
label_details() {
  case "$1" in
    idea) echo "c5def5|Not decided yet: worth discussing before building" ;;
    enhancement) echo "a2eeef|New feature or request" ;;
    bug) echo "d73a4a|Something isn't working" ;;
    documentation) echo "0075ca|Improvements or additions to documentation" ;;
    accessibility) echo "f143ab|Barrier affecting people with disabilities" ;;
    "size: S") echo "c2e0c6|An hour or two: one small change" ;;
    "size: M") echo "fef2c0|About a day: one lib or one page" ;;
    "size: L") echo "f9d0c4|A few days: several libs, or the CMS or infra as well" ;;
    "size: XL") echo "e99695|Too big for one piece of work: split it before starting" ;;
  esac
}
existing=$(gh label list --repo "$repo" --limit 200 --json name --jq '.[].name')
for label in "${labels[@]}"; do
  if ! grep -qixF "$label" <<<"$existing"; then
    details=$(label_details "$label")
    echo "Creating the missing label: $label"
    gh label create "$label" --repo "$repo" --color "${details%%|*}" --description "${details#*|}"
  fi
done

echo "Opening the issue on $repo"
gh issue create --repo "$repo" --title "$title" --label "$label_list" --body-file "$body_file"

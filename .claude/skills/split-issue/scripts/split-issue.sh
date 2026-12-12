#!/usr/bin/env bash
# Split an issue of Gillesf31/detour into sub-issues. Dry run by default: prints every slice and the parent comment.
# Usage: split-issue.sh --parent <n> --dir <plan dir> [--yes]
#
# The plan dir holds one file per slice, named NN-<topic>.md (01-, 02-…, in build order), and parent-comment.md.
# A slice file starts with two header lines, then a line with ---, then the issue body:
#   title: Add a top-bar menu holding the theme switch
#   labels: enhancement, size: M
#   ---
#   ## What
#   …
# In a body or the parent comment, {{1}}, {{2}}… stand for the issue numbers of slices 01, 02…
# A slice body may name only earlier slices; the parent comment may name any.
# A rerun skips the slices already linked to the parent and links an open issue of the same title,
# so a failed run can be repeated.
set -euo pipefail

repo="Gillesf31/detour"
here=$(cd "$(dirname "$0")" && pwd)
open_issue="$here/../../open-issue/scripts/open-issue.sh"
parent=""
dir=""
yes=false

usage() {
  sed -n '2,3p' "$0" | sed 's/^# //'
  exit "${1:-0}"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --parent) [[ $# -ge 2 ]] || usage 1; parent="$2"; shift 2 ;;
    --dir) [[ $# -ge 2 ]] || usage 1; dir="$2"; shift 2 ;;
    --yes) yes=true; shift ;;
    -h|--help) usage 0 ;;
    *) echo "Unknown argument: $1" >&2; usage 1 ;;
  esac
done

[[ "$parent" =~ ^[0-9]+$ ]] || { echo "Give --parent <issue number>" >&2; exit 1; }
[[ -d "$dir" ]] || { echo "Missing --dir: $dir" >&2; exit 1; }
[[ -x "$open_issue" ]] || { echo "Missing $open_issue" >&2; exit 1; }
[[ -s "$dir/parent-comment.md" ]] || { echo "Missing or empty $dir/parent-comment.md" >&2; exit 1; }

slices=()
while IFS= read -r f; do slices+=("$f"); done < <(find "$dir" -maxdepth 1 -name '[0-9][0-9]-*.md' | sort)
[[ ${#slices[@]} -ge 2 ]] || { echo "A split needs at least 2 slice files (NN-<topic>.md) in $dir" >&2; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Read and check every slice before anything is sent.
titles=()
labels=()
i=0
for f in "${slices[@]}"; do
  i=$((i + 1))
  [[ "$(basename "$f" | cut -c1-2)" == "$(printf '%02d' "$i")" ]] \
    || { echo "$f: number the slice files 01, 02, 03… with no gap (this one should start with $(printf '%02d' "$i"))" >&2; exit 1; }
  title=$(sed -n '1s/^title: *//p' "$f")
  label_line=$(sed -n '2s/^labels: *//p' "$f")
  [[ -n "$title" && -n "$label_line" && "$(sed -n '3p' "$f")" == "---" ]] \
    || { echo "$f: the first lines must be 'title: …', 'labels: …' and '---'" >&2; exit 1; }
  if grep -qiE '(^|, *)size: *XL *(,|$)' <<<"$label_line"; then
    echo "$f: a slice is size S, M or L. Split an XL slice again." >&2; exit 1
  fi
  tail -n +4 "$f" >"$work/$i.md"
  for ref in $(grep -oE '\{\{[0-9]+\}\}' "$work/$i.md" | tr -d '{}' | sort -u); do
    [[ $ref -ge 1 && $ref -lt $i ]] || { echo "$f names {{$ref}}: a slice body may name only earlier slices" >&2; exit 1; }
  done
  titles+=("$title")
  labels+=("$label_line")
done
for ref in $(grep -oE '\{\{[0-9]+\}\}' "$dir/parent-comment.md" | tr -d '{}' | sort -u); do
  [[ $ref -ge 1 && $ref -le ${#slices[@]} ]] || { echo "parent-comment.md names {{$ref}}, but there are ${#slices[@]} slices" >&2; exit 1; }
done

# open_issue_args <slice index> <body file>: the open-issue.sh arguments for one slice.
open_issue_args() {
  local n=$1 body=$2 label
  args=(--title "${titles[$((n - 1))]}" --body-file "$body")
  IFS=',' read -ra parts <<<"${labels[$((n - 1))]}"
  for label in "${parts[@]}"; do
    label=$(sed 's/^ *//; s/ *$//' <<<"$label")
    args+=(--label "$label")
  done
}

# fill <file> <out>: replace {{n}} with the numbers known so far.
fill() {
  cp "$1" "$2"
  local n
  for n in $(seq 1 ${#slices[@]}); do
    [[ -n "${numbers[$n]:-}" ]] || continue
    sed -i.bak "s/{{$n}}/#${numbers[$n]}/g" "$2" && rm -f "$2.bak"
  done
}

if [[ "$yes" != true ]]; then
  echo "DRY RUN: nothing sent. Add --yes to open these ${#slices[@]} sub-issues of #$parent on $repo."
  for n in $(seq 1 ${#slices[@]}); do
    echo
    echo "==== Slice {{$n}} ===="
    open_issue_args "$n" "$work/$n.md"
    "$open_issue" "${args[@]}" | tail -n +2
  done
  echo
  echo "==== Comment on #$parent ===="
  cat "$dir/parent-comment.md"
  exit 0
fi

# Slices already linked to the parent, by title, so a rerun does not open them twice.
numbers=()
existing=$(gh issue view "$parent" --repo "$repo" --json subIssues --jq '.subIssues.nodes[] | "\(.number)\t\(.title)"')
for n in $(seq 1 ${#slices[@]}); do
  found=$(awk -F'\t' -v t="${titles[$((n - 1))]}" '$2 == t { print $1; exit }' <<<"$existing")
  if [[ -n "$found" ]]; then
    numbers[$n]=$found
    echo "Slice {{$n}} is already #$found: skipped"
    continue
  fi
  # Opened by an earlier run that stopped before linking it: link it instead of opening it again.
  orphan=$(gh issue list --repo "$repo" --state open --search "\"${titles[$((n - 1))]}\" in:title" --json number,title \
    --jq '.[] | "\(.number)\t\(.title)"' | awk -F'\t' -v t="${titles[$((n - 1))]}" '$2 == t { print $1; exit }')
  if [[ -n "$orphan" ]]; then
    numbers[$n]=$orphan
    gh issue edit "$orphan" --repo "$repo" --parent "$parent" >/dev/null
    echo "Slice {{$n}} was already open as #$orphan: linked to #$parent"
    continue
  fi
  fill "$work/$n.md" "$work/$n.filled.md"
  open_issue_args "$n" "$work/$n.filled.md"
  url=$("$open_issue" "${args[@]}" --yes | tail -1)
  number=${url##*/}
  [[ "$number" =~ ^[0-9]+$ ]] || { echo "Could not read the new issue number from: $url" >&2; exit 1; }
  numbers[$n]=$number
  echo "Slice {{$n}} opened: $url"
  gh issue edit "$number" --repo "$repo" --parent "$parent" >/dev/null
  echo "Linked #$number as a sub-issue of #$parent"
done

fill "$dir/parent-comment.md" "$work/comment.md"
first_line=$(grep -m1 -v '^[[:space:]]*$' "$work/comment.md")
bodies=$(gh issue view "$parent" --repo "$repo" --json comments --jq '.comments[].body')
if grep -qxF "$first_line" <<<"$bodies"; then
  echo "The comment on #$parent is already there: skipped"
else
  gh issue comment "$parent" --repo "$repo" --body-file "$work/comment.md" >/dev/null
  echo "Comment posted on #$parent"
fi
for n in $(seq 1 ${#slices[@]}); do
  echo "{{$n}} = #${numbers[$n]} ${titles[$((n - 1))]}"
done

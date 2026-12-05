#!/usr/bin/env bash
# Tests for open-issue.sh, with a stub gh on the PATH that records its calls.
# Run: .claude/skills/open-issue/scripts/open-issue.test.sh
set -uo pipefail
scripts=$(cd "$(dirname "$0")" && pwd)
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
failures=0

mkdir -p "$root/bin"
cat >"$root/bin/gh" <<'STUB'
#!/usr/bin/env bash
echo "$*" >>"$GH_LOG"
if [ "$1 $2" = "label list" ]; then cat "$GH_LABELS"; fi
if [ "$1 $2" = "issue create" ]; then echo "https://github.com/Gillesf31/detour/issues/99"; fi
STUB
chmod +x "$root/bin/gh"
export PATH="$root/bin:$PATH" GH_LOG="$root/gh.log" GH_LABELS="$root/labels"
printf '## Idea\n\nSomething.\n' >"$root/body.md"

# run <existing labels, one per line> <open-issue.sh labels...>
run() {
  : >"$GH_LOG"
  printf '%s' "$1" >"$GH_LABELS"
  shift
  local args=()
  for label in "$@"; do args+=(--label "$label"); done
  "$scripts/open-issue.sh" --title "T" "${args[@]}" --body-file "$root/body.md" --yes >/dev/null 2>&1
}

# expect <grep pattern> <present|absent> <what it proves>
expect() {
  if grep -qE "$1" "$GH_LOG"; then found=present; else found=absent; fi
  if [ "$found" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3 (gh call $found: $1)"; failures=$((failures + 1)); fi
}

# expect_before <first pattern> <second pattern> <what it proves>
expect_before() {
  local first second
  first=$(grep -nE "$1" "$GH_LOG" | head -1 | cut -d: -f1)
  second=$(grep -nE "$2" "$GH_LOG" | head -1 | cut -d: -f1)
  if [ -n "$first" ] && [ -n "$second" ] && [ "$first" -lt "$second" ]; then echo "ok   $3"
  else echo "FAIL $3 (lines: '$first' then '$second')"; failures=$((failures + 1)); fi
}

run $'bug\nenhancement\nsize: S\n' idea "size: S"
expect '^label create idea .*--color c5def5 --description Not decided yet: worth discussing before building$' present "a missing kind label is created with its colour and description"
expect_before '^label create idea ' '^issue create .*--label idea' "the issue opens after creating the label"

run $'Bug\nsize: S\n' bug "size: S"
expect '^label create' absent "a label existing with other capitals is not created again"

run $'bug\nenhancement\nsize: M\n' enhancement accessibility "size: M"
expect '^label create accessibility ' present "a missing second label is created"
expect '^label create enhancement' absent "an existing label is left as it is"

run $'idea\nbug\nsize: S\n' idea "size: S"
expect '^label create' absent "nothing is created when every label exists"

run $'idea\n' idea "size: XL"
expect '^label create size: XL .*--color e99695 --description Too big for one piece of work: split it before starting$' present "a missing size label is created with its colour and description"

expect_refused() {
  if run "$1" "${@:3}"; then echo "FAIL $2 (accepted)"; failures=$((failures + 1))
  elif [ -s "$GH_LOG" ]; then echo "FAIL $2 (gh was called)"; failures=$((failures + 1))
  else echo "ok   $2"; fi
}
expect_refused $'idea\n' "an issue without a size is refused" idea
expect_refused $'idea\n' "an issue with two sizes is refused" idea "size: S" "size: M"
expect_refused $'idea\n' "an unknown size is refused" idea "size: XXL"

: >"$GH_LOG"
"$scripts/open-issue.sh" --title "T" --label idea --label "size: S" --body-file "$root/body.md" >/dev/null 2>&1
expect '.' absent "a dry run calls gh for nothing"

[ "$failures" -eq 0 ] && echo "All passed" || { echo "$failures failed"; exit 1; }

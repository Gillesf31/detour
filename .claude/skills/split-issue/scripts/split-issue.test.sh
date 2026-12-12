#!/usr/bin/env bash
# Tests for split-issue.sh, with a stub gh on the PATH that records its calls.
# Run: .claude/skills/split-issue/scripts/split-issue.test.sh
set -uo pipefail
scripts=$(cd "$(dirname "$0")" && pwd)
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
failures=0

mkdir -p "$root/bin"
cat >"$root/bin/gh" <<'STUB'
#!/usr/bin/env bash
echo "$*" >>"$GH_LOG"
case "$1 $2" in
  "label list") printf 'enhancement\nsize: S\nsize: M\nsize: L\n' ;;
  "issue create")
    n=$(($(cat "$GH_NEXT") + 1)); echo "$n" >"$GH_NEXT"
    while [ $# -gt 0 ]; do [ "$1" = "--body-file" ] && cat "$2" >>"$GH_BODIES"; shift; done
    echo "https://github.com/Gillesf31/detour/issues/$n" ;;
  "issue comment") while [ $# -gt 0 ]; do [ "$1" = "--body-file" ] && cat "$2" >>"$GH_BODIES"; shift; done ;;
  "issue list") cat "$GH_OPEN" ;;
  "issue view")
    case "$*" in
      *subIssues*) cat "$GH_SUBS" ;;
      *comments*) cat "$GH_COMMENTS" ;;
    esac ;;
esac
STUB
chmod +x "$root/bin/gh"
export PATH="$root/bin:$PATH" GH_LOG="$root/gh.log" GH_NEXT="$root/next" GH_SUBS="$root/subs" GH_COMMENTS="$root/comments" GH_BODIES="$root/bodies" GH_OPEN="$root/open"

plan="$root/plan"
mkdir -p "$plan"
printf 'title: Add the menu\nlabels: enhancement, size: M\n---\n## What\n\nA menu.\n' >"$plan/01-menu.md"
printf 'title: Add the page\nlabels: enhancement, size: L\n---\n## What\n\nA page, after {{1}}.\n' >"$plan/02-page.md"
printf '## Split on 12 December 2026\n\n1. {{1}}\n2. {{2}}\n' >"$plan/parent-comment.md"

# run <existing sub-issues, "number<TAB>title" lines> <existing comment bodies> [--yes]
run() {
  : >"$GH_LOG"; : >"$GH_BODIES"; printf '%b' "${GH_OPEN_ISSUES:-}" >"$GH_OPEN"
  echo 40 >"$GH_NEXT"
  printf '%b' "$1" >"$GH_SUBS"
  printf '%b' "$2" >"$GH_COMMENTS"
  shift 2
  "$scripts/split-issue.sh" --parent 7 --dir "$plan" "$@" >"$root/out" 2>&1
}

# expect <file> <grep pattern> <present|absent> <what it proves>
expect() {
  if grep -qE "$2" "$1"; then found=present; else found=absent; fi
  if [ "$found" = "$3" ]; then echo "ok   $4"; else echo "FAIL $4 ($2 $found)"; failures=$((failures + 1)); fi
}

run '' ''
expect "$GH_LOG" '^issue (create|edit|comment)' absent "a dry run sends nothing"
expect "$root/out" '^Title: +Add the page$' present "a dry run prints every slice"
expect "$root/out" '^2\. \{\{2\}\}$' present "a dry run prints the parent comment"

run '' '' --yes
expect "$GH_LOG" '^issue create .*--title Add the menu' present "the first slice is opened"
expect "$GH_LOG" '^issue edit 41 --repo Gillesf31/detour --parent 7$' present "the first slice is linked to the parent"
expect "$GH_LOG" '^issue edit 42 --repo Gillesf31/detour --parent 7$' present "the second slice is linked to the parent"
expect "$GH_LOG" '^issue comment 7 ' present "the parent gets the comment"
expect "$GH_BODIES" '^A page, after #41\.$' present "a slice body gets the number of an earlier slice"
expect "$GH_BODIES" '^2\. #42$' present "the parent comment gets every slice's number"
expect "$root/out" '^\{\{2\}\} = #42 Add the page$' present "the summary names each slice's number"

run '41\tAdd the menu\n' '' --yes
expect "$GH_LOG" '^issue create .*--title Add the menu' absent "a rerun skips a slice already linked"
expect "$GH_LOG" '^issue create .*--title Add the page' present "a rerun opens the slice still missing"
expect "$root/out" '^\{\{1\}\} = #41 Add the menu$' present "a rerun keeps the number of the skipped slice"

run '41\tAdd the menu\n42\tAdd the page\n' '## Split on 12 December 2026\n\n1. #41\n' --yes
expect "$GH_LOG" '^issue comment' absent "a rerun does not post the comment twice"

GH_OPEN_ISSUES='41\tAdd the menu\n' run '' '' --yes
expect "$GH_LOG" '^issue create .*--title Add the menu' absent "a rerun does not reopen a slice opened but not linked"
expect "$GH_LOG" '^issue edit 41 --repo Gillesf31/detour --parent 7$' present "a rerun links the slice opened but not linked"

printf '## Other\n\nAbout {{3}}\n' >"$root/comment.bak"; cp "$plan/parent-comment.md" "$root/comment.keep"; cp "$root/comment.bak" "$plan/parent-comment.md"
run '' ''
expect "$root/out" 'but there are 2 slices' present "a parent comment naming a missing slice is refused"
cp "$root/comment.keep" "$plan/parent-comment.md"

mv "$plan/02-page.md" "$root/02.keep"
run '' ''
expect "$root/out" 'at least 2 slice files' present "a split of one slice is refused"
printf 'labels: enhancement, size: S\n---\nBody\n' >"$plan/02-bad.md"
run '' ''
expect "$root/out" "the first lines must be" present "a slice without its header lines is refused"
rm "$plan/02-bad.md"; mv "$root/02.keep" "$plan/02-page.md"

printf 'title: Gap\nlabels: enhancement, size: S\n---\nBody\n' >"$plan/04-gap.md"
run '' ''
expect "$root/out" 'with no gap' present "a gap in the slice numbers is refused"
rm "$plan/04-gap.md"

printf 'title: Too big\nlabels: enhancement, size: XL\n---\nBody\n' >"$plan/03-big.md"
run '' ''
expect "$root/out" 'a slice is size S, M or L' present "an XL slice is refused"
rm "$plan/03-big.md"

cp "$plan/01-menu.md" "$root/01.keep"; printf '\nSee {{0}}\n' >>"$plan/01-menu.md"
run '' ''
expect "$root/out" 'may name only earlier slices' present "a slice naming slice 0 is refused"
cp "$root/01.keep" "$plan/01-menu.md"
printf '\nBefore {{2}}\n' >>"$plan/01-menu.md"
run '' ''
expect "$root/out" 'may name only earlier slices' present "a slice naming a later slice is refused"
cp "$root/01.keep" "$plan/01-menu.md"

[ "$failures" -eq 0 ] && echo "All passed" || { echo "$failures failed"; exit 1; }

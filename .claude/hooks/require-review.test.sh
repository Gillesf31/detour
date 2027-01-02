#!/usr/bin/env bash
# Tests for require-review.sh and mark-reviewed.sh, on throwaway git repos.
# Run: .claude/hooks/require-review.test.sh
set -uo pipefail
hooks=$(cd "$(dirname "$0")" && pwd)
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
failures=0

repo() {
  rm -rf "$root/repo" "$root/other"
  mkdir -p "$root/repo" "$root/other"
  git -C "$root/repo" init -q
  git -C "$root/repo" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
  echo old >"$root/repo/tracked.ts"
  git -C "$root/repo" add tracked.ts
  git -C "$root/repo" -c user.name=t -c user.email=t@t commit -q -m tracked
}

# expect <exit code> <cwd> <command> <what it proves>
expect() {
  local payload
  payload=$(jq -n --arg cwd "$2" --arg command "$3" '{cwd: $cwd, tool_input: {command: $command}}')
  "$hooks/require-review.sh" <<<"$payload" 2>/dev/null
  local got=$?
  if [ "$got" = "$1" ]; then echo "ok   $4"; else echo "FAIL $4 (exit $got, expected $1)"; failures=$((failures + 1)); fi
}

reviewed() { jq -n --arg cwd "$1" '{cwd: $cwd, agent_type: "code-reviewer"}' | "$hooks/mark-reviewed.sh"; }

repo
expect 0 "$root/repo" "git status" "a command that is not a commit passes"

echo x >"$root/repo/notes.md"; git -C "$root/repo" add notes.md
expect 0 "$root/repo" "git commit -m docs" "a docs-only commit passes"
expect 0 "$root/repo" "pnpm commit" "Commitizen accepts Markdown alone"

echo x >"$root/repo/a.ts"; git -C "$root/repo" add a.ts
expect 2 "$root/repo" "git commit -m 'feat: x'" "staged code with no review is blocked"
expect 2 "$root/repo" "pnpm commit" "Commitizen requires review"
expect 2 "$root/repo" "pnpm commit; git status" "a semicolon does not skip review"
expect 2 "$root/repo" "(pnpm commit)" "a subshell does not skip review"
expect 2 "$root/repo" 'script -q /dev/null bash -c "pnpm commit"' "quoted PTY commands require review"
expect 0 "$root/repo" "pnpm commitlint" "a different script passes"
expect 2 "$root/repo" "pnpm run commit" "the explicit run form requires review"
reviewed "$root/repo"
expect 0 "$root/repo" "git commit -m 'feat: x'" "staged code after a review passes"
expect 0 "$root/repo" "pnpm commit" "Commitizen accepts reviewed code"
git -C "$root/repo" -c user.name=t -c user.email=t@t commit -q -m done
echo y >"$root/repo/b.ts"; git -C "$root/repo" add b.ts
expect 2 "$root/repo" "git commit -m next" "a review before the last commit no longer counts"

repo
echo new >"$root/repo/tracked.ts"
expect 2 "$root/repo" "git commit -am next" "commit -a of unstaged code is blocked"
expect 2 "$root/repo" "git commit -m next tracked.ts" "commit of a code path is blocked"
expect 2 "$root/repo" "git commit -m next -- tracked.ts" "commit -- of a code path is blocked"

repo
echo x >"$root/repo/a.ts"; git -C "$root/repo" add a.ts
expect 2 "$root/other" "pnpm -C $root/repo commit" "pnpm -C checks the target repo"
expect 2 "$root/other" "pnpm --dir=$root/repo run commit" "pnpm --dir checks the target repo"
expect 2 "$root/repo" "pnpm --silent commit" "pnpm options do not skip review"
expect 2 "$root/other" "git -C $root/repo commit -m x" "git -C into a repo with unreviewed code is blocked"
expect 2 "$root/other" "git -C '$root/repo' commit -m x" "git -C with a quoted path is blocked"
expect 2 "$root/other" "cd $root/repo && git commit -m x" "cd into a repo then commit is blocked"
reviewed "$root/repo"
expect 0 "$root/other" "git -C $root/repo commit -m x" "git -C into a reviewed repo passes"

repo
echo x >"$root/repo/new.ts"
expect 2 "$root/repo" "git add new.ts && git commit -m feat" "add then commit of a new code file is blocked"
echo x >"$root/repo/new.md"; rm "$root/repo/new.ts"
expect 0 "$root/repo" "git add new.md && git commit -m docs" "add then commit of a new docs file passes"

repo
echo new >"$root/repo/tracked.ts"
expect 2 "$root/repo" "git commit -am 'handle cd /nowhere'" "a cd inside the message does not let code through"
expect 2 "$root/repo" "git commit -am \"fix git -C /nowhere commit\"" "a -C inside the message does not let code through"
expect 2 "$root/other" "cd /nowhere && git commit -m x" "a cd that fails blocks instead of passing"
mkdir -p "$root/with space"; mv "$root/repo" "$root/with space/repo"
expect 2 "$root/other" "git -C \"$root/with space/repo\" commit -am x" "git -C with a quoted path holding a space is blocked"
expect 2 "$root/with space" "cd repo && git commit -am x" "cd to a relative path then commit is blocked"
mv "$root/with space/repo" "$root/repo"
mkdir -p "$root/other/sub"
expect 2 "$root/other" "cd $root && git -C repo commit -am x" "git -C relative to a preceding cd is blocked"

[ "$failures" = 0 ] && echo "all passed" || { echo "$failures failed"; exit 1; }

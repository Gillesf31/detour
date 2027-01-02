#!/usr/bin/env bash
# PreToolUse, Bash: blocks an agent's commit of code that the
# code-reviewer agent has not reviewed since the last commit (AGENTS.md,
# "Review before committing"). Docs-only changes (*.md) need no review.
# Tests: require-review.test.sh.
set -euo pipefail
input=$(cat)
command=$(jq -r '.tool_input.command // empty' <<<"$input")

block() {
  {
    echo "Commit blocked: $1"
    echo "Run the code-reviewer agent on the diff (AGENTS.md, \"Review before committing\"), fix its CONFIRMED findings, then commit."
  } >&2
  exit 2
}

# A path as the shell gets it: "quoted", 'quoted' or bare.
path='("[^"]+"|'"'"'[^'"'"']+'"'"'|[^[:space:];&|"'"'"']+)'
unquote() { sed -E "s/^['\"]//; s/['\"]\$//" <<<"$1"; }

# The commit message is free text: drop it before looking for a cd or a -C.
bare=$(sed -E "s/(-[a-zA-Z]*m|--message)(=|[[:space:]]+)(\"[^\"]*\"|'[^']*'|[^[:space:]]+)/-m MSG/g" <<<"$command")

git_c="git([[:space:]]+-C[[:space:]]+$path)?[[:space:]]+"
pnpm_dir="(-C|--dir)(=|[[:space:]]+)$path"
pnpm_commit="pnpm[[:space:]]+(($pnpm_dir|-[^[:space:];&|]+|run)[[:space:]]+)*commit"
boundary="[;&|()\"'[:space:]]"
if [[ $bare =~ (^|$boundary)$pnpm_commit($boundary|$) ]]; then
  if [[ ${BASH_REMATCH[0]} =~ [[:space:]]$pnpm_dir ]]; then
    block "Run pnpm commit from the repository root without -C or --dir."
  fi
elif ! [[ $bare =~ (^|[;&|[:space:]])${git_c}commit([[:space:]]|$) ]]; then
  exit 0
fi

cwd=$(jq -r '.cwd // empty' <<<"$input")
cd "${cwd:-$CLAUDE_PROJECT_DIR}"

# The repo the commit lands in: a leading `cd <dir>`, then `git -C <dir>`.
if [[ $bare =~ (^|[;&|][[:space:]]*)cd[[:space:]]+$path ]]; then
  target=$(unquote "${BASH_REMATCH[2]}")
  cd "$target" 2>/dev/null || block "cannot find $target to check the change it commits."
fi
if [[ $bare =~ git[[:space:]]+-C[[:space:]]+$path ]]; then
  target=$(unquote "${BASH_REMATCH[1]}")
  cd "$target" 2>/dev/null || block "cannot find $target to check the change it commits."
fi
# Not a repo: git itself will refuse the commit.
git_dir=$(git rev-parse --absolute-git-dir 2>/dev/null) || exit 0
head=$(git rev-parse HEAD 2>/dev/null) || exit 0

# Staged and unstaged tracked changes (`commit -a`, `commit <path>` and
# `commit --only` take unstaged ones), and new files when it runs `git add` too.
changed() {
  git diff --cached --name-only
  git diff --name-only
  if [[ $bare =~ (^|[;&|[:space:]])${git_c}add([[:space:]]|$) ]]; then
    git ls-files --others --exclude-standard
  fi
}
code=$(changed | grep -v '\.md$' | sort -u || true)
[ -z "$code" ] && exit 0
[ -e "$git_dir/claude-review-$head" ] && exit 0

block "the code-reviewer agent has not reviewed this change since $(git rev-parse --short HEAD).
Changed files that need it:
$(sed 's/^/  /' <<<"$code")"

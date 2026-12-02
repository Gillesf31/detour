#!/usr/bin/env bash
# SubagentStop, matcher code-reviewer: notes that the change on top of the
# current HEAD was reviewed, so require-review.sh lets the next commit through.
# The marker lives in the git dir: never committed, one per worktree.
set -euo pipefail
cwd=$(jq -r '.cwd // empty')
cd "${cwd:-$CLAUDE_PROJECT_DIR}"
git_dir=$(git rev-parse --absolute-git-dir)
touch "$git_dir/claude-review-$(git rev-parse HEAD)"

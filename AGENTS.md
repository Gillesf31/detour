# AGENTS.md

## Git

- No `Co-Authored-By` trailers on commits.
- No mention of AI tools (Claude or others) in commit messages, PR bodies, or branch names.
- Trunk-based development: commit to `main` by default. When a branch is needed, keep it a small, short-lived feature branch (e.g. `feat/<short-topic>`) and merge back quickly.
- Commit messages follow Conventional Commits (enforced by commitlint).

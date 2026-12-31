#!/usr/bin/env bash
# Exercise the documented command without sending any code to a model.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
awk '/^```bash$/ {run=1; next} /^```$/ {run=0} run' "$(dirname "$0")/code-reviewer.md" > "$tmp/review.sh"
mkdir "$tmp/repo"
cd "$tmp/repo"
git init -q
echo convention > AGENTS.md
echo original > feature
git add .
git -c user.name=test -c user.email=test@example.org commit -qm base
echo staged > feature
git add feature
echo unfinished > feature
echo private > notes
git diff --cached > "$tmp/expected"

cat > "$tmp/claude" <<'STUB'
#!/usr/bin/env bash
set -eu
fixture=$(dirname "$0")
if [ -n "${AUTHOR_CONTEXT:-}" ]; then echo "Inherited author context" >&2; exit 1; fi
cmp - "$fixture/expected"
test ! -e .git && test ! -e notes || exit 1
grep -qx staged feature
grep -qx convention AGENTS.md
printf '%s\n' "$@" > "$fixture/args"
echo 'No findings.'
STUB
chmod +x "$tmp/claude"
export AUTHOR_CONTEXT=private PATH="$tmp:$PATH"
bash "$tmp/review.sh"
for flag in --safe-mode --restricted --no-session-persistence --print --strict-mcp-config; do
  grep -Fxq -- "$flag" "$tmp/args"
done
grep -A1 -Fx -- --model "$tmp/args" | grep -Fxq claude-opus-5-6
grep -A1 -Fx -- --effort "$tmp/args" | grep -Fxq medium
grep -A1 -Fx -- --permission-mode "$tmp/args" | grep -Fxq dontAsk
grep -A1 -Fx -- --tools "$tmp/args" | grep -Fxq Read,Grep,Glob
git -c user.name=test -c user.email=test@example.org commit -qm change
rm "$tmp/args"
bash "$tmp/review.sh"
test ! -e "$tmp/args"
bash "$tmp/review.sh" HEAD^ HEAD
test -s "$tmp/args"

# Changes on the base branch since the fork do not belong to the review.
git branch topic HEAD
git restore feature
git switch -q --detach HEAD^
echo unrelated > other
git add other
git -c user.name=test -c user.email=test@example.org commit -qm unrelated
bash "$tmp/review.sh" HEAD topic

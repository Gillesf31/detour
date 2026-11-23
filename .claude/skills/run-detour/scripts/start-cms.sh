#!/usr/bin/env bash
# start-cms.sh — start the local Directus, from zero or as it is: .env, container, model, setup, build token, demo places.
# Usage: scripts/start-cms.sh   (CMS_DIR=<folder> uses another cms folder, for testing)
set -euo pipefail

case "${1:-}" in
  -h|--help) sed -n '2,3p' "$0"; exit 0 ;;
  "") ;;
  *) echo "usage: $0" >&2; exit 2 ;;
esac

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
CMS="${CMS_DIR:-$ROOT/cms}"
URL=http://localhost:8055
step() { echo; echo "== $*"; }
die() { echo "ERROR: $*" >&2; exit 1; }
local_url() { [[ "$1" =~ ^http://(localhost|127\.0\.0\.1)(:[0-9]+)?(/.*)?$ ]]; }
env_value() { sed -n "s/^$1=//p" "$2" | tail -1; }

cd "$CMS"
docker info >/dev/null 2>&1 || die "Docker is not running: start Docker Desktop, then run this again."

step "1/6 cms/.env"
if [ -f .env ]; then
  echo "Keeping the existing cms/.env."
else
  cat > .env <<EOF
# Made by the run-detour skill for a local Directus. Never commit it.
SECRET=$(openssl rand -hex 32)
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=$(openssl rand -base64 18 | tr -d '/+=')
PUBLIC_URL=$URL
# Nothing listens here: editing a place never starts the GitHub Publish workflow.
PUBLISH_WEBHOOK_URL=http://host.docker.internal:9/dispatches
PUBLISH_WEBHOOK_TOKEN=local-no-publish
EOF
  echo "Wrote cms/.env with a random secret and admin password."
fi
local_url "$(env_value PUBLIC_URL .env)" \
  || die "PUBLIC_URL in cms/.env is not localhost: this skill runs the local Directus only."
case "$(env_value PUBLISH_WEBHOOK_URL .env)" in
  *api.github.com*) die "PUBLISH_WEBHOOK_URL in cms/.env is GitHub's: every local edit would start the Publish workflow. Set it to http://host.docker.internal:9/dispatches." ;;
esac
# Only once the .env is known to be local, as these are test values.
# The /suggest endpoint's settings (cms/README.md, "Suggestions from visitors"):
# the dev server's address, and Cloudflare's test key, which accepts every token.
grep -q '^CORS_ORIGIN=' .env || echo 'CORS_ORIGIN=http://localhost:4200' >> .env
grep -q '^TURNSTILE_SECRET_KEY=' .env \
  || echo 'TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA' >> .env

FRESH=0
[ -f database/data.db ] || FRESH=1

step "2/6 Directus container"
# Directus loads the /suggest endpoint when it starts; its bundle is built, never committed.
(cd "$ROOT" && pnpm nx build-extension suggestions-adapters-directus)
docker compose up -d
for _ in $(seq 1 60); do
  [ "$(curl -s "$URL/server/ping" || true)" = pong ] && break
  sleep 2
done
[ "$(curl -s "$URL/server/ping" || true)" = pong ] \
  || die "Directus does not answer at $URL after 2 minutes: docker compose logs directus (from cms/)."
echo "Directus answers at $URL."

step "3/6 Model (schema/schema.json)"
if [ "$FRESH" -eq 1 ]; then
  docker compose exec -T directus node /directus/cli.js schema apply --yes /directus/schema/schema.json
else
  echo "Existing database: keeping its model. Apply schema/schema.json by hand if it is behind (cms/README.md)."
fi

step "4/6 Languages, roles, build and editor users, rebuild Flow (setup.mjs)"
OUT="$(node --env-file=.env setup.mjs)"
TOKEN="$(printf '%s\n' "$OUT" | awk 'f { print; exit } /Token of the "Website build" user/ { f = 1 }')"
printf '%s\n' "$OUT" | grep -v -x -F "${TOKEN:-no token printed}" || true
if [ ! -f editor.local.env ]; then
  die "cms/editor.local.env is missing and the \"Places editor\" user already exists, so setup.mjs printed no token. In Directus, open Users, Places editor, generate a Token, save it, and write DIRECTUS_URL=$URL and DIRECTUS_TOKEN=<token> to cms/editor.local.env."
fi
if [ -n "$TOKEN" ]; then
  printf 'DIRECTUS_URL=%s\nDIRECTUS_TOKEN=%s\n' "$URL" "$TOKEN" > build.env
  echo "Wrote the new \"Website build\" token to cms/build.env."
elif [ ! -f build.env ]; then
  die "cms/build.env is missing and the \"Website build\" user already exists, so setup.mjs printed no token. In Directus, open Users, Website build, generate a Token, save it, and write DIRECTUS_URL=$URL and DIRECTUS_TOKEN=<token> to cms/build.env."
fi
local_url "$(env_value DIRECTUS_URL build.env)" \
  || die "DIRECTUS_URL in cms/build.env is not localhost: this skill never builds from the hosted Directus."

step "5/6 Demo places (seed-demo.mjs)"
node --env-file=.env seed-demo.mjs

step "6/6 Check with the build token"
COUNT="$(curl -sf -H "Authorization: Bearer $(env_value DIRECTUS_TOKEN build.env)" \
  "$URL/items/places?filter%5Bstatus%5D%5B_eq%5D=published&aggregate%5Bcount%5D=*" \
  | node -e 'let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => console.log(JSON.parse(s).data[0].count))')" \
  || die "The build token in cms/build.env cannot read the places."
[ "$COUNT" -gt 0 ] || die "Directus has no published place: the build would show an empty map."
echo "Directus is ready: $COUNT published places at $URL. Admin sign-in is in cms/.env."

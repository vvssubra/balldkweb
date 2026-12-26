#!/usr/bin/env bash
# Build, deploy and check one environment. Usage: SITE_URL=... scripts/release.sh staging|production
set -euo pipefail
target=${1:-}
case "$target" in staging|production) ;; *) echo 'Choose staging or production.'; exit 1;; esac
: "${SITE_URL:?Set SITE_URL}"
if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then echo "::error::Add the CLOUDFLARE_API_TOKEN secret for $target."; exit 1; fi
cd "$(dirname "$0")/.."
config=wrangler.$target.jsonc
summary=${GITHUB_STEP_SUMMARY:-/dev/stdout}

[ -d domain/node_modules ] || env -u CLOUDFLARE_API_TOKEN npm ci --prefix domain
env -u CLOUDFLARE_API_TOKEN node src/build.mjs
env -u CLOUDFLARE_API_TOKEN BDK_PORTABLE=1 node scripts/validate-artifact.mjs

cd domain
previous=$(npx wrangler deployments status -c "$config" --json | node -e "
let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s.slice(s.indexOf('{'))).versions[0].version_id))")
echo "Previous $target version, for rollback: \`$previous\`" >> "$summary"
npx wrangler d1 migrations apply DB --remote -c "$config"
npx wrangler deploy -c "$config" --message "GitHub ${GITHUB_SHA:-local}"

# Public pages must load on live. Private pages must always send visitors to the login.
check() {
  local path=$1 want=$2 got=''
  for _ in 1 2 3 4 5 6; do
    got=$(curl -sS -m 20 -o /dev/null -w '%{http_code} %{redirect_url}' "$SITE_URL$path" || true)
    case "$want:$got" in
      page:200*|login:302\ https://*.cloudflareaccess.com/*) echo "ok $path"; return 0;;
    esac
    sleep 5
  done
  echo "::error::$path returned ${got%%\?*}. The previous version was $previous."
  return 1
}
home=page; [ "$target" = production ] || home=login
failed=0
check / "$home" || failed=1
check /login/ "$home" || failed=1
for path in /inbox/ /studio/ /studio/ui/studio.js /api/studio/session /api/studio/team /api/studio/insights/leads /api/studio/content; do check "$path" login || failed=1; done
# Retain the previous unique indexes while the old code can still receive traffic.
if [ "$failed" = 0 ]; then
  npx wrangler d1 execute DB --remote -c "$config" --file=../scripts/finalize-result-indexes.sql --yes
  echo "D1 finalised. Use only compatible builds for rollback (see STUDIO-CRM.md)." >> "$summary"
fi
[ $failed = 0 ] && echo "Checks passed on $SITE_URL" >> "$summary"
exit $failed

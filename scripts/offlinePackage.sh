#!/usr/bin/env bash
set -euo pipefail
# Print only fixed milestones and counts. Dependency output can contain private source.
exec 3>&1 >/dev/null 2>&1
export PATH="/tools/node_modules/.bin:$PATH"
test ! -e public/zp
cp -R /bundle public/zp
pnpm lint
echo 'Site lint passed' >&3
pnpm build
test -s dist/zp/index.html
grep -Fq '"/zp"' .wix/site-server/folders.mjs
grep -Fq '/zp/assets/' dist/zp/index.html
echo 'Site build and routing passed' >&3
node --test scripts/keep-zp-assets.test.mjs scripts/zp-telegram.test.mjs
node scripts/keep-zp-assets.mjs dist/zp/assets /tmp/releases
echo 'Retention and notification tests passed' >&3
cd hosting/wix-accounts
ln -s /game game
ln -s ../../dist public
mkdir -p src/site-routing
cp ../../.wix/site-server/{entry,folders}.mjs src/site-routing/
WIX_CLIENT_ID=$(node -p 'require("./wix.config.json").appId')
WIX_SITE_ID=$(node -p 'require("./wix.config.json").siteId')
export WIX_CLIENT_ID WIX_SITE_ID
if [[ "${RELEASE_BUILD:-}" == 1 ]]; then
  marker=$(cat /run/store-token)
  test -n "$marker"
else
  marker=$(openssl rand -hex 32)
fi
ZP_ACCOUNT_STORE_TOKEN="$marker" pnpm run build
test -s dist/client/zp/index.html
test -s dist/server/entry.mjs
echo 'Backend built' >&3
# A scan error must block the package just like a match.
grep -rFl -- "$marker" dist/server
for pattern in "$marker" "$(printf %s "$marker" | base64 -w0)"; do
  if grep -rFl -- "$pattern" dist/client /tmp/releases; then exit 1; else test "$?" = 1; fi
done
test -z "$(find dist/client -type l -print -quit)"
files=$(find dist/client -type f | wc -l)
test "$files" -lt 5000
echo "Verified $files client files. Token confined to server." >&3

#!/usr/bin/env bash
set -euo pipefail
# A container gets only the listed directories, never the runner environment or Docker socket.
run=(docker run --rm --cap-drop ALL --security-opt no-new-privileges --user "$(id -u):$(id -g)"
  -e HOME=/tmp -e CI=true -e ASTRO_TELEMETRY_DISABLED=1 -v "$RUNNER_TEMP/tools:/tools:ro")
case "$1" in
  game)
    mkdir "$RUNNER_TEMP"/{tools,game}
    git -C "$GAME_ROOT" archive HEAD | tar -x -C "$RUNNER_TEMP/game"
    docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$RUNNER_TEMP/tools:/tools" "$IMAGE" \
      npm install --prefix /tools --ignore-scripts --no-audit --no-fund pnpm@9.15.3
    # Expand PATH inside the container, independent of the runner.
    # shellcheck disable=SC2016
    "${run[@]}" -v "$RUNNER_TEMP/game:/game" -w /game "$IMAGE" bash -euc '
      export PATH="/tools/node_modules/.bin:$PATH"
      pnpm install --frozen-lockfile
      node --test qa/siteDeploy.spec.ts qa/retainRelease.spec.ts qa/misto.spec.ts qa/siteTransfer.spec.ts qa/guestCarry.spec.ts qa/wixAccount.spec.ts qa/hostedAccount.spec.ts
      ZP_WIX_HOSTED=1 pnpm exec vite build
      test -s dist/index.html'
    ;;
  dependencies)
    # Private dependency names and diagnostics must stay off public logs.
    # Expand PATH inside the container, independent of the runner.
    # shellcheck disable=SC2016
    "${run[@]}" -v "$RUNNER_TEMP/site:/site" -w /site "$IMAGE" bash -euc '
      export PATH="/tools/node_modules/.bin:$PATH"
      pnpm install --frozen-lockfile --ignore-scripts
      cd hosting/wix-accounts
      pnpm --ignore-workspace install --frozen-lockfile --ignore-scripts' >/dev/null 2>&1
    ;;
  package)
    # A production build must never silently fall back to the rehearsal marker.
    if [[ "$GITHUB_EVENT_NAME" == workflow_dispatch ]]; then
      test -s "$STORE_FILE"
      run+=(-v "$STORE_FILE:/run/store-token:ro" -e RELEASE_BUILD=1)
    fi
    # Only the static bundle and the backend imports cross the game build boundary.
    "${run[@]}" --network none -v "$RUNNER_TEMP/site:/site" -w /site \
      -v "$RUNNER_TEMP/game/dist:/bundle:ro" -v "$GAME_ROOT/src:/game/src:ro" \
      -v "$GAME_ROOT/account:/game/account:ro" -v "$PWD/scripts/offlinePackage.sh:/package.sh:ro" \
      "$IMAGE" bash /package.sh
    ;;
  *) exit 2 ;;
esac

# Ghost Mode public relay handoff

## Prompt for the local agent

> Deploy and verify the Ghost Mode multiplayer relay for vltansky/zp. Follow
> this handoff from the repository root. Use the local Cloudflare login and
> deploy only the existing public Worker if the update is still needed. Run
> the local checks and the two-client production smoke test. Keep the original
> 12шка spawn and traffic jams caused by active drivers. Leave the game and
> Wix release alone. Report the Worker version, live verification results
> and anything blocked. If authentication is missing, start Wrangler login
> and ask me to complete the browser step. Never ask me to paste credentials.

## Current state

Finish the Cloudflare deployment for `vltansky/zp`. The game was published from
`ae30939f49b3ade9f1997bfbc0d4d96b506e3593` on main.
[Request](https://github.com/vltansky/zp/actions/runs/52801567376) and
[Wix release](https://github.com/vltansky/vltansky.com/actions/runs/52801634450)
succeeded. Both /zp and /zp/ returned 200. The public JS sends `ghost:true`.
Wix does not deploy Workers. Wrangler was unauthenticated on the previous machine.
Production relay behavior is unconfirmed.

This handoff branch contains that exact game revision plus this note and a manual
two-browser smoke test. Keep these handoff files on the branch. No main push,
Wix release, new Worker, changes to the spawn or protocol revision are needed.
The older branch codex/ghost-mode at fdf8d8ff predates the final fixes.

## Preflight

Read AGENTS.md, skills/zp-verify/SKILL.md, relay/README.md and
relay/wrangler.public.toml. Use a clean checkout, Node 24, pnpm and Chrome.
Run from the repository root.

```sh
git fetch origin main
git status -sb
git merge-base --is-ancestor ae30939f origin/main
git diff --stat ae30939f origin/main -- relay src
pnpm install --frozen-lockfile
node --test qa/driveGhost.spec.ts
pnpm build
pnpm qa cityRelay
pnpm qa ghostRelaySmoke
npx wrangler@4.59.2 deploy --dry-run --config relay/wrangler.public.toml
```

Check for newer relay, imported module, or wire changes before deploying.
If main has moved in those files, reconcile the current production game and
Worker first. Avoid rolling back other deployments. Check the Cloudflare account
and existing deployment history. If login is needed, have the operator complete
Wrangler OAuth locally. Keep credentials out of chat, files and Git.

```sh
npx wrangler@4.59.2 whoami
# Only if needed
npx wrangler@4.59.2 login
npx wrangler@4.59.2 deployments list --config relay/wrangler.public.toml
```

Record the current Worker version ID for rollback. Target the existing
`zp-multiplayer.vl-tansky.workers.dev` in its owning account. Keep the CITY
Durable Object, existing v1 migration, CHAT and both allowed origins intact.
The public entry is relay/public.js. The separate relay/wrangler.toml is for
local tests and the feedback service. Never deploy it for this task.

## Deploy and verify

A Worker update can reconnect players. Confirm the currently deployed version
first. If the correct release is already live, verify it and skip redeployment.

```sh
npx wrangler@4.59.2 deploy --config relay/wrangler.public.toml
npx wrangler@4.59.2 deployments list --config relay/wrangler.public.toml
pnpm qa ghostRelaySmoke -- --production
```

The last command opens both public routes in fresh, separate Chrome contexts.
It uses ordinary game connections and no chat, movement or synthetic network
messages. It checks that two distinct clients send protected vehicle poses and
the observer receives the other car with the flag intact. It closes both on
exit. Its local mode uses a local preview and local Wrangler. A timeout or
disconnect alone does not prove that the relay stripped the flag. Check the
connection, account, deployment, WebSocket revision and room capacity.
Do not run load, rate-limit, damage or chat tests on production.

For a visual check use two independent players, preferably desktop and phone.
Use normal entry without a hash, QA, or Solo. Confirm the original 12шка start,
50% opacity for the other player's ghost, normal local visibility and traffic
passing through. Drive into clear space. After two seconds of movement grace
the car should turn solid once overlaps clear. Active drivers should still
hold up traffic. Stop below 1 km/h without input for 60 seconds. Observe the
fade again, then drive and use M to teleport. Check a clear landing and renewed
protection. A streamed destination required a second selection locally.
Verify static obstacles still block ghosts. Avoid disrupting real players.
Record any untested cases explicitly.

If the new Worker breaks normal connections, check the previous version and
migration compatibility before using Wrangler rollback with its recorded ID
and the same public config. Never delete the Durable Object or its storage.
Report the account target, deployed version ID, game SHA, both route results,
remote flag and visual checks, and any remaining blocker. No secrets or chat logs.

## Prior verification

- Full unit coverage, typecheck, lint, web and standalone builds, unmodified
  graphical guard, mobile checks, local three-client relay and police chase passed.
- A local observer saw protected spawn, movement, solid driving, AFK after
  about 61 seconds, and a protected map jump. Normal first visit needs a key
  press. The chase fix separates scripted placement from free-play arrivals.
- 83 of 89 browser scenarios passed after the play test was updated to check
  static clearance while allowing a bot to occupy the same lane. The six
  remaining failures matched main at 818214b3 using the same builds.
  They were changeRequestGame, excursions, mobileMenu, music, porchSurvey and
  walkGuide. The last passed against the standalone file.
- See qa/driveGhost.spec.ts for grace, idle, suspended tabs, late joiners,
  overlap clearance and a bot queuing behind an active stopped driver.

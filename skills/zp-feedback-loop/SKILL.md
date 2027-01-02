---
name: zp-feedback-loop
description: Audit, garden, and tune the multi-agent testing, CI sharding, local QA queue, GitHub API quota, software-WebGL reliability, and site/changelog deploy feedback loop in vltansky/zp. Use when parallel agents are bottlenecked on CPU or queues, CI shards or sweeps are slow or failing on Linux SwiftShader, GitHub API 403 rate limits occur, or release/changelog distribution stalls.
---

# ZP feedback-loop gardening

Keep 10+ parallel agents (T3 Code, Codex, Claude Code) shipping fast without local CPU starvation, GitHub API exhaustion, false-red Linux CI failures, or stalled site deploys. Always measure the live bottleneck first, fix the root cause (never suppress real game invariants), and prove Linux CI fixes on real GitHub Actions runners before landing.

Do not duplicate [zp-verify](../zp-verify/SKILL.md) (verifying one feature) or [zp-perf](../zp-perf/SKILL.md) (profiling the 3D game). This skill owns the testing and delivery machinery itself.

## System map

| Layer | Files |
| --- | --- |
| Risk tiering & routing | `qa/gatePlan.mjs`, `qa/browserSelection.mjs`, `qa/affectedSpecs.mjs`, `qa/ciShard.mjs` |
| Local queue, runner & landing | `qa/schedule.mjs`, `qa/run.mjs`, `qa/scripts.json`, `qa/guard.mjs`, `qa/land.mjs`, `qa/worktrees.mjs` |
| CI dispatch, watch & baseline | `qa/ci.mjs`, `qa/ghWatch.mjs`, `qa/baseline.mjs`, `.github/workflows/qa-branch.yml`, `.github/workflows/qa-baseline.yml`, `.github/workflows/qa-sweeps.yml` |
| Software-WebGL harness | `qa/harness.mjs` (`noRaster: 'runner'`, `pace`, `settle`, 180 s Linux `shot`) |
| Site & changelog release gate | `.github/workflows/site.yml`, `qa/changelogPolicy.mjs`, `qa/changelogGenerate.mjs`, `qa/changelogModel.sh`, `vltansky/vltansky.com` (`deploy-wix.yml`) |

## 1. Take one batched health snapshot first

Before proposing or editing anything, gather live evidence across all four layers in one pass:

```bash
# 1. Local Mac load, hottest Chrome/node processes (-r sorts by %CPU desc on macOS), and QA queue
uptime
ps -Aro pid,pcpu,pmem,etime,comm | grep -E "Chrome|chrome|node|vite|playwright" | grep -v grep | head -n 25
pnpm qa:status

# 2. Recent shipping velocity and orphaned CI temp branches
git fetch origin main --quiet
git log --oneline --since="90 minutes ago" origin/main | head -n 20
git ls-remote --heads origin 'refs/heads/qa-scoped/*' 'refs/heads/qa-baseline/*' 'refs/heads/qa/*'

# 3. GitHub API quota, recent workflows (including sweeps & site), and live site deploy
gh api rate_limit --jq '.resources.core | "core: \(.remaining)/\(.limit) resets=\(.reset | todate)"'
gh run list --limit 20 --json databaseId,workflowName,headBranch,status,conclusion,createdAt \
  --jq '.[] | "\(.databaseId)\t\(.workflowName)\t\(.status)/\(.conclusion)\t\(.createdAt)\t\(.headBranch)"'
gh run list --workflow=qa-sweeps.yml --limit 5 --json databaseId,status,conclusion,createdAt \
  --jq '.[] | "sweeps\t\(.databaseId)\t\(.status)/\(.conclusion)\t\(.createdAt)"'
gh run list --workflow=site.yml --limit 5 --json databaseId,status,conclusion,headSha,createdAt \
  --jq '.[] | "site\t\(.databaseId)\t\(.status)/\(.conclusion)\t\(.headSha[0:8])\t\(.createdAt)"'
gh run list -R vltansky/vltansky.com --workflow=deploy-wix.yml --limit 5 \
  --json databaseId,status,conclusion,createdAt,updatedAt \
  --jq '.[] | "deploy\t\(.databaseId)\t\(.status)/\(.conclusion)\t\(.createdAt)\t\(.updatedAt)"'
```

Also survey active agent threads read-only when available:
- T3 Code: list unsettled threads (`t3_thread_list` if present in the environment) and read only stuck or failing ones.
- Codex / Claude Code: check `~/.codex/sessions` and `~/.claude/projects` JSONL tails modified in the last 60 minutes (skip silently if absent).

**Tool/sandbox gates:** If `gh` reports auth failure inside a sandbox, retry outside the sandbox before reporting a blocker. If shell execution itself is blocked (e.g. a read-only sandbox), report the exact error and fall back to inspecting the System map files and `.git/logs/refs/remotes/origin/main` rather than stopping empty-handed.

## 2. Diagnose by bottleneck class

Classify every observed delay or failure into one of six classes and apply the matching fix:

### A. Local CPU contention and queue starvation
- **Signals:** `uptime` load > 10, multiple headless Chrome trees competing, `pnpm qa:status` showing long waits or code `75`, agents running full `guard` / `qa --affected` locally while other worktrees are busy.
- **Checks:** Inspect `qa/schedule.mjs` (`exclusive` drain barrier `ZP_EXCLUSIVE_BARRIER_MS`, stale lock PIDs) and `recommendExecution()` in `qa/ciShard.mjs`.
- **Rules:**
  - `T0` stays local and tiny (`node --test qa/agentDocs.spec.ts` or `pnpm check --near` + targeted test).
  - `T1` defaults to `pnpm qa:ci` (non-3D `T1` uses `guard=smoke` `files phone`, and non-UI/non-input `T1` also skips `mobile`; never run `pnpm perf:retina` on `T1`).
  - `T2` offloads full 5-shard `Guard` + `Mobile` to `pnpm qa:ci`, reserving local GPU solely for `pnpm perf:retina -- --check`.

### B. Over-selection and hub fan-out
- **Signals:** Small diffs pulling 15+ unrelated browser scripts via `src/main.ts` or shared translation/data files.
- **Checks:** Run `pnpm gate:plan`, `pnpm test:affected --dry`, and `pnpm qa --affected --dry`.
- **Fixes:** Decouple hub imports, move DOM/logic-only scripts off Chrome onto `qa/headlessDom.mjs` or `qa/mount.mjs`, keep unrelated `sweep` scripts out of `qa --affected`, and use explicit T1 scoping (`pnpm qa:ci --scripts a,b,c --reason "..."`).

### C. CI shard imbalance and sweep tail timeouts
- **Signals:** One browser shard running 25–45 min while sibling shards finish in 2–4 min, or `City-wide QA sweeps` timing out/blocking queued runs (`cancel-in-progress: false`).
- **Checks:** Inspect per-job timings with `gh run view <id> --json jobs` and compare against `scriptWeights` and `packShards()` in `qa/ciShard.mjs`.
- **Fixes:**
  - Update `scriptWeights` from measured Linux CI logs, never estimates.
  - Keep outlier isolation in `packShards()` (`heavyCount + Math.ceil(restTotal / target)`) so one heavy script never crams the rest into a 45 m timeout.
  - Shard any individual sweep exceeding ~20 m on SwiftShader (pattern: `ZP_SURVEY_SHARD=i/n` in `qa/retailSurvey.mjs` + dedicated matrix job in `.github/workflows/qa-sweeps.yml`, or Guard `day:courtyard,avenue` / `day:car` split).

### D. GitHub API HTTP 403 and orphaned temp branches
- **Signals:** `rate_limit` core remaining dropping fast, `HTTP 403` secondary rate limits in `qa/ci.mjs`, leftover `qa-scoped/*`, `qa-baseline/*`, or legacy `qa/*` branches on `origin`.
- **Rules:**
  - Never replace `qa/ghWatch.mjs` with `gh run watch` or `gh run list` discovery polling. Keep direct `workflow_dispatch` + `If-None-Match` ETag polling (`304 Not Modified` costs 0 quota; `/jobs` fetched once on completion; `Retry-After` honored; live branches preserved on 403).
  - Delete orphaned `qa-scoped/*`, `qa-baseline/*`, or `qa/*` branches only after verifying `gh run list --branch <name>` has zero `in_progress` or `queued` runs.

### E. Linux SwiftShader false reds vs real regressions
- **Signals:** A browser script passes on macOS Metal GPU but fails or times out on `ubuntu-latest` SwiftShader, forcing agents into repeated baseline detours.
- **First step:** Prove whether `main` already fails on the same runner environment at 0% local CPU: `pnpm qa:baseline --ci <script>`.
- **Known software-WebGL root causes to check before blaming game code:**
  1. **Fragment shading cost:** Scripts that never judge pixels should pass `noRaster: 'runner'` to `openGame` (`qa/harness.mjs` skips fragment shading and PNG writes on Linux while leaving macOS unchanged). For large geometry/projection-only sweeps (like `qa/retailSurvey.mjs`), skip multi-frame glazing waits on Linux (`{frames: 0, glazing: false, drain: true}`).
  2. **Postponed mobile/slow-runner `cityLife()`:** `src/lifeShaders.ts` `lifeTurn()` intentionally defers traffic, pedestrians, and `othersDrawn = true` past reveal on slow runners. Wait for `sim.fleet && sim.walker` (+2 animation frames) before measuring street traffic or peer arrivals.
  3. **`FrameBudget` relief under `?noqa`:** ~5 fps SwiftShader pushes `FrameBudget` to `relief=3`, which sets `peerLimit=0` (`src/adaptiveLoad.ts`) and prevents full peer bodies from spawning. Lock `sim.budget` on Linux runners only in tests that specifically verify full peer warmup (`qa/peerArrival.mjs`).
  4. **Moving traffic during slow startup frames:** Unfrozen spawn frames (`dt=0.10` each) let Sobornyi traffic drive onto the parked car before overlays open. Use `query: 'qa&reference&reel'` + `sim.replay.hold = true` when testing 2D overlays (`qa/atlasBrowser.mjs`).
  5. **`CloseWatcher` activation expiry:** Chrome expires user activation after 5 s on slow runners so `Escape` may not fire cancelable `dialog.oncancel`; use the explicit key shortcut (e.g. `m`) where appropriate (`qa/arrival.mjs`).
  6. **Vite dev-server cold-optimize reload:** Retry `passLobby(page)` if a cold `devServer()` reload reopens `#lobby`.
  7. **Platform-specific flags & timeouts:** Scope `--use-angle=metal` to `process.platform === 'darwin'`; use `shot()` from `qa/harness.mjs` (180 s timeout on Linux).
  8. **Keep macOS/GPU invariants intact:** Never weaken assertions or skip screenshots on GPU hosts to mask a Linux software-rendering timing quirk.

### F. Site deploy and changelog distribution stalls
- **Signals:** `Request site build` (`site.yml`) failing on `changelog` or `record`, or `vltansky/vltansky.com` `deploy-wix.yml` failing/not firing.
- **Checks:**
  - Run `node qa/changelogPolicy.mjs <base> <head>` locally against the failing range. Ensure `Changelog-exempt:` is recognized even when `Co-Authored-By:` or session trailers follow a blank line, and that conflict-resolution merge commits (`--no-merges`) do not trigger bogus failures.
  - Also check `record` / `qa/changelogModel.sh` failures in `.github/workflows/site.yml` (push-contention rebase retries when `ZP_AUTO_CHANGELOG == true`, or local model download/validation failures in `qa/changelogGenerate.mjs`).
  - Check whether any recent player-visible commits truly lack a `changes/*.md` note; backfill only genuine player-visible gaps via `pnpm change`.
  - Verify end-to-end delivery: `vltansky/vltansky.com` `deploy-wix.yml` green, new entry IDs present in `https://vltansky.com/zp/changelog.json`, and the `Send verified game release to Telegram` step in `deploy-wix.yml` succeeded.

## 3. Verify and land cleanly

1. **TDD for QA/CI logic:** Add or update a unit spec for every policy, sharding, watcher, or scheduler change, then run:
   ```bash
   pnpm exec tsc --noEmit
   node --test qa/gatePlan.spec.ts qa/schedule.spec.ts qa/affectedSpecs.spec.ts qa/ciShard.spec.ts qa/ghWatch.spec.ts qa/retailSurvey.spec.ts qa/changelogPolicy.spec.ts qa/land.spec.ts qa/scripts.spec.ts qa/agentDocs.spec.ts qa/siteDeploy.spec.ts
   ```
2. **Prove Linux fixes on Linux CI:** Every fix targeting a Linux SwiftShader browser script must pass live on GitHub Actions (`pnpm qa:ci --scripts <script1,script2> --reason "..."`) before pushing to `origin/main`.
3. **Land cleanly:** Include `Changelog-exempt: <specific reason>` whenever a QA/CI commit also touches runtime paths (`src/`, `relay/`, `build.mjs`, etc.; harmless on pure-QA commits). Use `pnpm land` (`qa/land.mjs`) or rebase onto `origin/main` and push without `--force`, then report concrete `Before:` / `After:` metrics (Mac load, queue status, CI wall time, API quota, and pass/fail run IDs).

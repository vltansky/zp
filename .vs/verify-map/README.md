# Verify map

How to launch, check and drive the game when you have never seen it. Read this, then the one [feature file](features/README.md) you need. `qa/agentDocs.spec.ts` checks the links and commands here.

**Surface:** a browser game, first or third person, played with keyboard and mouse, a gamepad or touch. The page exposes its state as `window.sim`.

Pick the cheapest check that can prove the claim:

| Claim | Check |
| --- | --- |
| Geometry, data, layout or policy | the matching `qa/*.spec.ts` |
| One place, one interaction, "does it look right" | a live session, below |
| A regression across the scripts your diff touches | `pnpm qa --affected` |
| "It was already broken" | `pnpm qa:baseline <script>` |
| Touch layout on both orientations | `pnpm build && pnpm mobile` |
| Before and after of a scene | `pnpm realism`, see [docs/realism.md](../../docs/realism.md) |

## Launch

```sh
pnpm install --frozen-lockfile          # once per worktree
node qa/live.mjs start --hash home      # add --mobile for a 390x844 touch phone
```

Ready when it prints JSON with `url`, `sha256` and `frames`. It rebuilds `dist/Zaporizhzhia.html` first if the sources are newer, then starts headless Chrome with software rendering, so frame rates mean nothing. Set `ZP_NO_REBUILD=1` to open the file as it is. Google Chrome must be installed. No keys, accounts or servers are needed.

Teardown: `node qa/live.mjs stop`.

## Doctor

First make sure the change you are asked about is here: `git log -3 --oneline && git status --short`. Without it you are only testing `main`; say so.

```sh
node qa/live.mjs status
```

Drive only if `stale` is `false`, `errorCount` is `0`, `mobile` is what you asked for, and `url` points into your worktree. After an edit: `node qa/live.mjs reload`.

## Drive

```sh
node qa/live.mjs jump april             # a place id
node qa/live.mjs jump '{"x":965,"z":1031,"yaw":-0.899,"pitch":0.107,"fov":56}'
node qa/live.mjs key KeyW 40            # hold for 40 frames; no number = a tap
node qa/live.mjs eval 'sim.player.drive'
node qa/live.mjs run probe.mjs          # default export ({page,evaluate,settle,jumpTo,shot})
node qa/live.mjs errors                 # page errors since the last call
```

- `yaw` is in radians: 0 looks north (towards smaller `z`) and grows clockwise. `x` grows east. A compass heading in degrees works too: `{"x":385,"z":-220,"heading":139}`.
- `jump` replies with the real position and the nearest named place. Compare both with what you meant to look at, then look at the picture. A sharp shot of the neighbouring house proves nothing.
- Wait on frames or state, never on a fixed time: `settle`, or `page.waitForFunction` on `sim.stats.frames`.
- `eval` with `.click()` works even when something covers the button. To prove a player can press it, use real input: `key`, or a probe with `page.click` or `page.tap`.

  ```js
  // probe.mjs, then: node qa/live.mjs run probe.mjs /absolute/out/dir
  export default async ({page,evaluate,settle,jumpTo}, dir) => {
    await jumpTo('circus')
    await page.tap('#menuBtn') // --mobile only: the button is hidden on desktop
    await page.screenshot({path: dir + '/menu.png'})
    return evaluate(() => sim.ui.paused)
  }
  ```

- Keep probe files in a scratch folder outside the repository. A probe worth keeping becomes a script on `qa/harness.mjs`, listed in `qa/scripts.json`.

## Evidence

`node qa/live.mjs shot <name>` writes `dist/qa/live/<name>.png`. `pnpm build` empties `dist/`, so copy what you will cite out at once:

```sh
mkdir -p ~/.vs/vltansky-zp/evidence/<date>-<feature> && cp dist/qa/live/<name>.png "$_"
```

Report the action, the state before and after (`eval` output), the picture, the `sha256` from `status`, and `errors`. Never commit captures.

## Cleanup

```sh
node qa/live.mjs stop
```

It closes only the Chrome it started. If it cannot answer, the error names the process to stop; never stop Chrome by name. Other agents run their own.

## Isolate

- One live session per worktree. Sessions in different worktrees do not collide: each has its own `dist/`, port and Chrome.
- `?qa` keeps the page off the public city server and never sends change requests. Do not drop it on a shared or live address.

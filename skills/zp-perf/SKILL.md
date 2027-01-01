---
name: zp-perf
description: Measure, verify, and optimize loading time, frame rate, draw calls, shader programs, and GPU/JS memory in vltansky/zp using deterministic scripts and guard rails. Use when profiling, optimizing performance, investigating regressions, or checking mobile boot and driving speed.
---

# ZP performance verification & optimization

Never optimize from intuition alone. Measure before and after every batch, keep only verified wins, and revert any change whose `guard` or profile trade-off is net-negative.

## Target metrics (2024–2026 WebGL / Three.js budgets)

### Desktop (60 FPS locked / 16.67 ms)

- Frame pacing: `dtP95 ≤ 17.5 ms` (hard gate `≤ 19/20 ms` static/driving), `dtP99 ≤ 22 ms`
- Main-thread CPU: `cpuP95 ≤ 10–12 ms` (hard gate `≤ 12.5/14.5 ms` static/driving, leaving 4–5 ms for browser compositor)
- Draw calls: **≤ 300–500** ideal (`≤ 650` ceiling on busy avenues)
- Visible triangles: **≤ 1M** ideal (`≤ 1.6M` ceiling on dense vistas)
- Texture VRAM: **≤ 500 MB** ideal (`≤ 650 MB` ceiling)
- Verified by: `pnpm perf:retina -- --check`, `pnpm guard`, `pnpm perf:audit day`

### Mobile / iOS Safari (30–60 FPS, zero WebContent tab-kill reloads)

- Draw calls: **≤ 100–150** ideal (current ZP baseline ~225–350, trend downward)
- Visible triangles: **≤ 150k–250k** ideal (current ZP baseline ~650k–860k, trend downward)
- Texture VRAM: **≤ 150–200 MB**
- Total tab memory (VRAM + geometry + JS heap): **< 450 MB** (safe below iOS Safari 500 MB–1 GB tab-kill ceiling)
- Resize hygiene: zero oversized `>512px` texture resize warnings (`pnpm perf:audit phone --strict`)
- Verified by: `pnpm guard phone`, `pnpm perf:audit phone --strict`, `pnpm perf:mobile --throttle --cpu --strict`

## Start and finish with production

Before picking a target, run `node qa/telemetrySql.mjs fps` and `webgl` ([access](../zp-telemetry/SKILL.md)) to see which devices are slow for players. After release, compare the new build with the previous one on the same devices. Local runs prove the mechanism; only production shows whether players gained anything.

## Keep measurements comparable

Record commit and bundle hash, browser, actual renderer when available, preset, viewport, DPR, throttle, camera and sample length. On macOS `qa/perf.mjs` uses Chrome’s default backend. Elsewhere it forces SwiftShader. Use `--swiftshader` or `--default-gl` consistently on both runs. A report marked `default` alone does not identify the GPU. Repeat mismatched runs before drawing timing conclusions.

Separate desktop, Chrome phone emulation, simulator and physical phone results. Test ordinary startup without `?qa`, driving under load and recovery of sharpness, shadows and frame rate. Report missing device evidence. Run timed scripts via `pnpm qa` or the package commands below to share the machine slot.

## Deterministic verification tools

Run from the repository root after `pnpm build` (for fast inner-loop perf iterations, `pnpm run standalone` rebuilds `dist/Zaporizhzhia.html` in ~2 s instead of ~19 s; still run full `pnpm build` before pushing). Save each report outside dist before rebuilding. For a persistent record pass a separate `--out` directory per revision and trial.

1. **Static & unit invariants (<1 s, runs in `pnpm test`):**
   ```bash
   node --test qa/perfInvariants.spec.ts
   ```
   Verifies every `.anisotropy =` clamps to `device.anisotropy`, no new `onBeforeCompile` hook omits `customProgramCacheKey`, `textureCache.ts` hashes long standalone `data:` URIs, and baked `World.build()` frees dead one-shot fields without mutating caller input.

2. **Guard rails & 60 FPS retina feedback loop (run locally before every merge/push — CI does not):**
   ```bash
   pnpm guard                        # full files + phone + day + dark
   pnpm guard phone                  # quick phone-only check (~15 s)
   pnpm qa:baseline guard -- phone      # compare against origin/main
   pnpm perf:retina -- --check       # 60 FPS smoothness contract on 1440x900@2x (med/high, static + drive)
   ```
   Target: locked **60 FPS** (`cpuP95 < 10–12 ms`, `dtP95 ≤ 17.5–19 ms`). `--check` enforces `fps >= 55`, `dtP95 <= 19 ms` (static) / `<= 20 ms` (driving), `cpuP95 <= 12.5 ms` (static) / `<= 14.5 ms` (driving), and zero page/console errors, exiting `1` on any violation. `--retina` measures real rAF pacing without `gl.readPixels` stalls (pass `--gpu-sync` only when you explicitly want synchronous GPU readback). Run both `pnpm guard` and `pnpm perf:retina -- --check` before merging or pushing performance-sensitive or heavy scene changes. See [docs/guard.md](../../docs/guard.md) for `--update --reason "..."` when locking in gains.

3. **Subsystem breakdown (deterministic held clock — draws, shaders, VRAM, LODs, resize warnings):**
   ```bash
   pnpm perf:audit phone day --strict
   ```
   Attributes draw calls per top-level scene group, groups compiled programs by `customProgramCacheKey`, lists top VRAM textures, reports `T.LOD` and `matrixAutoUpdate` counts, and enforces mobile oversized texture resize limits with `--strict`.

4. **Mobile cold-boot & driving profiler (iPhone 390×844 dpr=3, 4× CPU + optional 4G + V8 CPU sampling):**
   ```bash
   pnpm perf:mobile --throttle --cpu --strict
   ```
   Measures cold-load milestones, verifies `groundWorker` stays deferred until after reveal, captures 12 s driving FPS / `1% low` / `dt` / `cb` percentiles, and prints top V8 CPU hotspots.

5. **Fixed-pose desktop breakdown:**
   ```bash
   pnpm qa perf -- run --frames 8 --out "$(mktemp -d)"
   ```
   See [docs/perf.md](../../docs/perf.md) for historical baselines.

## Proven rules & known traps in `zp`

- **Every texture anisotropy must clamp to `device.anisotropy`** (`Math.min(N, device.anisotropy)` — desktop `8`, mobile `2`, recovery `1`).
- **Vertex data that changes while playing must take a multiple of 4 bytes per vertex** (pad `itemSize`: `Uint16` × 4, not × 3). Mac drivers convert other steps at draw time after every change. `perfInvariants` and `guard` both check this, see [docs/guard.md](../../docs/guard.md).
- **Every procedural canvas / `DataTexture` must respect `device.textureSize`** (`512` on mobile) before painting/upload so Three.js never synchronously resizes on the main thread.
- **Every `onBeforeCompile` hook must set a deterministic `customProgramCacheKey`** — never share a key across hooks that emit different GLSL strings (convert per-material constants to uniforms first).
- **Never use raw image URLs as permanent `Map` keys** — in standalone `dist/Zaporizhzhia.html`, image URLs are multi-MB base64 `data:` URIs; hash long URLs (see `src/textureCache.ts`).
- **Do not pool `>600`-tri `lod=1` furniture into `PageBatches`** — portrait phone FOV (`28.4°`) culls most `lod=1` pages per-page; 4×4 clustering saves `0` draws on phone while adding `+50k` triangles.
- **Do not batch `lod=1` shadow-casting buildings into `SkylineBatches`** — adds `+4–5` `USE_BATCHING` shader programs and `+24k–41k` triangles for `-2` draws.
- **Do not `structuredClone(city)` across threads** — `structuredClone` of the parsed 11 MB `city.bin` graph is ~3× slower than `gunzip + JSON.parse` (`193 ms` vs `68 ms`). Keep `GroundWorker` deferred on mobile cold boot until after reveal.
- **Do not cache `walls(b)` across all 48k buildings in a global `WeakMap`** — pins ~18 MB of `Wall` objects in V8 heap for the session.
- **KTX2 / Basis Universal** is currently blocked by `qa/guard.json` `files` budgets (`basis_transcoder.wasm` is 515 KB) and standalone IIFE bundling (`build.mjs`). Prefer runtime cubemap/PMREM, decal, and URL-dedup VRAM cuts first.

## Recurring agent regressions from git history (now guarded)

History of `zp` (`49c45b3c`, `ab8e97a1`, `ee6c02c9`, `bfc25153`, `5f376659`, `aadb8ccf`, `9eb9699c`) shows feature and place commits repeatedly introducing the same 6 regressions. `qa/perfInvariants.spec.ts` now enforces the static ones automatically:

1. **Hardcoded `anisotropy = 4|8` & oversized `>512px` procedural canvases**: always clamp `Math.min(N, device.anisotropy)` and scale `CanvasTexture`s by `Math.min(1, device.textureSize / Math.max(w, h))` before painting.
2. **Unkeyed `onBeforeCompile` hooks**: every `onBeforeCompile` must set a deterministic `customProgramCacheKey` (with per-material constants passed as uniforms, never interpolated into GLSL).
3. **Duplicate `new T.TextureLoader()` calls**: always use `sharedTexture` / `clonedTexture` from `src/textureCache.ts` so shared scans upload to VRAM once.
4. **Disabling frustum culling (`frustumCulled = false`) or leaving static subtrees with `matrixAutoUpdate = true`**: compute a tight `boundingSphere` and freeze static `matrixAutoUpdate = matrixWorldAutoUpdate = false`.
5. **Per-frame DOM layout reflows & scene-graph searches**: cache DOM sizes via `ResizeObserver` (never read `getBoundingClientRect()` / `offsetWidth` in `rAF`), cache bone/child lookups in a `Map` (never call `getObjectByName()` per frame), and avoid per-frame `new Vector3/Matrix4` allocations.
6. **Synchronous WebGL stalls & unintended `transmission`**: never call `gl.finish` / `gl.readPixels` / `gl.getParameter` in runtime paths, and zero out unintended GLB `transmission` (`MeshPhysicalMaterial`) so Three.js does not render an extra full-scene refraction pass.

## Workflow per optimization batch

1. Capture baseline with `pnpm guard`, `pnpm perf:retina -- --check`, and `pnpm perf:audit` (plus `pnpm perf:mobile --throttle --cpu` for mobile boot/drive changes).
2. Implement one focused batch; keep diffs disjoint when orchestrating parallel subagents.
3. Follow [zp-verify](../zp-verify/SKILL.md) for the full local checks, affected scripts and baseline diagnosis. Pass the guard part after `--`.
4. Re-measure **Before** and **After** with `pnpm guard` and `pnpm perf:retina -- --check`. Drop your own unverified changes and report trade-offs. Respect local-only scope and [publication rules](../../AGENTS.md#отправка).

## Collision CPU comparisons

```sh
git fetch origin main
pnpm perf --scenario pileup --compare main --out /tmp/pileup.json
pnpm perf --scenario rollover --compare main --fresh
```

Select collision, pileup (chain-crash) or rollover. Runs the real Player and Traffic modules on a flat road in Node without Chrome. Each sample measures 60 simulation frames at 24 fps with the same initial conditions used by the reel. Setup is excluded. Event assertions run after every sample. Results give median and p95 milliseconds per full sequence, after 60 warm-up sequences. Use a quiet machine. Re-run suspicious differences.

`main` resolves to the locally fetched origin/main. Only compare trusted revisions. Sources and data come from a temporary Git archive, using current installed dependencies. The baseline cache in the Git directory is keyed by revision, benchmark sources, lockfile, runtime and host. Use `--fresh` for new measurements. Current code is always measured. This isolates CPU physics. Use `pnpm perf:audit` for GPU allocations, and `pnpm perf:retina -- --check` on hardware for frame pacing. Its JSON now identifies the actual renderer in device and honors ZP_QA_LOOPBACK.

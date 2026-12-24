# City & 3D Browser Demos Benchmark — Agent Handoff

Audited 24 Dec 2026 against `vltansky/zp` (`117e190` / `77a4fc7`).
This handoff distills shipped-bundle teardowns of six browser 3D city/photorealism demos (**London — Boris Bikes**, **Toronto**, **Bike Around NYC**, **Dubai GTA**, **Afterlight**, **Mont-Saint-Michel**) plus rendering/game-feel threads into actionable, non-overlapping lanes for any agent working on `zp`.

> **Legal & engineering rules**
> - **Techniques only — never copy code or assets.** Dubai GTA (`mike201ai/gta-dubai`) has no licence; the other demos are closed-source shipped bundles. Write every `zp` implementation from scratch.
> - **Hard `zp` invariants:** preserve `export const defaultModel=2` (ЗАЗ-1102 Таврія); all player-facing UI in natural Ukrainian; era 2015–2016; `export COREPACK_HOME=$HOME/.cache/corepack` before `pnpm`; always `pnpm build` before `pnpm test`.
> - **Strict zero-perf-regression gate:** measure `node qa/perf.mjs`, `node qa/mobileMemory.mjs`, and (for traffic/crowd work) `node qa/trafficBench.mjs` before and after. Gate desktop-only GPU passes to Quality 1+ (bypass completely on phones / Quality 0). Lock dynamic post-processing neutral under `?qa` so visual regression baselines never drift.

---

## 1. Comparison Matrix (Shipped Bundles vs. `zp`)

| Dimension | London (`borisbikes.terminum.ai`) | Toronto (`toronto.formandelement.com`) | Bike Around NYC (`bikenyc.netlify.app`) | Dubai GTA (`mike201ai/gta-dubai`) | Afterlight | Mont-Saint-Michel | **`zp`** |
|---|---|---|---|---|---|---|---|
| **API** | WebGL 2 | WebGPU only | WebGPU + WebGL 2 fallback | WebGL 2 | WebGPU only | WebGL 2/1 + video | **WebGL 2** |
| **Engine** | Three r188 | PlayCanvas 2.25 + WGSL | Three r186 + TSL | Three 0.180 | Custom on Three r185 | Three r185 + own WebGL | **Three 0.187** |
| **Bounce light** | Live town map (`lTown`, 24 strips) | Ray traced | Worker-baked 2 m grid | Fixed warm tint | Baked 5-bounce | Baked | **Fixed warm tint** |
| **AO** | HBAO + sun contact | Traced light | GTAO | HBAO | 12-tap colour-returning | Baked | **14-tap SSAO** |
| **Wet / water refl.** | SSR + town map | SSR + RT fallback | Height field + water SSR | Planar lake (no rain) | Probes + planar | Planar (dirty-throttled) | **Water SSR; 128 px road cube** |
| **Eye adaptation** | Yes (sky separate) | Yes + local | Yes (24×14 → 1×1) | — | Yes (remainder carry) | — | **Fixed `1.42`** |
| **Bloom** | 6 levels | 5 levels | 5 levels | 6 levels (13-tap/tent) | 5 levels | — | **1 level (upgrading)** |
| **People / Cars cap** | 220 / 74 | 640 / 520 + far tier | 500/100 WebGPU · **140/50 WebGL 2** · 70/30 phone | 367 / 92 | — | Small | **18 / 48** |
| **Multiplayer** | — | — | — | — | — | — | **Yes** |

**Where `zp` already leads:** multiplayer, running day/night clock, live rain + drying, streamed real city with dated photo evidence, AgX grading, SSAO, TAA on High, ray-projected room interiors, wall-based street acoustics, and dedicated phone memory budgets.

---

## 2. Already In Progress — Do Not Duplicate

Before starting work, run `git fetch origin && git log -n 10 --oneline origin/main` to see which of these have already landed:

1. **Batch 1 — Core Drive Feel & Bloom** (`in progress`):
   - Road-following free-roam GPS reusing `src/games/route.ts` + `atlas.guide` + HUD turn/distance chip + `beacon()` + arrival clear (straight line kept on foot).
   - Layered crash feedback & haptics from `src/impact.ts` → decaying camera trauma (`src/followCamera.ts`, off under reduced motion), thud/rattle audio (`src/engineSound.ts`), gamepad rumble + touch `navigator.vibrate` with Ukrainian settings toggle.
   - 4–5 level multi-scale bloom pyramid in `src/optics.ts` (desktop only, warmed in `render.warm`).
2. **Lane A — Low-Risk Visual Realism** (`in progress`, `feat/lane-a-visuals`):
   - 1×1 GPU eye adaptation in `src/optics.ts` (asymmetric bright/dark rates, tight EV clamp, `cameraCut` snap, neutral in `?qa`, desktop Quality 1+ only).
   - Colour-returning half-res AO (upgrade existing 14-tap desktop AO target to RGBA, skip water/wet alpha).
   - Shimmer-free trolley wires in `src/trolleyStreet.ts` (clamp wire width ≥ 1 px + proportional alpha fade).
3. **Lane B — Distant GPU Traffic, Pre-Roll & Roam QA** (`in progress`, `feat/lane-b-city`):
   - Distant GPU traffic tier beyond ~250–340 m (1 `InstancedMesh` + 1 lamp `Points` layer moved purely in vertex shader, ≤ 2 draw calls, zero CPU/network cost).
   - ~7 s coarse traffic pre-roll on spawn/teleport fades so streets start mid-flow.
   - Headless robot-driver stuck-spot QA script (`qa/roam.mjs`) running in Node against `World` + `route()` + `Player.tick`.

---

## 3. Ready-to-Pick-Up Lanes (Claim One, Verify Perf, Ship to `main`)

### Lane C — Wet-Road SSR + City Map Texture *(High impact · Med–High difficulty · Med risk)*
- **References:** London `lTown` + `mirrored()` (11-step WebGL 2 march); NYC `surfaces-glass-city-worker`; Toronto depth-first SSR.
- **Current `zp` gap:**
  - `src/waterMirror.ts` already runs a 22-step screen-space march for the Dnipro, but wet asphalt in `src/optics.ts` (`rain && streetReady`) samples a 128 px `streetSky` cube (`src/reflections.ts`) that explicitly hides `fleetGroup`, `passersGroup`, and the player (`src/main.ts:347`), so night rain loses headlight/brake-light streaks.
  - `bakeSky` in `src/skyTransfer.ts` already rasterises roof height and wall tint on a 2 m grid per page, but no reflection shader reads it.
- **Implementation:**
  1. Extract the screen-space march from `src/waterMirror.ts` into a shared GLSL helper and run a ~12-step march on wet pixels (`pixel.a < .99`), fading by roughness and screen edge, with vertical streak stretch for lamps. Note: `accumulateHDR` skips wet pixels so TAA won't clean noise — keep jitter small and stable.
  2. Upload the existing 2 m roof-height + wall-tint raster as a scrolling camera-area texture and march it (~11 steps) as the **miss fallback** when SSR exits the screen or hits behind geometry (returns plausible sunlit/lit façade + windows, else sky).
  3. Gate strictly to desktop Quality 1+ (phones keep the existing path).
  4. *Optional follow-up:* reuse the same height texture for Toronto-style sun-ray sweep shadows beyond `zp`'s ±192 m far shadow map.
- **Verify:** `pnpm realism --all --matrix` with saved base, `--motion` for shimmer, `node qa/perf.mjs`, `node qa/mobileMemory.mjs`.

### Lane D — Desktop Street Population Scaling *(High impact · Med–High difficulty · Med–High risk)*
- **References:** London (220 people / 74 cars on WebGL 2), Dubai GTA (367 / 92 on WebGL 2), NYC (140 / 50 on WebGL 2).
- **Current `zp` gap:** `pedestrianLimit = 18` (`src/footTraffic.ts`) and `capacity = 48` (`src/traffic.ts` over 275 m radius → only 7–20 cars within 100 m).
- **Implementation:**
  1. **Traffic (target ~72 desktop, ≤ 48 phones):** bias spawning toward the player's current road and forward heading first; simulate vehicles beyond ~150 m at half rate; move limits into `src/deviceProfile.ts`.
  2. **Pedestrians (target ~60 desktop, 24–30 phones):** add a 3rd LOD of ~300–500 triangles beyond ~45 m in `src/crowd.ts` (no face/hair/accessory batches); replace all-pairs scan in `FootTraffic.clear` with `src/agentGrid.ts`; tighten `spacing` near markets, stops, and promenades.
  3. **Multiplayer packet watch-out:** `src/npcSync.ts` caps synced state at **64 cars** and **32 people**. Either send the nearest 64 cars / 32 people to the client, OR bump `revision` in `src/cityWire.ts` (if changing wire format, relay must deploy before site).
- **Verify:** `node qa/roam.mjs` (from Lane B), `node qa/trafficBench.mjs`, `node qa/traffic.mjs`, `node qa/people.mjs`, `node qa/mobileMemory.mjs`, and a two-client multiplayer check.

### Lane E — View-Ranked Night Lamps + Day-to-Dusk IBL Blend *(Med impact · Med difficulty · Low–Med risk)*
- **References:** Mont-Saint-Michel `illuminate` / `compactLights` and `montEveningPhase`.
- **Current `zp` gap:** 4 live night point lights chosen by distance only; `src/light.ts` uses one static HDR environment map for every hour.
- **Implementation:**
  1. Rank candidate night lamps by **view frustum + brightness + distance** instead of distance alone, and test expanding the live light budget using a single compact shader loop with early exits for zero/out-of-range lights.
  2. Prefilter two PMREM environment maps once (day + dusk/evening) and crossfade them via a uniform inside the material shader (`envmap_physical_pars_fragment`) so shader variants stay stable. Measure VRAM and frame time on phones before enabling on mobile.
- **Verify:** `pnpm realism --views april --matrix` across day/dusk/night, `node qa/perf.mjs`, `node qa/mobileMemory.mjs`.

### Lane F — Worker-Baked Coloured Bounce Light *(Med–High impact · High difficulty · Med risk — wait for Lane A first)*
- **References:** Bike Around NYC `light-ambient-light-worker` (2 m grid, 16 directions × 14 heights); London `lTown` (re-baked in **24 strips, 1 strip/frame**).
- **When to attempt:** only if Lane A's eye adaptation + colour-returning AO still leave shaded courtyards/alleys looking flat.
- **Implementation:** prototype on the April block in `src/groundWorker.ts`, baking one bounce per 128 m page from footprint, wall tint, ground mask, and sun direction, rebaking incrementally (strip-by-strip or at coarse sun steps) for `zp`'s moving clock. Subtract the existing fixed warm tint in `src/skyLighting.ts` so bounce is not double-counted.
- **Go/no-go:** compare fixed cameras in `pnpm realism` Lighting pass; abandon if improvement is not clearly visible.

### Lane G — Small Low-Risk Polish & QA Workflow *(Low–Med impact · Low difficulty · Low risk)*
- **Dnipro bank wetness band** (Mont-Saint-Michel `addTidalWetness`): darken albedo (~×0.77) and drop roughness just above live water level along all Dnipro shorelines, not just dam/bridge piers.
- **Mip-safe tree leaf alpha** (London/NYC): audit `zp`'s foliage textures and re-weight mip alpha coverage if distant tree crowns thin out.
- **Pool-mirror dirty throttling** (Mont-Saint-Michel `cacheWaterReflection`): refresh `src/poolMirror.ts` only when camera/time/visible traffic changed and water is visible (measure first).
- **Annotated defect batch mode** (Dimillian scale thread): extend `skills/zp-realism/SKILL.md` so a folder of ~15 marked-up defect screenshots can be fixed as **classes** across the whole city with a single before/after comparison gallery.

---

## 4. Explicitly Out of Scope (Do Not Copy)
- **WebGPU-compute-only pipelines:** Toronto's ray-traced GI / FSR upscaler / streamed clouds, NYC's GPU cluster culling, Afterlight's water solver, and custom WebGPU meshlet/path-tracing renderers. A renderer rewrite from WebGL 2 is not justified.
- **Dubai's load-everything monolith:** works for 773 × 621 m, wrong for `zp`'s streamed city.
- **Hitstop on collisions:** freezing frames in a multiplayer driving sim causes desync and feels like hitching.

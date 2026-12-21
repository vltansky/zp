---
name: zp-realism
description: Review or improve the visual realism of Zaporizhzhia game scenes. Use for street-level appearance, scale, geometry, lighting, weathering, or visible detail transitions. Skip unrelated UI, data-only and performance-only work.
---

# ZP scene review

Start in the game root. Read AGENTS.md, docs/architecture.md, the relevant generator and docs/places/README.md. For a review, keep source unchanged. For a change, preserve the original captures before editing.

## Decide what should be visible

Choose a real reference and viewing direction. State the recognizable silhouette, physical scale cue, foreground and likely failure in one short brief. Check the photograph's date, rights, perspective and uncertainty. Keep external photos local. Inventory comparable objects independently of the generator and record supported exceptions. Avoid extrapolating one building's history to a district.

## Capture and compare

- Choose IDs from qa/cameras.json by coordinates and direction. Verify that the subject actually appears. If no registered view fits, use the closest relevant specialist check in qa/scripts.json or a custom pose through qa/harness.mjs. Never substitute a nearby landmark for proof.
- From the game root run `pnpm realism --views april --out /private/tmp/zp-review` with the chosen IDs separated by commas. Save the printed run directory. For changes to shared rendering use `--all` for all destinations. Add `--matrix` for lighting or quality work on representative views. Use identical options after edits with `--base <original-run-directory>`. Each run is independent. Open index.html and inspect the PNGs. Check the bundle hashes in manifest.json.
- Compare silhouette and depth first in Clay and Wireframe. Lighting shows neutral diffuse surfaces. Masked leaves and fences keep their original cutouts. Check the final textured view for scale, contact shadows, repetition and wear at plausible sources of water, friction or repair. Cross-check a second viewing angle. Change one cause per iteration and keep the best earlier pass.
- Inspect highlighted differences in context. Repeat a same-build capture to estimate motion and shader noise, particularly in rain. A lower pixel difference does not establish historical fidelity. If settings drift, recapture the matched pair.
- Add `--motion` with ffmpeg for fixed Sobornyi walk and drive clips. Watch at normal speed for abrupt detail changes and shimmer. These routes are independent of --views. For other streets record the actual approach and turn using the local route or traversal check. Validate collision and near/far transitions separately. Use `node qa/driveReplay.mjs` for frame timings because video capture affects performance.

Report what improved or regressed with linked evidence, remaining uncertainty and uncovered locations. Follow repository checks, place notes and changelog rules for edits. Keep reports outside version control.

---
name: zp-reel
description: Capture or revise ZP gameplay reels, flyovers, driving shots and storyboards in local Chrome. Use for video or stills of any Zaporizhzhia map location, including custom camera paths, staged scenes, and adding music from ZP radio to new or existing reels.
---

# Film ZP

Work at the game repository root with installed dependencies, Node 24+, Google Chrome and FFmpeg with libx264 and ffprobe. Record locally. Each invocation creates a fresh folder under dist/reels or a new --out path. Keep the user's previous cut.

1. Resolve the subject from the game. Run `pnpm reel --list` for named stops. For other locations inspect data/city.json, the relevant generator, and qa/*Views.json. Coordinates in metres are x east, z south. Convert longitude and latitude with x = (lon − 35.11) × 74800 and z = (47.85 − lat) × 111180.
2. Copy [winter.json](winter.json) or write a short JSON story. Keep requested shots, exclusions, timing and aspect ratio. Use --plan to check the duration. To revise a single shot, preview it with --shot ID. Render the full story after reviewing the board.
3. Inspect board.jpg (start, midpoint, end per row), checking signs, occlusion, road position, loading and repeated motions. Preview jumps through poses so moving actors can differ in the final. Inspect the full render's board and frames around cuts. Return reel.mp4 and the story path. Audio is opt-in.

```sh
pnpm reel skills/zp-reel/winter.json --plan
pnpm reel skills/zp-reel/winter.json --preview --shot clock
pnpm reel skills/zp-reel/winter.json
```

## Radio

Use the game’s original music only. List tracks with `pnpm reel --stations`. Pick a station and optional one-based track number (default 1). No live streams, host speech, engine or ambient sounds are recorded.

```sh
pnpm reel skills/zp-reel/winter.json --radio naberezhna:1 --offset 28.57 --volume 0.85
pnpm reel --video /tmp/my-cut.mp4 --radio proizd:2
```

To save the choice in a storyboard, add top-level `"radio":{"station":"naberezhna","track":1,"offset":28.57,"volume":0.85}`. Offset is seconds into the track. Volume is above zero and at most 1. An explicit --radio starts a fresh selection. Use --silent to ignore saved audio. Preview and plan skip sound rendering.

One stereo track plays across all cuts, loops when necessary and fades at both ends. The finished file is reel.mp4. A new capture also keeps silent.mp4 for changing music. With --video, use a local MP4. The new copy replaces any previous audio and preserves the picture. Return radio.json with the cut.

## Story

A named stop alone uses its ground-level view. For an arbitrary scene use keys without a place. Example with both:

```json
{
  "width": 720, "height": 1280, "fps": 24, "season": "summer", "maxSeconds": 10,
  "shots": [
    {"id":"street", "place":"april", "seconds":2},
    {"id":"arc", "seconds":4, "fade":0.25, "hour":14, "weather":"Overcast",
     "anchor":[518,1606], "keys":[
       {"eye":[468,18,1631],"aim":[518,3,1606],"fov":45},
       {"eye":[496,8,1631],"aim":[518,4,1606],"fov":44}
     ]}
  ]
}
```

- Dimensions must be even. FPS is 10–60. Season is winter or summer for the whole page. Shot weather is Clear, Overcast, Mist, Rain or Storm. Rain and Storm give snow in winter. Hour is decimal local game time. Set traffic to false for an empty road.
- Use unique shot IDs. Fade is seconds overlapping the previous shot. Keys are equally spaced. One holds still. Use linear true for constant segment speeds. Eye and aim are [x,height,z]. Height is relative to terrain at anchor [x,z], defaulting to the place or first eye. Use absolute true for world Y. Fov is vertical degrees, roll radians.
- To drive, include car [x,z,yawRadians] in every key. Eye and aim heights then follow the road. Positive yaw turns from north toward east. Script the lane explicitly and check for clipping. Staged paths do not simulate steering or guarantee collisions.
- For new actions pass --director /absolute/path/to/trusted.js. This explicitly executes local browser code. Review the source first. A copy is saved as director.js beside story.json. Pass it explicitly again when replaying. Define window.zpDirector with optional setup(sim,shot), frame(sim,shot,index,t) and cleanup(sim,shot). Setup and cleanup may be async. Frame runs synchronously after camera placement, including repeated warm-up at index zero. Derive motion from normalized t. Use shot.data for parameters. With native true and a place or anchor, the default lens is left to the game or director. Restore custom state on cleanup because shots share a page. See [orbit.js](orbit.js).
- The clock uses fixed simulation steps. Traffic, streaming and GPU timing can still vary. For a stalled shot run --shot ID --preview, check the anchor and rebuild with `pnpm standalone` if the QA hooks are stale.

## Repeatable crash takes

Use a summer session for repeated takes from the game chase camera. Start it once per worktree. On hosts that disallow file URLs, export `ZP_QA_LOOPBACK=1` before starting. Set `ZP_CHROME_PATH` to select a browser explicitly. On Linux the harness tries system Chromium when Chrome is absent.

```sh
pnpm qa:live start --reel --size 896x504
pnpm reel --scenario rollover --live --preview
pnpm reel --scenario pileup --live --probe
pnpm reel --scenario collision,pileup,rollover --live --fps 24
pnpm qa:live stop
```

- Omit `--live` to open and close a fresh browser. A comma-separated list still shares a single game load. Reload a stale session with `pnpm qa:live reload`. Keep output outside dist with `--out` if rebuilding.
- Each 2.5-second take starts on a fixed street. The player coasts into one stopped car, two cars in line (pileup or chain-crash), or a car across the lane (rollover). The harness resets the player and stages targets after district warm-up. Gameplay supplies the collisions and camera. Background traffic and lighting can vary.
- Full scenarios use 896×504 at 24 fps by default. Override with `--size 640x360 --fps 30`. Preview uses the low graphics preset at a 384×216 viewport and 10 fps, advances every physics frame and submits draws only for the three board images. Geometry and tyre buffers still update between images. It checks timing and placement. Low graphics can omit particles and reduce the canvas resolution. Regular storyboard previews still sample three poses directly.
- `--probe` runs three frames at output settings for a rough estimate of rendering time for the whole list, excluding startup, warm-up and final encoding. It does not verify impacts. `progress.json` shows current shot progress and seconds remaining. `capture.json` records the renderer, build hash, zero-based event frames, geometry and texture counts, heap when available, draw calls and timing. The renderMs samples cover the time from the pose hook through draw submission. captureMs includes canvas readback and JPEG conversion. wallMs includes waiting between frames, so use it to estimate capture speed. Use the performance tools for hardware pacing.
- Scenarios stream to FFmpeg automatically. Use `--stream` for hard-cut storyboards. Only board samples and the MP4 are retained. For dissolves or a full sequence of JPEGs, use a regular storyboard without streaming. Replay a staged crash with the same scenario options. The saved story contains parameters but cannot execute setup code.

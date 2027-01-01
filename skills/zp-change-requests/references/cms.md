# CMS workflow

For a maintainer with `$ZP_NOTES_TOKEN` in the environment: requests the sync has not filed as issues yet, failed media uploads, and triage. Everyone else works from [GitHub issues](../SKILL.md). Never print, log or commit the key. Fields, limits and raw API calls: [data-and-api.md](data-and-api.md).

## Claim before working

Several agents work on zp in parallel. **Before starting work on any request, claim it immediately with `--claim <id> --by <agent>`. Skip items already `in_progress`. Release with `--release <id>` if you abandon it, and close with `--mark-done <id> --note "<commit/summary>"` once shipped.**

- The default listing shows only `new` requests, that is unclaimed work. `--status in_progress` shows what other agents hold and since when.
- Use one stable agent name per worker (`zp-bot`, `claude-ws2`, `vlad`) via `--by` or `export ZP_AGENT=<agent>`; without either, `$USER` is used.
- A refused claim or release exits with code 2 and names the holder. Do not work on that request. `--force` takes over another agent's claim or reopens a finished request: use it only when the owner asked or the claim is clearly stale (hours old, no commit).
- There is no conditional write. `--claim` reads the item back after writing and refuses if another agent's write landed in between, so a lost race is reported, not silent.

## Status lifecycle

```
new ──--claim──▶ in_progress ──--mark-done --note──▶ done
 ▲                   │  └──--set-status reviewed|archived --note──▶ reviewed / archived
 └────--release──────┘
```

| Status | Meaning |
|---|---|
| `new` | Inserted by the game, nobody works on it. The only status the game writes |
| `in_progress` | Claimed: `claimedBy` works on it since `claimedAt` |
| `reviewed` | Understood and planned, not shipped yet |
| `done` | Shipped; `resolution` holds the commit or a summary. `--claim` refuses it without `--force` |
| `archived` | Duplicate or out of scope. `--claim` refuses it without `--force` |

## Script

`skills/zp-change-requests/fetch.mjs` uses only Node built-ins and reads `process.env.ZP_NOTES_TOKEN`.

```bash
# New requests, newest first. Voice notes are saved to /tmp/zp-change-requests/<id>.<ext>,
# screenshots to /tmp/zp-change-requests/<id>.jpg; each summary prints both paths
node skills/zp-change-requests/fetch.mjs

# Every status, last 20, audio into another folder
node skills/zp-change-requests/fetch.mjs --all --limit 20 --out ./requests-audio

# One status; JSON for agents (no base64 in the output, audioFile and screenshotFile paths instead)
node skills/zp-change-requests/fetch.mjs --status reviewed --json

# Skip saving audio or screenshots
node skills/zp-change-requests/fetch.mjs --no-audio --no-screenshot

# What other agents hold right now (claimedBy and claimedAt are shown)
node skills/zp-change-requests/fetch.mjs --status in_progress

# Claim before working: new → in_progress. Refuses (exit 2) another agent's claim or a done/archived item.
# Claiming your own in_progress item again is fine. --by defaults to $ZP_AGENT, then $USER.
node skills/zp-change-requests/fetch.mjs --claim <id> --by claude-ws2
node skills/zp-change-requests/fetch.mjs --claim <id> --by claude-ws2 --force   # take over or reopen, on purpose only

# Drop it: back to new, claimedBy and claimedAt cleared (another agent's claim needs --by <holder> or --force)
node skills/zp-change-requests/fetch.mjs --release <id> --by claude-ws2

# Close: keeps claimedBy, --note records the resolution, --by sets claimedBy
node skills/zp-change-requests/fetch.mjs --mark-done <id> --note "452dac3: added the kiosk"
node skills/zp-change-requests/fetch.mjs --set-status <id> reviewed --note "planned with the stop pass"   # or done, archived, new
node skills/zp-change-requests/fetch.mjs --set-status <id> archived --by vlad --note "duplicate of <id>"

# Remove a test record (real player requests: set a status instead)
node skills/zp-change-requests/fetch.mjs --delete <id>
```

File extensions follow `audioMime` and `screenshotMime`: `.webm` (Chrome, Firefox, Android), `.m4a` (Safari, iOS), `.ogg`, `.mp3`, `.wav`; `.jpg`, `.png`, `.webp` for screenshots. Other `audio/*` and `image/*` subtypes keep their own name, and anything else is saved as `.bin`.

Tests: `node --test qa/changeRequestsFetch.spec.ts qa/changeRequestsBoard.spec.ts`.

## Local checklist board

`skills/zp-change-requests/board.mjs` serves a local browser UI on `http://127.0.0.1:4399/` to review requests, play voice notes, inspect screenshots, and check off completed items directly against Wix CMS (`ZpChangeRequests`):

```bash
ZP_NOTES_TOKEN=... node skills/zp-change-requests/board.mjs
# Optional: custom port, limit, actor name, or offline JSON snapshot
node skills/zp-change-requests/board.mjs --port 4399 --limit 100 --by vlad
node skills/zp-change-requests/board.mjs --file /tmp/requests.json
```

## Review workflow

1. Run `node skills/zp-change-requests/fetch.mjs` and read each request: text, `placeLabel`, `x/z`, `lat/lng`, mode. Open the saved screenshot: it shows what the player was looking at. Pick one and `--claim` it before anything else; if the claim is refused, pick another.
2. Listen to or transcribe the saved files, for example `ffplay -autoexit /tmp/zp-change-requests/<id>.webm`, or `ffmpeg -i <id>.m4a -ar 16000 -ac 1 <id>.wav` and then any speech-to-text tool. Speech is Ukrainian or Russian (`lang`).
3. Open the spot in the game: `x/z` match the camera and route tools in `qa/` and `docs/architecture.md`, and `lat/lng` open in any map.
4. Triage: `--set-status <id> reviewed` once it is understood and planned, `--mark-done <id> --note "<commit/summary>"` once the change has shipped (only for items without an issue), `archived` for duplicates or out of scope, `--release <id>` if you stop without finishing. Leave real requests in place. Delete only your own test records.
5. Fixing a request follows the repository's `AGENTS.md`: check the whole class of objects across the city, not just this one spot.

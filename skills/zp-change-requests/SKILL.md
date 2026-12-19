---
name: zp-change-requests
description: Work on player change requests as GitHub issues labelled player-request (no key needed), or fetch them (I key form or gamepad R3) from the Wix CMS collection ZpChangeRequests, save their voice notes and view screenshots as local files, claim one for your agent so parallel agents never take the same note, and mark them reviewed or done. Use when asked to review, triage, listen to, transcribe or close what players asked to change on the Zaporizhzhia map.
---

# ZP change requests

Players press `I` (R3 on a gamepad, or «Запросити зміни» in the HUD, the menu and settings) and describe what is missing on the map by text, by a recorded voice note, or both. The form remembers the last chosen mode, «Голос» (records on open) or «Текст». Each request carries the spot where the player stood and, when the browser could copy it, a JPEG of the 3D view taken just before the panel opened. By default the game stores it in the Wix CMS of vltansky.com. If a relay is configured (`<meta name="zp-requests">` or `?requests=<url>`), requests go to `relay/requests.js` instead. See `relay/README.md`.

Use this skill to:
- list new (or all) requests, newest first;
- save the attached voice notes to files you can play or transcribe, and the screenshots to images you can look at;
- claim a request before working on it, so other agents skip it;
- set `status` and a resolution once a request is handled.

## GitHub issues (default, no key)

Every 30 minutes `.github/workflows/change-requests.yml` runs `sync.mjs`: each `new` CMS item becomes a public issue labelled `player-request`, its voice note and screenshot are uploaded to the Wix Media Manager (folder `/zp-change-requests`) and linked by public URL, and the CMS item turns `reviewed` with the issue URL as `resolution`. The player name and user agent are never published; the player text is fenced so it cannot render markdown or ping anyone. A hidden `<!-- zp-request:<id> -->` marker in each body stops a request from being filed twice. Browser voice notes (webm/Opus) are converted to mp3 with ffmpeg, since the Media Manager refuses webm audio; an issue that says "Voice note not uploaded" or "Screenshot not uploaded" is retried on every run until the upload works, reusing media that already uploaded. Only that job holds `WIX_API_KEY` (repository secret, Wix Data and Media Manager permissions).

```bash
gh issue list -l player-request --state open --search 'no:assignee'   # unclaimed
gh issue view <n>                                                     # text, place, screenshot, voice note URL
gh issue edit <n> --add-assignee @me && gh issue view <n> --json assignees   # claim, then re-check: if someone else is also assigned, back off
# Fix in a PR whose description says "Fixes #<n>"; merging closes the issue
gh issue close <n> --reason "not planned" -c "duplicate of #<m>"      # out of scope or duplicate
```

A voice note links an mp3 until someone transcribes it: `skills/zp-transcribe-voice/SKILL.md` puts the transcript in the issue and removes the link.

Run the sync by hand: `gh workflow run change-requests.yml` (add `-f dry_run=true` to only print), or locally `WIX_API_KEY=... node skills/zp-change-requests/sync.mjs --dry-run --repo vltansky/zp`. Tests: `node --test qa/changeRequestsSync.spec.ts`.

## CMS workflow (admin, needs WIX_API_KEY)

The rest of this file covers the raw CMS: requests the sync has not filed yet, failed media uploads, and admin triage.

## Agent workflow

Several agents work on zp in parallel. **Before starting work on any request, claim it immediately with `--claim <id> --by <agent>`. Skip items already `in_progress`. Release with `--release <id>` if you abandon it, and close with `--mark-done <id> --note "<commit/summary>"` once shipped.**

- The default listing shows only `new` requests, that is unclaimed work. `--status in_progress` shows what other agents hold and since when.
- Use one stable agent name per worker (`zp-bot`, `claude-ws2`, `vlad`) via `--by` or `export ZP_AGENT=<agent>`; without either, `$USER` is used.
- A refused claim or release exits with code 2 and names the holder. Do not work on that request. `--force` takes over another agent's claim or reopens a finished request: use it only when the owner asked or the claim is clearly stale (hours old, no commit).
- Wix has no conditional write. `--claim` reads the item back after writing and refuses if another agent's write landed in between, so a lost race is reported, not silent.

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

## Where the data lives

| | |
|---|---|
| Wix site | Vltansky Com, siteId `ed87627d-f31f-4105-85d2-f001ac93cb0a` |
| Collection | `ZpChangeRequests` («ZP change requests») |
| Permissions | insert: anyone (visitor token); read, update, remove: admin only |
| Key | `$WIX_API_KEY` from the environment (Wix API key with Wix Data permissions). Never print, log or commit it. |

Fields (camelCase; the relay uses the same names in snake_case):

| Field | Type | Meaning |
|---|---|---|
| `text` | TEXT | Request text, up to 2000 characters; `''` for a voice note alone |
| `inputMethod` | TEXT | `text`, `voice` (dictation or recording) or `mixed` |
| `lang` | TEXT | Interface language (`uk`); older requests carry the dictation language `uk-UA` or `ru-RU` |
| `x`, `z` | NUMBER | Game coordinates (metres) |
| `lat`, `lng` | NUMBER | WGS84 from `x/z` (inverse of `data/prepare.py`) |
| `heading` | NUMBER | Bearing in degrees, clockwise from north |
| `mode`, `vehicleModel` | TEXT | `foot` or `car`, and the car or `Автобус` |
| `placeLabel` | TEXT | `street · district` |
| `playerName`, `userAgent`, `clientVersion` | TEXT | Context |
| `status` | TEXT | `new` on insert, then `in_progress` (claimed), `reviewed`, `done` or `archived` |
| `claimedBy` | TEXT | Agent or worker that took the request (`zp-bot`, `claude-ws2`, `vlad`); `''` once released |
| `claimedAt` | TEXT | ISO-8601 time of the claim; `''` once released |
| `resolution` | TEXT | Optional short note or commit SHA from `--note` when marked done, reviewed or archived |
| `audioDataUrl` | TEXT | Voice note as `data:<mime>;base64,...` |
| `audioMime` | TEXT | Container without codec, e.g. `audio/webm`, `audio/mp4`, `audio/ogg` |
| `audioDurationSec` | NUMBER | Length in seconds (at most 60) |
| `audioSizeBytes` | NUMBER | Raw audio size (at most 255 000) |
| `screenshotDataUrl` | TEXT | View at the moment I was pressed, `data:image/jpeg;base64,...` (no HUD, no panel) |
| `screenshotMime` | TEXT | Usually `image/jpeg`; `image/png` in browsers without a JPEG encoder |
| `screenshotSizeBytes` | NUMBER | Raw image size, usually 30–60 KB at 720 px wide |
| `_id`, `_createdDate` | system | Item id and insert time |

Size limit: Wix rejects any item from 500 KB with `WDE0009: Document is too large` (an item of 480 KB was stored intact on 2026-12-18). The game keeps the whole request under 450 KB (`maxRequestBytes` in `src/changeRequests.ts`). Base64 grows data by 4/3, so voice notes are capped at 60 s and 255 KB of audio (about 340 KB as a data URL); Opus/WebM or AAC/MP4 at 24 kbps makes a minute about 180 KB. The screenshot gets the room left: 720 px JPEG at quality 0.7, then smaller or softer steps down to 324 px, or none if nothing fits. Code: `src/voiceRecorder.ts`, `src/screenshot.ts`, `src/changeRequests.ts`, `src/wixRequests.ts`.

## Script

`skills/zp-change-requests/fetch.mjs` uses only Node built-ins and reads `process.env.WIX_API_KEY`.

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
WIX_API_KEY=... node skills/zp-change-requests/board.mjs
# Optional: custom port, limit, actor name, or offline JSON snapshot
node skills/zp-change-requests/board.mjs --port 4399 --limit 100 --by vlad
node skills/zp-change-requests/board.mjs --file /tmp/requests.json
```

## Raw API

The headers are the same for every call. `$WIX_API_KEY` goes in `Authorization` as is, without `Bearer`.

```bash
H=(-H "Authorization: $WIX_API_KEY" -H "wix-site-id: ed87627d-f31f-4105-85d2-f001ac93cb0a" -H "content-type: application/json")

# Query new items, newest first
curl -s "${H[@]}" -X POST https://www.wixapis.com/wix-data/v2/items/query -d '{
  "dataCollectionId":"ZpChangeRequests",
  "query":{"filter":{"status":"new"},"sort":[{"fieldName":"_createdDate","order":"DESC"}],"paging":{"limit":20}}}'

# Without the base64 audio: list fields explicitly
curl -s "${H[@]}" -X POST https://www.wixapis.com/wix-data/v2/items/query -d '{
  "dataCollectionId":"ZpChangeRequests","query":{"fields":["text","status","placeLabel","audioDurationSec","audioSizeBytes"]}}'

# Set status (PATCH changes only the listed fields and keeps the audio). Add claimedBy, claimedAt, resolution the same way;
# SET_FIELD with "" clears a field

curl -s "${H[@]}" -X PATCH "https://www.wixapis.com/wix-data/v2/items/$ID" -d '{
  "dataCollectionId":"ZpChangeRequests",
  "patch":{"dataItemId":"'"$ID"'","fieldModifications":[{"fieldPath":"status","action":"SET_FIELD","setFieldOptions":{"value":"done"}}]}}'

# Delete a test item
curl -s "${H[@]}" -X DELETE "https://www.wixapis.com/wix-data/v2/items/$ID?dataCollectionId=ZpChangeRequests"

# Collection schema
curl -s "${H[@]}" https://www.wixapis.com/wix-data/v2/collections/ZpChangeRequests
```

To decode one item's audio by hand: `jq -r '.dataItems[0].data.audioDataUrl' | cut -d, -f2 | base64 -d > note.webm` (and `screenshotDataUrl` into `view.jpg`).

## Review workflow

1. Run `node skills/zp-change-requests/fetch.mjs` and read each request: text, `placeLabel`, `x/z`, `lat/lng`, mode. Open the saved screenshot: it shows what the player was looking at. Pick one and `--claim` it before anything else; if the claim is refused, pick another.
2. Listen to or transcribe the saved files, for example `ffplay -autoexit /tmp/zp-change-requests/<id>.webm`, or `ffmpeg -i <id>.m4a -ar 16000 -ac 1 <id>.wav` and then any speech-to-text tool. Speech is Ukrainian or Russian (`lang`).
3. Open the spot in the game: `x/z` match the camera and route tools in `qa/` and `docs/architecture.md`, and `lat/lng` open in any map.
4. Triage: `--set-status <id> reviewed` once it is understood and planned, `--mark-done <id> --note "<commit/summary>"` once the change has shipped, `archived` for duplicates or out of scope, `--release <id>` if you stop without finishing. Leave real requests in place. Delete only your own test records.
5. Fixing a request follows the repository's `AGENTS.md`: check the whole class of objects across the city, not just this one spot.

## Relay backend (when deployed)

`relay/requests.js` stores the same fields in SQLite (`audio_data_url`, `audio_mime`, `audio_duration_sec`, `audio_size_bytes`, `screenshot_data_url`, `screenshot_mime`, `screenshot_size_bytes`, `claimed_by`, `claimed_at`, `resolution`; existing tables gain the columns on start). The plain listing omits the base64; `?audio=1` includes audio and screenshots (at most 20 per page). `PATCH` with the separate `REQUESTS_ADMIN_TOKEN` changes status and claim; `expect` makes it conditional, so a relay claim is atomic (409 with the current holder otherwise):

```bash
curl -H "Authorization: Bearer $REQUESTS_READ_TOKEN" "https://HOST/api/change-requests?status=new&audio=1&limit=20"
# claim, release, close
curl -X PATCH -H "Authorization: Bearer $REQUESTS_ADMIN_TOKEN" https://HOST/api/change-requests \
  -d '{"id":12,"status":"in_progress","claimed_by":"claude-ws2","claimed_at":"2026-12-19T10:00:00Z","expect":{"status":"new"}}'
curl -X PATCH -H "Authorization: Bearer $REQUESTS_ADMIN_TOKEN" https://HOST/api/change-requests \
  -d '{"id":12,"status":"new","claimed_by":"","claimed_at":"","expect":{"claimed_by":"claude-ws2"}}'
curl -X PATCH -H "Authorization: Bearer $REQUESTS_ADMIN_TOKEN" https://HOST/api/change-requests -d '{"id":12,"status":"done","resolution":"452dac3"}'
```

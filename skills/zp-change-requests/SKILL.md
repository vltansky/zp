---
name: zp-change-requests
description: Fetch player change requests (Tab form) from the Wix CMS collection ZpChangeRequests, save their voice notes as local audio files, and mark them reviewed or done. Use when asked to review, triage, listen to, transcribe or close what players asked to change on the Zaporizhzhia map.
---

# ZP change requests

Players press `Tab` (or «Запросити зміни» in the menu and settings) and describe what is missing on the map by text, by dictation, by a recorded voice note, or any mix. Each request carries the spot where the player stood. By default the game stores it in the Wix CMS of vltansky.com. If a relay is configured (`<meta name="zp-requests">` or `?requests=<url>`), requests go to `relay/requests.js` instead. See `relay/README.md`.

Use this skill to:
- list new (or all) requests, newest first;
- save the attached voice notes to files you can play or transcribe;
- set `status` once a request is handled.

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
| `lang` | TEXT | Dictation language, `uk-UA` or `ru-RU` |
| `x`, `z` | NUMBER | Game coordinates (metres) |
| `lat`, `lng` | NUMBER | WGS84 from `x/z` (inverse of `data/prepare.py`) |
| `heading` | NUMBER | Bearing in degrees, clockwise from north |
| `mode`, `vehicleModel` | TEXT | `foot` or `car`, and the car or `Автобус` |
| `placeLabel` | TEXT | `street · district` |
| `playerName`, `userAgent`, `clientVersion` | TEXT | Context |
| `status` | TEXT | `new` on insert, then `reviewed`, `done` or `archived` |
| `audioDataUrl` | TEXT | Voice note as `data:<mime>;base64,...` |
| `audioMime` | TEXT | Container without codec, e.g. `audio/webm`, `audio/mp4`, `audio/ogg` |
| `audioDurationSec` | NUMBER | Length in seconds (at most 60) |
| `audioSizeBytes` | NUMBER | Raw audio size (at most 300 000) |
| `_id`, `_createdDate` | system | Item id and insert time |

Size limit: Wix rejects any item from 500 KB with `WDE0009: Document is too large` (an item of 480 KB was stored intact on 2026-12-18). Base64 grows audio by 4/3, so the game caps voice notes at 60 s and 300 KB of audio (about 400 KB as a data URL). It records Opus/WebM or AAC/MP4 at 24 kbps, so a minute is about 180 KB. Code: `src/voiceRecorder.ts`, `src/wixRequests.ts`.

## Script

`skills/zp-change-requests/fetch.mjs` uses only Node built-ins and reads `process.env.WIX_API_KEY`.

```bash
# New requests, newest first. Voice notes are saved to /tmp/zp-change-requests/<id>.<ext>
node skills/zp-change-requests/fetch.mjs

# Every status, last 20, audio into another folder
node skills/zp-change-requests/fetch.mjs --all --limit 20 --out ./requests-audio

# One status; JSON for agents (no base64 in the output, audioFile path instead)
node skills/zp-change-requests/fetch.mjs --status reviewed --json

# Skip saving audio
node skills/zp-change-requests/fetch.mjs --no-audio

# Change status
node skills/zp-change-requests/fetch.mjs --mark-done <id>
node skills/zp-change-requests/fetch.mjs --set-status <id> reviewed   # or done, archived, new

# Remove a test record (real player requests: set a status instead)
node skills/zp-change-requests/fetch.mjs --delete <id>
```

File extensions follow `audioMime`: `.webm` (Chrome, Firefox, Android), `.m4a` (Safari, iOS), `.ogg`, `.mp3`, `.wav`. Other `audio/*` subtypes keep their own name, and anything else is saved as `.bin`.

Tests: `node --test qa/changeRequestsFetch.spec.ts`.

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

# Set status (PATCH changes only this field and keeps the audio)
curl -s "${H[@]}" -X PATCH "https://www.wixapis.com/wix-data/v2/items/$ID" -d '{
  "dataCollectionId":"ZpChangeRequests",
  "patch":{"dataItemId":"'"$ID"'","fieldModifications":[{"fieldPath":"status","action":"SET_FIELD","setFieldOptions":{"value":"done"}}]}}'

# Delete a test item
curl -s "${H[@]}" -X DELETE "https://www.wixapis.com/wix-data/v2/items/$ID?dataCollectionId=ZpChangeRequests"

# Collection schema
curl -s "${H[@]}" https://www.wixapis.com/wix-data/v2/collections/ZpChangeRequests
```

To decode one item's audio by hand: `jq -r '.dataItems[0].data.audioDataUrl' | cut -d, -f2 | base64 -d > note.webm`.

## Review workflow

1. Run `node skills/zp-change-requests/fetch.mjs` and read each request: text, `placeLabel`, `x/z`, `lat/lng`, mode.
2. Listen to or transcribe the saved files, for example `ffplay -autoexit /tmp/zp-change-requests/<id>.webm`, or `ffmpeg -i <id>.m4a -ar 16000 -ac 1 <id>.wav` and then any speech-to-text tool. Speech is Ukrainian or Russian (`lang`).
3. Open the spot in the game: `x/z` match the camera and route tools in `qa/` and `docs/architecture.md`, and `lat/lng` open in any map.
4. Triage: `--set-status <id> reviewed` once it is understood and planned, `--mark-done <id>` once the change has shipped, `archived` for duplicates or out of scope. Leave real requests in place. Delete only your own test records.
5. Fixing a request follows the repository's `AGENTS.md`: check the whole class of objects across the city, not just this one spot.

## Relay backend (when deployed)

`relay/requests.js` stores the same fields in SQLite (`audio_data_url`, `audio_mime`, `audio_duration_sec`, `audio_size_bytes`; existing tables gain the columns on start). The plain listing omits the base64; `?audio=1` includes it (at most 20 per page):

```bash
curl -H "Authorization: Bearer $REQUESTS_READ_TOKEN" "https://HOST/api/change-requests?status=new&audio=1&limit=20"
```

# Data and API

Since 1 January 2027 notes live in the `zp-player-notes` Worker ([relay/README.md](../../../relay/README.md#сховище-worker-zp-player-notes)) with the same fields and `/items` calls: send `Authorization: Bearer $ZP_NOTES_TOKEN` to `https://zp-player-notes.vl-tansky.workers.dev`. The rest of this page describes the old Wix collection, which is full and only kept as a copy.

Reference for the `ZpChangeRequests` collection and the optional relay. Workflow: [cms.md](cms.md).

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
| `playerName` | TEXT | In-game nickname, shown to the player in the form and published in the issue; absent without a nickname and before 2027-01-01 |
| `userAgent`, `clientVersion` | TEXT | Context; `userAgent` is never published |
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

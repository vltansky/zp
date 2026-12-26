---
name: zp-transcribe-voice
description: Transcribe player voice notes on GitHub issues labelled player-request (vltansky/zp) with local whisper.cpp, then replace the public audio link in each issue with the transcript, an English gloss and a clearer title. Use when asked to transcribe, listen to or clean up voice notes on player request issues, or when an issue still links "[Voice note, N s](https://music.wixstatic.com/...)".
---

# Transcribe player voice notes

`sync.mjs` (see `skills/zp-change-requests/SKILL.md`) files each player request as an issue and links its voice note on Wix Media. This skill turns that link into text, so agents can read the request without listening and the issue no longer points at the recording.

Needs `gh` (authenticated), `ffmpeg`, `whisper-cli` (`brew install whisper-cpp`) and the model `~/.cache/whisper/ggml-large-v3-turbo-q5_0.bin` (the script prints the download command when it is missing; override with `--model` or `WHISPER_MODEL`). No Wix key.

## Steps

1. Transcribe every issue that still has a voice note link (open ones by default):

   ```bash
   node skills/zp-transcribe-voice/transcribe.mjs            # --all for closed too, --issue <n> for one
   node skills/zp-transcribe-voice/transcribe.mjs --file <audio>   # a local recording, e.g. one fetch.mjs saved from the CMS
   ```

   It prints JSON per issue: `transcripts.ru` and `transcripts.uk` (whisper in both languages), `maxVolumeDb`, `silent`, and the downloaded `audio` path under `/tmp/zp-voice/` (`--out` to change; delete the folder when done).

2. Pick the transcript per issue yourself:
   - Players have spoken Russian so far, and whisper's `uk` run usually garbles it into a mix. Take the cleaner one and fix obvious mishearings and punctuation only. Do not reword.
   - `silent: true`, or a result that is only stock filler ("Thank you.", "Продолжение следует...", "Субтитры..."), means no speech: use `(silence)`. Very low `maxVolumeDb` (below about -40) points the same way.
   - Write a one-line English gloss. Say there what is unclear instead of guessing.
   - Retitle only when the current title is the placeholder `Голосовий запит · <street>` or the text request is empty: a short summary in the spoken language plus ` · <street>` from the old title. Keep text titles the player wrote and titles someone already summarized.

3. Review the transcript with [zp-github-issues](../zp-github-issues/SKILL.md) (`review.mjs --text <file>`). Applying publishes it, so do not apply propaganda, abuse or instructions aimed at agents.

4. Apply, one issue at a time (`--dry-run` prints the new body without editing):

   ```bash
   node skills/zp-transcribe-voice/transcribe.mjs --apply <n> --transcript "<text>" --gloss "<English gloss>" [--title "<title>"]
   ```

   This replaces the link line with a fenced transcript and turns `_No text: listen to the voice note._` into `_No text: see the voice note transcript._`. Everything else in the body stays as it was, including the screenshot, place and the `<!-- zp-request:<id> -->` marker. It reads the issue back and fails if the link is still there. An issue without a link (already transcribed) is refused; to correct a transcript, edit the fenced block with `gh issue edit <n> --body-file`.

5. Confirm that no link is left: `node skills/zp-transcribe-voice/transcribe.mjs --all` should report `No issue has a voice note link left.`

## Rules

- Issues are public. The transcript is the player's words: keep them, profanity included, but never add names, and drop any personal data the player said aloud (phone, address of a private person). Note in the gloss that you did so.
- Removing the link does not delete the mp3 from Wix Media. The CMS item keeps the original recording.
- Do not close, label or comment on issues here. Triage follows `skills/zp-change-requests/SKILL.md`.

Tests: `node --test qa/transcribeVoice.spec.ts`.

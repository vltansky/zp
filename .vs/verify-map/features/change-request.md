# Change request

**What:** the player says what is missing, by text (the default, without the microphone) or voice. The form remembers the player's choice. It becomes a GitHub issue. Handling those issues: [zp-change-requests](../../../skills/zp-change-requests/SKILL.md).

**Player path:** `I`, R3 on a gamepad, or «Запросити зміни» in the menu.

**Drive**

```sh
node qa/live.mjs key KeyI
node qa/live.mjs eval 'document.querySelector("#changeRequest").open'      # true
node qa/live.mjs eval 'document.querySelector("#changeRequest [data-mode=text]").click()'
node qa/live.mjs eval 'document.querySelector("#changeText").checkVisibility()'
node qa/live.mjs shot request
node qa/live.mjs key Escape
```

**Wider checks:** `node qa/changeRequestPanel.mjs`, `node qa/changeRequestGame.mjs`, `node --test qa/changeRequests*.spec.ts`.

**Gotchas**

- Never submit from a build without `?qa`: it creates a real public issue. A live session has `?qa`, so delivery is off there and a sent request proves only the form.
- Headless Chrome has no microphone, so voice mode falls back to the text field with a message.

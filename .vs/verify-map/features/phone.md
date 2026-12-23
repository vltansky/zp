# Phone

**What:** stick, buttons and layout on a touch screen. The phone also gets a lighter device profile (`src/deviceProfile.ts`).

**Player path:** open the game on a phone. The stick is at the lower left, action buttons at the lower right, the menu button at the upper right.

**Drive**

```sh
node qa/live.mjs stop
node qa/live.mjs start --hash home --mobile                  # portrait
node qa/live.mjs start --hash home --mobile --size 844x390   # landscape, after another stop
node qa/live.mjs eval 'document.body.classList.contains("touchUi")'
node qa/live.mjs eval '[...document.querySelectorAll("#base,#pad button,#menuBtn")].filter(e=>e.checkVisibility()).map(e=>e.id)'
node qa/live.mjs shot phone
```

On foot expect `base`, `menuBtn`, `Space`; in a car `Nitro` appears too. In a `run` probe use `page.locator('#menuBtn').tap()`. Holding the stick needs touch events over CDP: copy `fingers` from `qa/mobile.mjs`.

**Wider checks:** `pnpm build && pnpm mobile` (both orientations, drag, two fingers), `node qa/mobileMenu.mjs`, `node qa/mobileMemory.mjs`.

**Gotchas**

- Desktop Chrome with a phone viewport shows layout and input. It does not reproduce a memory crash or the look of a phone GPU: say so in the report, and ask for a real device when that is the claim.
- `start` does not change an open session. `stop` first.

# Pause menu

**What:** resume, time and weather, places, vehicle and camera, controls, settings.

**Player path:** `Escape` or `C` on a keyboard, the round button on a phone.

**Drive**

```sh
node qa/live.mjs key KeyC
node qa/live.mjs eval 'document.querySelector("#settings").open'           # true
node qa/live.mjs eval 'document.querySelector("#tab-world").click()'
node qa/live.mjs eval 'document.querySelector("#settings [data-hour=\"23\"]").click()'
node qa/live.mjs eval 'document.querySelector("#settings [data-weather=Rain]").click()'
node qa/live.mjs shot menu
node qa/live.mjs eval 'document.querySelector("#resume").click()'
node qa/live.mjs eval '[sim.sky.hour,sim.sky.weather,sim.ui.paused]'
```

Tabs: `#tab-world`, `#tab-places`, `#tab-transport`, `#tab-controls`, `#tab-settings`. Hours: 6, 9, 13, 19.5, 23. Weather: `Clear`, `Overcast`, `Rain`, `Storm`, `Mist`.

**Wider checks:** `node qa/mobileMenu.mjs [dir]` for every section on six phone sizes, `node --test qa/pauseMenu.spec.ts`.

**Gotchas**

- `#menuBtn` exists on desktop but is hidden, so `page.click` on it times out. Tap it only in a `--mobile` session.
- 23:00 is very dark away from lamps, in clear weather too. Compare with `main` before you call a night view broken.
- The dialog's id is `settings`, not `menu`.
- `Escape` closes the topmost dialog first.

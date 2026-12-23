# Places and views

**What:** named stops and any other point of the city, at eye level.

**Player path:** menu, «Місця», pick a stop. Links work too: `/zp/#april`.

**Drive**

```sh
node qa/live.mjs eval 'sim.city.places.map(p=>p.id+" "+p.name)'
node qa/live.mjs jump alef
node qa/live.mjs jump "$(node -p 'JSON.stringify(require("./qa/cameras.json").find(c=>c.id=="alef"))')"
node qa/live.mjs shot alef
```

`qa/cameras.json` holds poses matched to a reference photo, with `source` and `check` saying what to compare. Many places have more angles in `qa/*Views.json`: `grep -l <name or coordinates> qa/*Views.json`, or look in the place's note in [docs/places](../../../docs/places/README.md). For your own pose, take the object's `x/z` from its generator or `data/city.json`, stand 15-30 m away and set `yaw=atan2(targetX-x, z-targetZ)`.

**Expect:** `nearest` and `pose` fit the object, its name or shape is in the picture, and the side is the one in question. Take a second angle, then one from 100 m or more for the level-of-detail switch.

**Gotchas**

- A place id and a camera id can be the same word and frame different things.
- Coordinates go in the first argument. In the second they throw, because they used to be ignored and the shot showed the place instead.
- The player is pushed out of walls, so `pose` can differ from what you asked.
- Time and weather change the look. Fix them for a before and after pair: see [pause-menu.md](pause-menu.md).

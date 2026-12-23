# Walking and driving

**What:** the player on foot and in a car, with collisions and ground contact.

**Player path:** `WASD` or arrows, `Shift` to run, `Space` to jump or brake, `E` to get in or out, `V` to choose a vehicle.

**Drive**

```sh
node qa/live.mjs jump home
node qa/live.mjs key KeyW 40      # walks: x/z change, speed above 0
node qa/live.mjs key KeyE         # drive turns true
node qa/live.mjs settle
node qa/live.mjs key KeyW 60
node qa/live.mjs eval '({x:sim.player.x,z:sim.player.z,speed:sim.player.speed,drive:sim.player.drive})'
```

**Expect:** the position moves along `yaw`; a wall or a parked car stops it; `errors` stays empty.

**Wider checks:** `node qa/wheelContact.mjs`, `pnpm traversal --scan && pnpm traversal`. Frame time while driving: `node qa/driveReplay.mjs`, not a live session.

**Gotchas**

- Software rendering is slow. Distance depends on time as well as frames, so compare direction and order of magnitude, not exact metres.
- Getting in moves the player to the car, so read the position after `KeyE`, not before.
- Keys do nothing while a dialog is open. `Escape` closes it, and opens the pause menu if nothing was open.

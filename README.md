# VOID BLOOM — a neon garden arcade shooter

[![bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kongkong070/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kongkong070/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

Entry for the make.fun bounty **best-arcade-game-20261201-2000** ($100):
the best arcade game in the browser.

## The game

You pilot a seed-ship through a neon garden void. Spore enemies drift,
weave, dive and spit back at you in escalating waves. One rule learned in
ten seconds — shoot, don't get hit — and a hundred rounds to master:

- **Shoot** with Space / click, **steer** with arrows / WASD / mouse.
- **Nectar orbs** drop from kills; collect them to build a combo
  multiplier up to x8. Let the combo timer lapse and it resets.
- **Graze** — fly close to a spore or a bullet without touching it — for
  thrill points and BLOOM charge.
- **NOVA** — fill the BLOOM meter, press X, and clear the whole screen.
- **Waves** escalate: new enemy kinds unlock (weavers, divers, spitters,
  splitters that burst into fast shards), faster spawns, faster spores.
- **3 lives**, wave-clear bonuses, instant restart with R.

Score sits top-centre, lives top-left, wave top-right, the bloom meter
along the bottom; game over shows the final score, wave reached, kills,
accuracy and grazes.

## Tech

- Pure static files under `game/` — no build step, no network request,
  no libraries. Canvas 2D, WebAudio synth SFX (all generated live).
- `game/src/` is split by job: `config.js` (tuning + palette),
  `audio.js` (synth sounds), `input.js` (keyboard + mouse),
  `entities.js` (ships, spores, orbs, particles), `world.js` (rules:
  waves, collisions, scoring, graze, nova, lives), `render.js`
  (all drawing + HUD + screens), `main.js` (loop + screenshot staging).
- `main.ts` (Node 22, stdlib only) copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the kit's vendored
  `buildDossier`. It never removes the output directory itself — only
  its children — because the grader mounts `/output` as a bind mount.
- Screenshots are deterministic staged renders of the game's own code
  (`?shot=title`, `?shot=action`, `?shot=over`, fixed seed).

## Play it

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No install, no network.

# makefun-mountain-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Darius577/makefun-mountain-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Darius577/makefun-mountain-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

When the Mountain Calls — an original ASCII roguelike: a seeded nine-region mountain pass, one @ adventurer, one quest per seed (recover a relic, break a curse, or drive out a beast), gear that gates danger, and a pass that changes on the way home.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests — `game/index.html` plays from its own files.

## How to play

- **Move:** arrow keys or WASD (one turn per step). **Wait:** `.` — **Use a herb:** `E` — **Ring the bell:** `R`. Click a tile to walk there; click the bell to ring it.
- **The seed** sets the mountain and the one quest. Read the old signpost (`?`) in the Pinewood (Region 2) — its clue is true: it names the quest's target region and the gear you need.
- **Gear gates danger:** a Torch lights the Dark Hollow, a Warm Cloak stops the Icefall cold, a Rope crosses the broken bridge, an Iron Key opens the shrine gate. A Hunting Spear is the only thing that drives out the Pale Beast; a Silver Chime is the only thing that rings the Hollow Bell.
- **Encounters:** when a foe bars the way, choose — attack, sneak past, throw a stone to lure it away, or step back. Every choice costs something different.
- **The way back:** once the quest is done, the pass changes — rockfall buries the old road, a goat trail opens, and the mountain wakes. Walk back down to the Trailhead (Region 1) to finish. Death ends the run, and the run reports its outcome.

## Layout

- `game/` — the playable game, plain static files: `index.html`, `style.css`, `src/rng.js` (seeded randomness), `src/world.js` (the nine regions, quest, gear, monsters, the changed pass), `src/game.js` (turns, encounters, hazards, outcomes), `src/render.js` (canvas map and panels), `src/input.js` (keyboard and mouse), `src/shots.js` (the four screenshot scenes), `src/main.js` (boot).
- `screenshots/` — the four screenshots as base64 text (`*.png.b64`); `main.ts` decodes them into real PNGs at run time, because the push path carries UTF-8 text only.
- `main.ts` — the entrypoint: copies `game/` to `/output`, decodes the screenshots, and writes `/output/dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=0ncj2p4y&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>

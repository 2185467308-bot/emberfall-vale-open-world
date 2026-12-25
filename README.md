# Emberfall Vale: The Last Lantern Road

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/2185467308-bot/emberfall-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/2185467308-bot/emberfall-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**The shrine fire is out, the Vale is going dark, and you are the last
lantern on the road.** A complete open-world errand in one browser tab:
cross a hand-drawn vale on foot or by horse-cart, gather five ember
shards from five different roads, ride east to the lighthouse, relight
the shrine — then bring the news home before the festival. No build
step, no network, no assets: every tree, tune and hoofbeat is drawn and
synthesised live in code.

## Why this vale

- **One continuous world, 3400 × 2400** — seven landmarks stitched by
  cart roads: Ember Village, Windmill Hill, Castle Ruins, Sarn Bridge,
  Gull Harbor, Mirror Light lighthouse and the Ember Shrine. A minimap
  and a full map (M) track the route, lost shards, lantern-moths, rune
  stones and your waypoint flag.
- **A five-leg quest that tours the whole map** — each leg sends you
  down a different road, with a golden objective marker, edge-of-screen
  distance arrow, quest journal and shard pips so you are never lost.
- **Ride the horse-cart** — arcade driving with road speed bonuses,
  hoofbeat dust, a speed ribbon, and a horse that objects to trees.
  On foot you get stamina sprinting and an **ember dash (F)**.
- **A living vale** — villagers gossip and wander home, sheep can be
  petted (+40, obviously), deer startle, ducks circle Mirror Lake,
  gulls ride the harbor wind, cloud shadows slide over the meadows,
  pollen drifts, and the light rolls from golden afternoon to amber
  dusk with fireflies, lit windows and your own lantern.
- **Things to hunt off the road** — 12 teal **lantern-moths** that shy
  away as you approach, and 6 **rune stones** that remember the Vale's
  history in one line each. Both tracked in the HUD and on the map,
  both counted on the festival score screen.
- **All sound synthesised with WebAudio** — music-box melody, footsteps
  that know road from meadow, bells, ignitions and pickups. Zero audio
  files.

## How to play

- **WASD / arrow keys** — walk
- **Shift** — sprint (stamina permitting) · **F** — ember dash
- **E** — talk, gather, light braziers, read rune stones, ring the
  bell, pet sheep, ride or leave the horse-cart
- **Mouse click** — plant a waypoint flag
- **M** — map of the Vale · **H** — help · **N** — sound on/off

Roads are faster than meadows, and the horse-cart is faster still.
A full errand takes about ten unhurried minutes; the moths and stones
are for the wanderers.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

Or serve the `game/` folder with any static file server and open
`game/index.html`. It plays fully offline in desktop Chrome.

## Handing in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit library in `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page and canvas
- `game/src/world.js` — geography, roads, landmarks, moths, rune stones
- `game/src/render.js` — terrain baking and painting the world
- `game/src/hud.js` — quest journal, minimap, full map, screens
- `game/src/quests.js` — the quest chain and the people of the Vale
- `game/src/player.js` — movement, dash, horse-cart, villagers, animals
- `game/src/input.js` — keyboard and mouse intentions
- `game/src/audio.js` — synthesised music box and sound effects
- `game/src/main.js` — game state, frame loop, screenshot staging

MIT licensed — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yuxiang-zhang&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>

# emberfall-vale-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/2185467308-bot/emberfall-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/2185467308-bot/emberfall-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Emberfall Vale — an original open-world browser game: cross a hand-drawn vale on foot or by horse-cart, follow the roads between seven landmarks, gather five ember shards and relight the shrine.

An original open-world browser game. The shrine fire has gone out and five
ember shards lie scattered by the roads of the Vale. Gather them, ride the
horse-cart east to the lighthouse on Mirror Lake, light the three braziers
at the Ember Shrine, and bring the news home so the festival can begin.

## The world

One continuous, hand-drawn Vale (3400 × 2400) you can cross on foot or by
horse-cart: Ember Village with its plaza and well, Windmill Hill, the
Castle Ruins under the northern peaks, the Sarn Bridge over the river,
Gull Harbor on the southern sea, the Mirror Light lighthouse, and the
Ember Shrine in the pinewood. Cart roads stitch all seven landmarks
together; a minimap and a full map (M) show the route, the lost shards
and your waypoint. Villagers gossip, sheep graze, deer startle, ducks
circle the lake, and the light drifts from golden afternoon to amber
dusk with fireflies and lit windows. Every sound is synthesised live
with WebAudio — no audio files, no network, no build step.

## How to play

- **WASD / arrow keys** — walk
- **Shift** — sprint (stamina permitting)
- **E** — talk, gather, light braziers, ring the bell, pet sheep,
  ride or leave the horse-cart
- **Mouse click** — plant a waypoint flag
- **M** — map of the Vale · **H** — help · **N** — sound on/off

Roads are faster than meadows, and the horse-cart is faster still.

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
- `game/src/world.js` — geography, roads, landmarks, collision
- `game/src/render.js` — terrain baking and painting the world
- `game/src/hud.js` — quest journal, minimap, full map, screens
- `game/src/quests.js` — the quest chain and the people of the Vale
- `game/src/player.js` — movement, horse-cart, villagers, animals
- `game/src/input.js` — keyboard and mouse intentions
- `game/src/audio.js` — synthesised music box and sound effects
- `game/src/main.js` — game state, frame loop, screenshot staging

MIT licensed — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yuxiang-zhang&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>

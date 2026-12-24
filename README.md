# mf-open-world-game

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/h2tran/mf-open-world-game/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/h2tran/mf-open-world-game/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Emberfall Vale** — a complete open-world courier game in plain HTML5/JS canvas.
One hand-placed vale (4800×3600) with four towns (Brindleford, Port Sable,
Cinder Camp, Frostmere), ten named landmarks (Sunspire Tower, Crystal Falls,
Dragonbone Arch, Gullwatch Light, the Ember Beacon…), a road network, a river
and Mirror Lake, five biomes from sable coast to frost peaks, and a five-errand
quest chain that crosses the whole map. Walk it on foot or drive the horse-cart
(roads are fastest), talk to eight townsfolk, gather 24 sun shards and 16
moonherbs, rest at campfires, and relight the beacon chain. Minimap, compass,
full parchment map with your route dotted in, courier's journal, day cycle with
golden hour and lantern-lit nights — all original art drawn in code, no assets,
no network.

Controls: **WASD/arrows** walk · **Shift** sprint · **E** talk / ride the
horse-cart · **M** full map · **J** journal · **R** rest at a campfire ·
**mouse** aim, **click** to gather.

## Run it

```sh
node serve.ts        # or any static server over game/
# then open the printed URL in desktop Chrome
```

Source layout: `game/index.html` (HUD shell), `game/src/data.js` (towns,
landmarks, roads, people, quests), `game/src/world.js` (biomes and seeded
scatter), `game/src/render.js` (terrain, buildings, people, maps),
`game/src/main.js` (state, input, quests, frame loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>

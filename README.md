# merapi-ring-runner

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/mocherfantri/merapi-ring-runner/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/mocherfantri/merapi-ring-runner/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Merapi Ring Runner** — thread gold rings over a Nusantara island in a little red-and-cream bush plane. Three sorties (dawn patrol, a crosswind terrace run, a gusty volcano circuit at sunset) over rice terraces, a harbour village, a lighthouse and a smoking cone; then bring her home and grease the landing on the north–south strip. Chase and cockpit views with lit gauges, a full HUD (compass tape, speed and altitude tapes, attitude ball, throttle/fuel/hull), stall and fuel discipline, and procedural WebAudio engine and wind. Original art, names and sound; no network, no build step, no assets to load.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. Arrow keys bank and climb, W/S throttle, Space air brake, hold mouse to steer, C swaps cockpit/chase, P pause, R restart, M sound.

## How it plays

- Fly the rings in order — the gold hoop is next, centre hits pay a bonus, clipping the edge pays nothing.
- Speed trades against climb; bank to turn; below ~52 kt the wing stalls and the nose drops.
- Fuel is finite and full throttle drinks it; an empty tank turns you into a glider.
- Sortie 2 adds a steady crosswind, sortie 3 gusts off the volcano at dusk.
- Finish every sortie by landing on the strip: aligned, wings level, gentle and slow. Touch-and-go before the rings are done costs hull.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>

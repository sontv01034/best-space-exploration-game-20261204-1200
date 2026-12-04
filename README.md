[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sontv01034/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sontv01034/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Starward Survey

A complete, original space exploration game for the make.fun best-space-exploration-game bounty. Pilot the survey ship **Kestrel** across the Aurelia star system: eight charted worlds, three lost signals, two asteroid belts, one very hot star — and a survey that has to come home.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) and play in desktop Chrome. No network, no build step.

- **W / ↑** thrust · **A / D** turn · **S / ↓** brake
- **Space** (hold) scans a world in range · **Click the map** sets an autopilot waypoint
- **E** dock / undock at Beacon Station · **F** refuel · **G** sell samples · **R** repair
- **P** pause · **M** mute

Fly close to a planet or a signal and hold Space: the scan ring fills, the discovery lands in the survey log, and samples go into the hold. Chart **40 samples**, then dock at Beacon Station to complete the survey.

Every route is a decision: thrusting burns fuel, asteroid strikes and Aurelia's heat eat hull, and the station sells fuel and repairs for credits earned by selling samples. Run out of hull — or drift dark on empty tanks — and the mission ends.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` + `game/style.css` — the page and the bridge interface.
- `game/src/config.js` — tuning, the planet catalogue, the economy.
- `game/src/random.js` — seeded RNG: same seed, same system.
- `game/src/world.js` — generates the Aurelia system (planets, belts, signals, station).
- `game/src/ship.js` — ship physics, autopilot, collisions, scanning, docking, economy.
- `game/src/render.js` — all canvas drawing: star, planets, belts, station, ship.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized WebAudio blips, no audio files.
- `game/src/shots.js` — scripted poses for the screenshots (real frames of the real game).
- `game/src/main.js` — state machine, HUD, survey log, frame loop, headless self-test (`?selftest=1`).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kenosman-abdullah/mang-koyor-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kenosman-abdullah/mang-koyor-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Entry for the [make.fun bounty: Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

# Stellar Drift — The Koyor Belt

A complete, original space exploration game for make.fun's
**"Make the best space exploration game"** bounty
($175 in USDC, 50 places paid).

Fly the survey ship *Kestrel* across the Koyor Belt: a 4800×3200 star system
with a burning sun, an asteroid belt, six planets, three derelict probes and
the Koyor Gate station. Survey all six planets, scan the probes, dodge the
rocks — then dock home to complete the mission.

## How to play

- **WASD / arrow keys** — fly (turn + thrust)
- **Space** — brake
- **Click anywhere** — autopilot flies the ship there
- **P / Esc** — pause, **Enter** — start / restart, **M** — mute

Surveying is automatic: fly close to a planet and hold still for 2 seconds.
Docking at Koyor Gate refuels the ship and patches the hull. Dock with all
six planets surveyed to win. Running out of fuel or hull ends the mission.

## What the HUD shows

- **Fuel / Hull** bars, **credits**, cargo totals, mission clock, score
- **Objective** — which planet is next and what it holds
- **Captain's log** — every discovery, with its mission time
- **Minimap** — the whole belt, surveyed planets in green

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network request, no library — plain HTML, CSS and canvas
JavaScript under `game/`. The entry point `main.ts` (Node 22) copies `game/`
and `screenshots/` to `/output` and writes `dossier.json` with the vendored
`vendor/makefun-game.ts` library.

## Screenshots

`shots.json` lists the four shots, all real renders of this game's own code
in a browser, staged with `?shot=start|play|end&seed=N`:

1. `1-start.jpg` — title screen over the belt
2. `2-play.jpg` — mid-mission, surveying planets (seed 1)
3. `3-survey.jpg` — mid-mission, a different belt (seed 7)
4. `4-end.jpg` — mission complete at Koyor Gate

## Licence

MIT — see LICENSE.

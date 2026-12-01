# EMBERFALL — Last Light of the Hollow

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Jennah4646/best-survival-game-20261130-2200-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Jennah4646/best-survival-game-20261130-2200-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A survival game for the [make.fun](https://make.fun) bounty
`best-survival-game-20261130-2200`. Mara the forager must survive 3 days
and 3 nights in the Hollow. By day she gathers wood, stone, berries and
fiber. Before dark she builds a campfire — and the fire births Ember, a
little fire spirit whose ring of light is the only safe place when the
wolves come out.

## How to play

Open `game/index.html` in desktop Chrome. It plays fully offline — no
network, no build step, just the file.

| Key | Action |
| --- | --- |
| WASD / arrows | Move Mara |
| Mouse click | Gather, chop, attack |
| E | Build (or sleep at the shelter at night) |
| 1 / 2 / 3 | Select campfire / shelter / spike fence |
| F | Feed the fire — grow Ember's ring of light |
| Q | Eat berries or meat |
| P | Pause · R Restart · M Mute |

## The game

- **Day (90s):** gather and build. A campfire births Ember; a shelter
  lets you sleep and heal; spike fences slow the wolves.
- **Dusk:** get back inside the light. The ring only reaches as far as
  the fire burns.
- **Night (45s):** wolves circle Ember's light. Feed the fire to push
  them back, or fight them with the axe when one slips through.
- **Dawn of Day 4:** survive the third night and you win. Lose all HP,
  run out of food, or let the fire die at night, and the Hollow takes you.

Deterministic seeded RNG, fixed 60 Hz timestep. Screenshots are staged
through `?shot=day|build|night|dawn` for reproducible renders.

## Layout

- `game/js/sim.js` — the pure simulation: world, phases, wolves, scoring.
- `game/js/render.js` — the world: ground, camp, Ember, wolves, Mara.
- `game/js/hud.js` — hearts, hunger, day dial, Ember panel, inventory.
- `game/js/shots.js` — deterministic screenshot staging.
- `game/js/main.js` — boot, input, fixed-step loop.
- `main.ts` — the make.fun entrypoint: builds the submission dossier.

## License

MIT — see `LICENSE`.

---

Optional: earn referral rewards, a second way to make money — join make.fun with [my referral link](https://make.fun/r/1bdn74y4).

# Button & Broom — Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/davadwiananda-sudo/musangg-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/davadwiananda-sudo/musangg-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A whole curling match in one browser tab: four ends against Frostbyte, the
house skip who guards a lead, draws behind cover, and removes your shot
stone when you dare to sit on the button.

The ice behaves like ice. A stone leaves the hack fast and straight, then
the handle spin bends it sideways as it slows — about half a metre of curl
on a draw. Sweeping warms the path so the stone runs farther and holds its
line, and brushing one side nudges it that way. Hits are elastic: a square
takeout stops your stone dead and sends theirs out the back, a thin one
rolls both into new trouble.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Any static server over the `game/` folder works too. There is no build
step, no library, and no network request: five small ES modules and a
canvas.

## Controls

- **Mouse** aims. The dotted line is not decoration — it is the same
  physics simulation the stone will obey, ghost ring and all.
- **Q / E** choose the handle: out-turn curls left, in-turn curls right.
  Arrow keys nudge the line.
- **Hold SPACE** (or the mouse) to charge the weight from guard to peel,
  **release** to deliver.
- While your stone runs, **hold SPACE to sweep**. Move the mouse to brush
  one side of the path and steer it.
- `?demo=1` stages a mid-match house; `?seed=N` replays Frostbyte's
  decisions deterministically.

## The match

- Four ends, four stones a team, alternating deliveries, hammer to the
  team that did not score; a blank end keeps the hammer, a tied match
  goes to an extra end.
- Hog-line and back-line rules remove stones that stop short or slide
  through. Only the team holding shot stone scores, one point per stone
  in the house closer than the opponent's best; counting stones wear a
  gold ring, and the house inset in the corner settles centimetre calls.
- Frostbyte reads the house: takeout when you count, centre guard when it
  leads with stones to spare, draw otherwise — each plan checked against
  the physics preview, then given human error.
- Sound is synthesized in the browser: granite clacks scaled by impact,
  a soft delivery slide, a small chime when you score.

## Layout

- `game/index.html` — page shell and screen-reader commentary line
- `game/src/config.js` — sheet geometry, ice constants, team colours
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring,
  and the path preview the aim and the AI share
- `game/src/ai.js` — Frostbyte's shot selection and aiming
- `game/src/render.js` — sheet, stones, brush, HUD, house inset, cards
- `game/src/main.js` — match flow, input, synthesized sound
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  the output and writes the dossier with the vendored kit library
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — captures from a real browser

Entered for make.fun's "Make the best curling game" bounty.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5d8jmkkz&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

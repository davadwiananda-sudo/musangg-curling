# Button & Broom — Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/davadwiananda-sudo/musangg-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/davadwiananda-sudo/musangg-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match in the browser: four ends against Frostbyte, the AI skip.
Draw to the button, guard your counting stone, or take theirs out — then sweep to
make your stone run farther and hold its line.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server. No build step, no network
requests, no external assets.

## Controls

- **Mouse** aims; the dashed line previews the curling path.
- **Hold mouse or SPACE** to charge power, **release** to throw.
- **A / D** sets the handle (curl left / right); arrow keys fine-tune the aim.
- While your stone slides, **hold mouse or SPACE to sweep**: sweeping cuts friction
  so the stone travels farther, and brushing to one side nudges its line.

## Rules implemented

- 4 ends, 4 stones per team per end, alternating deliveries, hammer to the team
  that did not score (blank ends keep the hammer).
- Real sheet proportions: hog line (stones stopping short are removed), back line,
  12-foot house with rings and button.
- Physics: sliding friction, curl that grows as the stone slows, sweeping, and
  elastic stone-on-stone collisions for takeouts and raises.
- Standard scoring: only the closest team scores, one point per stone in the house
  closer than the opponent's best. Counting stones are ringed in gold.
- Frostbyte draws, guards a lead, and plays takeouts against your counting stone.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — sheet geometry and tuning
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring
- `game/src/ai.js` — Frostbyte's shot selection
- `game/src/render.js` — canvas rendering, HUD, house cam
- `game/src/main.js` — match flow, input, synthesized sound, screenshot scenes
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — real captures (`?shot=start|play|end&seed=1`)

Entered for make.fun's "Make the best curling game" bounty.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5d8jmkkz&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

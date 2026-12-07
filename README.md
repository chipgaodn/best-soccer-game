# best-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/chipgaodn/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/chipgaodn/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Puddle Derby** is a complete night street-soccer game: the Lantern Rovers vs the Harbour Rats, 5-a-side in the rain under floodlights, a 3-minute match with a scoreboard and clock, passing, pressing, shooting that rises, stamina that matters, a goalkeeper, and a crowd that erupts on every goal. Entry for the [make.fun bounty best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600): make the best soccer game.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080

- Move: WASD or arrow keys · Sprint: Shift (drains stamina) · Pass: Space
- Shoot: X or click where to aim (shots rise off the turf) · Switch player: Tab
- Pause: P · Start / play again: Enter

## How it plays

Kick off, work the ball up the wet pitch, and beat the Rats before the 3-minute clock runs out. Sprint to break the line, but a tired player jogs at half pace — pass to a teammate in a better lane instead of chasing. The two nearest opponents press the carrier, tackles knock the ball loose, and the keeper shuffles his line. Score, celebrate with the crowd, concede and they kick off. Full time shows the result, the shots tally and your best winning margin.

## Layout

`game/index.html` is the page; `game/src/` is the game, one job per file (config.js tuning and colours, random.js seeded RNG, audio.js synthesized WebAudio sounds, input.js keyboard + mouse, world.js the match — physics, AI, stamina, goals, clock — render.js all drawing, shots.js screenshot scenes played through the real rules, main.js the loop). `main.ts` hands the game in (copies `game/` and `screenshots/`, writes `dossier.json` with the vendored make.fun library). `vendor/makefun-game.ts` is the kit's library, unchanged.

<sub>Entered on [make.fun](https://make.fun/?ref=chipgaodn&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

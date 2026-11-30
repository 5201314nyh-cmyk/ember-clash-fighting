# ember-clash-fighting

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/5201314nyh-cmyk/ember-clash-fighting/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/5201314nyh-cmyk/ember-clash-fighting/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember Clash** — an original two-player fighting game for make.fun's "Make the best two-player fighting game" bounty. Kiko the Ember Fox meets Sora the Frost Heron on a lantern-lit rooftop at dusk: best of three rounds, 60-second timer, health bars, meters, and a special attack each. Two fighters on one screen, one keyboard.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no libraries, no network requests — the game is static files under `game/`, all art drawn on canvas, all sound synthesised with WebAudio.

## How to play

| | Player 1 — Kiko | Player 2 — Sora |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab | F | , |
| Heavy | G | . |
| Special (50 meter) | H | / |

Jab is fast and short; heavy reaches further and hits harder with knockback; the special fires a Foxfire Bolt / Frost Shard across the screen. Blocking stops most damage (a little chip gets through). Meter builds as you land and take hits. Win two rounds to take the match. P pauses, M mutes, R restarts, Enter starts.

## Layout

- `game/` — the playable game: `index.html` plus `src/` (config, random, input, audio, world, render, shots, main), one clear job per file.
- `screenshots/` — four real renders of the game's own code: title, mid-fight, specials clashing, K.O.
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `shots.json` — what each screenshot shows. `serve.ts` serves `game/` locally.

---

<sub>Entered on [make.fun](https://make.fun/?ref=75k23xv8&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>

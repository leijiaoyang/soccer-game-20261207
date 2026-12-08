# Riverside Cup — a 5-a-side soccer game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/leijiaoyang/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/leijiaoyang/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 5-a-side soccer game for the [make.fun "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty. **Riverside Rovers** (red) take on **Harbor City** (blue) in a 90-minute match that plays in 90 seconds. Vanilla JavaScript on a 2D canvas — no libraries, no network requests, all art drawn in code and all sounds synthesised with WebAudio. It runs offline from its own static files.

## Play

Open `game/index.html` in a desktop browser, or serve `game/` with any static server (`node serve.ts` → http://localhost:8080).

- **You are the red Rovers.** You control the marked player; the game switches you to the Rover nearest the ball.
- **WASD / arrows** — move · **Shift** — sprint (drains stamina, shown as a ring around your player)
- **Space** — shoot; hold to charge the shot, release to strike at goal
- **X** — pass to the best team-mate in the direction you face
- **Click** — pass toward the spot, or run there when you don't have the ball · **Right-click** — shoot at the cursor
- **P** — pause · **M** — mute · **R** — restart the match

The match clock runs 1 minute per second. Goals bring a celebration banner and a roaring crowd; at full time you get the result, the scorers and the match stats, and can play again with R.

## What's in the game

- A full match: kickoff, goals, goal celebrations, a running clock and full time
- A goalkeeper who holds the line and dives at shots, defenders who press, and team-mates who make support runs
- Passing, pressing, shooting and stamina that reward building a move instead of chasing the ball
- A striped pitch with penalty boxes, a centre circle and corner arcs; two goals with nets; a crowd that ripples when a goal goes in
- A scoreboard with both teams, the score and the clock, plus a shot-power meter
- A seeded RNG (`?seed=N`) so a match replays the same way; screenshot scenes at `?shot=start|play|goal|end`

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot and the game loop
- `game/src/world.js` — the match: players, ball physics, AI, goals, the clock
- `game/src/render.js` — everything drawn: pitch, stands, kits, scoreboard, screens
- `game/src/config.js` — every tuning number and colour · `game/src/random.js` — seeded RNG
- `game/src/input.js` — keyboard and mouse · `game/src/audio.js` — WebAudio sounds
- `game/src/shots.js` — screenshot scenes · `main.ts` — the make.fun hand-in program
- `screenshots/` — four real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).

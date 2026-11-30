[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sundalamoonron-ux/ember-clash-two-player/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/sundalamoonron-ux/ember-clash-two-player/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Ember Clash — Two-Player Fighting Game

A complete two-player fighting game that runs offline in a desktop browser from
static files. Kira the Ember Fox and Bram the Stone Badger duel on a lantern
rooftop at dusk — best of 3 rounds, 60 second clock, health and meter, six
moves each with distinct reach and recovery, blocking, hitstop, combos with
floating damage numbers, counter hits, hit sparks and a KO slow-mo finish.
Made for the make.fun bounty
[best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

## Play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). No network request, no build step.

- **Player 1 — Kira:** A / D move, W jump, S block, F jab, G kick, H tail sweep,
  T uppercut (overhead — beats a crouching guard), J Ember Toss fireball
  (costs 50 meter), K Ember Dash lunging strike.
- **Player 2 — Bram:** ← / → move, ↑ jump, ↓ block, `,` jab, `.` kick,
  `/` tail sweep, M uppercut, N Ember Toss fireball (costs 50 meter), B dash.
  At a full 100 meter, Ember Toss becomes a Twin Ember — two fireballs at once.
- **Feel:** attacks pressed a few frames early still come out (input buffer);
  counter hits, combos and damage numbers show on screen; the CPU blocks,
  anti-airs, punishes whiffs and jumps fireballs.
- **Mouse:** click the title buttons (2 Players, VS CPU, How to Play).
  Space starts, P pauses, C shows the controls.
- **Modes:** 2 players on one keyboard, or VS CPU (you play Kira).
- **Rules:** first to 2 rounds wins the match. Blocking stops damage but takes
  1 chip damage. Meter builds when you hit or get hit; at 50 you can throw a
  fireball. On time-up the fighter with more health takes the round.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun library.
- `game/src/config.js` — tuning numbers, fighters, palette.
- `game/src/moves.js` — the move table: reach, damage, startup, recovery.
- `game/src/fighter.js` — one fighter's state machine (idle, walk, jump, block,
  attack, hit, down, KO, win).
- `game/src/combat.js` — hit resolution, blocking, fireballs, hitstop.
- `game/src/match.js` — rounds, the clock, KO slow motion, banners, combos and floating damage numbers.
- `game/src/ai.js` — the CPU opponent.
- `game/src/render.js` — canvas drawing: stage, fighters, HUD, banners.
- `game/src/particles.js` — hit sparks, block chips, dust, embers.
- `game/src/audio.js` — synthesised sound effects (Web Audio, no files).
- `game/src/input.js` — keyboard and mouse input.
- `game/src/shots.js` — the staged screenshot scenes (`?shot=title|fight|special|ko`).
- `game/src/random.js` — seeded RNG so scenes repeat.

## Screenshots

The four shots in `screenshots/` are real renders of the game's own code,
staged by `shots.js` through the real match simulation: the title screen, a
kick landing mid-fight, a Twin Ember fireball in flight, and the K.O. finish.

---

Optional: earn referral rewards, a second way to make money — sign up through
[https://make.fun/r/az67d75r](https://make.fun/r/az67d75r).

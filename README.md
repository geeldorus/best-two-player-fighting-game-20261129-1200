# Ember & Gale — Rooftop Rumble

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/geeldorus/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/geeldorus/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Built for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200): make the best two-player fighting game. My referral link: https://make.fun/r/wrkfr1gn

A two-player fighting game that runs from static files in any desktop browser — no
build step, no network, no library. Two original fighters meet on a lantern-lit rooftop
at dusk: **Ember the fox** against **Gale the tide heron**. Best of 3 rounds, 60-second
clock, first to 2 rounds takes the rooftop.

## How to play

| | P1 — Ember | P2 — Gale |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Punch (fast, short) | F | , |
| Kick (slow, long reach) | G | . |
| Special (needs 50 meter) | H — Ember Burst fireball | / — Gale Rush cyclone |

Land hits to charge your meter; taking hits charges it too. Punches come out fast,
kicks reach further and hurt more, blocks stop damage (1 chip). Hits freeze the action
for a beat, sparks fly, and a KO ends the round in slow motion. `P` pauses, `M` mutes,
`Enter` or click starts and rematches.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshots are staged from the real game: `?shot=fight|title|special|ko&seed=N` plays
the rules forward with autopilot bots and freezes a frame — the same seed always gives
the same frame.

## Files

- `game/src/config.js` — tuning, move data, fighter definitions, palette
- `game/src/fighter.js` — one fighter's state machine and physics
- `game/src/combat.js` — hitboxes, blocks, projectiles, body push-apart
- `game/src/world.js` — rounds, clock, hit-stop, banners, phase machine
- `game/src/bots.js` — the autopilot that stages the screenshot scenes
- `game/src/stage.js` — the rooftop at dusk, drawn in code
- `game/src/render.js` — fighters, HUD, banners, panels
- `game/src/particles.js` — sparks, dust, embers, floating damage text
- `game/src/audio.js` — WebAudio synth SFX and music (no audio files)
- `game/src/input.js` — two players on one keyboard, buffered presses
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot and the fixed-step loop

// The screenshot scenes behind ?shot=fight|title|special|ko. Each one plays the real rules
// forward from a fresh match for a fixed number of steps, steered by the autopilot bots,
// so the frame is what a real game looks like and the same seed always gives the same
// frame. A scene never poses a fighter by hand.
import { STEP } from './config.js';
import { createBot } from './bots.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const FIGHT_SECONDS = 20;
const FIGHT_MIN_SECONDS = 6;
const SPECIAL_SECONDS = 30;
const KO_LIMIT_SECONDS = 90;

/** Fresh controls for both bots for one step. */
function botControls(bot1, bot2, world) {
  return {
    p1: bot1.controls(world.state.p1, world.state.p2),
    p2: bot2.controls(world.state.p2, world.state.p1),
  };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * fight: mid-fight, a few frames after a hit lands, sparks still flying.
 * title: the title screen over the stage, fighters flanking the panel.
 * special: a special projectile mid-flight across the stage.
 * ko: the round just ended on a KO, winner posing, K.O. banner up.
 * `particles` gets the impact sparks, so the frozen frame shows the hit.
 */
export function stageShot(name, world, random, particles) {
  const bot1 = createBot(random, 0.65);
  const bot2 = createBot(random, 0.65);

  if (name !== 'fight' && name !== 'special' && name !== 'ko') {
    world.resetMatch();
    // Flank the panel instead of standing behind it.
    world.state.p1.x = 150;
    world.state.p2.x = 1130;
    return { screen: SCREEN_TITLE };
  }

  world.resetMatch();
  const limit = name === 'ko' ? KO_LIMIT_SECONDS : name === 'special' ? SPECIAL_SECONDS : FIGHT_SECONDS;
  const maxSteps = Math.floor(limit / STEP);
  let stopIn = -1;

  for (let step = 0; step < maxSteps; step += 1) {
    const signals = [];
    world.step(STEP, botControls(bot1, bot2, world), signals);
    const state = world.state;

    if (name === 'fight') {
      const elapsed = step * STEP;
      if (stopIn < 0 && elapsed > FIGHT_MIN_SECONDS) {
        const hit = signals.find((s) => s.type === 'meleeHit' || s.type === 'projectileHit');
        if (hit) {
          stopIn = 4;
          if (particles) {
            particles.hitSpark(hit.x, hit.y, hit.attacker.def.specialColor, hit.move.damage >= 8);
            particles.floatText(hit.x, hit.y - 30, `-${hit.move.damage}`, '#fff6e8', hit.move.damage >= 8 ? 26 : 20);
          }
        }
      }
      if (stopIn >= 0) {
        stopIn -= 1;
        if (stopIn < 0) break;
      }
      if (state.phase === 'roundEnd') break;
    } else if (name === 'special') {
      // Wait until the projectile has travelled clear of its owner's hands.
      const flown = world.projectiles.find((p) => p.active && Math.abs(p.x - p.owner.x) > 180);
      if (flown) break;
      if (state.phase === 'roundEnd') break;
    } else if (name === 'ko') {
      if (state.phase === 'roundEnd') {
        // Let the KO settle for half a second: the sprawl, the stars, the banner.
        for (let i = 0; i < 30; i += 1) {
          world.step(STEP, botControls(bot1, bot2, world), []);
        }
        if (particles) {
          const loser = state.p1.state === 'ko' ? state.p1 : state.p2;
          particles.hitSpark(loser.x, loser.y - 70, '#ff5a4e', true);
        }
        break;
      }
    }
  }

  const over = world.state.phase === 'matchEnd';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY };
}

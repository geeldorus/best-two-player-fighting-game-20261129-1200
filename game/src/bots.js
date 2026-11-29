// The autopilot: a simple fighting-game bot that steers a fighter toward its opponent,
// attacks in range, blocks sometimes and jumps now and then. It exists so the screenshot
// scenes play the real rules forward — the same world, the same inputs, no scripted poses.
// `skill` 0..1 tunes how often it picks the right move; the shots use a mid-skill bot.

import { MOVES } from './config.js';

export function createBot(random, skill = 0.6) {
  let thinkTimer = 0;
  let held = { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
  let plan = null;

  function freshControls() {
    return { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
  }

  function decide(me, foe) {
    const ctl = freshControls();
    const gap = foe.x - me.x;
    const distance = Math.abs(gap);
    const toward = Math.sign(gap) || 1;
    const foeAttacking = foe.state === 'attack' && foe.attack && foe.attack.frame < MOVES[foe.attack.id].startup + 2;
    const foeClose = distance < 150;

    // A bot that is being hit cannot act: it flinches like a player would.
    if (me.state === 'hit' || me.state === 'ko') return ctl;

    // Sometimes hold block when the foe winds up an attack up close.
    if (foeAttacking && foeClose && random() < 0.35 + skill * 0.3) {
      ctl.block = true;
      return ctl;
    }

    if (distance > MOVES.kick.range + 30) {
      // Walk in, with an occasional hop to close the gap.
      ctl.move = toward;
      if (random() < 0.02) ctl.jump = true;
      // Fire a special across the stage when the meter is full.
      if (me.meter >= MOVES.special.meterCost && random() < 0.5) ctl.special = true;
      return ctl;
    }

    // In range: pick a move. Kicks reach further, punches come out faster.
    const roll = random();
    if (distance > 80 && roll < 0.45) ctl.kick = true;
    else if (roll < 0.6) ctl.punch = true;
    else if (roll < 0.68) ctl.kick = true;
    else if (roll < 0.74 && me.meter >= MOVES.special.meterCost) ctl.special = true;
    else if (roll < 0.8) ctl.jump = true;
    else if (roll < 0.86) ctl.block = true;
    else ctl.move = random() < 0.5 ? toward : -toward;
    return ctl;
  }

  return {
    /** One frame of controls for `me` against `foe`; rethinks every few frames. */
    controls(me, foe) {
      thinkTimer -= 1;
      if (thinkTimer <= 0) {
        plan = decide(me, foe);
        // A plan lasts a short while, so the bot commits to a move like a player does.
        thinkTimer = 4 + Math.floor(random() * 8);
        held = plan;
        return { ...plan };
      }
      // Keep walking toward the plan's direction between decisions, but never repeat a press.
      const ctl = { ...held, jump: false, punch: false, kick: false, special: false };
      return ctl;
    },
  };
}

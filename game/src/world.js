// The match: rounds, the clock, hit-stop, banners and the phase machine. It owns both
// fighters and the combat, drives them one fixed step at a time, and reports everything
// that happened through the signals array the caller drains each step.
//
// Phases: intro (ROUND n) -> fight -> roundEnd (K.O. / TIME UP) -> intro / matchEnd.
// A round ends on a KO or when the clock runs out; first to ROUNDS_TO_WIN takes the match.

import { FIELD, HIT_STOP_HEAVY, HIT_STOP_KO, HIT_STOP_LIGHT, MOVES, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { FIGHTERS } from './config.js';
import { createFighter } from './fighter.js';
import { createCombat } from './combat.js';

const INTRO_SECONDS = 1.2;
const ROUND_END_SECONDS = 2.6;

export function createWorld(random) {
  const p1 = createFighter(FIGHTERS.ember);
  const p2 = createFighter(FIGHTERS.gale);
  const combat = createCombat();
  const state = {
    p1,
    p2,
    phase: 'intro',
    phaseTime: 0,
    round: 1,
    timer: ROUND_TIME,
    hitStop: 0,
    shake: 0,
    banner: { text: 'ROUND 1', sub: 'First to 2 rounds', t: 0, dur: INTRO_SECONDS },
    matchWinner: null,
    roundWinner: null,
    events: 0,
  };

  function setBanner(text, sub, dur) {
    state.banner = { text, sub, t: 0, dur };
  }

  function startRound() {
    p1.reset(380, 1);
    p2.reset(900, -1);
    combat.reset();
    state.phase = 'intro';
    state.phaseTime = 0;
    state.timer = ROUND_TIME;
    state.hitStop = 0;
    state.roundWinner = null;
    setBanner(`ROUND ${state.round}`, state.round === 1 ? 'First to 2 rounds' : '', INTRO_SECONDS);
  }

  function resetMatch() {
    p1.roundsWon = 0;
    p2.roundsWon = 0;
    state.round = 1;
    state.matchWinner = null;
    startRound();
  }

  function faceEachOther() {
    for (const [me, foe] of [[p1, p2], [p2, p1]]) {
      if (me.onGround && (me.state === 'idle' || me.state === 'walk' || me.state === 'block')) {
        me.facing = me.x <= foe.x ? 1 : -1;
      }
    }
  }

  function endRound(winner, reason) {
    state.roundWinner = winner;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    if (winner) {
      winner.roundsWon += 1;
      winner.state = 'win';
      winner.stateTime = 0;
      winner.attack = null;
      // A winner caught mid-jump lands first: nobody poses in mid-air.
      winner.y = FIELD.groundY;
      winner.vy = 0;
      winner.vx = 0;
      winner.onGround = true;
      if (winner.roundsWon >= ROUNDS_TO_WIN) {
        state.matchWinner = winner;
      }
    }
    if (reason === 'ko') {
      setBanner('K.O.!', winner ? `${winner.def.name} takes the round` : '', ROUND_END_SECONDS);
    } else if (reason === 'time') {
      setBanner('TIME UP', winner ? `${winner.def.name} takes the round` : 'A draw — no round awarded', ROUND_END_SECONDS);
    }
  }

  function step(dt, controls, signals) {
    state.phaseTime += dt;
    state.banner.t += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

    // Hit-stop freezes the fighters (not the banners): a landed hit reads.
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      return;
    }

    if (state.phase === 'intro') {
      if (state.phaseTime >= INTRO_SECONDS) {
        state.phase = 'fight';
        state.phaseTime = 0;
        setBanner('FIGHT!', '', 0.6);
        signals.push({ type: 'bell' });
      }
      return;
    }

    if (state.phase === 'roundEnd') {
      if (state.phaseTime >= ROUND_END_SECONDS) {
        if (state.matchWinner) {
          state.phase = 'matchEnd';
          state.phaseTime = 0;
          setBanner(`${state.matchWinner.def.name.toUpperCase()} WINS`, 'Press Enter for a rematch', 9999);
          signals.push({ type: 'roundWin' });
        } else {
          state.round += 1;
          startRound();
        }
      }
      return;
    }

    if (state.phase === 'matchEnd') return;

    // Fight phase: the clock, the fighters, the combat.
    state.timer -= dt;
    faceEachOther();
    p1.update(dt, controls.p1, signals);
    p2.update(dt, controls.p2, signals);
    combat.step(p1, p2, signals);

    for (const signal of signals) {
      if (signal.type === 'specialFired') {
        combat.fireProjectile(signal.fighter, signal.fighter.def.specialKind, signal.fighter.def.specialColor);
      } else if (signal.type === 'meleeHit' || signal.type === 'projectileHit') {
        state.hitStop = signal.move === MOVES.kick || signal.move === MOVES.special ? HIT_STOP_HEAVY : HIT_STOP_LIGHT;
        state.shake = Math.max(state.shake, signal.move.shake);
      } else if (signal.type === 'blockHit') {
        state.hitStop = HIT_STOP_LIGHT * 0.6;
      } else if (signal.type === 'ko') {
        state.hitStop = HIT_STOP_KO;
        const winner = signal.fighter === p1 ? p2 : p1;
        endRound(winner, 'ko');
      }
    }

    if (state.phase === 'fight' && state.timer <= 0) {
      state.timer = 0;
      let winner = null;
      if (p1.health !== p2.health) winner = p1.health > p2.health ? p1 : p2;
      endRound(winner, 'time');
    }
  }

  resetMatch();

  return {
    state,
    resetMatch,
    startRound,
    step,
    get projectiles() { return combat.projectiles; },
  };
}

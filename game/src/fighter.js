// One fighter: its body, its state machine and its physics. It knows nothing about the
// match (rounds, timer, the other fighter's health) — the world drives it one fixed step
// at a time and combat resolves what its attacks touch.
//
// States: idle, walk, jump, attack, block, hit, ko, win. An attack runs on frames:
// startup, then active (the hitbox is live), then recovery. A press made during recovery
// or hitstun is buffered briefly, so an input that comes a little early still comes out.

import { FIELD, MOVES } from './config.js';

const BUFFER_WINDOW = 0.15;

export function createFighter(def) {
  const fighter = {
    def,
    x: 0,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: 1,
    health: 100,
    meter: 0,
    roundsWon: 0,
    state: 'idle',
    stateTime: 0,
    onGround: true,
    attack: null,
    buffered: null,
    walkPhase: 0,
    stun: 0,
    combo: 0,
    comboTimer: 0,
    airAttack: false,
  };

  function startAttack(moveId) {
    const move = MOVES[moveId];
    fighter.state = 'attack';
    fighter.stateTime = 0;
    fighter.attack = { id: moveId, frame: 0, hitDone: false, fired: false };
    fighter.vx = 0;
    if (moveId === 'special') fighter.meter -= move.meterCost;
  }

  function pressedMove(ctl) {
    if (ctl.punch) return 'punch';
    if (ctl.kick) return 'kick';
    if (ctl.special) return 'special';
    return null;
  }

  function startBufferedOrPressed(ctl, signals) {
    const want = fighter.buffered ? fighter.buffered.move : pressedMove(ctl);
    if (!want) return false;
    fighter.buffered = null;
    if (want === 'special' && fighter.meter < MOVES.special.meterCost) {
      signals.push({ type: 'noMeter', fighter });
      return false;
    }
    startAttack(want);
    signals.push({ type: 'attackStart', fighter, move: want });
    return true;
  }

  fighter.reset = function reset(x, facing) {
    fighter.x = x;
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.facing = facing;
    fighter.health = 100;
    fighter.meter = 0;
    fighter.state = 'idle';
    fighter.stateTime = 0;
    fighter.onGround = true;
    fighter.attack = null;
    fighter.buffered = null;
    fighter.walkPhase = 0;
    fighter.stun = 0;
    fighter.combo = 0;
    fighter.comboTimer = 0;
    fighter.airAttack = false;
  };

  /** The fighter's hurt box, in playfield coordinates. */
  fighter.hurtBox = function hurtBox() {
    const w = fighter.def.width;
    const h = fighter.state === 'ko' ? 46 : fighter.def.height;
    return { x: fighter.x - w / 2, y: fighter.y - h, w, h };
  };

  /** The live attack box, or null while no active frames are running. */
  fighter.attackBox = function attackBox() {
    const a = fighter.attack;
    if (!a || fighter.state !== 'attack') return null;
    const move = MOVES[a.id];
    if (a.frame < move.startup || a.frame >= move.startup + move.active) return null;
    const range = a.id === 'punch' ? fighter.def.punchRange : a.id === 'kick' ? fighter.def.kickRange : move.range;
    const front = fighter.x + (fighter.facing * fighter.def.width) / 2;
    const yTop = fighter.y - fighter.def.height + (a.id === 'kick' ? 34 : 44);
    return {
      x: fighter.facing === 1 ? front : front - range,
      y: yTop,
      w: range,
      h: move.height,
    };
  };

  /** Apply a landed hit: damage, stun, knockback and meter for both fighters. */
  fighter.takeHit = function takeHit(move, attacker, blocked, signals) {
    const damage = blocked ? move.chip : move.damage;
    fighter.health = Math.max(0, fighter.health - damage);
    fighter.meter = Math.min(100, fighter.meter + (blocked ? 2 : 4));
    if (attacker) attacker.meter = Math.min(100, attacker.meter + (blocked ? 2 : move.meter));
    const dir = attacker ? Math.sign(fighter.x - attacker.x) || 1 : fighter.facing;
    fighter.vx = dir * move.knockback * (blocked ? 0.4 : 1);
    fighter.state = 'hit';
    fighter.stateTime = 0;
    fighter.stun = blocked ? move.blockstun : move.hitstun;
    fighter.attack = null;
    fighter.buffered = null;
    fighter.airAttack = false;
    if (fighter.health <= 0) {
      fighter.state = 'ko';
      fighter.stateTime = 0;
      fighter.vy = -260;
      fighter.vx = dir * 320;
      signals.push({ type: 'ko', fighter });
    } else if (blocked) {
      signals.push({ type: 'blocked', fighter, move });
    } else {
      signals.push({ type: 'hit', fighter, move, attacker });
    }
  };

  /** One fixed step. `ctl` is this fighter's controls; signals collect what happened. */
  fighter.update = function update(dt, ctl, signals) {
    fighter.stateTime += dt;
    if (fighter.comboTimer > 0) {
      fighter.comboTimer -= dt;
      if (fighter.comboTimer <= 0) fighter.combo = 0;
    }
    if (fighter.buffered) {
      fighter.buffered.age += dt;
      if (fighter.buffered.age > BUFFER_WINDOW) fighter.buffered = null;
    }

    // A press made while busy (mid-attack, in hitstun) is buffered, never swallowed.
    const want = pressedMove(ctl);
    if (want && fighter.state !== 'ko' && (fighter.state === 'attack' || fighter.state === 'hit' || fighter.state === 'block')) {
      fighter.buffered = { move: want, age: 0 };
    }

    switch (fighter.state) {
      case 'ko': {
        fighter.vy += fighter.def.gravity * dt;
        fighter.y += fighter.vy * dt;
        if (fighter.y >= FIELD.groundY) {
          fighter.y = FIELD.groundY;
          fighter.vy = 0;
          fighter.vx *= 0.8;
        }
        fighter.x += fighter.vx * dt;
        fighter.x = Math.min(FIELD.maxX, Math.max(FIELD.minX, fighter.x));
        return;
      }
      case 'hit': {
        fighter.x += fighter.vx * dt;
        fighter.vx *= 0.86;
        fighter.x = Math.min(FIELD.maxX, Math.max(FIELD.minX, fighter.x));
        if (fighter.stateTime >= fighter.stun) {
          fighter.state = 'idle';
          fighter.stateTime = 0;
        }
        return;
      }
      case 'attack': {
        const a = fighter.attack;
        a.frame += 1;
        const move = MOVES[a.id];
        // A special's projectile leaves on its first active frame.
        if (a.id === 'special' && !a.fired && a.frame >= move.startup) {
          a.fired = true;
          signals.push({ type: 'specialFired', fighter });
        }
        if (!fighter.onGround) {
          fighter.vy += fighter.def.gravity * dt;
          fighter.y += fighter.vy * dt;
          if (fighter.y >= FIELD.groundY) {
            fighter.y = FIELD.groundY;
            fighter.vy = 0;
            fighter.onGround = true;
            fighter.state = 'idle';
            fighter.stateTime = 0;
            fighter.attack = null;
            signals.push({ type: 'landed', fighter });
            return;
          }
        }
        if (a.frame >= move.startup + move.active + move.recovery) {
          fighter.state = 'idle';
          fighter.stateTime = 0;
          fighter.attack = null;
          startBufferedOrPressed({ punch: false, kick: false, special: false }, signals);
        }
        return;
      }
      case 'block': {
        if (!ctl.block || !fighter.onGround) {
          fighter.state = 'idle';
          fighter.stateTime = 0;
        }
        return;
      }
      case 'jump': {
        fighter.vy += fighter.def.gravity * dt;
        fighter.y += fighter.vy * dt;
        fighter.x += ctl.move * fighter.def.walkSpeed * 0.7 * dt;
        fighter.x = Math.min(FIELD.maxX, Math.max(FIELD.minX, fighter.x));
        if (fighter.y >= FIELD.groundY) {
          fighter.y = FIELD.groundY;
          fighter.vy = 0;
          fighter.onGround = true;
          fighter.state = 'idle';
          fighter.stateTime = 0;
          signals.push({ type: 'landed', fighter });
          return;
        }
        if (want) {
          fighter.airAttack = true;
          startAttack(want);
          signals.push({ type: 'attackStart', fighter, move: want });
        }
        return;
      }
      case 'win': {
        fighter.walkPhase += dt * 2;
        return;
      }
      default: { // idle, walk
        if (ctl.block && fighter.onGround) {
          fighter.state = 'block';
          fighter.stateTime = 0;
          return;
        }
        if (ctl.jump && fighter.onGround) {
          fighter.state = 'jump';
          fighter.stateTime = 0;
          fighter.onGround = false;
          fighter.vy = -fighter.def.jumpSpeed;
          signals.push({ type: 'jumped', fighter });
          return;
        }
        if (startBufferedOrPressed(ctl, signals)) return;
        if (ctl.move !== 0) {
          fighter.state = 'walk';
          fighter.walkPhase += dt * 10;
          fighter.x += ctl.move * fighter.def.walkSpeed * dt;
          fighter.x = Math.min(FIELD.maxX, Math.max(FIELD.minX, fighter.x));
        } else {
          fighter.state = 'idle';
          fighter.walkPhase += dt * 2;
        }
      }
    }
  };

  return fighter;
}

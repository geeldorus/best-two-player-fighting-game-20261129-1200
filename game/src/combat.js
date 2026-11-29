// Combat resolution: attack boxes against hurt boxes, block checks, projectiles, and the
// bodies pushing each other apart. Pure rules — it draws nothing and hears nothing; it
// reports what happened through signals the world turns into sparks, shakes and sounds.

import { FIELD, MOVES } from './config.js';

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Is `defender` holding a block that faces the incoming attack? */
function isBlocking(defender, attacker) {
  if (defender.state !== 'block') return false;
  const toward = Math.sign(attacker.x - defender.x) || 1;
  return defender.facing === toward;
}

export function createCombat() {
  const projectiles = [];

  function fireProjectile(owner, kind, color) {
    const dir = owner.facing;
    projectiles.push({
      active: true,
      owner,
      kind,
      color,
      x: owner.x + dir * (owner.def.width / 2 + 26),
      y: owner.y - owner.def.height * 0.55,
      vx: dir * (kind === 'fireball' ? 620 : 780),
      radius: kind === 'fireball' ? 26 : 30,
      damage: MOVES.special.damage,
      hitDone: false,
      spin: 0,
    });
  }

  function resolveMelee(attacker, defender, signals) {
    const box = attacker.attackBox();
    if (!box || attacker.attack.hitDone) return;
    if (!boxesOverlap(box, defender.hurtBox())) return;
    attacker.attack.hitDone = true;
    const move = MOVES[attacker.attack.id];
    const blocked = isBlocking(defender, attacker);
    const hitX = defender.x - defender.facing * (defender.def.width / 2);
    const hitY = box.y + box.h / 2;
    defender.takeHit(move, attacker, blocked, signals);
    if (!blocked) {
      attacker.combo += 1;
      attacker.comboTimer = 1.2;
    }
    signals.push({
      type: blocked ? 'blockHit' : 'meleeHit',
      attacker,
      defender,
      move,
      x: hitX,
      y: hitY,
    });
  }

  function resolveProjectiles(defenders, signals) {
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * 1 / 60;
      p.spin += 0.3;
      if (p.x < FIELD.minX - 60 || p.x > FIELD.maxX + 60) {
        p.active = false;
        continue;
      }
      for (const defender of defenders) {
        if (defender === p.owner || defender.state === 'ko') continue;
        const hurt = defender.hurtBox();
        const closestX = Math.max(hurt.x, Math.min(p.x, hurt.x + hurt.w));
        const closestY = Math.max(hurt.y, Math.min(p.y, hurt.y + hurt.h));
        const dx = p.x - closestX;
        const dy = p.y - closestY;
        if (dx * dx + dy * dy > p.radius * p.radius) continue;
        p.active = false;
        const move = MOVES.special;
        const blocked = isBlocking(defender, p.owner);
        defender.takeHit(move, p.owner, blocked, signals);
        if (!blocked) {
          p.owner.combo += 1;
          p.owner.comboTimer = 1.2;
        }
        signals.push({
          type: blocked ? 'blockHit' : 'projectileHit',
          attacker: p.owner,
          defender,
          move,
          x: p.x,
          y: p.y,
        });
        break;
      }
    }
  }

  return {
    projectiles,
    fireProjectile,
    /** One step of combat: melee from both sides, then projectiles, then body push. */
    step(a, b, signals) {
      resolveMelee(a, b, signals);
      resolveMelee(b, a, signals);
      resolveProjectiles([a, b], signals);
      // Bodies never overlap: push them apart, the one being pushed giving way.
      const boxA = a.hurtBox();
      const boxB = b.hurtBox();
      if (a.state !== 'ko' && b.state !== 'ko' && boxesOverlap(boxA, boxB)) {
        const overlap = (boxA.x + boxA.w / 2) - (boxB.x + boxB.w / 2);
        const push = ((boxA.w + boxB.w) / 2 - Math.abs(overlap)) / 2;
        const dir = overlap === 0 ? 1 : Math.sign(overlap);
        a.x = Math.min(FIELD.maxX, Math.max(FIELD.minX, a.x + dir * push));
        b.x = Math.min(FIELD.maxX, Math.max(FIELD.minX, b.x - dir * push));
      }
    },
    reset() {
      projectiles.length = 0;
    },
  };
}

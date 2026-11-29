// Particles only: hit sparks, block flashes, dust, drifting embers and floating text.
// Visual only — the simulation never reads them — so a frame allocates nothing after boot.

const MAX_PARTICLES = 240;
const MAX_TEXTS = 12;

export function createParticles(random) {
  const parts = [];
  const texts = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', gravity: 0, shape: 0 });
  }
  for (let i = 0; i < MAX_TEXTS; i += 1) {
    texts.push({ active: false, x: 0, y: 0, life: 0, maxLife: 1, value: '', color: '#fff', size: 20 });
  }

  function spawn(x, y, vx, vy, life, size, color, gravity, shape) {
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.size = size; p.color = color;
      p.gravity = gravity; p.shape = shape;
      return;
    }
  }

  return {
    /** A starburst of sharp sparks where a hit lands. */
    hitSpark(x, y, color, big) {
      const count = big ? 16 : 10;
      for (let i = 0; i < count; i += 1) {
        const angle = random() * Math.PI * 2;
        const speed = (big ? 420 : 300) * (0.4 + random() * 0.8);
        spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 60,
          0.22 + random() * 0.2, 2 + random() * 3, i % 3 === 0 ? '#ffffff' : color, 900, 0);
      }
      // A short white flash ring around the impact.
      spawn(x, y, 0, 0, 0.14, big ? 46 : 30, '#ffffff', 0, 1);
    },
    /** A blue-white flash where a block holds. */
    blockSpark(x, y) {
      for (let i = 0; i < 7; i += 1) {
        const angle = random() * Math.PI * 2;
        const speed = 180 * (0.5 + random() * 0.7);
        spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
          0.16 + random() * 0.12, 2 + random() * 2, '#bfe8ff', 300, 0);
      }
      spawn(x, y, 0, 0, 0.12, 26, '#dff4ff', 0, 1);
    },
    /** Dust kicked up by a landing or a heavy step. */
    dust(x, y, count = 6) {
      for (let i = 0; i < count; i += 1) {
        spawn(x + (random() - 0.5) * 30, y - random() * 4,
          (random() - 0.5) * 120, -20 - random() * 60,
          0.35 + random() * 0.25, 3 + random() * 4, '#cbb59a', -40, 2);
      }
    },
    /** A slow ember drifting up from the stage's lanterns. */
    ember(x, y) {
      spawn(x, y, (random() - 0.5) * 14, -18 - random() * 26,
        2.2 + random() * 1.6, 1.5 + random() * 2, random() < 0.5 ? '#ffb347' : '#ff7a4d', -12, 2);
    },
    /** Floating combat text: damage, combos, meter. */
    floatText(x, y, value, color, size = 22) {
      for (let i = 0; i < texts.length; i += 1) {
        const t = texts[i];
        if (t.active) continue;
        t.active = true;
        t.x = x; t.y = y; t.life = 0.9; t.maxLife = 0.9;
        t.value = value; t.color = color; t.size = size;
        return;
      }
    },
    update(dt) {
      for (let i = 0; i < parts.length; i += 1) {
        const p = parts[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; continue; }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = 0; i < texts.length; i += 1) {
        const t = texts[i];
        if (!t.active) continue;
        t.life -= dt;
        if (t.life <= 0) t.active = false;
        else t.y -= 34 * dt;
      }
    },
    draw(context) {
      for (let i = 0; i < parts.length; i += 1) {
        const p = parts[i];
        if (!p.active) continue;
        const alpha = Math.max(0, p.life / p.maxLife);
        context.globalAlpha = alpha;
        context.fillStyle = p.color;
        if (p.shape === 1) {
          // An expanding ring: size grows as life runs out.
          const radius = p.size * (1 + (1 - alpha) * 1.6);
          context.globalAlpha = alpha * 0.8;
          context.beginPath();
          context.arc(p.x, p.y, radius, 0, Math.PI * 2);
          context.lineWidth = 3;
          context.strokeStyle = p.color;
          context.stroke();
        } else if (p.shape === 2) {
          context.beginPath();
          context.arc(p.x, p.y, p.size * alpha + 0.5, 0, Math.PI * 2);
          context.fill();
        } else {
          // A spark is a short line along its travel.
          context.strokeStyle = p.color;
          context.lineWidth = p.size * 0.7;
          context.beginPath();
          context.moveTo(p.x, p.y);
          context.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          context.stroke();
        }
      }
      context.globalAlpha = 1;
      for (let i = 0; i < texts.length; i += 1) {
        const t = texts[i];
        if (!t.active) continue;
        const alpha = Math.min(1, (t.life / t.maxLife) * 2);
        context.globalAlpha = alpha;
        context.font = `bold ${t.size}px system-ui, sans-serif`;
        context.textAlign = 'center';
        context.lineWidth = 4;
        context.strokeStyle = 'rgba(20,10,30,0.85)';
        context.strokeText(t.value, t.x, t.y);
        context.fillStyle = t.color;
        context.fillText(t.value, t.x, t.y);
      }
      context.globalAlpha = 1;
    },
  };
}

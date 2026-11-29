// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Fighters are drawn in code — an
// ember fox and a tide heron, distinct in silhouette and colour — with poses driven by
// their state machine: idle bob, walk swing, punch and kick extension, block crouch,
// hit recoil, KO sprawl and the winner's raised fist.

import { FIELD, FONT, PALETTE } from './config.js';
import { drawStage } from './stage.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function limb(context, x1, y1, x2, y2, width, color) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function ball(context, x, y, r, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fill();
}

function ellipse(context, x, y, rx, ry, color) {
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fill();
}

/** How far a limb is extended: winds up during startup, snaps out on the active frames. */
function extensionOf(fighter) {
  const a = fighter.attack;
  if (!a) return 0;
  const move = { punch: 4, kick: 9, special: 12 }[a.id] ?? 4;
  if (a.frame < move) return (a.frame / move) * 0.35;
  return 1;
}

function drawEmber(context, f, time) {
  const d = f.def;
  const bob = f.state === 'idle' || f.state === 'win' ? Math.sin(time * 2.2 + 1) * 2.5 : 0;
  const lean = f.state === 'hit' ? -0.28 : f.state === 'attack' && f.attack?.id === 'punch' ? 0.14
    : f.state === 'attack' && f.attack?.id === 'kick' ? -0.1 : f.state === 'block' ? 0.1 : 0;
  const crouch = f.state === 'block' ? 12 : 0;
  const ext = extensionOf(f);
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;

  context.save();
  context.translate(f.x, f.y + crouch * 0.4);
  context.rotate(lean * 0.35);
  context.scale(f.facing, 1);
  context.translate(0, -bob);

  // Bushy tail, with a flame tuft that flickers at its tip.
  const tailWag = Math.sin(time * 3 + 2) * 4;
  context.save();
  context.translate(-26, -72);
  context.rotate(-0.7 + tailWag * 0.01);
  ellipse(context, 0, 0, 26, 15, d.body);
  ellipse(context, -20, 4, 12, 9, d.belly);
  const flame = 6 + Math.sin(time * 9) * 2;
  context.fillStyle = '#ffc93c';
  context.beginPath();
  context.moveTo(-30, -6);
  context.quadraticCurveTo(-38, -14 - flame, -28, -18);
  context.quadraticCurveTo(-24, -10, -30, -6);
  context.fill();
  context.restore();

  // Legs: walk swing, kick extension, jump tuck, block crouch.
  if (f.state === 'attack' && f.attack?.id === 'kick') {
    limb(context, -6, -52, 66, -34, 11, d.dark);
    ball(context, 70, -34, 7, d.belly);
    limb(context, -14, -52, -16, -2, 11, d.dark);
  } else if (f.state === 'jump' || (f.state === 'attack' && !f.onGround)) {
    limb(context, -8, -52, -18, -22, 10, d.dark);
    limb(context, 10, -52, 18, -24, 10, d.dark);
  } else {
    limb(context, -10, -52, -12 - walkSwing * 0.4, -2, 11, d.dark);
    limb(context, 10, -52, 12 + walkSwing * 0.4, -2, 11, d.dark);
  }

  // Body and cream belly.
  ellipse(context, 0, -82, 27, 44, d.body);
  ellipse(context, 7, -76, 16, 32, d.belly);

  // Arms: punch snaps the front arm out; block crosses both in front; hit flails them up.
  const shoulderY = -104;
  if (f.state === 'attack' && f.attack?.id === 'punch') {
    limb(context, 8, shoulderY, 14 + ext * 52, shoulderY - 2 + ext * 2, 10, d.body);
    ball(context, 16 + ext * 52, shoulderY, 8, d.belly);
    limb(context, -6, shoulderY, -20, shoulderY + 14, 9, d.dark);
  } else if (f.state === 'block') {
    limb(context, 8, shoulderY, 26, shoulderY - 6, 10, d.body);
    limb(context, -4, shoulderY, 24, shoulderY + 12, 9, d.dark);
  } else if (f.state === 'hit') {
    limb(context, 8, shoulderY, 22, shoulderY - 26, 9, d.body);
    limb(context, -6, shoulderY, -18, shoulderY - 22, 9, d.dark);
  } else if (f.state === 'win') {
    const raise = Math.sin(time * 4) * 4;
    limb(context, 8, shoulderY, 26, shoulderY - 44 + raise, 10, d.body);
    ball(context, 27, shoulderY - 48 + raise, 8, d.belly);
    limb(context, -6, shoulderY, -16, shoulderY + 12, 9, d.dark);
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 5 : Math.sin(time * 2.2) * 2;
    limb(context, 8, shoulderY, 16 + swing, shoulderY + 26, 9, d.body);
    limb(context, -6, shoulderY, -14 - swing, shoulderY + 26, 9, d.dark);
  }

  // Head: ears, snout, eye, nose.
  const headY = -136;
  context.fillStyle = d.body;
  context.beginPath();
  context.moveTo(-2, headY - 12); context.lineTo(2, headY - 34); context.lineTo(14, headY - 14); context.closePath();
  context.moveTo(16, headY - 14); context.lineTo(26, headY - 32); context.lineTo(32, headY - 10); context.closePath();
  context.fill();
  ball(context, 14, headY, 23, d.body);
  ellipse(context, 30, headY + 6, 12, 8, d.belly);
  ball(context, 40, headY + 2, 4, '#2a1608');
  ball(context, 20, headY - 4, 3.5, '#1c0f06');
  context.fillStyle = '#fff';
  ball(context, 21, headY - 5, 1.2, '#fff');

  context.restore();
}

function drawGale(context, f, time) {
  const d = f.def;
  const bob = f.state === 'idle' || f.state === 'win' ? Math.sin(time * 2.2) * 2 : 0;
  const lean = f.state === 'hit' ? -0.24 : f.state === 'attack' && f.attack?.id === 'kick' ? -0.14
    : f.state === 'attack' && f.attack?.id === 'punch' ? 0.12 : f.state === 'block' ? 0.08 : 0;
  const crouch = f.state === 'block' ? 14 : 0;
  const ext = extensionOf(f);
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 20 : 0;

  context.save();
  context.translate(f.x, f.y + crouch * 0.4);
  context.rotate(lean * 0.3);
  context.scale(f.facing, 1);
  context.translate(0, -bob);

  // Tail feathers trailing behind.
  context.strokeStyle = d.dark;
  context.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    context.beginPath();
    context.moveTo(-16, -96 - i * 6);
    context.quadraticCurveTo(-34, -80 + i * 4, -44 - i * 3, -58 + i * 8);
    context.stroke();
  }

  // Long legs: kick snaps the front leg out to its full reach; jump tucks both.
  if (f.state === 'attack' && f.attack?.id === 'kick') {
    limb(context, 4, -96, 84, -52, 7, d.dark);
    limb(context, 84, -52, 96, -52, 6, d.accent);
    limb(context, -8, -96, -12, -2, 7, d.dark);
  } else if (f.state === 'jump' || (f.state === 'attack' && !f.onGround)) {
    limb(context, -4, -96, -16, -34, 7, d.dark);
    limb(context, 8, -96, 16, -38, 7, d.dark);
  } else {
    limb(context, -6, -96, -10 - walkSwing * 0.4, -2, 7, d.dark);
    limb(context, 8, -96, 12 + walkSwing * 0.4, -2, 7, d.dark);
  }

  // Slim body and pale belly.
  ellipse(context, 0, -118, 21, 36, d.body);
  ellipse(context, 6, -112, 12, 26, d.belly);

  // Wings: a punch slaps the front wing out; block folds both in front; hit throws them up.
  const shoulderY = -134;
  if (f.state === 'attack' && f.attack?.id === 'punch') {
    limb(context, 6, shoulderY, 12 + ext * 48, shoulderY + 2, 8, d.body);
    ellipse(context, 16 + ext * 48, shoulderY + 2, 12, 6, d.belly);
    limb(context, -6, shoulderY, -18, shoulderY + 12, 7, d.dark);
  } else if (f.state === 'block') {
    limb(context, 6, shoulderY, 24, shoulderY - 4, 8, d.body);
    limb(context, -4, shoulderY, 22, shoulderY + 12, 7, d.dark);
  } else if (f.state === 'hit') {
    limb(context, 6, shoulderY, 20, shoulderY - 24, 8, d.body);
    limb(context, -6, shoulderY, -16, shoulderY - 20, 7, d.dark);
  } else if (f.state === 'win') {
    const raise = Math.sin(time * 4) * 4;
    limb(context, 6, shoulderY, 24, shoulderY - 42 + raise, 8, d.body);
    ellipse(context, 26, shoulderY - 46 + raise, 11, 6, d.belly);
    limb(context, -6, shoulderY, -16, shoulderY + 12, 7, d.dark);
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 5 : Math.sin(time * 2.2) * 2;
    limb(context, 6, shoulderY, 14 + swing, shoulderY + 24, 8, d.body);
    limb(context, -6, shoulderY, -12 - swing, shoulderY + 24, 7, d.dark);
  }

  // Long neck, small head, long beak and crest feathers.
  context.strokeStyle = d.body;
  context.lineWidth = 13;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(8, -148);
  context.quadraticCurveTo(22, -166, 24, -182);
  context.stroke();
  ball(context, 26, -184, 12, d.body);
  context.fillStyle = d.accent;
  context.beginPath();
  context.moveTo(34, -188); context.lineTo(58, -182); context.lineTo(34, -178); context.closePath();
  context.fill();
  ball(context, 30, -187, 2.5, '#1c0f06');
  context.strokeStyle = d.dark;
  context.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    context.beginPath();
    context.moveTo(16, -192);
    context.lineTo(4 - i * 3, -204 - i * 4);
    context.stroke();
  }

  context.restore();
}

function drawKoPose(context, f, time) {
  // Sprawled on the platform, with dizzy stars circling overhead.
  const d = f.def;
  context.save();
  context.translate(f.x, f.y);
  context.scale(f.facing, 1);
  ellipse(context, 0, -14, 44, 15, d.body);
  ellipse(context, 8, -16, 26, 10, d.belly);
  ball(context, -46, -16, 16, d.body);
  if (d.id === 'ember') {
    context.fillStyle = d.body;
    context.beginPath();
    context.moveTo(-58, -26); context.lineTo(-56, -42); context.lineTo(-48, -28); context.closePath();
    context.fill();
    ball(context, -52, -14, 3, '#1c0f06');
    ellipse(context, 44, -12, 16, 9, d.body);
  } else {
    context.fillStyle = d.accent;
    context.beginPath();
    context.moveTo(-58, -18); context.lineTo(-76, -16); context.lineTo(-58, -12); context.closePath();
    context.fill();
    ball(context, -52, -18, 2.5, '#1c0f06');
    limb(context, 40, -14, 62, -6, 5, d.dark);
  }
  context.fillStyle = '#ffd166';
  for (let i = 0; i < 3; i += 1) {
    const angle = time * 2.4 + (i * Math.PI * 2) / 3;
    const sx = -46 + Math.cos(angle) * 26;
    const sy = -44 + Math.sin(angle) * 7;
    context.beginPath();
    context.arc(sx, sy, 3, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawFighter(context, f, time) {
  if (f.state === 'ko') {
    drawKoPose(context, f, time);
    return;
  }
  if (f.def.id === 'ember') drawEmber(context, f, time);
  else drawGale(context, f, time);
}

function drawProjectile(context, p, time) {
  context.save();
  context.translate(p.x, p.y);
  if (p.kind === 'fireball') {
    const glow = context.createRadialGradient(0, 0, 2, 0, 0, 52);
    glow.addColorStop(0, 'rgba(255, 150, 40, 0.55)');
    glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
    context.fillStyle = glow;
    context.fillRect(-52, -52, 104, 104);
    const flicker = 1 + Math.sin(time * 18) * 0.12;
    ball(context, 0, 0, 26 * flicker, '#ff7a1a');
    ball(context, -4, -3, 16, '#ffc93c');
    ball(context, -7, -5, 8, '#fff6e8');
    context.fillStyle = '#ff7a1a';
    context.beginPath();
    context.moveTo(-20, -4);
    context.quadraticCurveTo(-34 - Math.sin(time * 14) * 4, -10, -44, 0);
    context.quadraticCurveTo(-30, 8, -20, 6);
    context.closePath();
    context.fill();
  } else {
    const glow = context.createRadialGradient(0, 0, 2, 0, 0, 56);
    glow.addColorStop(0, 'rgba(76, 201, 240, 0.5)');
    glow.addColorStop(1, 'rgba(76, 201, 240, 0)');
    context.fillStyle = glow;
    context.fillRect(-56, -56, 112, 112);
    context.strokeStyle = '#e8fbff';
    context.lineWidth = 6;
    context.lineCap = 'round';
    for (let i = 0; i < 3; i += 1) {
      const a0 = p.spin + (i * Math.PI * 2) / 3;
      context.beginPath();
      context.arc(0, 0, 16 + i * 9, a0, a0 + 1.9);
      context.stroke();
    }
    ball(context, 0, 0, 9, '#4cc9f0');
  }
  context.restore();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const shownHealth = { p1: 100, p2: 100 };
  const shownGhost = { p1: 100, p2: 100 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function healthBar(x, y, w, h, frac, ghostFrac, color, flip) {
    context.fillStyle = 'rgba(10, 6, 18, 0.72)';
    context.fillRect(x - 2, y - 2, w + 4, h + 4);
    context.fillStyle = '#3a2f4d';
    context.fillRect(x, y, w, h);
    const ghostW = w * ghostFrac;
    const healthW = w * frac;
    context.fillStyle = PALETTE.healthGhost;
    if (flip) context.fillRect(x + w - ghostW, y, ghostW, h);
    else context.fillRect(x, y, ghostW, h);
    context.fillStyle = frac < 0.25 ? PALETTE.healthLow : color;
    if (flip) context.fillRect(x + w - healthW, y, healthW, h);
    else context.fillRect(x, y, healthW, h);
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.fillRect(x, y, w, 3);
  }

  function drawHud(state, time) {
    const { p1, p2 } = state;
    shownHealth.p1 += (p1.health - shownHealth.p1) * 0.25;
    shownHealth.p2 += (p2.health - shownHealth.p2) * 0.25;
    shownGhost.p1 += (shownHealth.p1 - shownGhost.p1) * 0.04;
    shownGhost.p2 += (shownHealth.p2 - shownGhost.p2) * 0.04;

    text(p1.def.name.toUpperCase(), 26, 34, 24, PALETTE.p1, 'left', 'bold');
    text(p2.def.name.toUpperCase(), FIELD.width - 26, 34, 24, PALETTE.p2, 'right', 'bold');
    text(p1.def.title, 26, 56, 14, PALETTE.muted, 'left');
    text(p2.def.title, FIELD.width - 26, 56, 14, PALETTE.muted, 'right');

    healthBar(26, 64, 500, 22, shownHealth.p1 / 100, shownGhost.p1 / 100, PALETTE.p1, false);
    healthBar(FIELD.width - 526, 64, 500, 22, shownHealth.p2 / 100, shownGhost.p2 / 100, PALETTE.p2, true);

    // Round pips: a filled star for each round won.
    for (let i = 0; i < 2; i += 1) {
      ball(context, 40 + i * 24, 106, 7, i < p1.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.22)');
      ball(context, FIELD.width - 40 - i * 24, 106, 7, i < p2.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.22)');
    }

    // The clock in the middle.
    ball(context, FIELD.width / 2, 76, 32, 'rgba(10, 6, 18, 0.72)');
    context.strokeStyle = '#ffd166';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(FIELD.width / 2, 76, 32, 0, Math.PI * 2);
    context.stroke();
    text(String(Math.ceil(state.timer)), FIELD.width / 2, 86, 30, PALETTE.timer, 'center', 'bold');

    // Special meters, with a pulsing FULL when a special is ready.
    const meterY = 96;
    context.fillStyle = PALETTE.meterEmpty;
    context.fillRect(26, meterY, 500, 10);
    context.fillRect(FIELD.width - 526, meterY, 500, 10);
    context.fillStyle = PALETTE.meter;
    context.fillRect(26, meterY, 500 * (p1.meter / 100), 10);
    context.fillRect(FIELD.width - 526 + 500 * (1 - p2.meter / 100), meterY, 500 * (p2.meter / 100), 10);
    if (p1.meter >= 50) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      context.globalAlpha = pulse;
      text(p1.def.specialName.toUpperCase() + ' READY', 26, meterY + 26, 13, PALETTE.meter, 'left', 'bold');
      context.globalAlpha = 1;
    }
    if (p2.meter >= 50) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      context.globalAlpha = pulse;
      text(p2.def.specialName.toUpperCase() + ' READY', FIELD.width - 26, meterY + 26, 13, PALETTE.meter, 'right', 'bold');
      context.globalAlpha = 1;
    }

    // Combo callouts, low enough to stay clear of the moon.
    for (const [f, side] of [[p1, 'left'], [p2, 'right']]) {
      if (f.combo >= 2 && f.comboTimer > 0) {
        const pop = 1 + 0.25 * Math.min(1, f.comboTimer);
        const x = side === 'left' ? 300 : FIELD.width - 300;
        const y = 215;
        context.save();
        context.translate(x, y);
        context.scale(pop, pop);
        context.font = `bold 30px ${FONT}`;
        context.textAlign = 'center';
        context.lineWidth = 6;
        context.strokeStyle = 'rgba(20,10,30,0.85)';
        context.strokeText(`${f.combo} HITS!`, 0, 0);
        context.fillStyle = '#ffd166';
        context.fillText(`${f.combo} HITS!`, 0, 0);
        context.restore();
      }
    }

    // Controls hint along the bottom, quiet so it never fights the fight.
    context.globalAlpha = 0.55;
    text('P1  A D move · W jump · S block · F punch · G kick · H special', 26, FIELD.height - 12, 14, PALETTE.muted, 'left');
    text('P2  ← → move · ↑ jump · ↓ block · , punch · . kick · / special', FIELD.width - 26, FIELD.height - 12, 14, PALETTE.muted, 'right');
    context.globalAlpha = 1;
  }

  function drawBanner(banner) {
    if (!banner || banner.t >= banner.dur) return;
    const fadeIn = Math.min(1, banner.t / 0.12);
    const fadeOut = banner.dur > 5 ? 1 : Math.min(1, (banner.dur - banner.t) / 0.2);
    const alpha = Math.min(fadeIn, fadeOut);
    const scale = banner.t < 0.15 ? 0.6 + (banner.t / 0.15) * 0.4 : 1;
    context.save();
    context.globalAlpha = alpha;
    context.translate(FIELD.width / 2, 300);
    context.scale(scale, scale);
    context.font = `bold 84px ${FONT}`;
    context.textAlign = 'center';
    context.lineWidth = 12;
    context.strokeStyle = 'rgba(20, 8, 28, 0.9)';
    context.strokeText(banner.text, 0, 0);
    context.fillStyle = banner.text === 'K.O.!' ? '#ff5a4e' : banner.text === 'FIGHT!' ? '#ffd166' : '#fff6e8';
    context.fillText(banner.text, 0, 0);
    if (banner.sub) {
      context.font = `26px ${FONT}`;
      context.lineWidth = 6;
      context.strokeText(banner.sub, 0, 48);
      context.fillStyle = '#fff6e8';
      context.fillText(banner.sub, 0, 48);
    }
    context.restore();
  }

  function drawPanel(title, lines, prompt) {
    const width = 860;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16, 10, 26, 0.95)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = '#ffd166';
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center', 'bold');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 112 + i * 34, 19, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 30, 22, '#ffd166', 'center', 'bold');
  }

  const TITLE_LINES = [
    'A two-player fighting game on one keyboard — best of 3 rounds.',
    'P1  Ember the fox:  A D move · W jump · S block · F punch · G kick · H special',
    'P2  Gale the heron:  ← → move · ↑ jump · ↓ block · , punch · . kick · / special',
    'Land hits to charge your meter — at 50, unleash your special.',
  ];

  function draw(state, screen, fx) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(fx.time * 97) * state.shake : 0;
    const shakeY = state.shake > 0 ? Math.cos(fx.time * 113) * state.shake * 0.6 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    drawStage(context, fx.time);
    for (const p of fx.projectiles) {
      if (p.active) drawProjectile(context, p, fx.time);
    }
    drawFighter(context, state.p1, fx.time);
    drawFighter(context, state.p2, fx.time);
    fx.particles.draw(context);

    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(16, 10, 26, 0.45)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.save();
      context.textAlign = 'center';
      context.font = `bold 76px ${FONT}`;
      context.lineWidth = 10;
      context.strokeStyle = 'rgba(20, 8, 28, 0.9)';
      context.strokeText('EMBER & GALE', FIELD.width / 2, 150);
      const titleGrad = context.createLinearGradient(0, 90, 0, 160);
      titleGrad.addColorStop(0, '#ffc93c');
      titleGrad.addColorStop(1, '#ff7a1a');
      context.fillStyle = titleGrad;
      context.fillText('EMBER & GALE', FIELD.width / 2, 150);
      context.font = `bold 30px ${FONT}`;
      context.fillStyle = '#4cc9f0';
      context.fillText('— ROOFTOP RUMBLE —', FIELD.width / 2, 196);
      context.restore();
      drawPanel('Two fighters. One rooftop.', TITLE_LINES, 'Press Enter or click to start  ·  M mutes the music');
      return;
    }

    drawHud(state, fx.time);
    drawBanner(state.banner);
    if (fx.flash > 0) {
      context.fillStyle = `rgba(255, 246, 232, ${fx.flash})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(16, 10, 26, 0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('Paused', ['The rooftop waits.', 'P1  A D · W · S · F · G · H', 'P2  ← → · ↑ · ↓ · , · . · /'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel(
        `${state.matchWinner ? state.matchWinner.def.name.toUpperCase() : 'DRAW'} WINS THE MATCH`,
        [
          `Rounds: Ember ${state.p1.roundsWon} — ${state.p2.roundsWon} Gale`,
          state.matchWinner ? `${state.matchWinner.def.name} takes the rooftop.` : 'Nobody takes the rooftop.',
        ],
        'Press Enter or click for a rematch',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

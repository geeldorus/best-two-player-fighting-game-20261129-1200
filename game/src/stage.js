// The stage: a lantern-lit rooftop garden at dusk. Drawn in code — a gradient sky, a low
// moon, far rooftops, near rooftops, a string of paper lanterns and the wooden platform
// the fighters stand on. It never fights the sprites: dark, warm and low-contrast behind
// the fighters, brighter at the horizon.

import { FIELD } from './config.js';

const LANTERN_XS = [150, 330, 510, 690, 870, 980];
const ROOFS_FAR = [
  { x: 0, w: 210, h: 120 }, { x: 240, w: 260, h: 170 }, { x: 540, w: 200, h: 130 },
  { x: 780, w: 280, h: 185 }, { x: 1090, w: 190, h: 140 },
];
const ROOFS_NEAR = [
  { x: -40, w: 300, h: 90 }, { x: 330, w: 340, h: 120 }, { x: 760, w: 300, h: 100 }, { x: 1120, w: 240, h: 110 },
];

export function drawStage(context, time) {
  // Sky: indigo at the top, amber at the horizon.
  const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, '#1b1440');
  sky.addColorStop(0.55, '#4a2560');
  sky.addColorStop(1, '#c65a3a');
  context.fillStyle = sky;
  context.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);

  // Stars, fading in toward the top of the sky.
  context.fillStyle = '#fff6e8';
  for (let i = 0; i < 42; i += 1) {
    const sx = (i * 317) % FIELD.width;
    const sy = (i * 173) % 260;
    const twinkle = 0.35 + 0.3 * Math.sin(time * 1.4 + i * 2.1);
    context.globalAlpha = twinkle;
    context.fillRect(sx, sy, 2, 2);
  }
  context.globalAlpha = 1;

  // The moon and its glow, up and to the right, clear of the HUD text.
  const moonX = 1080;
  const moonY = 92;
  const glow = context.createRadialGradient(moonX, moonY, 10, moonX, moonY, 130);
  glow.addColorStop(0, 'rgba(255, 233, 184, 0.5)');
  glow.addColorStop(1, 'rgba(255, 233, 184, 0)');
  context.fillStyle = glow;
  context.fillRect(moonX - 130, moonY - 130, 260, 260);
  context.fillStyle = '#ffe9b8';
  context.beginPath();
  context.arc(moonX, moonY, 40, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#f0cf96';
  context.beginPath();
  context.arc(moonX - 14, moonY - 8, 7, 0, Math.PI * 2);
  context.arc(moonX + 11, moonY + 12, 5, 0, Math.PI * 2);
  context.fill();

  // Far rooftops, then near rooftops, each with a few lit windows.
  context.fillStyle = '#2a1e3f';
  for (const roof of ROOFS_FAR) {
    context.fillRect(roof.x, FIELD.groundY - roof.h, roof.w, roof.h);
    context.beginPath();
    context.moveTo(roof.x - 12, FIELD.groundY - roof.h);
    context.lineTo(roof.x + roof.w / 2, FIELD.groundY - roof.h - 42);
    context.lineTo(roof.x + roof.w + 12, FIELD.groundY - roof.h);
    context.closePath();
    context.fill();
  }
  context.fillStyle = '#ffd166';
  for (let i = 0; i < 9; i += 1) {
    const wx = 60 + i * 137;
    const wy = FIELD.groundY - 60 - ((i * 53) % 110);
    context.globalAlpha = 0.85;
    context.fillRect(wx, wy, 12, 16);
  }
  context.globalAlpha = 1;
  context.fillStyle = '#1d1428';
  for (const roof of ROOFS_NEAR) {
    context.fillRect(roof.x, FIELD.groundY - roof.h, roof.w, roof.h);
    context.beginPath();
    context.moveTo(roof.x - 10, FIELD.groundY - roof.h);
    context.lineTo(roof.x + roof.w / 2, FIELD.groundY - roof.h - 34);
    context.lineTo(roof.x + roof.w + 10, FIELD.groundY - roof.h);
    context.closePath();
    context.fill();
  }

  // The platform: warm planks on the rooftop the fighters stand on.
  context.fillStyle = '#8a6238';
  context.fillRect(0, FIELD.groundY, FIELD.width, 16);
  context.fillStyle = '#6b4a2f';
  context.fillRect(0, FIELD.groundY + 16, FIELD.width, FIELD.height - FIELD.groundY - 16);
  context.fillStyle = '#5a3d24';
  for (let x = 80; x < FIELD.width; x += 160) {
    context.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
  }
  context.fillStyle = 'rgba(255, 220, 150, 0.14)';
  context.fillRect(0, FIELD.groundY, FIELD.width, 3);

  // A string of paper lanterns swaying gently above the platform.
  context.strokeStyle = '#3a2a1a';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(60, 96);
  context.quadraticCurveTo(FIELD.width / 2, 150, FIELD.width - 60, 96);
  context.stroke();
  for (let i = 0; i < LANTERN_XS.length; i += 1) {
    const lx = LANTERN_XS[i];
    const t = lx / FIELD.width;
    const ly = 96 + (150 - 96) * 4 * t * (1 - t) * 0.9;
    const sway = Math.sin(time * 0.9 + i * 1.3) * 3;
    const x = lx + sway;
    const y = ly + 26;
    const flicker = 0.75 + 0.25 * Math.sin(time * 5 + i * 2.4);
    const halo = context.createRadialGradient(x, y, 4, x, y, 44);
    halo.addColorStop(0, `rgba(255, 179, 71, ${0.35 * flicker})`);
    halo.addColorStop(1, 'rgba(255, 179, 71, 0)');
    context.fillStyle = halo;
    context.fillRect(x - 44, y - 44, 88, 88);
    context.fillStyle = '#ff5a4e';
    context.beginPath();
    context.ellipse(x, y, 15, 19, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffd166';
    context.fillRect(x - 15, y - 5, 30, 3);
    context.fillRect(x - 15, y + 3, 30, 3);
    context.fillStyle = '#7a2d1a';
    context.fillRect(x - 5, y - 22, 10, 4);
    context.fillRect(x - 5, y + 18, 10, 4);
  }
}

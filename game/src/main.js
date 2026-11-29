// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and match over.
//
// ?seed=N fixes the staged pattern. ?shot=fight|title|special|ko stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. window.__debug exposes the world for play-testing.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const particles = createParticles(random);
const audio = createAudio();
const input = createInput();

let flash = 0;
let emberTimer = 0;

function announce(message) {
  status.textContent = message;
}

/** What one step's signals become: sounds, sparks, floating damage and screen flash. */
function handleSignals(signals) {
  for (const signal of signals) {
    switch (signal.type) {
      case 'attackStart':
        if (signal.move !== 'special') audio.whiff();
        break;
      case 'jumped':
        audio.jump();
        particles.dust(signal.fighter.x, signal.fighter.y, 4);
        break;
      case 'landed':
        particles.dust(signal.fighter.x, signal.fighter.y, 6);
        break;
      case 'specialFired':
        audio.special();
        particles.hitSpark(signal.fighter.x + signal.fighter.facing * 50, signal.fighter.y - 90, signal.fighter.def.specialColor, true);
        break;
      case 'meleeHit':
      case 'projectileHit': {
        const big = signal.move.damage >= 8;
        if (signal.move.damage >= 8) audio.kick();
        else audio.punch();
        audio.hit();
        particles.hitSpark(signal.x, signal.y, signal.attacker.def.specialColor, big);
        particles.floatText(signal.x, signal.y - 30, `-${signal.move.damage}`, '#fff6e8', big ? 26 : 20);
        if (signal.attacker.combo >= 2) {
          particles.floatText(signal.attacker.x, signal.attacker.y - signal.attacker.def.height - 26, `${signal.attacker.combo} HITS!`, '#ffd166', 24);
        }
        flash = Math.max(flash, big ? 0.12 : 0.06);
        break;
      }
      case 'blockHit':
        audio.block();
        particles.blockSpark(signal.x, signal.y);
        break;
      case 'ko':
        audio.ko();
        flash = 0.5;
        particles.hitSpark(signal.fighter.x, signal.fighter.y - 70, '#ff5a4e', true);
        break;
      case 'bell':
        audio.bell();
        break;
      case 'roundWin':
        audio.roundWin();
        break;
      case 'noMeter':
        audio.click();
        break;
      default:
        break;
    }
  }
}

function runShot(name) {
  const scene = stageShot(name, world, random, particles);
  // A few embers over the lanterns so the still frame feels alive.
  for (let i = 0; i < 10; i += 1) {
    particles.ember(150 + random() * 1000, 150 + random() * 30);
  }
  const fx = { time: 12.5, particles, projectiles: world.projectiles, flash: 0 };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, fx);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function startMatch() {
    world.resetMatch();
    screen = SCREEN_PLAY;
    announce('Playing. Ember versus Gale. First to 2 rounds.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        audio.click();
        startMatch();
      }
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const realDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const time = now / 1000;
    handleActions();

    // One frame's controls feed every fixed step in it; the press edges are spent on
    // the first step, so a single press never fires twice in a slow frame.
    const controls = input.takeControls();
    if (screen === SCREEN_PLAY) {
      accumulator += realDt;
      while (accumulator >= STEP) {
        const signals = [];
        world.step(STEP, controls, signals);
        handleSignals(signals);
        accumulator -= STEP;
        controls.p1.jump = false;
        controls.p1.punch = false;
        controls.p1.kick = false;
        controls.p1.special = false;
        controls.p2.jump = false;
        controls.p2.punch = false;
        controls.p2.kick = false;
        controls.p2.special = false;
        if (world.state.phase === 'matchEnd') screen = SCREEN_OVER;
      }
    } else {
      accumulator = 0;
    }

    // Ambient embers drift up from the lanterns.
    emberTimer -= realDt;
    if (emberTimer <= 0) {
      emberTimer = 0.35 + random() * 0.4;
      particles.ember(150 + random() * 1000, 150 + random() * 40);
    }
    particles.update(realDt);
    flash = Math.max(0, flash - realDt * 1.4);

    renderer.draw(world.state, screen, {
      time,
      particles,
      projectiles: world.projectiles,
      flash,
    });
  }

  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    input.pressConfirm();
  });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  // Leaving the tab pauses a running match rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for play-testing from the console or CDP: the world and the screen.
  window.__debug = {
    world,
    get screen() { return screen; },
  };

  announce('Ember and Gale. Rooftop Rumble. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

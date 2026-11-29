// Keyboard input for two fighters on one keyboard, plus the shared menu keys.
// Held keys give a steering direction and a block state; presses (jump, punch, kick,
// special, confirm, pause, mute) are queued as one-shot edges and taken once per frame,
// so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  punch: 'Comma', kick: 'Period', special: 'Slash',
};
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

// Every code the game listens to: preventDefault keeps arrows and space from scrolling.
const GAME_CODES = new Set([
  ...Object.values(P1_KEYS), ...Object.values(P2_KEYS),
  ...CONFIRM, ...PAUSE, ...MUTE,
]);

/** A fighter's control state for one frame: held directions plus fresh press edges. */
function freshControls() {
  return { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput() {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (!GAME_CODES.has(event.code)) return;
    event.preventDefault();
    held.add(event.code);
    if (!event.repeat) {
      pressed.add(event.code);
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
      else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });

  function readControls(keys) {
    const ctl = freshControls();
    const left = held.has(keys.left);
    const right = held.has(keys.right);
    ctl.move = (right ? 1 : 0) - (left ? 1 : 0);
    ctl.jump = pressed.has(keys.jump);
    ctl.block = held.has(keys.block);
    ctl.punch = pressed.has(keys.punch);
    ctl.kick = pressed.has(keys.kick);
    ctl.special = pressed.has(keys.special);
    return ctl;
  }

  return {
    /** Both fighters' controls for this frame; call once per frame, before stepping. */
    takeControls() {
      const controls = { p1: readControls(P1_KEYS), p2: readControls(P2_KEYS) };
      pressed.clear();
      return controls;
    },
    /** The one-shot menu presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click anywhere counts as confirm (start, rematch). */
    pressConfirm() {
      actions |= ACTION_CONFIRM;
    },
  };
}

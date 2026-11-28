// Keyboard and pointer input. Held keys give a held state (duck); one-shot presses (start or
// restart, pause, jump, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_MUTE = 8;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let duck = false;
  let actions = 0;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (DUCK.has(event.code)) duck = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (DUCK.has(event.code)) duck = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    duck = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM | ACTION_JUMP;
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    pointer = {
      x: (event.clientX - rect.left - (rect.width - FIELD.width * scale) / 2) / scale,
      y: (event.clientY - rect.top - (rect.height - FIELD.height * scale) / 2) / scale,
    };
  });

  return {
    /** Kept for the starter's call shape; this runner has no left/right steering. */
    direction() {
      return 0;
    },
    /** True while a duck key is held down. */
    duck() {
      return duck;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer-down position in playfield coordinates, or null; consumed on read. */
    takePointer() {
      const taken = pointer;
      pointer = null;
      return taken;
    },
  };
}

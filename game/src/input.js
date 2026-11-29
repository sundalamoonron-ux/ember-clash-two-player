// Keyboard and mouse input. Held keys steer a fighter; one-shot presses
// (confirm, pause) are queued as flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Mouse clicks are
// reported with their canvas coordinates for the menu buttons.

import { MOVES, MOVE_KEYS } from './moves.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_MOVE = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS' };
const P2_MOVE = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown' };
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MODE_KEYS = { Digit1: 'versus', Digit2: 'cpu' };

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let modeRequest = null;
  let click = null;
  const pressedAttack = { 0: null, 1: null };

  window.addEventListener('keydown', (event) => {
    if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MODE_KEYS[event.code] !== undefined) {
      modeRequest = MODE_KEYS[event.code];
    } else {
      for (let player = 0; player < 2; player += 1) {
        for (const moveId of Object.keys(MOVES)) {
          if (MOVE_KEYS[player][moveId] === event.code && !event.repeat) {
            pressedAttack[player] = moveId;
          }
        }
      }
    }
    held.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pressedAttack[0] = null;
    pressedAttack[1] = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
    actions |= ACTION_CONFIRM;
  });

  function playerInput(player) {
    const move = player === 0 ? P1_MOVE : P2_MOVE;
    const attack = pressedAttack[player];
    pressedAttack[player] = null;
    return {
      left: held.has(move.left),
      right: held.has(move.right),
      jump: held.has(move.jump),
      block: held.has(move.block),
      attack,
    };
  }

  return {
    playerInput,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeModeRequest() {
      const taken = modeRequest;
      modeRequest = null;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** A held key, for the title screen's shortcuts. */
    isHeld(code) {
      return held.has(code);
    },
  };
}

// Keyboard and mouse, read as actions the world understands. The controlled player moves
// with WASD or the arrow keys; Space passes, X (or a mouse click) shoots toward the aim,
// Shift sprints, Tab switches to the nearest teammate, P pauses, Enter confirms.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_SWITCH = 'switch';
export const ACTION_PAUSE = 'pause';
export const ACTION_SPRINT = 'sprint';

const KEY_ACTIONS = {
  Space: ACTION_PASS,
  KeyX: ACTION_SHOOT,
  KeyK: ACTION_SHOOT,
  KeyJ: ACTION_PASS,
  Tab: ACTION_SWITCH,
  KeyQ: ACTION_SWITCH,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
  ShiftLeft: ACTION_SPRINT,
  ShiftRight: ACTION_SPRINT,
};

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

/** Convert a client position on the canvas to logical field coordinates. */
export function toField(clientX, clientY, canvas, view) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * canvas.width;
  const y = ((clientY - rect.top) / rect.height) * canvas.height;
  return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
}

export function createInput(canvas, view) {
  const down = new Set();
  const pressed = new Set();
  let mouse = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };
  let clicked = null;

  function key(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(key(e));
    down.add(key(e));
  });
  window.addEventListener('keyup', (e) => down.delete(key(e)));
  window.addEventListener('blur', () => {
    down.clear();
    pressed.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    mouse = { ...toField(e.clientX, e.clientY, canvas, view), inside: true };
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) clicked = toField(e.clientX, e.clientY, canvas, view);
  });

  return {
    /** The movement vector this frame, normalised, plus whether sprint is held. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of down) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      const len = Math.hypot(x, y);
      return {
        x: len > 0 ? x / len : 0,
        y: len > 0 ? y / len : 0,
        sprint: down.has('ShiftLeft') || down.has('ShiftRight'),
      };
    },
    /** Actions pressed since the last frame; each fires once. */
    actions() {
      const out = new Set();
      for (const code of pressed) {
        const action = KEY_ACTIONS[code];
        if (action) out.add(action);
      }
      pressed.clear();
      if (clicked) {
        out.add(ACTION_SHOOT);
        out.add('click');
      }
      return out;
    },
    /** Where the mouse is aiming on the field, for a click-to-shoot. */
    aim() {
      return mouse;
    },
    /** The click point, if the player just clicked; consumed once. */
    takeClick() {
      const point = clicked;
      clicked = null;
      return point;
    },
    /** Feed a synthetic action (used by the screenshot autopilot). */
    inject(action) {
      pressed.add(action);
    },
  };
}

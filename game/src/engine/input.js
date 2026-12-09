// Keyboard and mouse, turned into the handful of actions the game understands.

/** The actions an edge can carry. */
export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MACHINE = 4;
export const ACTION_MODS = 8;
export const ACTION_QUIT = 16;
export const ACTION_CONFIRM = 32;
export const ACTION_NUDGE = 256;
export const ACTION_SLOT_1 = 512;
export const ACTION_SLOT_2 = 1024;
export const ACTION_SLOT_3 = 2048;
/** The flipper keys, as an edge: the hall's footer promises they choose a machine, too. */
export const ACTION_PREV = 4096;
export const ACTION_NEXT = 8192;

const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft', 'ShiftLeft']);
const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight', 'ShiftRight']);
const LAUNCH_KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);

/** Attach the listeners; returns the held state and a way to take the pending actions. */
export function createInput(canvas) {
  const held = { left: false, right: false, launch: false };
  let actions = 0;
  let pointer = { x: -1, y: -1 };
  let clicked = false;
  /** The plunger's charge, 0..1, filled while the launch key is held. */
  let charge = 0;
  let chargeActive = false;
  /** Set when the launch key comes up after a pull, so the loop knows to fire. */
  let released = false;

  function press(code) {
    if (LEFT_KEYS.has(code)) {
      held.left = true;
      // The same key is the hall's "previous machine": the flipper key sets both the held state the
      // machine reads and the one-shot edge a menu screen reads, and each screen uses its own.
      actions |= ACTION_PREV;
      return true;
    }
    if (RIGHT_KEYS.has(code)) {
      held.right = true;
      actions |= ACTION_NEXT;
      return true;
    }
    if (LAUNCH_KEYS.has(code)) {
      held.launch = true;
      // The same key starts a game on a menu screen and pulls the plunger in one.
      actions |= ACTION_START;
      return true;
    }
    return false;
  }

  function release(code) {
    if (LEFT_KEYS.has(code)) held.left = false;
    else if (RIGHT_KEYS.has(code)) held.right = false;
    else if (LAUNCH_KEYS.has(code)) held.launch = false;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Tab' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    if (press(event.code)) return;
    switch (event.code) {
      case 'Tab':
        actions |= ACTION_MACHINE;
        break;
      case 'KeyM':
        actions |= ACTION_MODS;
        break;
      case 'Escape':
        actions |= ACTION_PAUSE;
        break;
      case 'KeyQ':
        actions |= ACTION_QUIT;
        break;
      case 'KeyN':
        actions |= ACTION_NUDGE;
        break;
      case 'KeyE':
        actions |= ACTION_CONFIRM;
        break;
      case 'Digit1':
        actions |= ACTION_SLOT_1;
        break;
      case 'Digit2':
        actions |= ACTION_SLOT_2;
        break;
      case 'Digit3':
        actions |= ACTION_SLOT_3;
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (event) => release(event.code));
  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.launch = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
    clicked = true;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer = { x: -1, y: -1 };
  });

  return {
    /** The flipper buttons, as they are this instant. */
    get held() {
      return { left: held.left, right: held.right };
    },
    get launch() {
      return held.launch;
    },
    /** Take (and clear) the actions pressed since the last call. */
    take() {
      const value = actions;
      actions = 0;
      return value;
    },
    takeClick() {
      const value = clicked;
      clicked = false;
      return value;
    },
    get pointer() {
      return pointer;
    },
    /** The plunger charge, filled while the launch key is held. */
    updateCharge(dt) {
      if (held.launch) {
        charge = Math.min(1, charge + dt / 1.1);
        chargeActive = true;
      } else if (chargeActive) {
        // The player let the plunger go: that release is the shot, at whatever the charge reached.
        chargeActive = false;
        released = true;
      }
      return charge;
    },
    get charge() {
      return charge;
    },
    /** Take (and clear) the fact that the plunger was released since the last call. */
    takeRelease() {
      const value = released;
      released = false;
      return value;
    },
    resetCharge() {
      charge = 0;
      chargeActive = false;
      released = false;
    },
  };
}

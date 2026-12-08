// Keyboard + mouse, read once a frame. Movement is WASD or arrows; Shift
// sprints; Space shoots (hold to charge, release to strike); X passes to the
// best team-mate in the direction faced; a mouse click passes toward the
// clicked spot (or runs there when the ball is far away); right-click shoots
// toward the cursor. Enter confirms, P pauses, M mutes, R restarts.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const KEYMAP = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
};

export function createInput(canvas) {
  let actions = 0;
  const held = new Set();
  const pressed = new Set();
  let click = null; // {x, y, button, logical coords}
  let mouse = { x: 0, y: 0 };

  function logical(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  function onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      pressed.add(e.code);
      if (KEYMAP[e.code]) actions |= KEYMAP[e.code];
    }
    held.add(e.code);
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onMouseDown(e) {
    e.preventDefault();
    const p = logical(e);
    click = { x: p.x, y: p.y, button: e.button };
    mouse = p;
  }

  function onMouseMove(e) {
    mouse = logical(e);
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    takeShootKey() {
      // Space is both confirm and shoot: on the title screen it confirms,
      // during play the held state charges a shot. Report a fresh press.
      if (pressed.has('Space')) {
        pressed.delete('Space');
        return true;
      }
      return false;
    },
    takePassKey() {
      if (pressed.has('KeyX')) {
        pressed.delete('KeyX');
        return true;
      }
      return false;
    },
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const s = Math.SQRT1_2;
        x *= s;
        y *= s;
      }
      return { x, y };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    shootHeld() {
      return held.has('Space');
    },
    mouse() {
      return mouse;
    },
    endFrame() {
      // A key press is consumed when its action reads it (takePassKey,
      // takeShootKey), never cleared here: clearing every frame would lose
      // a press that lands between the action's check and this call.
    },
    clearPresses() {
      pressed.clear();
    },
  };
}

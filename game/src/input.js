// Keyboard input for two players sharing one keyboard, plus the menu keys.
// P1: A/D move, W jump, S block, F jab, G heavy, H special.
// P2: arrows move/jump/block, comma jab, period heavy, slash special
// (Numpad 1/2/3 work as P2's three attacks too).
// Enter confirms, P pauses, M mutes, R restarts the match.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', heavy: 'Period', special: 'Slash',
};
const P2_ALT = { jab: 'Numpad1', heavy: 'Numpad2', special: 'Numpad3' };

const MENU_KEYS = { Enter: ACTION_CONFIRM, KeyP: ACTION_PAUSE, KeyM: ACTION_MUTE, KeyR: ACTION_RESTART };

export function createInput(target) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (MENU_KEYS[event.code] !== undefined) actions |= MENU_KEYS[event.code];
    // Arrow keys and space scroll the page; the game owns them while it has focus.
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onBlur() {
    held.clear();
  }
  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);

  function pad(keys, alt) {
    const left = held.has(keys.left);
    const right = held.has(keys.right);
    return {
      move: (right ? 1 : 0) - (left ? 1 : 0),
      jump: pressed.has(keys.jump),
      block: held.has(keys.block),
      jab: pressed.has(keys.jab) || (alt !== undefined && pressed.has(alt.jab)),
      heavy: pressed.has(keys.heavy) || (alt !== undefined && pressed.has(alt.heavy)),
      special: pressed.has(keys.special) || (alt !== undefined && pressed.has(alt.special)),
    };
  }

  return {
    /** Both players' pads for this frame; call once per frame, then it clears the edges. */
    pads() {
      const pads = [pad(P1_KEYS), pad(P2_KEYS, P2_ALT)];
      pressed.clear();
      return pads;
    },
    /** Menu actions pressed since the last read (confirm, pause, mute, restart). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True while a key is held (used by the title screen's "any key" prompt). */
    get anyHeld() {
      return held.size > 0;
    },
  };
}

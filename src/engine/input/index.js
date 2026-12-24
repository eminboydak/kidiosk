// Input hub: merges keyboard, pointer and gamepad into ONE stream of
// intentions the game understands:
//
//   action(position)   — "tap here" (pointer gives exact spot; keyboard/gamepad
//                        give the soft cursor position)
//   move               — normalized [-1,1] vector, keyboard + gamepad
//   activity           — any input at all (for idle/attract logic)
//
// The game never asks WHICH device produced an input. Auto-detection:
// whichever source fires, it works — no modes to switch by hand.

import { KeyboardSource } from "./keyboard.js";
import { PointerSource } from "./pointer.js";
import { GamepadSource } from "./gamepad.js";

const CURSOR_SPEED = 700; // px/s for keyboard/gamepad-driven cursor

export class InputHub {
  constructor(target) {
    this.keyboard = new KeyboardSource(target);
    this.pointer = new PointerSource(target);
    this.gamepad = new GamepadSource();

    // Soft cursor: shared by keyboard & gamepad; pointer moves it too.
    this.cursor = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.lastSource = "pointer"; // which device touched last (affects cursor visibility)

    this._actionHandlers = [];
    this._activityHandlers = [];
    this._keyHandlers = [];

    const fireAction = (pos, source) => {
      const at = pos ?? { x: this.cursor.x, y: this.cursor.y };
      for (const fn of this._actionHandlers) fn(at, source);
    };
    const fireActivity = () => {
      for (const fn of this._activityHandlers) fn();
    };

    this.keyboard.onAction((pos) => fireAction(pos, "keyboard"));
    this.keyboard.onActivity(() => {
      this.lastSource = "keyboard";
      fireActivity();
    });
    this.keyboard.onMusicToggle(() => {
      this._musicToggle?.();
    });
    this.keyboard.onKey((code) => {
      for (const fn of this._keyHandlers) fn(code);
    });

    // Pointer moves the shared cursor too — one cursor for every device.
    this.pointer.onMove((pos) => {
      this.cursor = { ...pos };
    });
    this.pointer.onAction((pos) => {
      this.cursor = { ...pos };
      this.lastSource = "pointer";
      fireAction(pos, "pointer");
    });
    this.pointer.onActivity(() => {
      this.lastSource = "pointer";
      fireActivity();
    });

    this.gamepad.onAction((pos) => fireAction(pos, "gamepad"));
    this.gamepad.onActivity(() => {
      this.lastSource = "gamepad";
      fireActivity();
    });
  }

  /** Per-frame update: poll devices, integrate cursor movement. */
  update(dt) {
    this.gamepad.poll();

    // Soft-cursor movement = keyboard ∪ gamepad (whichever is active).
    let mx = this.keyboard.move[0] + this.gamepad.move[0];
    let my = this.keyboard.move[1] + this.gamepad.move[1];
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len; // normalize diagonal
      my /= len;
      this.cursor.x = clamp(this.cursor.x + mx * CURSOR_SPEED * dt, 0, window.innerWidth);
      this.cursor.y = clamp(this.cursor.y + my * CURSOR_SPEED * dt, 0, window.innerHeight);
      if (this.lastSource === "pointer") this.lastSource = "keyboard";
    }
  }

  /** The soft cursor is always drawn — it IS the pointer, for every device. */
  get softCursorVisible() {
    return true;
  }

  onAction(fn) {
    this._actionHandlers.push(fn);
  }

  onActivity(fn) {
    this._activityHandlers.push(fn);
  }

  onMusicToggle(fn) {
    this._musicToggle = fn;
  }

  /** Every physical keydown, by KeyboardEvent code (for visual echo). */
  onKey(fn) {
    this._keyHandlers.push(fn);
  }
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

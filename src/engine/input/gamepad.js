// Gamepad source: Xbox-style controllers via the browser Gamepad API.
// Auto-detected — plug it in mid-game and it just starts working.
//
// Mapping (standard mapping):
//   left stick / d-pad  → move the soft cursor
//   A (0)               → primary action (tap equivalent)
//   B (1)               → secondary action
//   guide/home button    → ignored on purpose (never reaches the OS)

const DEADZONE = 0.25;

export class GamepadSource {
  constructor() {
    this.connected = false;
    this.name = "";
    this.move = [0, 0];
    this._index = null;
    this._prevA = false;
    this._onAction = null;
    this._onSecondary = null;
    this._onActivity = null;

    window.addEventListener("gamepadconnected", (e) => {
      this._index = e.gamepad.index;
      this.connected = true;
      this.name = e.gamepad.id;
      this._onActivity?.();
    });

    window.addEventListener("gamepaddisconnected", (e) => {
      if (e.gamepad.index === this._index) {
        this._index = null;
        this.connected = false;
        this.move = [0, 0];
      }
    });
  }

  // Called once per frame by the input hub.
  poll() {
    if (!this.connected || this._index === null) return;
    const pads = navigator.getGamepads?.() ?? [];
    const pad = pads[this._index];
    if (!pad) return;

    const ax = Math.abs(pad.axes[0] ?? 0) > DEADZONE ? pad.axes[0] : 0;
    const ay = Math.abs(pad.axes[1] ?? 0) > DEADZONE ? pad.axes[1] : 0;

    // D-pad as digital fallback (buttons 12-15 on standard mapping).
    const dpadX = (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
    const dpadY = (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);

    this.move = [ax + dpadX, ay + dpadY];

    const a = !!pad.buttons[0]?.pressed;
    if (a && !this._prevA) {
      this._onAction?.();
      this._onActivity?.();
    }
    this._prevA = a;

    const b = !!pad.buttons[1]?.pressed;
    if (b && !this._prevB) this._onSecondary?.();
    this._prevB = b;
  }

  onAction(fn) {
    this._onAction = fn;
  }

  onSecondary(fn) {
    this._onSecondary = fn;
  }

  onActivity(fn) {
    this._onActivity = fn;
  }
}

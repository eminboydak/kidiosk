// Keyboard source: arrows/WASD move the soft cursor; EVERY other key pops.
// A toddler mashes letters, numbers, arrows — all of it must answer with a
// pop. Only modifier chords and M (music toggle) are excluded.
// In kiosk mode the only "system" keys that ever matter live in the parent
// layer, never here — a toddler mashing keys must never leave the game.

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};

export class KeyboardSource {
  constructor(target) {
    this.move = [0, 0];
    this._held = new Set();

    target.addEventListener("keydown", (e) => {
      // Kiosk hardening: swallow browser-level shortcuts inside the game.
      if (e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
        return;
      }
      // Never let any key leave the page (F5, Tab, Escape, Backspace...).
      e.preventDefault();

      // Echo the physical key so the on-screen keyboard can light it up.
      this._onKey?.(e.code);

      if (e.code === "KeyM") {
        // Parent affordance: M mutes/unmusics. Harmless if the child finds it.
        if (!e.repeat) this._onMusicToggle?.();
        this._onActivity?.();
        return;
      }

      if (e.code in MOVE_KEYS) {
        this._held.add(e.code);
        this._recalc();
      }

      // Every key — arrows included — pops something. Repeats allowed on
      // purpose: holding a key should feel alive.
      this._onAction?.();
      // Any key at all counts as "activity" for the idle/attract layer.
      this._onActivity?.();
    });

    target.addEventListener("keyup", (e) => {
      if (this._held.delete(e.code)) this._recalc();
    });

    // Losing focus must not leave keys stuck down.
    window.addEventListener("blur", () => {
      this._held.clear();
      this._recalc();
    });
  }

  _recalc() {
    const m = [0, 0];
    for (const code of this._held) {
      const [x, y] = MOVE_KEYS[code];
      m[0] += x;
      m[1] += y;
    }
    this.move = m;
  }

  onAction(fn) {
    this._onAction = fn;
  }

  onActivity(fn) {
    this._onActivity = fn;
  }

  onMusicToggle(fn) {
    this._onMusicToggle = fn;
  }

  /** Fired for every physical keydown, with the KeyboardEvent code. */
  onKey(fn) {
    this._onKey = fn;
  }
}

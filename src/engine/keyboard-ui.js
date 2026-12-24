// On-screen keyboard: a toddler-facing keyboard along the bottom of the screen.
//
// Touching a key pops a bubble (same path as a physical key) and lights the key
// up in a random color. Physical keydowns are echoed here too, so a laptop
// keyboard pressed beside the tablet lights up the matching key on screen.

const ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
];
const FLASH_COLORS = ["#ff6b6b", "#ffd93d", "#6bcf7f", "#4d96ff", "#c77dff", "#ff9f43", "#4ecdc4"];
const FLASH_MS = 140;

export class OnScreenKeyboard {
  constructor(root, { onPress } = {}) {
    this.root = root;
    this.onPress = onPress;
    this.keys = new Map(); // KeyboardEvent code → element
    this._timers = new Map();
    this._build();
  }

  _build() {
    this.root.textContent = "";
    for (const row of ROWS) {
      const rowEl = document.createElement("div");
      rowEl.className = "kb-row";
      for (const ch of row) rowEl.appendChild(this._key(`Key${ch.toUpperCase()}`, ch));
      this.root.appendChild(rowEl);
    }
    const rowEl = document.createElement("div");
    rowEl.className = "kb-row";
    rowEl.appendChild(this._key("Space", "space"));
    this.root.appendChild(rowEl);
  }

  _key(code, label) {
    const el = document.createElement("div");
    el.className = "kb-key" + (code === "Space" ? " kb-space" : "");
    el.textContent = label;
    el.dataset.code = code;
    // stopPropagation keeps the pointer hub from treating this as a canvas tap.
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.flash(code);
      this.onPress?.(code);
    });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    this.keys.set(code, el);
    return el;
  }

  /** Light a key up for a moment (touch press or physical-key echo). */
  flash(code) {
    const el = this.keys.get(code);
    if (!el) return;
    clearTimeout(this._timers.get(code));
    el.style.setProperty("--flash", FLASH_COLORS[(Math.random() * FLASH_COLORS.length) | 0]);
    el.classList.remove("kb-active");
    void el.offsetWidth; // restart the transition from the base state
    el.classList.add("kb-active");
    this._timers.set(
      code,
      setTimeout(() => el.classList.remove("kb-active"), FLASH_MS),
    );
  }
}

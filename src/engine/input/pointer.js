// Pointer source: mouse / touch / pen. Coordinates are CSS pixels in
// viewport space — the game renders 1:1 with the viewport.

export class PointerSource {
  constructor(target) {
    this.position = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.down = false;
    this._onAction = null;
    this._onActivity = null;
    this._onMove = null;

    target.addEventListener("pointermove", (e) => {
      this.position = { x: e.clientX, y: e.clientY };
      this._onMove?.(this.position);
      this._onActivity?.();
    });

    target.addEventListener("pointerdown", (e) => {
      // Capture every finger: multi-touch mash must not leak to the page.
      e.preventDefault();
      this.position = { x: e.clientX, y: e.clientY };
      this.down = true;
      this._onAction?.(this.position);
      this._onActivity?.();
    });

    target.addEventListener("pointerup", () => {
      this.down = false;
    });

    target.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  onAction(fn) {
    this._onAction = fn;
  }

  onMove(fn) {
    this._onMove = fn;
  }

  onActivity(fn) {
    this._onActivity = fn;
  }
}

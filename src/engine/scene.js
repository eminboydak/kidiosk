// Scene manager: a scene is just { enter?, update(dt), render(ctx), action?(at) }.
// Scenes are where the child-facing content lives; the engine never knows
// what a scene is about. This is the seam that lets content grow over time
// (new scenes per age) without touching the engine.

export class SceneManager {
  constructor() {
    this.scenes = new Map();
    this.current = null;
    this.currentName = null;
    this._pending = null;
  }

  register(name, scene) {
    this.scenes.set(name, scene);
  }

  /** Switch at the next frame boundary (never mid-update). */
  switch(name) {
    this._pending = name;
  }

  _applyPending() {
    if (this._pending === null) return;
    const name = this._pending;
    this._pending = null;
    if (!this.scenes.has(name) || name === this.currentName) return;
    this.current?.exit?.();
    this.current = this.scenes.get(name);
    this.currentName = name;
    this.current.enter?.();
  }

  /** Leave the current scene without entering another (e.g. back to menu). */
  clear() {
    this._pending = null;
    this.current?.exit?.();
    this.current = null;
    this.currentName = null;
  }

  update(dt) {
    this._applyPending();
    this.current?.update(dt);
  }

  render(ctx) {
    this.current?.render(ctx);
  }

  action(at, source) {
    this.current?.action?.(at, source);
  }
}

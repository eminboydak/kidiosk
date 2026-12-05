// ── First game: "Baloncuklar" (Bubbles) ─────────────────────────────────────
//
// Age target: 2+. Big floating bubbles; tap/click/A-button to pop one.
// Pop = color burst + rising pentatonic note. No score, no lose, no timer —
// pure cause & effect. This is the v0.1 content; more scenes (matching,
// shapes, letters...) plug into the same SceneManager later.

import { ParticleSystem } from "../engine/particles.js";

const COLORS = ["#ff6b6b", "#ffd93d", "#6bcf7f", "#4d96ff", "#c77dff", "#ff9f43", "#4ecdc4"];
const BG_TOP = "#0b1020";
const BG_BOTTOM = "#141b34";

export class BubbleScene {
  constructor(audio) {
    this.audio = audio;
    this.fx = new ParticleSystem();
    this.bubbles = [];
    this.time = 0;
    this._spawnCooldown = 0;
  }

  enter() {
    this.bubbles = [];
    const count = targetCount();
    for (let i = 0; i < count; i++) this.bubbles.push(this._spawn(true));
  }

  _spawn(initial = false) {
    const r = rand(55, 110); // big targets for tiny hands
    return {
      x: rand(r, window.innerWidth - r),
      y: initial ? rand(r, window.innerHeight - r) : window.innerHeight + r,
      r,
      vy: -rand(18, 45), // drift upward
      wobblePhase: rand(0, Math.PI * 2),
      wobbleSpeed: rand(0.6, 1.4),
      color: COLORS[(Math.random() * COLORS.length) | 0],
      colorIndex: (Math.random() * COLORS.length) | 0,
      born: this.time,
    };
  }

  update(dt) {
    this.time += dt;
    this.fx.update(dt);

    for (const b of this.bubbles) {
      b.y += b.vy * dt;
      b.x += Math.sin(this.time * b.wobbleSpeed + b.wobblePhase) * 30 * dt;
    }

    // Recycle bubbles that left the top.
    this.bubbles = this.bubbles.filter((b) => b.y + b.r > -50);
    this._spawnCooldown -= dt;
    if (this.bubbles.length < targetCount() && this._spawnCooldown <= 0) {
      this.bubbles.push(this._spawn());
      this._spawnCooldown = 0.1; // fast enough that mashing never empties the screen
    }
    // Empty screen (mash faster than the respawn) → refill instantly, so
    // the next keypress always has something to pop.
    if (this.bubbles.length === 0) {
      this.bubbles.push(this._spawn(true));
    }
  }

  action(at, source = "pointer") {
    // Pop the topmost bubble containing the point (last drawn wins).
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (Math.hypot(at.x - b.x, at.y - b.y) <= b.r * 1.05) {
        this._pop(i, b);
        return;
      }
    }
    // Keyboard/gamepad assist: the soft cursor is less precise than a finger,
    // so ALWAYS pop the nearest bubble — mashing a key must never feel dead.
    if (source === "keyboard" || source === "gamepad") {
      let best = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        const d = Math.hypot(at.x - b.x, at.y - b.y) - b.r;
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      if (best >= 0) {
        this._pop(best, this.bubbles[best]);
        return;
      }
    }
    // Missed everything: tiny sparkle at the point so taps still feel answered.
    this.fx.burst(at.x, at.y, "#ffffff", 5);
  }

  _pop(index, b) {
    this.bubbles.splice(index, 1);
    this.fx.burst(b.x, b.y, b.color, 18);
    this.audio.pop(b.colorIndex);
    // Guarantee: popping the last bubble respawns synchronously, so two
    // actions in the same frame both find something to pop.
    if (this.bubbles.length === 0) this.bubbles.push(this._spawn(true));
  }

  render(ctx) {
    const w = window.innerWidth;
    const h = window.innerHeight;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, BG_TOP);
    bg.addColorStop(1, BG_BOTTOM);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (const b of this.bubbles) {
      // Soft glow
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 24;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Highlight — gives it a "bubble" read
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.ellipse(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, b.r * 0.13, -0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    this.fx.render(ctx);
  }
}

function targetCount() {
  // Density scales with screen area so phones and the ThinkPad both feel right.
  const area = window.innerWidth * window.innerHeight;
  return Math.max(5, Math.min(12, Math.round(area / 140000)));
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

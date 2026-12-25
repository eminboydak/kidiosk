// ── First game: "Baloncuklar" (Bubbles) ─────────────────────────────────────
//
// Age target: 2+. Big floating bubbles; tap/click/A-button to pop one.
// Pop = color burst + rising pentatonic note. No score, no lose, no timer —
// pure cause & effect. This is the v0.1 content; more scenes (matching,
// shapes, letters...) plug into the same SceneManager later.

import { ParticleSystem } from "../engine/particles.js";

const COLORS = ["#ff6b6b", "#ffd93d", "#6bcf7f", "#4d96ff", "#c77dff", "#ff9f43", "#4ecdc4"];
// Every popped bubble can surprise with a friend or a vehicle. Every animal
// here has a real CC0 sound; vehicles get engine/horn. Emoji: no assets to
// ship, and the iPad renders them beautifully.
const ANIMALS = [
  { emoji: "🐶", sound: "dog" },
  { emoji: "🐱", sound: "cat" },
  { emoji: "🐮", sound: "cow" },
  { emoji: "🐷", sound: "pig" },
  { emoji: "🐑", sound: "sheep" },
  { emoji: "🐐", sound: "goat" },
  { emoji: "🐸", sound: "frog" },
  { emoji: "🦆", sound: "duck" },
  { emoji: "🐔", sound: "rooster" },
  { emoji: "🐴", sound: "horse" },
  { emoji: "🐘", sound: "elephant" },
];
const VEHICLES = ["🚗", "🚙", "🚕", "🚓", "🚌", "🚑", "🚜", "🏎️"].map((emoji) => ({ emoji, car: true }));
const SURPRISES = [...ANIMALS, ...VEHICLES];
const SURPRISE_CHANCE = 0.18; // ~1 in 5 pops
const SURPRISE_LIFE = 1.8; // seconds on screen
const HONK_CHANCE = 0.1; // an occasional horn on any pop
const BG_TOP = "#0b1020";
const BG_BOTTOM = "#141b34";

export class BubbleScene {
  constructor(audio) {
    this.audio = audio;
    this.fx = new ParticleSystem();
    this.bubbles = [];
    this.surprises = [];
    this.time = 0;
    this._spawnCooldown = 0;
    this._bg = null; // cached background gradient
    this._bgKey = "";
    this.layer = document.getElementById("fx"); // emoji surprises (DOM layer)
    this.car = null; // ambient car cruising above the keyboard
  }

  enter() {
    this.bubbles = [];
    for (const s of this.surprises) s.el.remove();
    this.surprises = [];
    this._spawnCar();
    const count = targetCount();
    for (let i = 0; i < count; i++) this.bubbles.push(this._spawn(true));
  }

  exit() {
    for (const s of this.surprises) s.el.remove();
    this.surprises = [];
    this.car?.el.remove();
    this.car = null;
    this.fx.particles.length = 0;
  }

  _spawnCar() {
    if (this.car) this.car.el.remove();
    const size = Math.round(
      Math.min(160, Math.max(70, Math.min(window.innerWidth, window.innerHeight) * 0.16)),
    );
    const el = document.createElement("div");
    el.className = "emoji ambient-car";
    el.textContent = "🚗";
    el.style.fontSize = `${size}px`;
    this.layer.appendChild(el);
    this.car = {
      el,
      size,
      x: rand(size, window.innerWidth - size),
      y: window.innerHeight - bottomInset(),
      dir: Math.random() < 0.5 ? -1 : 1,
      speed: rand(90, 150),
    };
  }

  _spawn(initial = false) {
    const r = rand(55, 110); // big targets for tiny hands
    // Keep bubbles in the visible area above the on-screen keyboard.
    const floor = Math.max(r * 2 + 10, window.innerHeight - bottomInset());
    return {
      x: rand(r, window.innerWidth - r),
      y: initial ? rand(r, floor - r) : floor + r,
      r,
      vy: -rand(70, 130), // drift upward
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

    // Ambient car: drives above the keyboard, turns around at the edges.
    if (this.car) {
      const c = this.car;
      c.x += c.dir * c.speed * dt;
      const margin = c.size * 0.55;
      if (c.x < margin) {
        c.x = margin;
        c.dir = 1;
        if (Math.random() < 0.4) this.audio.honk();
      } else if (c.x > window.innerWidth - margin) {
        c.x = window.innerWidth - margin;
        c.dir = -1;
        if (Math.random() < 0.4) this.audio.honk();
      }
      c.y = window.innerHeight - bottomInset() - 8;
    }

    // Surprises move and fade after their moment: animals float up, cars drive.
    let kept = 0;
    for (const s of this.surprises) {
      if (this.time - s.born >= SURPRISE_LIFE) {
        s.el.remove();
        continue;
      }
      s.y -= s.rise * dt;
      s.x += s.drift * dt;
      this.surprises[kept++] = s;
    }
    this.surprises.length = kept;

    // Recycle bubbles that left the top (in place: no per-frame array garbage).
    kept = 0;
    for (const b of this.bubbles) if (b.y + b.r > -50) this.bubbles[kept++] = b;
    this.bubbles.length = kept;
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
    if (Math.random() < HONK_CHANCE) this.audio.honk();
    // Surprise: sometimes the bubble was hiding a friend or a vehicle.
    if (Math.random() < SURPRISE_CHANCE) {
      const pick = SURPRISES[(Math.random() * SURPRISES.length) | 0];
      const isCar = !!pick.car;
      const el = document.createElement("div");
      el.className = "emoji";
      el.textContent = pick.emoji;
      el.style.fontSize = `${Math.min(b.r * 1.7, 180)}px`;
      this.layer.appendChild(el);
      this.surprises.push({
        emoji: pick.emoji,
        el,
        x: b.x,
        y: b.y,
        rise: isCar ? 0 : 40, // animals float up, cars drive across
        drift: isCar ? rand(140, 220) * (Math.random() < 0.5 ? -1 : 1) : rand(-25, 25),
        born: this.time,
      });
      if (isCar) this.audio.engine();
      else this.audio.animal(pick.sound);
      if (this.surprises.length > 6) {
        this.surprises.shift().el.remove(); // mash-proof cap
      }
    }
    // Guarantee: popping the last bubble respawns synchronously, so two
    // actions in the same frame both find something to pop.
    if (this.bubbles.length === 0) this.bubbles.push(this._spawn(true));
  }

  render(ctx) {
    const w = window.innerWidth;
    const h = window.innerHeight;

    // The gradient only changes with the viewport: build it once.
    const key = `${w}x${h}`;
    if (!this._bg || key !== this._bgKey) {
      this._bg = ctx.createLinearGradient(0, 0, 0, h);
      this._bg.addColorStop(0, BG_TOP);
      this._bg.addColorStop(1, BG_BOTTOM);
      this._bgKey = key;
    }
    ctx.fillStyle = this._bg;
    ctx.fillRect(0, 0, w, h);

    for (const b of this.bubbles) {
      // One baked sprite per color, scaled to the bubble: a single drawImage
      // instead of gradient + glow + rim + highlights every frame.
      const sprite = bubbleSprite(b.color);
      const size = (b.r / SPRITE_R) * sprite.width;
      ctx.drawImage(sprite, b.x - size / 2, b.y - size / 2, size, size);
    }

    // Ambient car: sits on the keyboard's top edge, flips to face its heading.
    if (this.car) {
      const c = this.car;
      const bump = Math.sin(this.time * 7) * 2; // tiny drive bump
      const flip = c.dir === 1 ? -1 : 1; // 🚗 faces left natively
      c.el.style.transform = `translate3d(${c.x}px, ${c.y + bump}px, 0) translate(-50%, -92%) scaleX(${flip})`;
    }

    // Surprises: pop in, wobble, fade. DOM transforms, not canvas text.
    for (const s of this.surprises) {
      const t = (this.time - s.born) / SURPRISE_LIFE; // 0 → 1
      const scale = t < 0.2 ? 0.3 + 4.5 * t : 1.2 - 0.2 * ((t - 0.2) / 0.8);
      const alpha = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
      const rot = Math.sin((this.time - s.born) * 3) * 0.08;
      s.el.style.opacity = Math.max(alpha, 0);
      s.el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) translate(-50%, -50%) rotate(${rot}rad) scale(${scale})`;
    }

    this.fx.render(ctx);
  }
}

function targetCount() {
  // Density scales with screen area so phones and the ThinkPad both feel right.
  const area = window.innerWidth * Math.max(1, window.innerHeight - bottomInset());
  return Math.max(5, Math.min(12, Math.round(area / 140000)));
}

function bottomInset() {
  const kb = document.getElementById("keyboard");
  return kb ? kb.offsetHeight : 0;
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// ── Bubble sprites ─────────────────────────────────────────────────────
// A bubble's look depends only on its color, so each color is baked once into
// an offscreen canvas and then drawn scaled. All the expensive work (radial
// gradients, shadow glow, highlights) happens 7 times per session, not per
// bubble per frame.

const SPRITE_R = 128; // base radius baked into the sprite
const spriteCache = new Map();

function bubbleSprite(color) {
  let sprite = spriteCache.get(color);
  if (sprite) return sprite;

  const pad = 32; // room for the glow
  const size = (SPRITE_R + pad) * 2;
  sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const g = sprite.getContext("2d");
  const c = size / 2;

  // Soap-film body: transparent middle, colored skin toward the edge.
  const film = g.createRadialGradient(c, c, SPRITE_R * 0.35, c, c, SPRITE_R);
  film.addColorStop(0, rgba(color, 0.04));
  film.addColorStop(0.7, rgba(color, 0.12));
  film.addColorStop(0.92, rgba(color, 0.35));
  film.addColorStop(1, rgba(color, 0.75));

  g.save();
  g.shadowColor = color;
  g.shadowBlur = 26;
  g.fillStyle = film;
  g.beginPath();
  g.arc(c, c, SPRITE_R, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Bright rim.
  g.strokeStyle = rgba(color, 0.85);
  g.lineWidth = Math.max(1.5, SPRITE_R * 0.03);
  g.beginPath();
  g.arc(c, c, SPRITE_R - g.lineWidth / 2, 0, Math.PI * 2);
  g.stroke();

  // Big soft highlight, upper left.
  const hl = g.createRadialGradient(
    c - SPRITE_R * 0.35,
    c - SPRITE_R * 0.4,
    0,
    c - SPRITE_R * 0.35,
    c - SPRITE_R * 0.4,
    SPRITE_R * 0.45,
  );
  hl.addColorStop(0, "rgba(255,255,255,0.5)");
  hl.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = hl;
  g.beginPath();
  g.ellipse(c - SPRITE_R * 0.35, c - SPRITE_R * 0.4, SPRITE_R * 0.45, SPRITE_R * 0.3, -0.6, 0, Math.PI * 2);
  g.fill();

  // Small counter-highlight, lower right.
  g.fillStyle = "rgba(255,255,255,0.4)";
  g.beginPath();
  g.arc(c + SPRITE_R * 0.35, c + SPRITE_R * 0.4, SPRITE_R * 0.09, 0, Math.PI * 2);
  g.fill();

  spriteCache.set(color, sprite);
  return sprite;
}

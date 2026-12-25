// Stars: a twinkling night sky. Tap anywhere → a burst of color and a
// pentatonic ping; the sky keeps twinkling on its own.

import { drawBackground } from "../engine/bg.js";
import { ParticleSystem } from "../engine/particles.js";

const COLORS = ["#ffd93d", "#ff6b6b", "#6bcf7f", "#4d96ff", "#c77dff", "#4ecdc4", "#ffffff"];
const PING = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export class StarsScene {
  constructor(audio) {
    this.audio = audio;
    this.fx = new ParticleSystem();
    this.stars = [];
    this.time = 0;
    this._sig = "";
  }

  enter() {
    this.time = 0;
    this.fx.particles.length = 0;
    this._sig = "";
    this._build();
  }

  exit() {
    this.fx.particles.length = 0;
  }

  _build() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this._sig = `${w}x${h}`;
    this.stars = Array.from({ length: 110 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 2.2,
    }));
  }

  action(at) {
    const color = COLORS[(Math.random() * COLORS.length) | 0];
    this.fx.burst(at.x, at.y, color, 16);
    this.audio.tone(PING[(Math.random() * PING.length) | 0], { duration: 0.6, volume: 0.22 });
  }

  update(dt) {
    this.time += dt;
    this.fx.update(dt);
  }

  render(ctx) {
    if (this._sig !== `${window.innerWidth}x${window.innerHeight}`) this._build();
    drawBackground(ctx);
    ctx.fillStyle = "#dfe9ff";
    for (const s of this.stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * s.speed + s.phase));
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.fx.render(ctx);
  }
}

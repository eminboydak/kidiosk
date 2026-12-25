// Cars: a moving road; tap anywhere and a car appears there and drives off
// to the right with engine + sometimes a honk. Cars are DOM emoji (iOS color).

import { drawBackground } from "../engine/bg.js";

const CAR_EMOJIS = ["🚗", "🚙", "🚕", "🚓", "🚌", "🚑", "🚜", "🏎️"];
const MAX_CARS = 8;
const ROAD_H = 140;

export class CarsScene {
  constructor(audio) {
    this.audio = audio;
    this.root = null;
    this.cars = [];
    this.time = 0;
  }

  enter() {
    this.root = document.createElement("div");
    this.root.className = "game-ui";
    document.getElementById("ui").appendChild(this.root);
    this.cars = [];
    this.time = 0;
    // A few cars already driving, so the screen is never empty.
    for (let i = 0; i < 3; i++) this._spawn(Math.random() * window.innerWidth, true);
  }

  exit() {
    this.root?.remove();
    this.root = null;
    this.cars = [];
  }

  _roadCenter() {
    const kb = document.getElementById("keyboard");
    const inset = kb ? kb.offsetHeight : 0;
    return Math.max(ROAD_H, window.innerHeight - inset - 150);
  }

  _spawn(x, quiet = false) {
    if (this.cars.length >= MAX_CARS) return;
    const size = Math.round(
      Math.min(150, Math.max(64, Math.min(window.innerWidth, window.innerHeight) * 0.15)),
    );
    const el = document.createElement("div");
    el.className = "emoji car-surprise";
    el.textContent = CAR_EMOJIS[(Math.random() * CAR_EMOJIS.length) | 0];
    el.style.fontSize = `${size}px`;
    this.root.appendChild(el);
    const car = {
      el,
      x: Math.min(Math.max(x, 0), window.innerWidth),
      size,
      speed: 150 + Math.random() * 200,
    };
    this.cars.push(car);
    this._place(car);
    if (!quiet) {
      this.audio.engine();
      if (Math.random() < 0.35) this.audio.honk();
    }
  }

  _place(car) {
    const y = this._roadCenter() + 52;
    // translate(-50%, -100%) sits the car on the road line; scaleX flips
    // Apple's left-facing car to face its heading (right).
    car.el.style.transform = `translate3d(${car.x}px, ${y}px, 0) translate(-50%, -100%) scaleX(-1)`;
  }

  action(at) {
    this._spawn(at.x);
  }

  update(dt) {
    this.time += dt;
    const w = window.innerWidth;
    let kept = 0;
    for (const c of this.cars) {
      c.x += c.speed * dt;
      if (c.x > w + 140) {
        c.el.remove();
        continue;
      }
      this._place(c);
      this.cars[kept++] = c;
    }
    this.cars.length = kept;
    // Keep the road alive even when nobody touches.
    if (this.cars.length < 3 && Math.random() < dt * 0.8) this._spawn(-90, true);
  }

  render(ctx) {
    drawBackground(ctx);
    const w = window.innerWidth;
    const y = this._roadCenter();
    const top = y - ROAD_H / 2;

    ctx.fillStyle = "#1b2440";
    ctx.fillRect(0, top, w, ROAD_H);

    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(0, top, w, 4);
    ctx.fillRect(0, top + ROAD_H - 4, w, 4);

    // Dashes drift with the road speed.
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    const dashW = 60;
    const period = dashW * 2;
    const offset = (this.time * 240) % period;
    for (let x = -period + offset; x < w; x += period) {
      ctx.fillRect(x, y - 5, dashW, 8);
    }
  }
}

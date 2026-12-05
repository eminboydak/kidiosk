// kidiosk — entry point.
// Boot order: canvas → input hub → audio → scenes → rAF loop.

import { InputHub } from "./engine/input/index.js";
import { AudioEngine } from "./engine/audio.js";
import { SceneManager } from "./engine/scene.js";
import { BubbleScene } from "./game/bubbles.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const audio = new AudioEngine();
const input = new InputHub(canvas);
const scenes = new SceneManager();

scenes.register("bubbles", new BubbleScene(audio));

// One action stream → audio unlock + scene.
// Unlock must ride the first gesture (browser autoplay policy).
input.onAction((at) => {
  audio.unlock();
  scenes.action(at);
});

// Boot straight into the first scene.
scenes.switch("bubbles");

// Main loop.
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05); // clamp big pauses
  last = now;

  input.update(dt);
  scenes.update(dt);

  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  scenes.render(ctx);

  // Soft cursor for keyboard/gamepad mode.
  if (input.softCursorVisible) {
    const { x, y } = input.cursor;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Kiosk hardening at the web layer: block drag-out and zoom gestures.
document.addEventListener("dragstart", (e) => e.preventDefault());
document.addEventListener("gesturestart", (e) => e.preventDefault());

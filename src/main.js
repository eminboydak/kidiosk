// kidiosk — entry point.
// Boot order: canvas → input hub → audio → scenes → rAF loop.

import { InputHub } from "./engine/input/index.js";
import { AudioEngine } from "./engine/audio.js";
import { SceneManager } from "./engine/scene.js";
import { BubbleScene } from "./game/bubbles.js";
import { OnScreenKeyboard } from "./engine/keyboard-ui.js";
import "./engine/pwa.js";
import "./engine/reload.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

function resize() {
  // Cap at 2x: beyond that the extra pixels cost fill rate but are invisible
  // on a toddler-held tablet.
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const audio = new AudioEngine();
// Listeners live on window: key events land on the focused element (body)
// and would never reach a canvas-targeted listener.
const input = new InputHub(window);
const scenes = new SceneManager();

scenes.register("bubbles", new BubbleScene(audio));

// One action stream → audio unlock + scene.
// Unlock must ride the first gesture (browser autoplay policy).
function fireAction(at, source) {
  audio.unlock();
  if (!audio.musicOn) audio.startMusic();
  scenes.action(at, source);
}
input.onAction(fireAction);

// On-screen keyboard: touching a key pops a bubble; a physical keypress lights
// up its on-screen twin (keyboard handling itself stays in the input hub).
const keyboard = new OnScreenKeyboard(document.getElementById("keyboard"), {
  onPress: () => fireAction({ ...input.cursor }, "keyboard"),
});
input.onKey((code) => keyboard.flash(code));

// Parent affordance: M toggles the background music.
input.onMusicToggle(() => {
  audio.unlock();
  audio.toggleMusic();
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

  // Soft cursor — always visible, for every device. Outer glow ring makes
  // it findable against any color a scene uses.
  if (input.softCursorVisible) {
    const { x, y } = input.cursor;
    const pulse = 1 + Math.sin(now / 200) * 0.15;
    ctx.beginPath();
    ctx.arc(x, y, 22 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Kiosk hardening at the web layer: block drag-out and zoom gestures.
document.addEventListener("dragstart", (e) => e.preventDefault());
document.addEventListener("gesturestart", (e) => e.preventDefault());

// iOS suspends audio when the app is backgrounded (common in standalone
// home-screen mode); re-arm it when the app comes back.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) audio.resume();
});

// Debug/testing handle — read-only introspection, used by the dev tests.
window.__kidiosk = { input, scenes, audio };

// Piano: six big colored pads, pentatonic so mashing always sounds nice.
// Touching a pad plays its note; A S D F G H on a real keyboard map to them.

import { drawBackground } from "../engine/bg.js";

const NOTES = [
  { freq: 261.63, color: "#ff6b6b" }, // C
  { freq: 293.66, color: "#ff9f43" }, // D
  { freq: 329.63, color: "#ffd93d" }, // E
  { freq: 392.0, color: "#6bcf7f" }, // G
  { freq: 440.0, color: "#4ecdc4" }, // A
  { freq: 523.25, color: "#4d96ff" }, // C'
];

const KEY_MAP = { KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyG: 4, KeyH: 5 };

export class PianoScene {
  constructor(audio) {
    this.audio = audio;
    this.root = null;
    this.pads = [];
  }

  enter() {
    this.root = document.createElement("div");
    this.root.className = "game-ui";
    const grid = document.createElement("div");
    grid.className = "piano-grid";
    this.pads = NOTES.map((n, i) => {
      const pad = document.createElement("div");
      pad.className = "tile piano-pad";
      pad.style.background = n.color;
      pad.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._play(i);
      });
      grid.appendChild(pad);
      return pad;
    });
    this.root.appendChild(grid);
    document.getElementById("ui").appendChild(this.root);
  }

  exit() {
    this.root?.remove();
    this.root = null;
    this.pads = [];
  }

  action() {}

  onKey(code) {
    const i = KEY_MAP[code];
    if (i !== undefined) this._play(i);
  }

  _play(i) {
    const pad = this.pads[i];
    if (!pad) return;
    pad.classList.remove("pressed");
    void pad.offsetWidth;
    pad.classList.add("pressed");
    setTimeout(() => pad.classList.remove("pressed"), 200);
    this.audio.tone(NOTES[i].freq, { duration: 0.8, volume: 0.3, type: "triangle" });
  }

  update() {}

  render(ctx) {
    drawBackground(ctx);
  }
}

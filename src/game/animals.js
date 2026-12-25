// Animals: six big cards; tap one → it bounces, a note plays, and its
// Turkish name is spoken aloud. Built for vocabulary + cause-and-effect.

import { drawBackground } from "../engine/bg.js";

const ANIMALS = [
  { emoji: "🐶", name: "Köpek", freq: 523.25 },
  { emoji: "🐱", name: "Kedi", freq: 587.33 },
  { emoji: "🐮", name: "İnek", freq: 659.25 },
  { emoji: "🐑", name: "Koyun", freq: 783.99 },
  { emoji: "🦆", name: "Ördek", freq: 880.0 },
  { emoji: "🐘", name: "Fil", freq: 987.77 },
];

export class AnimalsScene {
  constructor(audio) {
    this.audio = audio;
    this.root = null;
    this.cards = [];
  }

  enter() {
    this.root = document.createElement("div");
    this.root.className = "game-ui";
    const grid = document.createElement("div");
    grid.className = "animals-grid";
    this.cards = ANIMALS.map((a, i) => {
      const card = document.createElement("div");
      card.className = "tile animal-card";
      const face = document.createElement("div");
      face.className = "face";
      face.textContent = a.emoji;
      const name = document.createElement("div");
      name.className = "name";
      name.textContent = a.name;
      card.append(face, name);
      card.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._press(i);
      });
      grid.appendChild(card);
      return card;
    });
    this.root.appendChild(grid);
    document.getElementById("ui").appendChild(this.root);
  }

  exit() {
    this.root?.remove();
    this.root = null;
    this.cards = [];
  }

  // Taps on the empty background stay quiet; cards carry the interaction.
  action() {}

  // Any physical key makes a random animal jump — mash-friendly.
  onKey() {
    this._press((Math.random() * ANIMALS.length) | 0);
  }

  _press(i) {
    const card = this.cards[i];
    if (!card) return;
    card.classList.remove("pressed");
    void card.offsetWidth; // restart the animation
    card.classList.add("pressed");
    setTimeout(() => card.classList.remove("pressed"), 320);
    this.audio.tone(ANIMALS[i].freq, { duration: 0.35, volume: 0.2, type: "triangle" });
    this.audio.say(ANIMALS[i].name);
  }

  update() {}

  render(ctx) {
    drawBackground(ctx);
  }
}

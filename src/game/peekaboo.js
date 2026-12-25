// Peekaboo: six covered tiles; tap one and a friend pops out, then hides
// again by itself. Object permanence + surprise, the classic toddler game.

import { drawBackground } from "../engine/bg.js";

// Ten friends, each with a real CC0 animal sound.
const FRIENDS = [
  { emoji: "🐶", sound: "dog" },
  { emoji: "🐱", sound: "cat" },
  { emoji: "🐮", sound: "cow" },
  { emoji: "🐑", sound: "sheep" },
  { emoji: "🐐", sound: "goat" },
  { emoji: "🐷", sound: "pig" },
  { emoji: "🐸", sound: "frog" },
  { emoji: "🦆", sound: "duck" },
  { emoji: "🐔", sound: "rooster" },
  { emoji: "🐴", sound: "horse" },
  { emoji: "🐘", sound: "elephant" },
];
const HIDE_MS = 2300;

export class PeekabooScene {
  constructor(audio) {
    this.audio = audio;
    this.root = null;
    this.tiles = [];
    this.timers = new Map();
  }

  enter() {
    this.root = document.createElement("div");
    this.root.className = "game-ui";
    const grid = document.createElement("div");
    grid.className = "peek-grid";
    this.tiles = Array.from({ length: 6 }, (_, i) => {
      const tile = document.createElement("div");
      tile.className = "tile peek-card";
      tile.textContent = "?";
      tile.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._reveal(i);
      });
      grid.appendChild(tile);
      return tile;
    });
    this.root.appendChild(grid);
    document.getElementById("ui").appendChild(this.root);
  }

  exit() {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    this.root?.remove();
    this.root = null;
    this.tiles = [];
  }

  action() {}

  onKey() {
    this._reveal((Math.random() * this.tiles.length) | 0);
  }

  _reveal(i) {
    const tile = this.tiles[i];
    if (!tile) return;
    clearTimeout(this.timers.get(i));
    const friend = FRIENDS[(Math.random() * FRIENDS.length) | 0];
    tile.textContent = friend.emoji;
    tile.classList.add("revealed");
    this.audio.animal(friend.sound);
    this.timers.set(
      i,
      setTimeout(() => {
        tile.textContent = "?";
        tile.classList.remove("revealed");
        this.timers.delete(i);
      }, HIDE_MS),
    );
  }

  update() {}

  render(ctx) {
    drawBackground(ctx);
  }
}

// Game picker: the home screen shown at boot and whenever a game is left.
// Cards are DOM (big tap targets, real color emoji on iOS), one per scene.

export const GAMES = [
  { id: "bubbles", title: "Baloncuklar", emoji: "🫧", from: "#4d96ff", to: "#c77dff" },
  { id: "animals", title: "Hayvanlar", emoji: "🐶", from: "#ff9f43", to: "#ff6b6b" },
  { id: "piano", title: "Piyano", emoji: "🎹", from: "#6bcf7f", to: "#4ecdc4" },
  { id: "cars", title: "Arabalar", emoji: "🚗", from: "#ff6b6b", to: "#ffd93d" },
  { id: "stars", title: "Yıldızlar", emoji: "✨", from: "#4d96ff", to: "#0b3a7a" },
  { id: "peekaboo", title: "Saklambaç", emoji: "🙈", from: "#c77dff", to: "#ff9f43" },
];

export class Menu {
  constructor(root, onPick) {
    this.root = root;
    this.onPick = onPick;
    // Blank taps on the menu must not leak to the game input hub.
    root.addEventListener("pointerdown", (e) => e.stopPropagation());

    const title = document.createElement("h1");
    title.className = "menu-title";
    title.textContent = "Oyun Seç";

    const grid = document.createElement("div");
    grid.className = "menu-grid";
    for (const g of GAMES) {
      const card = document.createElement("div");
      card.className = "menu-card";
      card.dataset.game = g.id;
      card.style.setProperty("--from", g.from);
      card.style.setProperty("--to", g.to);

      const icon = document.createElement("div");
      icon.className = "icon";
      icon.textContent = g.emoji;
      const label = document.createElement("div");
      label.className = "label";
      label.textContent = g.title;
      card.append(icon, label);

      card.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onPick?.(g.id);
      });
      grid.appendChild(card);
    }
    root.append(title, grid);
  }
}

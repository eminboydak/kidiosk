// Shared dark sky gradient for canvas scenes, built once per viewport size.

const TOP = "#0b1020";
const BOTTOM = "#141b34";

let grad = null;
let key = "";

export function drawBackground(ctx) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const k = `${w}x${h}#${ctx.canvas.width}x${ctx.canvas.height}`;
  if (!grad || k !== key) {
    grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, TOP);
    grad.addColorStop(1, BOTTOM);
    key = k;
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

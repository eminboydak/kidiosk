// Live reload for the served web build.
//
// The standalone home-screen app has no address bar and no refresh button,
// so refreshing must come from inside the page:
//   1. Automatic: the server embeds a version at boot; we poll /__version and
//      reload once the files change (after a quiet moment, never mid-mash).
//   2. Manual: press and hold the top-left corner for 1.5 s.
// Both are no-ops when the page is served by something else (e.g. file://).

const bootVersion = window.__kidioskVersion;
const QUIET_MS = 3000; // don't yank the screen away while the child is playing

let lastTouch = 0;
window.addEventListener("pointerdown", () => (lastTouch = Date.now()), { passive: true });

function reloadSoon() {
  const wait = Math.max(0, QUIET_MS - (Date.now() - lastTouch));
  setTimeout(() => location.reload(), wait);
}

if (typeof bootVersion === "number") {
  const check = async () => {
    if (document.hidden) return;
    try {
      const res = await fetch("/__version", { cache: "no-store" });
      const { version } = await res.json();
      if (version !== bootVersion) reloadSoon();
    } catch {} // server gone: keep playing the loaded copy
  };
  setInterval(check, 2000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) check();
  });
}

// Parent escape hatch — deliberate hold, a toddler tap is far too short.
// Bottom-left corner: top-left belongs to the corner video.
let holdTimer = null;
window.addEventListener("pointerdown", (e) => {
  if (e.clientX > 90 || e.clientY < window.innerHeight - 90) return;
  holdTimer = setTimeout(() => location.reload(), 1500);
});
for (const ev of ["pointerup", "pointercancel"]) {
  window.addEventListener(ev, () => clearTimeout(holdTimer));
}

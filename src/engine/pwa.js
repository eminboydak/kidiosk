// PWA wiring: register the service worker where the origin supports it.
//
// Plain LAN HTTP (the iPad) is not a secure context: the game still runs and
// "Add to Home Screen" still works, it just cannot cache for offline play.

if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

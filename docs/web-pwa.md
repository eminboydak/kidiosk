# The web build (PWA)

kidiosk is one static client-side app in `src/` — zero dependencies, no build
step. Any static server hosts it; the bundled `scripts/serve.mjs` is the
default for the iPad on the LAN.

## Serving

`npm run dev` (aliases: `npm run serve`, `npm start`) starts
`scripts/serve.mjs`:

- binds `0.0.0.0` on `PORT` (default 4174), so it survives IP changes;
- prints the stable `<name>.local` Bonjour URL plus the current IPs;
- serves `src/` with `cache-control: no-store`, injecting the current file
  version into `index.html` for live reload;
- exposes `/__version` for the client poll.

## Install on the iPad

Safari → open the URL → Share → **Add to Home Screen**.
`apple-mobile-web-app-capable` makes it open standalone: fullscreen, no Safari
chrome. Set iPad Auto-Lock to Never while the toddler plays.

## Offline and the secure-context caveat

`sw.js` precaches the app shell (code, icons, sound assets) and serves
network-first with a cache fallback (network-first keeps live reload honest;
the cache is for when the server is gone). Service workers only run in a secure
context:

| Origin                               | Home-screen app | Offline cache |
| ------------------------------------ | --------------- | ------------- |
| `http://192.168.x.x:4174` (LAN)      | yes             | no            |
| `http://localhost:4174`              | yes             | yes           |
| `https://…` (e.g. `tailscale serve`) | yes             | yes           |

For the full PWA experience on the iPad, serve over HTTPS (Tailscale serve or
similar) instead of plain LAN HTTP.

## Live reload

The page polls `/__version` every 2 s; when the served files change it reloads
after a 3 s quiet moment. Manual reload: hold the top-left corner for 1.5 s.

## Performance notes

The bubble look is baked once per color into an offscreen sprite and drawn with
a single `drawImage` per bubble per frame; the background gradient is cached
per viewport; per-frame arrays are compacted in place; the device pixel ratio
is capped at 2.

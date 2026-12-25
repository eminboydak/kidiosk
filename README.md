# kidiosk

A fullscreen game for toddlers that **grows with the child** — built for a
2-year-old who wants to do what dad does.

The main target is the **PWA web game**: client-side only, installable to the
home screen (iPad, Android, desktop) and playable offline once cached. The
optional Tauri shell turns the same `src/` into a locked-down kiosk for a
dedicated machine: no desktop, no browser, no escape hatch, shutdown only over
SSH.

## Principles

- **Web-first.** The game is one static client-side app; every shell (iPad home
  screen, browser, Tauri kiosk) just hosts it. No build step for the web.
- **One app, zero exits** (kiosk shell). The game captures the whole keyboard;
  shutdown lives only in your terminal (`ssh ... 'systemctl poweroff'`).
- **Input-agnostic.** Pointer, keyboard and Xbox gamepad are merged into one
  action stream — whichever device is in the child's hands just works.
- **Engine stays still, content grows.** `src/engine/` is stable scaffolding;
  new games/ages plug in as scenes (`src/game/`). The plan: matching → shapes →
  letters as he grows, same shell forever.
- **Everything is generated, nothing is licensed.** Colors, particles and a
  pentatonic WebAudio synth — no asset pipeline, no copyrighted material. The two
  car recordings are CC0 public-domain samples (BigSoundBank), with synth fallbacks.

## Layout

```
src/
├── engine/           # stable — don't touch for content work
│   ├── input/        # keyboard + pointer + gamepad → unified actions
│   ├── audio.js      # synth sounds + CC0 car samples
│   ├── particles.js  # burst effects
│   ├── pwa.js        # service-worker registration
│   ├── reload.js     # live reload for the served build
│   └── scene.js      # scene manager (the growth seam)
├── game/             # content — new scenes land here
│   └── bubbles.js    # v0.1: tap a bubble → pop + color burst
├── assets/           # CC0 audio (engine, horn)
├── icons/            # PWA icons
├── sw.js             # offline cache (network-first)
├── manifest.webmanifest
└── main.js           # boot + game loop
scripts/serve.mjs     # zero-dep LAN server for the iPad
src-tauri/            # Tauri shell: fullscreen, borderless, always-on-top
docs/kiosk-arch.md    # Arch Linux kiosk setup (autologin, lockdown, SSH kill)
```

## Dev

```bash
npm install
npm run dev      # PWA on the LAN — prints the URLs to open
```

The server binds every interface and prints the URLs on start. The
`<name>.local` URL is stable across IP changes (Bonjour); the printed IPs are
the fallback. On the iPad: open the URL in Safari → Share → **Add to Home
Screen** → it opens fullscreen, no browser chrome. While the toddler plays,
set iPad Auto-Lock to Never.

The service worker (offline cache) needs a secure context, so over plain LAN
HTTP the iPad runs as a home-screen app without offline caching; on
`localhost`, HTTPS or inside the Tauri shell the PWA is fully installable.
Details: [docs/web-pwa.md](docs/web-pwa.md).

The Tauri kiosk shell is still there, one command away:

```bash
npm run dev:tauri   # tauri dev — windowed
```

Refreshing without closing the app: the page polls the server and reloads by
itself when the files change (after a quiet moment). To force it, press and
hold the top-left corner for 1.5 s.

## Games

The home screen is a card picker; every game has a back button to return to it.
All games follow the toddler rules: one tap, big targets, immediate sound +
animation, no timer, no score, no fail state.

- **Baloncuklar** — pop soap bubbles; surprises (animals, vehicles) and an
  ambient car that drives above the keyboard.
- **Hayvanlar** — tap an animal: it bounces, plays a note and says its name.
- **Piyano** — six pentatonic color pads (A S D F G H on a real keyboard).
- **Arabalar** — a moving road; tap anywhere to send a car driving off.
- **Yıldızlar** — twinkling night sky; tap anywhere for a burst and a ping.
- **Saklambaç** — covered tiles; tap and a friend pops out, then hides.

## Build & install the Tauri kiosk

See [docs/kiosk-arch.md](docs/kiosk-arch.md) for the full Arch setup
(greetd autologin → sway → kidiosk).

```bash
npm run build
sudo cp src-tauri/target/release/kidiosk /opt/kidiosk/kidiosk
```

## Roadmap

- [x] Kiosk shell (Tauri fullscreen, no decorations, always on top)
- [x] Unified input (pointer / keyboard / Xbox gamepad, auto-detect)
- [x] v0.1 scene: bubbles — tap to pop, color bursts, generated sound
- [x] PWA web build: installable, home-screen icons, offline cache
- [ ] HTTPS on the LAN (e.g. `tailscale serve`) so the iPad gets the full PWA
- [ ] Idle attract mode (gentle invitation when nobody's playing)
- [ ] Second scene: drag & drop matching
- [ ] Age profiles: scenes unlock as he grows
- [ ] Parent stats: what did he play today (local-only, never leaves the machine)

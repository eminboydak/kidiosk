# kidiosk

A fullscreen kiosk game for toddlers that **grows with the child** — built for a
2-year-old who wants to do what dad does, on his own locked-down machine.

The PC boots straight into a dedicated kid session: no desktop, no browser, no
escape hatch. One fullscreen app, fed only by inputs a toddler can produce
(tap, mash, gamepad). You keep the real machine behind SSH.

## Principles

- **One app, zero exits.** The game captures the whole keyboard; shutdown lives
  only in your terminal (`ssh ... 'systemctl poweroff'`).
- **Input-agnostic.** Pointer, keyboard and Xbox gamepad are merged into one
  action stream — whichever device is in the child's hands just works.
- **Engine stays still, content grows.** `src/engine/` is stable scaffolding;
  new games/ages plug in as scenes (`src/game/`). The plan: matching → shapes →
  letters as he grows, same shell forever.
- **Everything is generated, nothing is licensed.** Colors, particles and a
  pentatonic WebAudio synth — no asset pipeline, no copyrighted material.

## Layout

```
src/
├── engine/           # stable — don't touch for content work
│   ├── input/        # keyboard + pointer + gamepad → unified actions
│   ├── audio.js      # generated pentatonic sounds
│   ├── particles.js  # burst effects
│   └── scene.js      # scene manager (the growth seam)
├── game/             # content — new scenes land here
│   └── bubbles.js    # v0.1: tap a bubble → pop + color burst
└── main.js           # boot + game loop
src-tauri/            # Tauri shell: fullscreen, borderless, always-on-top
docs/kiosk-arch.md    # Arch Linux kiosk setup (autologin, lockdown, SSH kill)
```

## Dev

```bash
npm install
npm run dev      # tauri dev — windowed, use for development
```

For a pure-web preview (same code runs in the browser):

```bash
npx serve src    # or any static server pointed at src/
```

## Build & install on the kiosk machine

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
- [ ] Idle attract mode (gentle invitation when nobody's playing)
- [ ] Second scene: drag & drop matching
- [ ] Age profiles: scenes unlock as he grows
- [ ] Web publish (static build of the same `src/`)
- [ ] Parent stats: what did he play today (local-only, never leaves the machine)

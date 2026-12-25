// Audio engine: tiny WebAudio synth — no asset files, everything is generated.
// Toddler-friendly rules: sounds are short, warm, pentatonic (never dissonant),
// and rate-limited so mashing produces a pleasant rain, not noise.

const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]; // C major pentatonic-ish
const MIN_GAP_MS = 70; // throttle so rapid taps don't clip

// Real CC0 animal recordings (BigSoundBank). offset/duration pick the vocal
// part of each file, based on a silence analysis of the source.
const ANIMAL_SOUNDS = {
  dog: { url: "./assets/animals/dog.mp3", offset: 0, duration: 1.5 },
  cat: { url: "./assets/animals/cat.mp3", offset: 0, duration: 0.98 },
  cow: { url: "./assets/animals/cow.mp3", offset: 0.65, duration: 1.8 },
  sheep: { url: "./assets/animals/sheep.mp3", offset: 0, duration: 0.92 },
  goat: { url: "./assets/animals/goat.mp3", offset: 0, duration: 1.15 },
  pig: { url: "./assets/animals/pig.mp3", offset: 0, duration: 1.05 },
  duck: { url: "./assets/animals/duck.mp3", offset: 0.3, duration: 2.2 },
  frog: { url: "./assets/animals/frog.mp3", offset: 2.35, duration: 1.1 },
  rooster: { url: "./assets/animals/rooster.mp3", offset: 0, duration: 2.2 },
  horse: { url: "./assets/animals/horse.mp3", offset: 0, duration: 1.6 },
  elephant: { url: "./assets/animals/elephant.mp3", offset: 0, duration: 1.05 },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this._lastAt = 0;
    this._step = 0;
    this._musicOn = false;
    this._musicTimer = null;
    this._samples = {}; // name → decoded AudioBuffer
    this._sampleLoading = {};
  }

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state !== "running") this.ctx.resume();
    // iOS: playing one silent buffer inside the gesture fully unlocks audio;
    // without this the first real sound can be swallowed in standalone PWAs.
    if (!this._primed) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.ctx.createBuffer(1, 1, 22050);
      src.connect(this.ctx.destination);
      src.start(0);
      this._primed = true;
    }
    // Real CC0 recordings (BigSoundBank): decoded once, used with synth fallback.
    this._loadSample("engine", "./assets/engine.mp3");
    this._loadSample("horn", "./assets/horn.mp3");
    for (const [name, cfg] of Object.entries(ANIMAL_SOUNDS)) this._loadSample(name, cfg.url);
  }

  /** Decode a sample once; failures stay silent (the synth fallback covers it). */
  _loadSample(name, url) {
    if (this._samples[name] || this._sampleLoading[name]) return;
    this._sampleLoading[name] = true;
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => this.ctx.decodeAudioData(data))
      .then((buf) => (this._samples[name] = buf))
      .catch(() => {});
  }

  /** Play a slice of a decoded sample with a soft envelope. False if not loaded yet. */
  _playSample(name, { offset = 0, duration = 0.6, rate = 1, volume = 0.3, delay = 0 } = {}) {
    const buffer = this._samples[name];
    if (!buffer || !this.ready) return false;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.03);
    gain.gain.setValueAtTime(volume, t + Math.max(0.05, duration - 0.08));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(gain).connect(this.master);
    src.start(t, offset);
    src.stop(t + duration + 0.05);
    return true;
  }

  /** Real animal sound; falls back to a tone when the sample is not ready. */
  animal(name) {
    if (!this.ready) return;
    const cfg = ANIMAL_SOUNDS[name];
    if (!cfg) return;
    const now = performance.now();
    if (now - (this._lastAnimalAt ?? 0) < 150) return; // no pile-ups while mashing
    this._lastAnimalAt = now;
    if (this._playSample(name, { offset: cfg.offset, duration: cfg.duration, volume: 0.5 }))
      return;
    this.tone(393, { duration: 0.3, volume: 0.2, type: "triangle" });
  }

  /** Re-arm after backgrounding (iOS suspends the context); never creates one. */
  resume() {
    if (this.ctx && this.ctx.state !== "running") this.ctx.resume();
  }

  /** One clean tone: piano pads, star pings, etc. */
  tone(freq, { duration = 0.5, volume = 0.25, type = "sine" } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  /** Speak a word in Turkish (animal names); silently no-op when unsupported. */
  say(text) {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "tr-TR";
      u.rate = 0.9;
      u.pitch = 1.25;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  get ready() {
    return !!this.ctx && this.ctx.state === "running";
  }

  /**
   * Soft "pop" tone — rising pentatonic note, one step further each call.
   * Used by the tap game; pitch follows bubble color via `colorIndex`.
   */
  pop(colorIndex = 0) {
    if (!this.ready) return;
    const now = performance.now();
    if (now - this._lastAt < MIN_GAP_MS) return;
    this._lastAt = now;

    const freq = PENTA[(colorIndex + this._step) % PENTA.length];
    this._step = (this._step + 1) % PENTA.length;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.08); // little upward chirp
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  /** Car horn: sometimes one blast, sometimes a little düt-düt or düt-düt-düt. */
  honk() {
    if (!this.ready) return;
    const now = performance.now();
    if (now - (this._lastHonkAt ?? 0) < 600) return; // no horn pile-ups while mashing
    this._lastHonkAt = now;

    // 60% one blast, 25% two, 15% three — the horn answers in short phrases.
    const roll = Math.random();
    const blasts = roll < 0.6 ? 1 : roll < 0.85 ? 2 : 3;
    for (let i = 0; i < blasts; i++) {
      const delay = i * 0.3;
      const rate = 1.05 + (Math.random() - 0.5) * 0.12; // tiny pitch variation per blast
      const duration = blasts === 1 ? 0.9 : 0.26;
      if (this._playSample("horn", { duration, rate, volume: 0.35, delay })) continue;
      this._honkSynth(delay);
    }
  }

  /** Dual-tone synth horn (fallback when the recording is not loaded yet). */
  _honkSynth(delay = 0) {
    const t = this.ctx.currentTime + delay;
    // A real horn is two horns sounding together (a major third apart),
    // harmonic-rich and slightly nasal: saws through a lowpass, twice.
    for (const offset of [0, 0.19]) {
      for (const freq of [415.3, 523.25]) {
        const t0 = t + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = "sawtooth";
        osc.frequency.value = freq;
        filter.type = "lowpass";
        filter.frequency.value = 2400;
        filter.Q.value = 1.5;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.01);
        gain.gain.setValueAtTime(0.07, t0 + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
        osc.connect(filter).connect(gain).connect(this.master);
        osc.start(t0);
        osc.stop(t0 + 0.16);
      }
    }
  }

  /** Engine rev when a car shows up: real recording, synth fallback. */
  engine() {
    if (!this.ready) return;
    const now = performance.now();
    if (now - (this._lastEngineAt ?? 0) < 700) return; // one rev at a time
    this._lastEngineAt = now;

    const rate = 0.95 + Math.random() * 0.2;
    if (this._playSample("engine", { offset: 0.2, duration: 0.9, rate, volume: 0.3 })) return;

    // Synth fallback: a low saw revving up and settling, quickly fading.
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(70, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.35);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.8);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.9);
  }

  /** Gentle background chime for scene transitions / idle attract. */  chime() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const start = t + i * 0.12;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }

  // ── Background music ──────────────────────────────────────────────
  // A slow generative lullaby: a warm pad chord every ~4s and sparse
  // pentatonic plucks drifting between octaves. Loops forever, never
  // grating, low volume. All scheduled from one clock so it never drifts.

  startMusic() {
    if (!this.ready || this._musicTimer) return;
    this._musicOn = true;
    this._musicStep = 0;

    const CHORDS = [
      [130.81, 164.81, 196.0], // C major
      [110.0, 130.81, 164.81], // A minor
      [87.31, 110.0, 130.81], // F major
      [98.0, 123.47, 146.83], // G major
    ];
    const PLUCKS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

    const BAR = 2.4; // seconds per chord

    const scheduleBar = () => {
      if (!this._musicOn || !this.ctx) return;
      const t = this.ctx.currentTime + 0.05;
      const chord = CHORDS[this._musicStep % CHORDS.length];
      this._musicStep++;

      // Warm pad: three detuned triangles, slow swell.
      for (const freq of chord) {
        for (const detune of [-4, 4]) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          osc.detune.value = detune;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.045, t + BAR * 0.35);
          gain.gain.linearRampToValueAtTime(0.0001, t + BAR);
          osc.connect(gain).connect(this.master);
          osc.start(t);
          osc.stop(t + BAR + 0.1);
        }
      }

      // Sparse plucks — 0, 1 or 2 per bar, always pentatonic.
      const pluckCount = (Math.random() * 3) | 0;
      for (let i = 0; i < pluckCount; i++) {
        const freq = PLUCKS[(Math.random() * PLUCKS.length) | 0];
        const at = t + Math.random() * (BAR - 0.4);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.07, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
        osc.connect(gain).connect(this.master);
        osc.start(at);
        osc.stop(at + 1);
      }
    };

    scheduleBar();
    this._musicTimer = setInterval(scheduleBar, BAR * 1000);
  }

  /** M / parent toggle. Returns true if music is now on. */
  toggleMusic() {
    if (this._musicOn) {
      this._musicOn = false;
      clearInterval(this._musicTimer);
      this._musicTimer = null;
      return false;
    }
    this.startMusic();
    return this._musicOn;
  }

  get musicOn() {
    return !!this._musicOn;
  }
}

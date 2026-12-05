// Audio engine: tiny WebAudio synth — no asset files, everything is generated.
// Toddler-friendly rules: sounds are short, warm, pentatonic (never dissonant),
// and rate-limited so mashing produces a pleasant rain, not noise.

const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]; // C major pentatonic-ish
const MIN_GAP_MS = 70; // throttle so rapid taps don't clip

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this._lastAt = 0;
    this._step = 0;
    this._musicOn = false;
    this._musicTimer = null;
  }

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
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

  /** Gentle background chime for scene transitions / idle attract. */
  chime() {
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

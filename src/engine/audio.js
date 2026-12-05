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
}

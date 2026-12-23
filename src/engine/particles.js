// Particle burst effects — the "juice" that makes a tap feel alive.

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  /** Explode `count` colored dots outward from (x, y). */
  burst(x, y, color, count = 14) {
    if (this.particles.length > 400) return; // mash-proof cap
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 120 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 1.4 + Math.random() * 1.2,
        size: 6 + Math.random() * 10,
        color,
      });
    }
  }

  update(dt) {
    // In-place compaction: no per-frame array garbage.
    let kept = 0;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92; // drag
      p.vy *= 0.92;
      p.life -= p.decay * dt;
      if (p.life > 0) this.particles[kept++] = p;
    }
    this.particles.length = kept;
  }

  render(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

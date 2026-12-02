import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  EFFECTS_DEFAULTS,
  PALETTE,
} from './config.js';

/**
 * Manages bounded, delta-time-based visual particles and expanding rings
 * within the 1000x600 logical canvas without altering gameplay physics.
 */
export class EffectsManager {
  #particles = [];
  #rings = [];
  #maxParticles;
  #maxRings;

  constructor({
    maxParticles = EFFECTS_DEFAULTS.maxParticles,
    maxRings = EFFECTS_DEFAULTS.maxRings,
  } = {}) {
    this.#maxParticles = Math.max(10, maxParticles);
    this.#maxRings = Math.max(4, maxRings);
  }

  get particleCount() {
    return this.#particles.length;
  }

  get ringCount() {
    return this.#rings.length;
  }

  clear() {
    this.#particles.length = 0;
    this.#rings.length = 0;
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }

    for (let i = this.#particles.length - 1; i >= 0; i--) {
      const p = this.#particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.#particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.#rings.length - 1; i >= 0; i--) {
      const r = this.#rings[i];
      r.age += dt;
      if (r.age >= r.life) {
        this.#rings.splice(i, 1);
      }
    }
  }

  emitWaterSplash(x, y, count = 10, color = '#6ee7f5') {
    this.#pushRing({ x, y, startR: 6, endR: 34, life: 0.45, color });
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.9 + (i / Math.max(1, count - 1)) * Math.PI * 0.8;
      const speed = 36 + (i % 3) * 24;
      this.#pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        gravity: 210,
        radius: 2.4 + (i % 2) * 1.1,
        life: 0.42 + (i % 3) * 0.1,
        color,
      });
    }
  }

  emitMechanicalSparks(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.35;
      const speed = 28 + (i % 2) * 18;
      this.#pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 60,
        radius: 1.8,
        life: 0.28,
        color: PALETTE.brassBright,
      });
    }
  }

  emitPrismShimmer(x, y) {
    this.#pushRing({
      x,
      y,
      startR: 8,
      endR: 30,
      life: 0.38,
      color: '#c4faff',
    });
  }

  emitTokenBurst(x, y, color = PALETTE.copperBright) {
    this.#pushRing({ x, y, startR: 6, endR: 28, life: 0.4, color });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const speed = 34 + (i % 2) * 20;
      this.#pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 140,
        radius: 2.2,
        life: 0.36,
        color,
      });
    }
  }

  emitCelebrationBurst(cx = CANVAS_WIDTH / 2, cy = CANVAS_HEIGHT / 2 - 20) {
    this.#pushRing({
      x: cx,
      y: cy,
      startR: 16,
      endR: 130,
      life: 0.7,
      color: PALETTE.brassBright,
    });
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const speed = 60 + (i % 4) * 30;
      this.#pushParticle({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        gravity: 110,
        radius: 3,
        life: 0.75 + (i % 3) * 0.12,
        color: i % 2 === 0 ? PALETTE.brassBright : '#6ee7f5',
      });
    }
  }

  render(ctx) {
    if (!ctx) {
      return;
    }

    ctx.save();

    for (const r of this.#rings) {
      const t = r.age / r.life;
      const radius = r.startR + (r.endR - r.startR) * t;
      ctx.globalAlpha = Math.max(0, 1 - t) * 0.75;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of this.#particles) {
      if (p.x < 0 || p.x > CANVAS_WIDTH || p.y < 0 || p.y > CANVAS_HEIGHT) {
        continue;
      }
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  #pushParticle(particle) {
    if (this.#particles.length >= this.#maxParticles) {
      this.#particles.shift();
    }
    this.#particles.push({ ...particle, age: 0 });
  }

  #pushRing(ring) {
    if (this.#rings.length >= this.#maxRings) {
      this.#rings.shift();
    }
    this.#rings.push({ ...ring, age: 0 });
  }
}

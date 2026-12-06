// Pastel confetti on a full-screen canvas. Runs its own animation loop only while pieces are alive.
const COLORS = ['#ff8fc7', '#7fe0c0', '#b9a2ff', '#ffe36e', '#8fd3ff', '#ffb38a'];
export class Confetti {
  constructor(canvas) { this.c = canvas; this.p = []; this.raf = 0; this.last = 0; }
  // burst from a point (fractions of the screen), `n` pieces
  burst(n = 120, fx = 0.5, fy = 0.35, spread = 1) {
    this.fit();
    const w = this.w, h = this.h;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5 * spread;
      const v = (260 + Math.random() * 520) * (h / 760);
      this.p.push({
        x: fx * w, y: fy * h, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
        s: 6 + Math.random() * 8, col: COLORS[i % COLORS.length], shape: i % 3, life: 0, max: 2.6 + Math.random() * 1.6, ph: Math.random() * 6.28,
      });
    }
    this.start();
  }
  // a gentle rain from the top
  rain(n = 60, seconds = 3) {
    this.fit();
    for (let i = 0; i < n; i++) {
      this.p.push({
        x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.5, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 120, r: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 8, s: 6 + Math.random() * 7, col: COLORS[i % COLORS.length], shape: i % 3, life: 0, max: seconds + Math.random() * 1.5, ph: Math.random() * 6.28, calm: true,
      });
    }
    this.start();
  }
  fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = innerWidth; this.h = innerHeight;
    if (this.c.width !== this.w * dpr) { this.c.width = this.w * dpr; this.c.height = this.h * dpr; }
    this.ctx = this.c.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  clear() { this.p = []; this.ctx?.clearRect(0, 0, this.w, this.h); cancelAnimationFrame(this.raf); this.raf = 0; }
  start() {
    if (this.raf) return;
    this.last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      this.p = this.p.filter((q) => q.life < q.max && q.y < this.h + 30);
      for (const q of this.p) {
        q.life += dt;
        q.vy += (q.calm ? 40 : 900) * dt;
        q.vx *= 1 - (q.calm ? 0 : 1.4) * dt; if (!q.calm && q.vy > 260) q.vy = 260 + (q.vy - 260) * 0.9;
        q.x += (q.vx + Math.sin(q.life * 4 + q.ph) * 30) * dt; q.y += q.vy * dt; q.r += q.vr * dt;
        const fade = Math.min(1, (q.max - q.life) * 2);
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.globalAlpha = fade;
        ctx.fillStyle = q.col; ctx.strokeStyle = '#4a2d5c'; ctx.lineWidth = 1.6;
        const s = q.s, squash = Math.abs(Math.cos(q.life * 6 + q.ph)) * 0.8 + 0.2;
        ctx.scale(1, squash);
        ctx.beginPath();
        if (q.shape === 0) ctx.roundRect(-s / 2, -s / 3, s, s * 0.66, 2);
        else if (q.shape === 1) ctx.arc(0, 0, s / 2.2, 0, 7);
        else { ctx.moveTo(0, -s / 1.8); ctx.lineTo(s / 2, s / 2.6); ctx.lineTo(-s / 2, s / 2.6); ctx.closePath(); }
        ctx.fill(); ctx.stroke(); ctx.restore();
      }
      if (this.p.length) this.raf = requestAnimationFrame(step); else { this.raf = 0; ctx.clearRect(0, 0, this.w, this.h); }
    };
    this.raf = requestAnimationFrame(step);
  }
}

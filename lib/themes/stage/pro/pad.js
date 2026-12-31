themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Pad = {
  make() {
    const frac = v => v - Math.floor(v);
    const lerp = (a, b, k) => a + (b - a) * k;
    const palette = red => (red
      ? { top: '#06020A', low: '#2A0A08', ground: '#140808', steel: '#6A4A4A', glow: 'rgba(255,70,50,0.35)', light: '#FF3B30', beam: 'rgba(255,60,50,0.14)' }
      : { top: '#02040C', low: '#0A1430', ground: '#0B0D12', steel: '#7A8698', glow: 'rgba(90,150,255,0.35)', light: '#FFFFFF', beam: 'rgba(255,255,255,0.12)' });

    function backdrop(ctx, w, h, p, ground) {
      const sky = ctx.createLinearGradient(0, 0, 0, ground);
      sky.addColorStop(0, p.top);
      sky.addColorStop(1, p.low);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w / 2, ground, 0, w / 2, ground, w * 0.7);
      glow.addColorStop(0, p.glow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 40; i++) ctx.fillRect(w * frac(i * 0.618), h * 0.6 * frac(i * 0.382), 1.2, 1.2);
    }

    function ground(ctx, w, h, p, y) {
      ctx.fillStyle = p.ground;
      ctx.fillRect(0, y, w, h - y);
      ctx.fillStyle = '#050505';
      ctx.beginPath();
      ctx.moveTo(w / 2 - w * 0.08, y);
      ctx.lineTo(w / 2 + w * 0.08, y);
      ctx.lineTo(w / 2 + w * 0.12, h);
      ctx.lineTo(w / 2 - w * 0.12, h);
      ctx.closePath();
      ctx.fill();
    }

    function tower(ctx, p, tx, y, h, hw) {
      const N = 12;
      ctx.strokeStyle = p.steel;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const y0 = y - (i / N) * 0.75 * h, y1 = y - ((i + 1) / N) * 0.75 * h;
        ctx.moveTo(tx - hw(y0), y0); ctx.lineTo(tx - hw(y1), y1);
        ctx.moveTo(tx + hw(y0), y0); ctx.lineTo(tx + hw(y1), y1);
        ctx.moveTo(tx - hw(y0), y0); ctx.lineTo(tx + hw(y1), y1);
        ctx.moveTo(tx + hw(y0), y0); ctx.lineTo(tx - hw(y1), y1);
        ctx.moveTo(tx - hw(y1), y1); ctx.lineTo(tx + hw(y1), y1);
      }
      ctx.stroke();
    }

    function arms(ctx, p, tx, y, h, w, hw, open) {
      const L = w * 0.1;
      ctx.strokeStyle = p.steel;
      ctx.fillStyle = p.steel;
      ctx.lineWidth = 3;
      [0.3, 0.55, 0.8].forEach(k => {
        const by = y - k * 0.75 * h;
        const sx = tx - hw(by), a = Math.PI + 0.7 * (1 - open);
        ctx.beginPath();
        ctx.moveTo(sx, by);
        ctx.lineTo(sx + L * Math.cos(a), by + L * Math.sin(a));
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx + L * Math.cos(a), by + L * Math.sin(a), 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function lamps(ctx, p, tx, top, w, t, tip) {
      [[-1, 0], [1, 1.6]].forEach(([side, phase]) => {
        const lx = tx + side * tip, L = w * 0.3;
        const a = (side < 0 ? Math.PI : 0) + 0.4 * Math.sin(t * 0.0015 + phase);
        ctx.fillStyle = p.beam;
        ctx.beginPath();
        ctx.moveTo(lx, top);
        ctx.lineTo(lx + L * Math.cos(a - 0.12), top + L * Math.sin(a - 0.12));
        ctx.lineTo(lx + L * Math.cos(a + 0.12), top + L * Math.sin(a + 0.12));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.light;
        ctx.beginPath();
        ctx.arc(lx, top, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function draw(ctx, w, h, o) {
      const p = palette(o.red), t = o.t || 0, drop = o.drop || 0, open = o.arms || 0;
      const y = 0.86 * h, cx = w / 2, tx = w * 0.72;
      const base = w * 0.06, tip = w * 0.025;
      const hw = yy => lerp(base, tip, (y - yy) / (0.75 * h));
      ctx.save();
      backdrop(ctx, w, h, p, y);
      ctx.translate(0, drop * h);
      ground(ctx, w, h, p, y);
      ctx.fillStyle = '#3A4150';
      ctx.fillRect(cx - w * 0.16, y - 0.025 * h, w * 0.32, 0.025 * h);
      tower(ctx, p, tx, y, h, hw);
      arms(ctx, p, tx, y, h, w, hw, open);
      lamps(ctx, p, tx, y - 0.75 * h, w, t, tip);
      ctx.restore();
    }

    return { draw };
  },
};

});

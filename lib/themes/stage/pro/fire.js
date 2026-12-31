themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const TONES = ['#2a3343', '#c9d8ee', '#ffd9a8', '#ff6a3a'];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (n) => Math.floor(Math.random() * n);

  function seeded(a) {
    return function () {
      a |= 0; a = a + 0x6d2b79f5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function canvas(n) {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    return c;
  }

  function blob(g, x, y, rad, a) {
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(0,0,0,${a})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  function mask(k) {
    const c = canvas(256), g = c.getContext('2d'), r = seeded(k * 97 + 13);
    const at = (spread) => 128 + (r() - 0.5) * spread;
    for (let i = 0; i < 30; i++) blob(g, at(150), at(120), 30 + r() * 60, 0.25 + r() * 0.3);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 5; i++) blob(g, at(160), at(130), 10 + r() * 20, 0.7);
    return c;
  }

  function tinted(m) {
    return TONES.map((tone) => {
      const c = canvas(256), g = c.getContext('2d');
      g.drawImage(m, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = tone;
      g.fillRect(0, 0, 256, 256);
      return c;
    });
  }

  function glowSprite() {
    const c = canvas(64), g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,245,220,1)');
    grd.addColorStop(0.25, 'rgba(255,170,70,0.6)');
    grd.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return c;
  }

  function glow(ctx, x, y, rx, ry, rgb, a) {
    const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    grd.addColorStop(0, `rgba(${rgb},${a})`);
    grd.addColorStop(1, `rgba(${rgb},0)`);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grd;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  function jet(ctx, x, y, w, L) {
    const g = ctx.createLinearGradient(0, y, 0, y + L);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.12, '#FFE28A');
    g.addColorStop(0.4, '#FF8A3D');
    g.addColorStop(0.8, 'rgba(150,30,10,0.55)');
    g.addColorStop(1, 'rgba(90,10,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x - w * 0.45, y + L * 0.6, x, y + L);
    ctx.quadraticCurveTo(x + w * 0.45, y + L * 0.6, x + w / 2, y);
    ctx.closePath();
    ctx.fill();
  }

  function diamonds(ctx, x, y, w, L) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 4; i++) {
      const cy = y + L * (0.12 + i * 0.13), h = w * 0.2, ww = w * (0.35 - i * 0.06);
      ctx.beginPath();
      ctx.moveTo(x, cy - h);
      ctx.lineTo(x + ww, cy);
      ctx.lineTo(x, cy + h);
      ctx.lineTo(x - ww, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawFlame(ctx, at, size, power, t) {
    const L = size * 7 * power;
    const w = size * (1 + 0.06 * Math.sin(t * 0.031) + 0.04 * Math.sin(t * 0.047 + 1.3));
    const { x, y } = at;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y + L * 0.4, size * 1.6, L * 0.55, '255,140,60', 0.35 * power);
    jet(ctx, x, y, w, L);
    glow(ctx, x, y + L * 0.08, w * 0.35, L * 0.2, '255,255,255', 0.9);
    diamonds(ctx, x, y, w, L);
    ctx.restore();
  }

  function make() {
    const tex = [0, 1, 2, 3, 4, 5].map((k) => tinted(mask(k)));
    const sprite = glowSprite();
    let smoke = [], sparks = [], rings = [];

    function puffAt(x, y, vx, vy, size0, size1, life, delay, v0) {
      return { x, y, vx, vy, age: -delay, life, size0, size1, rot: rand(0, 6.28), spin: rand(-0.15, 0.15), tex: pick(6), v0, v: v0, heat: 0 };
    }

    function addSmoke(p) {
      if (smoke.length < 220) smoke.push(p);
    }

    function burst(w, h, at, strength) {
      const n = Math.round(160 * strength);
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? 1 : -1;
        addSmoke(puffAt(at.x, at.y, dir * rand(0.3, 0.8) * w, -rand(0.2, 0.9) * h, 40, 0.3 * w, rand(2000, 2600), rand(0, 600), Math.random() < 0.3 ? 1 : 0));
      }
    }

    function puff(at, count, hue) {
      const v0 = { cold: 1, fire: 2, red: 3 }[hue] ?? 1;
      for (let i = 0; i < count; i++) {
        addSmoke(puffAt(at.x + rand(-30, 30), at.y + rand(-20, 20), rand(-40, 40), rand(-60, -10), 30, rand(80, 160), rand(1200, 2000), 0, v0));
      }
    }

    function sparksAt(at, count) {
      for (let i = 0; i < count && sparks.length < 300; i++) {
        const a = rand(0, Math.PI * 2), s = rand(200, 900);
        sparks.push({ x: at.x, y: at.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0 });
      }
    }

    function ring(at, color) {
      rings.push({ x: at.x, y: at.y, age: 0, color: color || '#FFE8C0' });
    }

    function move(p, dt, s, light) {
      p.age += dt;
      if (p.age < 0) return;
      p.x += p.vx * s;
      p.y += p.vy * s;
      const k = Math.exp(-1.2 * s);
      p.vx *= k;
      p.vy *= k;
      p.rot += p.spin * s;
      p.heat = light.power * Math.max(0, 1 - Math.hypot(p.x - light.x, p.y - light.y) / 500);
      p.v = p.heat > 0.2 ? (light.red ? 3 : 2) : p.v0;
    }

    function step(dt, light) {
      const s = dt / 1000;
      smoke.forEach((p) => move(p, dt, s, light));
      smoke = smoke.filter((p) => p.age < p.life);
      sparks.forEach((p) => {
        p.age += dt;
        p.vy += 900 * s;
        p.x += p.vx * s;
        p.y += p.vy * s;
      });
      sparks = sparks.filter((p) => p.age < 1500);
      rings.forEach((r) => (r.age += dt));
      rings = rings.filter((r) => r.age < 700);
    }

    function drawSmoke(ctx) {
      smoke.forEach((p) => {
        if (p.age < 0) return;
        const f = p.age / p.life, size = p.size0 + (p.size1 - p.size0) * f;
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.age / 300) * Math.pow(1 - f, 1.2) * 0.9;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(tex[p.tex][p.v], -size / 2, -size / 2, size, size);
        ctx.restore();
      });
    }

    function drawRings(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 2;
      rings.forEach((r) => {
        const f = r.age / 700;
        ctx.globalAlpha = (1 - f) * 0.8;
        ctx.strokeStyle = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 1.2 * ctx.canvas.width * f, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    function drawSparks(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#FFCB7A';
      sparks.forEach((p) => {
        ctx.globalAlpha = 1 - p.age / 1500;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.drawImage(sprite, p.x - 7, p.y - 7, 14, 14);
      });
      ctx.restore();
    }

    function draw(ctx) {
      drawSmoke(ctx);
      drawRings(ctx);
      drawSparks(ctx);
    }

    function busy() {
      return smoke.length + sparks.length + rings.length > 0;
    }

    function clear() {
      smoke = [];
      sparks = [];
      rings = [];
    }

    return { flame: drawFlame, burst, puff, sparks: sparksAt, ring, step, draw, busy, clear };
  }

  window.Fire = { make };
})();
});

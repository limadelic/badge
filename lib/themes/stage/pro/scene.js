themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Scene1 = (function () {
  const pad = window.Pad.make(), rocket = window.Rocket2.make();
  const frac = v => v - Math.floor(v);
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ease = v => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(v));
  const PLATES = 17, BREAK = 0.25, IGNITE = 4, CLIMB0 = 4.6, CLIMB1 = 5.4, LIFT0 = 5.2, LIFT1 = 6.7;
  const CAM0 = 4.6, CAM1 = 6.6, WAVE = 4.6, END = 7.5, RED_END = 7, CALM_AT = 8;
  const EVENTS = ['landing', 'meteors', 'aurora', 'satellite'];
  const RED_EVENTS = ['meteors', 'aurora', 'satellite'];
  const RED_IGNITE = 3.9, RED_HIT = 5, RED_FALL = 5.1, RED_HOLD = 5.6, RED_DOWN = 6.7;

  const camera = (s, h) => {
    const cmax = 1.2 * h;
    if (s < CAM0) return 0;
    if (s < CAM1) return cmax * ease((s - CAM0) / (CAM1 - CAM0));
    return cmax + 60 * (s - CAM1);
  };
  const rise = (o, s) => (o.base + o.rh + 20) * clamp01((s - CLIMB0) / (CLIMB1 - CLIMB0)) ** 2;

  const lights = o => {
    [0, 1].forEach(side => {
      const x = o.w * (side ? 0.85 : 0.15), y = o.base;
      const a = -Math.PI / 2 + (side ? 1 : -1) * (0.45 + 0.35 * Math.sin(o.s * 0.9 + side * 2));
      const L = o.h * 1.1;
      o.ctx.fillStyle = 'rgba(255,255,255,0.12)';
      o.ctx.beginPath();
      o.ctx.moveTo(x, y);
      o.ctx.lineTo(x + L * Math.cos(a - 0.1), y + L * Math.sin(a - 0.1));
      o.ctx.lineTo(x + L * Math.cos(a + 0.1), y + L * Math.sin(a + 0.1));
      o.ctx.closePath();
      o.ctx.fill();
    });
  };
  const alarm = (o, parts) => {
    const ang = -Math.PI / 2 + 2 * Math.PI * (o.s / 2), x = 0.05 * o.w, y = 0.95 * o.h, L = 1.2 * o.h;
    o.ctx.fillStyle = 'rgba(255,60,50,0.18)';
    o.ctx.beginPath();
    o.ctx.moveTo(x, y);
    o.ctx.lineTo(x + L * Math.cos(ang - 0.12), y + L * Math.sin(ang - 0.12));
    o.ctx.lineTo(x + L * Math.cos(ang + 0.12), y + L * Math.sin(ang + 0.12));
    o.ctx.closePath();
    o.ctx.fill();
    parts.push({tag: 'beam', x, y: y - L, w: L, h: L, ang});
  };
  const stars = (o, C, parts, dx = 0, alpha = 0.8) => {
    for (let i = 0; i < 40; i++) {
      const y = -0.9 * o.h + frac(i * 0.618) * 1.1 * o.h + C, x = (frac(i * 0.381) * o.w + dx) % o.w;
      if (y < 0 || y > o.h) continue;
      o.ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      o.ctx.fillRect(x, y, 2, 2);
      parts.push({tag: 'star', x, y, w: 2, h: 2});
    }
  };
  const clouds = (o, C, parts) => {
    for (let i = 0; i < 6; i++) {
      const y = 0.1 * o.h + frac(i * 0.7) * 0.5 * o.h + C, x = frac(i * 0.29) * o.w - 0.25 * o.w;
      if (y < 0 || y > o.h) continue;
      o.ctx.fillStyle = 'rgba(200,210,230,0.12)';
      o.ctx.beginPath();
      o.ctx.ellipse(x + 0.25 * o.w, y, 0.25 * o.w, 0.04 * o.h, 0, 0, Math.PI * 2);
      o.ctx.fill();
      parts.push({tag: 'cloud', x, y: y - 0.04 * o.h, w: 0.5 * o.w, h: 0.08 * o.h});
    }
  };
  const earth = (o, C, parts) => {
    const R = 1.6 * o.w, top = -0.5 * o.h + C;
    if (top > o.h || top + 2 * R < 0) return;
    o.ctx.fillStyle = 'rgba(20,50,110,0.9)';
    o.ctx.beginPath();
    o.ctx.arc(o.w / 2, top + R, R, 0, Math.PI * 2);
    o.ctx.fill();
    parts.push({tag: 'earth', x: o.w / 2 - R, y: top, w: 2 * R, h: 2 * R});
  };
  const glow = o => {
    const u = (o.s - IGNITE) / 0.6;
    if (u <= 0 || u >= 1) return;
    const g = o.ctx.createLinearGradient(0, o.base - 0.5 * o.h, 0, o.base);
    g.addColorStop(0, 'rgba(255,140,60,0)');
    g.addColorStop(1, `rgba(255,140,60,${0.35 * Math.sin(Math.PI * u)})`);
    o.ctx.fillStyle = g;
    o.ctx.fillRect(0, o.base - 0.5 * o.h, o.w, 0.5 * o.h);
  };
  const calmEnd = (o, parts, q) => {
    const a = 0.9 + 0.02 * Math.sin(2 * Math.PI * o.s / 8);
    stars(o, q.C, parts, q.x, 0.4);
    earth(o, q.C, parts);
    o.ctx.fillStyle = `rgba(255,255,255,${a})`;
    o.ctx.fillRect(o.w / 2 - 1.5, 0.3 * o.h, 3, 3);
    parts.push({tag: 'light', x: o.w / 2 - 1.5, y: 0.3 * o.h, w: 3, h: 3});
  };
  const wave = (o, parts) => {
    const u = (o.s - WAVE) / 1.2;
    if (u < 0 || u > 1) return;
    const x = -0.2 * o.w + 1.4 * o.w * u;
    o.ctx.fillStyle = 'rgba(255,255,255,0.35)';
    o.ctx.fillRect(x, o.base - 30, 0.4 * o.w, 60);
    parts.push({tag: 'wave', x, y: o.base - 30, w: 0.4 * o.w, h: 60});
  };
  const steam = (o, parts) => {
    const ign = o.s >= IGNITE;
    o.ctx.fillStyle = ign ? 'rgba(200,210,230,0.22)' : 'rgba(200,210,230,0.10)';
    const rx = o.w * (ign ? 0.3 : 0.18);
    for (let i = 0; i < 8; i++) {
      const x = -0.1 * o.w + 1.2 * o.w * frac(i * 0.137 + o.s * 0.12), y = o.base - 0.04 * o.h;
      o.ctx.beginPath();
      o.ctx.ellipse(x, y, rx, 0.03 * o.h, 0, 0, Math.PI * 2);
      o.ctx.fill();
      parts.push({tag: 'steam', x: x - rx, y: y - 0.03 * o.h, w: 2 * rx, h: 0.06 * o.h});
    }
  };
  const roll = (o, parts) => {
    const age = o.s - LIFT0;
    if (age < 0 || o.s > LIFT1) return;
    o.ctx.fillStyle = 'rgba(200,210,230,0.2)';
    [-1, 1].forEach(d => {
      const rx = 0.15 * o.w, x = o.w / 2 + d * (0.1 * o.w + age * 0.5 * o.w), y = 0.8 * o.h, ry = 0.04 * o.h;
      o.ctx.beginPath();
      o.ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      o.ctx.fill();
      parts.push({tag: 'smoke', x: x - rx, y: y - ry, w: 2 * rx, h: 2 * ry});
    });
  };
  const plates = (o, parts) => {
    const ctx = o.ctx, bw = o.rh / 8;
    ctx.fillStyle = 'rgba(220,240,255,0.85)';
    for (let i = 0; i < PLATES; i++) {
      const age = o.s - i * BREAK;
      if (age < 0) continue;
      const r = (30 + 40 * frac(i * 0.618)) / 2;
      const x = o.w / 2 + (frac(i * 0.382) - 0.5) * bw * 1.6;
      const y = Math.min(o.base - r, o.base - o.rh * (0.2 + 0.6 * frac(i * 0.755)) + 0.5 * o.h * age * age);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(age * 2 * (frac(i * 0.5) + 0.5));
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 2 / 5;
        ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      parts.push({tag: 'plate', x: x - r, y: y - r, w: 2 * r, h: 2 * r});
    }
  };
  const pieces = (o, parts) => {
    const age = o.s - LIFT0;
    if (age < 0 || o.s > LIFT1) return;
    const box = o.box, bw = o.rh / 8, y = box.top + 0.4 * o.h * age;
    const L = 0.25 * o.h;
    const sx = box.left / 2;
    o.ctx.save();
    o.ctx.translate(sx, y);
    o.ctx.rotate(age * 2);
    o.ctx.fillStyle = 'rgba(230,230,240,0.9)';
    o.ctx.fillRect(-bw / 2, -L / 2, bw, L);
    o.ctx.restore();
    parts.push({tag: 'stage', x: sx - bw / 2, y: y - L / 2, w: bw, h: L});
    const D = Math.min(0.3 * o.h, 0.8 * (o.w - box.right)), rx = (box.right + o.w) / 2;
    o.ctx.strokeStyle = 'rgba(230,230,240,0.8)';
    o.ctx.lineWidth = 6;
    o.ctx.beginPath();
    o.ctx.arc(rx, y, D / 2, 0, Math.PI * 2);
    o.ctx.stroke();
    parts.push({tag: 'ring', x: rx - D / 2, y: y - D / 2, w: D, h: D});
  };
  const event = (o, kind, u, parts) => {
    const ctx = o.ctx, L = 0.25 * o.h, bw = o.rh / 8;
    if (kind === 'landing') {
      const k = ease(u / 3.5), x = o.w / 2, top = o.base - L * (1 - k);
      ctx.fillStyle = 'rgba(230,230,240,0.9)';
      ctx.fillRect(x - bw / 2, top, bw, L);
      const flame = 0.3 * o.h * (1 - clamp01(u / 3.5)) + 0.02 * o.h;
      ctx.fillStyle = 'rgba(255,160,60,0.8)';
      ctx.beginPath();
      ctx.moveTo(x - bw / 2, top + L);
      ctx.lineTo(x + bw / 2, top + L);
      ctx.lineTo(x, top + L + flame);
      ctx.closePath();
      ctx.fill();
      parts.push({tag: 'event', x: x - bw / 2, y: top, w: bw, h: L});
    }
    if (kind === 'meteors') {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const x = frac(i * 0.37) * o.w - u * 0.3 * o.w, y = frac(i * 0.53) * 0.5 * o.h + u * 0.4 * o.h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 40, y + 70);
        ctx.stroke();
        parts.push({tag: 'event', x: x - 40, y, w: 40, h: 70});
      }
    }
    if (kind === 'aurora') {
      for (let i = 0; i < 3; i++) {
        const y = 0.12 * o.h + i * 0.06 * o.h + 0.03 * o.h * Math.sin(o.s * 0.8 + i);
        ctx.fillStyle = 'rgba(80,255,160,0.12)';
        ctx.fillRect(0, y, o.w, 0.08 * o.h);
        parts.push({tag: 'event', x: 0, y, w: o.w, h: 0.08 * o.h});
      }
    }
    if (kind === 'satellite') {
      const x = -200 + (o.w + 400) * u / 4, y = 0.3 * o.h;
      ctx.fillStyle = 'rgba(220,230,240,0.9)';
      ctx.fillRect(x + 50, y, 60, 40);
      ctx.fillRect(x, y + 10, 50, 20);
      ctx.fillRect(x + 110, y + 10, 50, 20);
      parts.push({tag: 'event', x, y, w: 160, h: 40});
    }
  };

  const rocketAt = (o, parts, y, opts, dx = 0, dy = 0) => {
    o.ctx.save();
    o.ctx.translate(o.w / 2, 0);
    o.ctx.scale(2, 1);
    rocket.draw(o.ctx, 0, y, o.rh, Object.assign({t: o.s * 1000, engines: o.lit, red: o.red}, opts));
    o.ctx.restore();
    const span = o.rh * 6 / 13;
    parts.push({tag: 'rocket', x: o.w / 2 - span / 2 + dx, y: y - o.rh + dy, w: span, h: o.rh});
  };

  let hold = null;
  const pose = o => {
    if (!hold) return {C: 0, x: 0};
    if (hold.mv === 'off') return {C: hold.C0, x: hold.x0};
    if (hold.mv === 'full' || o.s < END) return {C: hold.C0 + camera(o.s, o.h) - camera(hold.s0, o.h), x: hold.x0};
    const f = Math.max(hold.s0, END);
    return {C: hold.C0 + camera(f, o.h) - camera(hold.s0, o.h), x: hold.x0 + 4 * (o.s - f)};
  };
  const greenScene = (o, parts) => {
    const prev = pose(o);
    if (!hold || hold.mv !== o.move) hold = {mv: o.move, s0: o.s, C0: prev.C, x0: prev.x};
    const q = pose(o);
    if (o.move !== 'full' && o.s >= END) {
      calmEnd(o, parts, q);
      return;
    }
    const ctx = o.ctx, C = q.C, shake = 0.6 * o.lit;
    ctx.translate(shake * Math.sin(o.s * 37), shake * Math.cos(o.s * 41));
    pad.draw(ctx, o.w, o.h, {t: o.s * 1000, red: false, drop: C / o.h, arms: 1});
    stars(o, C, parts, q.x);
    clouds(o, C, parts);
    earth(o, C, parts);
    lights(o);
    glow(o);
    wave(o, parts);
    if (o.s < CLIMB1) rocketAt(o, parts, o.base - rise(o, o.s), {fire: o.s >= IGNITE ? 3 : 0.35, lean: 0});
    pieces(o, parts);
    roll(o, parts);
    plates(o, parts);
    steam(o, parts);
    if (o.s >= END) {
      const idx = Math.floor((o.s - END) / 4);
      event(o, EVENTS[idx % 4], o.s - END - 4 * idx, parts);
    }
  };

  const redScene = (o, parts) => {
    const ctx = o.ctx, s = o.s, cx = o.w / 2, blows = Math.min(o.count, 8);
    const blowAt = i => 4 + 0.15 * i;
    const blown = [...Array(blows).keys()].filter(i => s >= blowAt(i)).length;
    const lift = 40 * ease((s - RED_IGNITE) / 0.3) * (1 - ease((s - RED_FALL) / 0.4));
    const shake = s >= RED_FALL && s < RED_FALL + 0.4 ? 6 : 0;
    const down = ease((s - RED_DOWN) / 0.3);
    const arms = s < 4.6 ? 1 : s < RED_HIT ? 1 - ease((s - 4.6) / 0.4) : 0;
    const engines = s >= RED_END ? 0 : Math.max(0, Math.min(5, o.lit) - blown);
    if (s < RED_END && o.move !== 'off') alarm(o, parts);
    ctx.translate(shake * Math.sin(s * 60), shake * Math.cos(s * 70));
    ctx.save();
    ctx.translate(-0.3 * o.w * down, 0.5 * o.h * down);
    ctx.globalAlpha = 1 - 0.65 * down;
    pad.draw(ctx, o.w, o.h, {t: s * 1000, red: true, drop: 0, arms});
    rocketAt(o, parts, o.base - lift, {fire: s >= RED_IGNITE && s < RED_END ? 1 : 0, engines, lean: s >= RED_FALL ? 8 : 0}, -0.3 * o.w * down, 0.5 * o.h * down);
    ctx.restore();
    stars(o, 0, parts, o.move === 'calm' ? 4 * Math.max(0, s - CALM_AT) : 0, 0.4);
    for (let i = 0; i < blows; i++) {
      const age = s - blowAt(i);
      if (age < 0 || age >= 0.8) continue;
      const x = cx + (i - (blows - 1) / 2) * 14, y = o.base - 20 - lift;
      ctx.fillStyle = `rgba(90,10,10,${0.6 * (1 - age / 0.8)})`;
      ctx.beginPath();
      ctx.arc(x, y, 46, 0, Math.PI * 2);
      ctx.fill();
      parts.push({tag: 'puff', x: x - 46, y: y - 46, w: 92, h: 92});
    }
    if (s >= RED_IGNITE && s < RED_HOLD) {
      const age = s - RED_IGNITE;
      ctx.fillStyle = `rgba(60,10,10,${0.3 * (1 - age / 1.6)})`;
      [-1, 0, 1, 2].forEach(k => {
        const x = cx + (k - 0.5) * 0.2 * o.w, y = o.base - 30 - 80 * age;
        ctx.beginPath();
        ctx.ellipse(x, y, 40, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        parts.push({tag: 'smoke', x: x - 40, y: y - 30, w: 80, h: 60});
      });
    }
    if (s >= RED_END) {
      const beam = o.move === 'full';
      if (beam) alarm(o, parts);
      if (o.move === 'full') {
        const k = Math.floor((s - RED_END) / 5);
        event(o, RED_EVENTS[k % 3], (s - RED_END) % 5, parts);
      }
      const drift = o.move === 'off' ? 0 : 3 * (s - RED_END);
      ctx.fillStyle = 'rgba(200,210,230,0.08)';
      [-1, 0, 1].forEach(k => {
        const x = cx + k * 0.15 * o.w, y = o.base - 0.2 * o.h - drift;
        ctx.beginPath();
        ctx.ellipse(x, y, 0.06 * o.w, 0.02 * o.h, 0, 0, Math.PI * 2);
        ctx.fill();
        parts.push({tag: 'smoke', x: x - 0.06 * o.w, y: y - 0.02 * o.h, w: 0.12 * o.w, h: 0.04 * o.h});
      });
    }
  };

  const draw = o => {
    const ctx = o.ctx, parts = [];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, o.w, o.h);
    o.holes.forEach(r => ctx.rect(r.left, r.top, r.right - r.left, r.bottom - r.top));
    ctx.clip('evenodd');
    if (o.red) redScene(o, parts);
    else greenScene(o, parts);
    ctx.restore();
    return parts;
  };
  return {draw};
}());

});

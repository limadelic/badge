themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  const layer = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => {
    const p = hex(a), q = hex(b);
    return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join(',')})`;
  };
  const AIR = [['#0A1626', '#24344C'], ['#050B1C', '#12305A'], ['#010208', '#020617']];
  const air = (alt) => {
    const i = alt < 0.4 ? 0 : 1;
    const k = alt < 0.4 ? alt / 0.4 : (alt - 0.4) / 0.6;
    return [0, 1].map((j) => mix(AIR[i][j], AIR[i + 1][j], k));
  };
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const puff = (g, x, y, r, rgb, a) => {
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${rgb},${a})`);
    grd.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  const spriteImg = (size, stops) => {
    const c = layer(size, size), g = c.getContext('2d'), r = size / 2;
    const grd = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([k, col]) => grd.addColorStop(k, col));
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    return c;
  };
  const cloudImg = (seed, rgb, w, h) => {
    const rnd = rng(seed), c = layer(w, h), g = c.getContext('2d');
    for (let i = 0; i < 160; i++) puff(g, rnd() * w, rnd() * h, 30 + rnd() * 110, rgb, 0.1 + rnd() * 0.25);
    return c;
  };
  const curtainImg = (seed, rgb, w, h) => {
    const rnd = rng(seed), c = layer(w, h), g = c.getContext('2d');
    const x0 = rnd() * w * 0.8, band = w * (0.15 + rnd() * 0.2);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${rgb},${0.05 + rnd() * 0.25})`;
      g.fillRect(x0 + rnd() * band, 0, 1 + rnd() * 5, h);
    }
    const m = g.createLinearGradient(0, 0, 0, h);
    m.addColorStop(0, 'rgba(0,0,0,0)');
    m.addColorStop(0.45, 'rgba(0,0,0,1)');
    m.addColorStop(0.8, 'rgba(0,0,0,1)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = m;
    g.fillRect(0, 0, w, h);
    return c;
  };
  const globeImg = (w, h, pad, seed) => {
    const rnd = rng(seed), R = w * 0.9, cx = w / 2, cy = R + pad;
    const c = layer(w, h + pad), g = c.getContext('2d');
    const glow = g.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.12);
    glow.addColorStop(0, 'rgba(60,150,255,0.6)');
    glow.addColorStop(0.4, 'rgba(40,110,255,0.2)');
    glow.addColorStop(1, 'rgba(40,110,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h + pad);
    const body = g.createRadialGradient(cx, cy - R * 0.5, 0, cx, cy, R);
    body.addColorStop(0, '#1D4E8F');
    body.addColorStop(1, '#03091C');
    g.fillStyle = body;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 60; i++) {
      puff(g, cx + (rnd() * 2 - 1) * R, cy + (rnd() * 2 - 1) * R, R * (0.03 + rnd() * 0.07), '255,255,255', 0.04 + rnd() * 0.06);
    }
    for (let i = 0; i < 900; i++) {
      const x = cx + (rnd() * 2 - 1) * R, y = cy + (rnd() * 2 - 1) * R;
      if (Math.hypot(x - cx, y - cy) < R * 0.97) {
        g.fillStyle = `rgba(255,210,122,${0.4 + rnd() * 0.6})`;
        g.fillRect(x, y, 2, 2);
      }
    }
    g.restore();
    g.strokeStyle = '#8FE3FF';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.stroke();
    return c;
  };
  const grainImg = (rnd) => {
    const c = layer(256, 256), g = c.getContext('2d'), im = g.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) {
      im.data[i] = im.data[i + 1] = im.data[i + 2] = rnd() * 255;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  };
  const SIZES = [0.6, 1.2, 2];
  const drawAir = (g, st, alt, s) => {
    const [top, bottom] = air(alt);
    const sky = g.createLinearGradient(0, 0, 0, st.h);
    sky.addColorStop(0, top);
    sky.addColorStop(1, bottom);
    g.fillStyle = sky;
    g.fillRect(0, 0, st.w, st.h);
    const lit = g.createLinearGradient(0, st.h, 0, st.h * 0.5);
    lit.addColorStop(0, `rgba(${s.red ? '255,59,48' : '255,140,70'},${0.4 * s.glow})`);
    lit.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lit;
    g.fillRect(0, 0, st.w, st.h);
  };
  const drawStars = (g, st, alt, speed) => {
    const bright = 0.2 + 0.8 * clamp(alt / 0.35), drift = alt * st.h * 0.3;
    const len = Math.min(speed, 5) * 4;
    g.fillStyle = '#FFF';
    st.stars.forEach((p) => {
      const y = (p.y + drift * p.d) % st.h, z = SIZES[p.s];
      g.globalAlpha = bright * p.a;
      if (speed > 1) g.fillRect(p.x, y - len, z, len);
      else g.fillRect(p.x, y, z, z);
      if (p.halo) g.drawImage(st.halo, p.x - 24, y - 24);
    });
    g.globalAlpha = 1;
  };
  const drawClouds = (g, st, alt, s) => {
    const a = smooth(0.08, 0.15, alt) * (1 - smooth(0.32, 0.4, alt));
    if (a <= 0) return;
    st.layers.forEach((L) => {
      const y = -st.h * 0.25 + alt * st.h * L.p;
      g.globalAlpha = a;
      g.drawImage(L.dark, 0, y, st.w, st.h * 1.5);
      g.globalAlpha = a * s.glow;
      g.drawImage(s.red ? L.red : L.orange, 0, y, st.w, st.h * 1.5);
    });
    g.globalAlpha = 1;
  };
  const drawAurora = (g, st, alt, t) => {
    const env = smooth(0.35, 0.5, alt) * (1 - smooth(0.7, 0.75, alt));
    if (env <= 0) return;
    g.globalCompositeOperation = 'screen';
    st.curtains.forEach((c, i) => {
      g.globalAlpha = env * (0.75 + 0.25 * Math.sin(t * 0.0009 + i));
      g.drawImage(c, Math.sin(t * 0.0004 + i * 1.7) * st.w * 0.03, 0, st.w, st.h);
    });
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  };
  const drawSun = (g, st, alt) => {
    const x = 0.72 * st.w, y = 0.25 * st.h, f = smooth(0.9, 1, alt);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.9;
    g.drawImage(st.point, x - 16, y - 16);
    if (f > 0) {
      g.globalAlpha = f;
      g.drawImage(st.flare, x - 256, y - 256);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  };
  const drawEarth = (g, st, alt) => {
    const k = clamp((alt - 0.7) / 0.3);
    if (k > 0) g.drawImage(st.earth, 0, st.h - k * 0.3 * st.h - st.pad);
  };
  const drawGrain = (g, st) => {
    g.globalAlpha = 0.05;
    g.fillStyle = g.createPattern(st.grain, 'repeat');
    g.fillRect(0, 0, st.w, st.h);
    g.globalAlpha = 1;
  };
  const draw = (g, st, s) => {
    const alt = clamp(s.alt);
    drawAir(g, st, alt, s);
    drawStars(g, st, alt, s.speed);
    drawClouds(g, st, alt, s);
    drawAurora(g, st, alt, s.t);
    drawSun(g, st, alt);
    drawEarth(g, st, alt);
    drawGrain(g, st);
  };
  const make = (w, h) => {
    const rnd = rng(7), pad = w * 0.108;
    const st = {
      w, h, pad,
      stars: Array.from({ length: 500 }, (_, i) => ({
        x: rnd() * w, y: rnd() * h, d: 0.3 + rnd() * 0.7, s: i % 3, a: 0.5 + rnd() * 0.5, halo: i % 25 === 0,
      })),
      layers: [[0.4, 101], [0.7, 202], [1, 303]].map(([p, seed]) => ({
        p,
        dark: cloudImg(seed, '120,140,170', w / 2, h * 0.75),
        orange: cloudImg(seed, '255,140,70', w / 2, h * 0.75),
        red: cloudImg(seed, '255,59,48', w / 2, h * 0.75),
      })),
      curtains: [['61,245,196', 1], ['91,140,255', 2], ['180,107,255', 3], ['61,245,196', 4]]
        .map(([rgb, seed]) => curtainImg(seed * 97, rgb, w / 2, h / 2)),
      halo: spriteImg(48, [[0, 'rgba(255,255,255,0.6)'], [0.25, 'rgba(190,215,255,0.2)'], [1, 'rgba(190,215,255,0)']]),
      point: spriteImg(32, [[0, '#FFFFFF'], [0.35, '#FFF4D6'], [1, 'rgba(255,230,170,0)']]),
      flare: spriteImg(512, [
        [0, '#FFFFFF'], [0.06, 'rgba(255,244,214,0.9)'], [0.2, 'rgba(255,200,120,0.35)'],
        [0.5, 'rgba(255,170,80,0.08)'], [1, 'rgba(255,160,60,0)'],
      ]),
      earth: globeImg(w, h, pad, 404),
      grain: grainImg(rng(505)),
    };
    return { paint: (g, s) => draw(g, st, s) };
  };
  window.Sky = { make };
})();
});

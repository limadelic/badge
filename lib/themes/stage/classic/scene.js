themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const PITCH = 2.3;
  const HALF = 1;
  const HW_RATIO = 0.075;
  const K = 7.33;
  const TAU = Math.PI * 2;
  const RED = '#FF4438';
  const COLORS = ['#FF4FA3', '#2FE6D6', '#FFC24B'];
  const WALL = {
    green: ['#0B0F22', '#1A1433'],
    red: ['#2A0408', '#4A0B12']
  };
  const TILES = {
    green: ['#FF4FA3', '#2FE6D6', '#FFC24B'],
    red: ['#FF4438', '#FFD6DC', '#B3221C']
  };
  const BALL = {
    green: ['#3F7F74', '#0F5364', '#05103A'],
    red: ['#E0423A', '#7A0F16', '#2A0206']
  };
  const GLOW = { green: '47,230,214', red: '255,68,56' };
  const SPOT = { green: ['47,230,214', '255,79,163', '255,194,75'], red: ['255,68,56', '255,154,138'] };
  const WOOD_A = [0x3a, 0x21, 0x14];
  const WOOD_B = [0x8a, 0x52, 0x28];
  const ARROWS = [0, 1, 2, 3, 4, 5, 6].map(i => (i - 3) * 0.25);
  const ROWS = 4;
  const TILE_ROWS = 18;
  const TILE_COLS = 32;
  const SPOTS = 50;
  const SIZE = 256;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    return c;
  }

  function rng(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  function woodAt(t) {
    return 'rgb(' + WOOD_A.map((a, i) => Math.round(a + (WOOD_B[i] - a) * t)).join(',') + ')';
  }

  function clamp(v) {
    return Math.min(1, Math.max(0, v));
  }

  function frac(v) {
    return v - Math.floor(v);
  }

  function palette(state) {
    return state.red ? 'red' : 'green';
  }

  function now(state) {
    return state.reduced ? 0 : state.t;
  }

  function tint(hex, k) {
    const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return 'rgb(' + v.map(c => Math.round(clamp(c / 255 * k) * 255)).join(',') + ')';
  }

  function makeRays(rand) {
    const n = 8 + Math.floor(rand() * 5);
    return Array.from({ length: n }, (_, i) => ({
      a: (i / n) * TAU + rand() * 0.2,
      len: 0.55 + 0.45 * rand()
    }));
  }

  function rayPath(x, ray, reach) {
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(Math.cos(ray.a) * ray.len * reach, Math.sin(ray.a) * ray.len * reach);
    x.stroke();
  }

  function drawStar(r, color, rays) {
    const size = Math.ceil(r * 4);
    const c = canvas(size, size);
    const x = c.getContext('2d');
    const reach = r * 1.6;
    x.translate(size / 2, size / 2);
    x.strokeStyle = color;
    x.lineCap = 'round';
    x.filter = 'blur(' + (r * 0.15).toFixed(1) + 'px)';
    x.lineWidth = r * 0.12;
    x.globalAlpha = 0.45;
    rays.forEach(ray => rayPath(x, ray, reach));
    x.filter = 'none';
    x.lineWidth = 1.2;
    x.globalAlpha = 0.9;
    rays.forEach(ray => rayPath(x, ray, reach));
    x.strokeStyle = '#fff';
    x.lineWidth = 0.6;
    x.globalAlpha = 0.6;
    rays.forEach(ray => rayPath(x, ray, reach * 0.4));
    const halo = x.createRadialGradient(0, 0, 0, 0, 0, r * 0.7);
    halo.addColorStop(0, color);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.35;
    x.fillStyle = halo;
    x.beginPath();
    x.arc(0, 0, r * 0.7, 0, TAU);
    x.fill();
    x.globalAlpha = 1;
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(0, 0, r * 0.12, 0, TAU);
    x.fill();
    return c;
  }

  function drawWall(x, g, pal) {
    const grad = x.createLinearGradient(0, 0, 0, g.horizon);
    grad.addColorStop(0, WALL[pal][0]);
    grad.addColorStop(1, WALL[pal][1]);
    x.fillStyle = grad;
    x.fillRect(0, 0, g.w, g.horizon);
  }

  function polygon(x, g, l0, l1, style) {
    const pts = [g.lane(l0, 0), g.lane(l1, 0), g.lane(l1, 1), g.lane(l0, 1)];
    x.beginPath();
    pts.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
    x.closePath();
    x.fillStyle = style;
    x.fill();
  }

  function joint(x, g, l) {
    const a = g.lane(l, 0);
    const b = g.lane(l, 1);
    x.beginPath();
    x.moveTo(a.x, a.y);
    x.lineTo(b.x, b.y);
    x.stroke();
  }

  function laneWood(x, g, n) {
    const c = (n - 2) * PITCH;
    for (let p = 0; p < 10; p++) {
      const l0 = c - HALF + p * 0.2;
      polygon(x, g, l0, l0 + 0.2, woodAt(((p * 7 + n * 3 + 5) % 10) / 9));
    }
    x.strokeStyle = 'rgba(20,10,5,0.7)';
    x.lineWidth = 1;
    for (let p = 0; p <= 10; p++) joint(x, g, c - HALF + p * 0.2);
    const top = g.lane(c, 1);
    const bottom = g.lane(c, 0);
    const sheen = x.createLinearGradient(0, top.y, 0, bottom.y);
    sheen.addColorStop(0, 'rgba(255,210,150,0.02)');
    sheen.addColorStop(0.5, 'rgba(255,210,150,0.16)');
    sheen.addColorStop(1, 'rgba(255,210,150,0.03)');
    polygon(x, g, c - 0.7, c + 0.7, sheen);
  }

  function drawFloor(x, g, pal) {
    const b = 0.08 * g.h;
    const edge = x.createLinearGradient(0, g.horizon - b / 2, 0, g.horizon + b / 2);
    edge.addColorStop(0, WALL[pal][1]);
    edge.addColorStop(1, '#2A170D');
    x.fillStyle = edge;
    x.fillRect(0, g.horizon - b / 2, g.w, g.h - g.horizon + b / 2);
    for (let n = 0; n < 5; n++) laneWood(x, g, n);
    for (let n = 0; n < 4; n++) {
      const c = (n - 2) * PITCH;
      polygon(x, g, c + HALF, c + PITCH - HALF, '#0A0503');
    }
  }

  function shade(x, g) {
    const floor = x.createLinearGradient(0, g.horizon, 0, g.h);
    floor.addColorStop(0, 'rgba(0,0,0,0)');
    floor.addColorStop(1, 'rgba(0,0,0,0.6)');
    x.fillStyle = floor;
    x.fillRect(0, g.horizon, g.w, g.h - g.horizon);
    const vig = x.createRadialGradient(g.w / 2, g.h * 0.55, Math.min(g.w, g.h) * 0.3,
      g.w / 2, g.h * 0.55, Math.max(g.w, g.h) * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.55)');
    x.fillStyle = vig;
    x.fillRect(0, 0, g.w, g.h);
  }

  function drawBase(g, pal) {
    const c = canvas(g.w, g.h);
    const x = c.getContext('2d');
    drawWall(x, g, pal);
    drawFloor(x, g, pal);
    shade(x, g);
    return c;
  }

  function drawRefl(g, stars, red) {
    const c = canvas(g.w, g.h);
    const x = c.getContext('2d');
    stars.forEach(s => {
      x.save();
      x.translate(s.x, g.horizon);
      x.scale(1, 5);
      const grad = x.createRadialGradient(0, 0, 0, 0, 0, s.r * 1.5);
      grad.addColorStop(0, red ? RED : s.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalAlpha = 0.5;
      x.fillStyle = grad;
      x.beginPath();
      x.arc(0, 0, s.r * 1.5, 0, TAU);
      x.fill();
      x.restore();
    });
    return c;
  }

  function travel(phase, off) {
    const f = phase + off;
    return 1 - (f - Math.floor(f));
  }

  function drawMarks(x, g, phase, a) {
    x.fillStyle = 'rgb(240,220,180)';
    for (let n = 0; n < 5; n++) {
      for (let row = 0; row < ROWS; row++) {
        const d = travel(phase, row / ROWS);
        x.globalAlpha = a * Math.min(1, (1 - d) / 0.15);
        ARROWS.forEach(l => {
          const p = g.lane((n - 2) * PITCH + l, d);
          const s = 0.035 * g.h * p.scale;
          x.beginPath();
          x.moveTo(p.x, p.y - s);
          x.lineTo(p.x + s * 0.6, p.y);
          x.lineTo(p.x - s * 0.6, p.y);
          x.closePath();
          x.fill();
        });
      }
    }
  }

  function drawJoints(x, g, phase) {
    x.strokeStyle = 'rgba(20,10,5,0.7)';
    x.lineWidth = 1;
    x.beginPath();
    for (let n = 0; n < 5; n++) {
      for (let p = 0; p < 10; p++) {
        for (let k = 0; k < 2; k++) {
          const l0 = (n - 2) * PITCH - HALF + p * 0.2;
          const d = travel(phase, ((p * 0.37 + n * 0.13) % 1) + k * 0.5);
          const a = g.lane(l0, d);
          const b = g.lane(l0 + 0.2, d);
          x.moveTo(a.x, a.y);
          x.lineTo(b.x, b.y);
        }
      }
    }
    x.stroke();
  }

  function drawWave(x, g, wave, p) {
    const X = wave * g.w;
    const grad = x.createLinearGradient(X - 0.2 * g.w, 0, X + 0.2 * g.w, 0);
    grad.addColorStop(0, 'rgba(255,240,210,0)');
    grad.addColorStop(0.5, 'rgba(255,240,210,0.2)');
    grad.addColorStop(1, 'rgba(255,240,210,0)');
    x.globalCompositeOperation = 'lighter';
    x.globalAlpha = p;
    x.fillStyle = grad;
    x.fillRect(X - 0.2 * g.w, 0, 0.4 * g.w, g.h);
  }

  function flicker(s, t) {
    return 0.9 + 0.07 * Math.sin(t * 0.0021 * (1 + s.i * 0.37) + s.i) + 0.05 * Math.sin(t * 0.0067 + s.i * 2.3);
  }

  function boost(s, wave) {
    if (wave < 0) return 0;
    const d = s.u - (2 * wave - 1);
    return Math.exp(-d * d / 0.05);
  }

  function ellipseSprite(rgb) {
    const c = canvas(64, 32);
    const x = c.getContext('2d');
    x.translate(32, 16);
    x.scale(1, 0.5);
    const grad = x.createRadialGradient(0, 0, 0, 0, 0, 32);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = grad;
    x.beginPath();
    x.arc(0, 0, 32, 0, TAU);
    x.fill();
    return c;
  }

  function glowSprite(rgb) {
    const c = canvas(128, 128);
    const x = c.getContext('2d');
    const grad = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, `rgba(${rgb},0.9)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = grad;
    x.fillRect(0, 0, 128, 128);
    return c;
  }

  function bodySprite(colors) {
    const c = canvas(SIZE, SIZE);
    const x = c.getContext('2d');
    const R = SIZE / 2;
    const grad = x.createRadialGradient(R * 0.6, R * 0.6, 0, R, R, R);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(0.6, colors[1]);
    grad.addColorStop(1, colors[2]);
    x.fillStyle = grad;
    x.beginPath();
    x.arc(R, R, R, 0, TAU);
    x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.22)';
    x.lineWidth = R * 0.05;
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      x.moveTo(R + Math.cos(k * 2.1) * R * 0.9, R + Math.sin(k * 2.1) * R * 0.9);
      x.quadraticCurveTo(R, R * (0.2 + 0.3 * k), R - Math.cos(k * 2.1) * R * 0.9, R - Math.sin(k * 2.1) * R * 0.9);
      x.stroke();
    }
    const gleam = x.createRadialGradient(R * 0.55, R * 0.5, 0, R * 0.55, R * 0.5, R * 0.22);
    gleam.addColorStop(0, 'rgba(255,255,255,0.95)');
    gleam.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gleam;
    x.beginPath();
    x.arc(R * 0.55, R * 0.5, R * 0.22, 0, TAU);
    x.fill();
    return c;
  }

  function make(w, h) {
    const horizon = h * (w < 600 ? 0.18 : 0.24);
    const vx = 0.72 * w;
    const vy = horizon - 0.04 * h;
    const cx = w / 2;
    const hw = HW_RATIO * w;
    const g = {
      w,
      h,
      horizon,
      lane(l, d) {
        const s = 1 / (1 + K * d);
        return { x: vx + (cx - vx + l * hw) * s, y: vy + (h - vy) * s, scale: s };
      }
    };
    const rand = rng(7);
    const stars = Array.from({ length: 7 }, (_, i) => {
      const r = Math.min(w, h) * (0.03 + 0.03 * rand());
      const x = w * (0.05 + 0.9 * rand());
      const y = horizon * (0.08 + 0.7 * rand());
      return { i, x, y, r, u: 2 * x / w - 1, color: COLORS[i % 3], rays: makeRays(rand) };
    });
    const assets = pal => ({
      base: drawBase(g, pal),
      refl: drawRefl(g, stars, pal === 'red'),
      stars: stars.map(s => drawStar(s.r, pal === 'red' ? RED : s.color, s.rays)),
      glow: glowSprite(GLOW[pal]),
      spots: SPOT[pal].map(ellipseSprite),
      body: bodySprite(BALL[pal])
    });
    const pals = { green: assets('green'), red: assets('red') };
    return {
      horizon,
      vanish: { x: vx, y: vy },
      lane: g.lane,
      mirror(ctx, m, state) {
        const R = m.d / 2;
        const pal = palette(state);
        const t = now(state);
        const tiles = TILES[pal];
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35;
        ctx.drawImage(pals[pal].glow, m.x - R * 1.8, m.y - R * 1.8, R * 3.6, R * 3.6);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal === 'red' ? '#7A1A22' : '#14161F';
        ctx.beginPath();
        ctx.arc(m.x, m.y, R, 0, TAU);
        ctx.fill();
        const hot = Math.floor(t / 150);
        for (let r = 0; r < TILE_ROWS; r++) {
          const lat = ((r + 0.5) / TILE_ROWS) * 2 - 1;
          for (let c = 0; c < TILE_COLS; c++) {
            const lon = ((c + 0.5) / TILE_COLS) * TAU + t * 0.0004;
            const z = Math.cos(lat) * Math.cos(lon);
            if (z <= 0) continue;
            const x = Math.cos(lat) * Math.sin(lon);
            const id = r * TILE_COLS + c;
            const light = clamp(0.3 + 0.7 * (-0.5 * x - 0.6 * lat + 0.6 * z));
            const flash = (hot + id * 7) % 97 === 0;
            const k = flash ? 1.6 : (0.25 + 0.75 * light) * (0.4 + 0.6 * z);
            const tw = R * (TAU / TILE_COLS) * z * 0.9;
            const th = R * (2 / TILE_ROWS) * 0.9;
            ctx.fillStyle = tint(tiles[id % tiles.length], k);
            ctx.fillRect(m.x + R * 0.92 * x - tw / 2, m.y + R * 0.92 * lat - th / 2, tw, th);
          }
        }
        const sh = ctx.createLinearGradient(m.x - R, m.y - R, m.x + R, m.y + R);
        sh.addColorStop(0, 'rgba(0,0,0,0)');
        sh.addColorStop(0.5, 'rgba(0,0,0,0.1)');
        sh.addColorStop(1, 'rgba(0,0,0,0.8)');
        ctx.fillStyle = sh;
        ctx.beginPath();
        ctx.arc(m.x, m.y, R, 0, TAU);
        ctx.fill();
        const gl = Math.min(20, R * 0.2);
        const gleam = ctx.createRadialGradient(m.x - R * 0.5, m.y - R * 0.5, 0, m.x - R * 0.5, m.y - R * 0.5, gl);
        gleam.addColorStop(0, 'rgba(255,255,255,0.95)');
        gleam.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gleam;
        ctx.beginPath();
        ctx.arc(m.x - R * 0.5, m.y - R * 0.5, gl, 0, TAU);
        ctx.fill();
      },
      spots(ctx, state) {
        const pal = palette(state);
        const t = state.spotT;
        for (let i = 0; i < SPOTS; i++) {
          const x = w * frac(i * 0.618 + t * 0.00003 * (1 + (i % 3)));
          const y = h * frac(i * 0.382 + t * 0.00002);
          const s = Math.min(w, h) * (0.04 + 0.03 * frac(i * 0.77));
          ctx.globalAlpha = state.dim * 0.35 * (0.5 + 0.5 * Math.sin(t * 0.003 + i));
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(-0.5);
          ctx.drawImage(pals[pal].spots[i % pals[pal].spots.length], -s, -s / 2, 2 * s, s);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      },
      ball(ctx, place, spin, state) {
        const R = w * 0.5 * place.scale;
        const pal = palette(state);
        ctx.fillStyle = state.tap ? 'rgba(0,0,0,0.175)' : 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(place.x + R * 0.3, place.y + R * 0.95, R * 1.1, R * 0.22, 0, 0, TAU);
        ctx.fill();
        ctx.drawImage(pals[pal].body, place.x - R, place.y - R, 2 * R, 2 * R);
        ctx.fillStyle = state.tap ? BALL[pal][1] : '#05050C';
        for (let k = 0; k < 3; k++) {
          const a = spin + k * TAU / 3;
          ctx.beginPath();
          ctx.arc(place.x + Math.cos(a) * R * 0.35, place.y + Math.sin(a) * R * 0.35, R * 0.1, 0, TAU);
          ctx.fill();
        }
      },
      paint(ctx, state) {
        const p = state.power;
        const t = now(state);
        const phase = state.roll / (0.5 * g.h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.drawImage(pals[palette(state)].base, 0, 0);
        drawJoints(ctx, g, phase);
        ctx.fillStyle = 'rgba(0,0,0,' + (0.88 * (1 - p)).toFixed(3) + ')';
        ctx.fillRect(0, 0, g.w, g.h);
        ctx.globalCompositeOperation = 'lighter';
        stars.forEach(s => {
          ctx.globalAlpha = clamp(p * flicker(s, t) * (0.8 + 0.6 * boost(s, state.wave)));
          const img = pals[palette(state)].stars[s.i];
          ctx.drawImage(img, s.x - img.width / 2, s.y - img.height / 2);
        });
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.8 * p;
        ctx.drawImage(pals[palette(state)].refl, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        drawMarks(ctx, g, phase, 0.6 * p);
        if (state.wave >= 0) drawWave(ctx, g, state.wave, p);
        ctx.globalAlpha = 1;
      }
    };
  }

  window.Scene3 = { make };
})();
});

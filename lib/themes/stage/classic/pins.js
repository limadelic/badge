themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const PAD_X = 120, FOOT_Y = 320, PIN_W = 240, PIN_H = 340;
  const RED = '#FF4438';
  const STAR_COLORS = ['#FF4FA3', '#2FE6D6', '#FFC24B'];
  const GRAVITY = 1800;
  const ROW_DX = 130, ROW_DY = 95;
  const ROWCOL = [[0, 0], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2], [3, 3]];
  const VEINS = [
    [-80, -20, -40, -60, 20, -40, 75, -10],
    [-60, 50, -20, 20, 30, 30, 80, 60],
    [-30, -80, -10, -30, 10, -50, 40, -85],
    [-85, 30, -40, 40, -10, 10, 20, -10],
    [10, 85, 30, 50, 50, 30, 80, 40]
  ];

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function slot(place, k) {
    const row = ROWCOL[k][0], col = ROWCOL[k][1];
    return {
      x: place.x + (col - row / 2) * ROW_DX * place.scale,
      y: place.y - row * ROW_DY * place.scale,
      s: place.scale * (1 - 0.05 * row)
    };
  }

  function pinPath(g) {
    g.beginPath();
    g.moveTo(-30, 0);
    g.lineTo(30, 0);
    g.bezierCurveTo(34, -30, 56, -70, 56, -120);
    g.bezierCurveTo(57, -160, 26, -185, 22, -205);
    g.bezierCurveTo(20, -225, 26, -240, 25, -262);
    g.bezierCurveTo(24, -290, 12, -300, 0, -300);
    g.bezierCurveTo(-12, -300, -24, -290, -25, -262);
    g.bezierCurveTo(-26, -240, -20, -225, -22, -205);
    g.bezierCurveTo(-26, -185, -57, -160, -56, -120);
    g.bezierCurveTo(-56, -70, -34, -30, -30, 0);
    g.closePath();
  }

  function pinBody(g) {
    const gr = g.createLinearGradient(-58, 0, 58, 0);
    gr.addColorStop(0, '#7D7567');
    gr.addColorStop(0.5, '#F4EFE2');
    gr.addColorStop(1, '#7D7567');
    g.fillStyle = gr;
    pinPath(g);
    g.fill();
  }

  function pinDetails(g, red) {
    const band = red ? RED : '#2FE6D6';
    const left = red ? RED : '#FF4FA3';
    const right = red ? RED : '#2FE6D6';
    g.save();
    pinPath(g);
    g.clip();
    const top = g.createLinearGradient(0, -300, 0, -150);
    top.addColorStop(0, 'rgba(255,255,255,0.35)');
    top.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = top;
    g.fillRect(-60, -300, 120, 150);
    g.fillStyle = band;
    g.fillRect(-60, -228, 120, 8);
    g.fillRect(-60, -214, 120, 8);
    g.globalAlpha = 0.7;
    g.fillStyle = left;
    g.fillRect(-54, -150, 4, 130);
    g.fillStyle = right;
    g.fillRect(50, -150, 4, 130);
    g.restore();
  }

  function makePin(red) {
    const c = canvas(PIN_W, PIN_H);
    const g = c.getContext('2d');
    g.translate(PAD_X, FOOT_Y);
    if (red) {
      g.shadowColor = RED;
      g.shadowBlur = 24;
    }
    pinBody(g);
    g.shadowBlur = 0;
    pinDetails(g, red);
    return c;
  }

  function makeStreak(rgb) {
    const c = canvas(12, 120);
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 120);
    grad.addColorStop(0, `rgba(${rgb},0)`);
    grad.addColorStop(0.5, `rgba(${rgb},1)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(5, 0, 2, 120);
    return c;
  }

  function makeStar(color) {
    const c = canvas(120, 120);
    const g = c.getContext('2d');
    g.translate(60, 60);
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 20 : 50;
      const a = i * Math.PI / 8;
      g.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    g.closePath();
    g.shadowColor = color;
    g.shadowBlur = 16;
    g.fillStyle = color;
    g.fill();
    g.shadowBlur = 0;
    const core = g.createRadialGradient(0, 0, 0, 0, 0, 40);
    core.addColorStop(0, 'rgba(255,255,255,0.9)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core;
    g.fill();
    return c;
  }

  function veins(g) {
    g.save();
    g.beginPath();
    g.arc(0, 0, 85, 0, 2 * Math.PI);
    g.clip();
    g.strokeStyle = 'rgba(96,130,220,0.45)';
    g.lineWidth = 2;
    VEINS.forEach(function (v) {
      g.beginPath();
      g.moveTo(v[0], v[1]);
      g.bezierCurveTo(v[2], v[3], v[4], v[5], v[6], v[7]);
      g.stroke();
    });
    g.restore();
  }

  function makeMarble(red) {
    const c = canvas(190, 190);
    const g = c.getContext('2d');
    g.translate(95, 95);
    const body = g.createRadialGradient(-25, -30, 10, 0, 0, 85);
    body.addColorStop(0, red ? '#E0423A' : '#2A3F86');
    body.addColorStop(0.7, red ? '#7A0F16' : '#16224F');
    body.addColorStop(1, red ? '#2A0206' : '#0B1230');
    g.fillStyle = body;
    g.beginPath();
    g.arc(0, 0, 85, 0, 2 * Math.PI);
    g.fill();
    veins(g);
    const shine = g.createRadialGradient(-30, -35, 2, -30, -35, 30);
    shine.addColorStop(0, red ? 'rgba(255,79,163,0.25)' : 'rgba(255,255,255,0.95)');
    shine.addColorStop(1, red ? 'rgba(255,79,163,0)' : 'rgba(255,255,255,0)');
    g.fillStyle = shine;
    g.beginPath();
    g.arc(-30, -35, 30, 0, 2 * Math.PI);
    g.fill();
    return c;
  }

  function drawShadow(ctx, place) {
    const s = place.scale;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 100);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(place.x, place.y + 85 * s);
    ctx.scale(s, 0.22 * s);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  function drawHoles(ctx, spin) {
    for (let i = 0; i < 3; i++) {
      const a = spin + i * 2 * Math.PI / 3;
      const d = Math.cos(a);
      if (d <= 0) continue;
      ctx.fillStyle = '#05080F';
      ctx.beginPath();
      ctx.ellipse(45 * Math.sin(a), -20, 10 * d, 10, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  function make(width) {
    const LIMIT = width <= 600 ? 160 : 400;
    const pin = makePin(false);
    const redPin = makePin(true);
    const stars = STAR_COLORS.map(makeStar);
    const streaks = [[255, 255, 255], [255, 194, 75], [255, 68, 56]].map(makeStreak);
    const redStreaks = [[255, 68, 56], [179, 34, 28], [42, 2, 6]].map(makeStreak);
    const marbles = { blue: makeMarble(false), red: makeMarble(true) };
    let flying = [];
    let lastRed = [];
    let keep = [];

    function add(img, ox, oy, x, y, vx, vy, s0, s1, growMs, life, big) {
      const item = {
        img: img, ox: ox, oy: oy, x: x, y: y, vx: vx, vy: vy,
        rot: 0, vr: rand(-1, 1) * Math.PI / (2 * (life / 1000) * (1 + 2 * s1)), s0: s0, s1: s1, scale: s0,
        growMs: growMs, life: life, age: 0, alpha: 1, big: !!big, guard: false
      };
      flying.push(item);
      if (flying.length > LIMIT) flying.splice(0, flying.length - LIMIT);
      if (flying.filter(f => f.big).length > 10) flying.splice(flying.findIndex(f => f.big), 1);
      return item;
    }

    function rackBox(place) {
      const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
      for (let k = 0; k < 10; k++) {
        const p = slot(place, k);
        box.left = Math.min(box.left, p.x - PAD_X * p.s);
        box.right = Math.max(box.right, p.x + PAD_X * p.s);
        box.top = Math.min(box.top, p.y - FOOT_Y * p.s);
        box.bottom = Math.max(box.bottom, p.y + (PIN_H - FOOT_Y) * p.s);
      }
      return box;
    }

    function rack(ctx, place, standing, red, power) {
      lastRed = red;
      for (let k = 9; k >= 0; k--) {
        if (!standing[k]) continue;
        const p = slot(place, k);
        ctx.save();
        ctx.globalAlpha = red[k] ? 0.6 + 0.4 * power : 1;
        ctx.translate(p.x, p.y);
        ctx.scale(p.s, p.s);
        ctx.drawImage(red[k] ? redPin : pin, -PAD_X, -FOOT_Y);
        ctx.restore();
      }
    }

    function ball(ctx, place, spin, red) {
      drawShadow(ctx, place);
      ctx.save();
      ctx.translate(place.x, place.y);
      ctx.scale(place.scale, place.scale);
      ctx.drawImage(marbles[red ? 'red' : 'blue'], -95, -95);
      drawHoles(ctx, spin);
      ctx.restore();
    }

    function knock(place, downs, strength, from, life = 2200) {
      downs.forEach(function (k) {
        const p = slot(place, k);
        const x = p.x, y = p.y - 150 * p.s;
        const dx = x - from.x, dy = y - from.y;
        const len = Math.hypot(dx, dy) || 1;
        const v = rand(500, 900) * strength;
        const grow = Math.random() < 0.5 ? 1.5 : 0.9;
        add(lastRed[k] ? redPin : pin, -PAD_X, -170, x, y,
          dx / len * v, dy / len * v - 300 * strength, p.s, p.s * grow, 1000, life).guard = true;
      });
    }

    function shower(w, h, from, count, red) {
      const T = 1.2;
      for (let i = 0; i < count; i++) {
        const tx = rand(0, w), ty = rand(0, h);
        const vx = (tx - from.x) / T;
        const vy = (ty - from.y - 0.5 * GRAVITY * T * T) / T;
        const s1 = rand(0.2, 0.9);
        if (i % 3 === 0) {
          add(red ? redPin : pin, -PAD_X, -170, from.x, from.y, vx, vy, 0.05, s1, 1200, 1800);
        } else {
          add(pick(red ? redStreaks : stars), -6, -60, from.x, from.y, vx, vy, 0.3, 0.6, 1200, 1800);
        }
      }
    }

    function burst(from, count, red) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * 2 * Math.PI + rand(-0.2, 0.2);
        const v = rand(600, 800);
        const vx = Math.cos(a) * v, vy = Math.sin(a) * v;
        if (i % 3 === 0) {
          add(red ? redPin : pin, -PAD_X, -170, from.x, from.y, vx, vy, 0.15, 0.3, 200, 1200);
        } else {
          add(pick(red ? redStreaks : stars), -6, -60, from.x, from.y, vx, vy, 0.3, 0.5, 200, 1200);
        }
      }
    }

    function blast(from, large, small, lo = 80, hi = 140, red = false, life = 1800) {
      const n = large + small;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI;
        const v = rand(300, 600);
        const x = from.x + Math.cos(a) * 20, y = from.y + Math.sin(a) * 20;
        const vx = Math.cos(a) * v, vy = Math.sin(a) * v;
        if (i < large) {
          const s = rand(lo, hi) / PIN_W;
          add(red ? redPin : pin, -PAD_X, -170, x, y, vx, vy, s, s, 200, life, true);
        } else {
          add(red ? redPin : pin, -PAD_X, -170, x, y, vx, vy, 60 / PIN_W, 60 / PIN_W, 200, life);
        }
      }
    }

    function waterfall(x, y, width, count) {
      for (let i = 0; i < count; i++) {
        add(pick(streaks), -6, -60, rand(x - width / 2, x + width / 2), y, rand(-30, 30), rand(0, 80), 0.3, 0.6, 1, 1800);
      }
    }

    function guard(f) {
      const r = 210 * f.scale;
      return keep.reduce(function (a, k) {
        const gx = Math.max(k.left - f.x - r, 0, f.x - r - k.right);
        const gy = Math.max(k.top - f.y - r, 0, f.y - r - k.bottom);
        return Math.min(a, Math.max(0, Math.min(1, (Math.hypot(gx, gy) - 12) / 40)));
      }, 1);
    }

    function step(dt) {
      const sec = dt / 1000;
      flying.forEach(function (f) {
        f.age += dt;
        f.x += f.vx * sec;
        f.y += f.vy * sec;
        f.vy += GRAVITY * sec;
        f.rot += f.vr * sec;
        f.scale = f.s0 + (f.s1 - f.s0) * Math.min(1, f.age / f.growMs);
        const hold = f.life * 0.75;
        f.alpha = Math.max(0, Math.min(1, 1 - (f.age - hold) / (f.life - hold)));
        if (f.guard) f.alpha = Math.min(f.alpha, guard(f));
      });
      flying = flying.filter(function (f) {
        return f.age < f.life;
      });
    }

    function fly(ctx) {
      flying.forEach(function (f) {
        if (!f.alpha) return;
        ctx.save();
        ctx.globalAlpha = f.alpha;
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(f.scale, f.scale);
        ctx.drawImage(f.img, f.ox, f.oy);
        ctx.restore();
      });
    }

    function busy() {
      return flying.length > 0;
    }

    function count() {
      return flying.length;
    }

    return { rackBox: rackBox, rack: rack, ball: ball, knock: knock, shower: shower, burst: burst, blast: blast, waterfall: waterfall, step: step, fly: fly, busy: busy, count: count, clear: () => { flying = [] }, setKeep: boxes => { keep = boxes } };
  }

  window.Pins = { make: make };
})();
});

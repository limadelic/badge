themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LANES = [0, 0.25, 0.5, 0.75, 1];
  const BALL_MS = 700;
  const RESTAND_MS = 1100;
  const TOUCH_COUNT = 8;
  const S = {
    text: '', fit: '0', numRed: false, swing: null, broken: [], shockAt: -Infinity, sign: null, ball: null,
    powerTarget: 1, power: 1, t: 0, push: 0,
    standing: Array(10).fill(true), red: Array(10).fill(false), fallen: Array(10).fill(false),
    waveAt: -Infinity, flashAt: -Infinity, shake: { start: -Infinity, strength: 0 },
    opening: false, words: true, downAt: -Infinity,
    lit: 0, drop: 1, numScale: 1, signScale: 1, giant: null, hue: null, rainbow: false, bursts: [], alarm: false, signAt: 0, gball: null
  };
  const HUES = ['47,230,214', '255,200,60', '80,255,120', '60,200,255', '200,100,255', '255,120,220'];
  const GROUND = 'rgba(8,6,16,0.88)';
  let canvas, ctx, W, H, dpr, scene, band, bar, passed, bandEl, neon, pins, last = 0, running = false, stopped = false, failed = false, frameId = 0;
  let sprites = null, amb = null;

  const now = () => performance.now();
  const clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));
  const tone = () => (S.alarm ? sprites.red : sprites.deep);
  const beamTone = () => (S.alarm ? 'rgba(255,60,60,0.10)' : 'rgba(140,20,30,0.12)');
  const downs = () => S.fallen.flatMap((f, i) => f ? [i] : []);
  const pinScale = () => (W < 600 ? 1.1 : 0.55);
  const placeOf = lane => {
    const p = scene.lane(lane, 1);
    return { x: p.x, y: p.y, scale: p.scale * pinScale() };
  };
  const rackPlace = () => placeOf(0);
  const waveValue = (n) => {
    const e = n - S.waveAt;
    return e < 700 ? e / 700 : -1;
  };
  const neonState = (n) => ({
    power: S.power, red: S.numRed, broken: S.broken, t: S.t, wave: waveValue(n), hue: S.hue
  });
  const swingAngle = () => (S.swing === null ? 0 : S.swing * Math.PI / 180);
  const sceneState = (n) => ({
    power: S.power, roll: S.push + window.scrollY * 0.6 + S.t * 0.006,
    t: S.t, wave: waveValue(n), red: S.numRed
  });
  const shakeOffset = (n) => {
    const e = n - S.shake.start;
    if (e >= 250) return { x: 0, y: 0 };
    const a = 6 * S.shake.strength * (1 - e / 250);
    return { x: a * Math.sin(e * 0.2), y: a * Math.cos(e * 0.25) };
  };

  const wide = () => W >= 900;

  function measureBand() {
    const b = bar();
    const v = passed();
    const e = wide() ? bandEl() : null;
    const top = (b ? b.bottom : 0) + (wide() ? 12 : 8);
    if (e) return { top, bottom: Math.max(top, e.bottom - 12) };
    const bottom = (v ? v.top : H) - 8;
    return { top, bottom: Math.max(top, bottom) };
  }

  function numberRect() {
    const phone = W < 600;
    const left = phone ? 16 : 32;
    const availW = phone ? W - 32 : W * 0.58;
    const room = availW / (W >= 900 ? 1.15 : 1);
    const sway = wide() ? 0 : availW / 2 * Math.sin(8 * Math.PI / 180);
    const bh = band.bottom - band.top - sway;
    const natW = neon.width(S.fit, bh);
    let h = bh;
    let sx = 1;
    if (natW > room) h = bh * room / natW;
    else sx = Math.min(1.45, room / natW);
    const w = neon.width(S.fit, h) * sx;
    const top = band.top + (bh - h) / 2;
    return { left, top, right: left + w, bottom: top + h, width: w, height: h, sx };
  }

  function drawCable(x, y) {
    ctx.strokeStyle = 'rgba(200,200,210,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, band.top);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function drawNumber(r, n) {
    if (S.swing !== null) drawCable(r.left, r.top);
    ctx.save();
    ctx.translate(r.left, r.bottom);
    ctx.rotate(swingAngle());
    ctx.translate(r.width / 2, -r.height / 2);
    ctx.scale(r.sx * S.numScale, S.numScale);
    neon.number(ctx, S.text, { x: -r.width / (2 * r.sx), y: -r.height / 2, h: r.height }, neonState(n));
    ctx.restore();

  }

  const contactWidth = () => Math.min(300, Math.max(200, W * 0.5));

  function giantPlace(q) {
    const f = Math.max(0, q - 1);
    const width = q <= 1 ? W + (contactWidth() - W) * q : contactWidth() * (1 - 0.6 * f);
    return { x: W / 2, y: H * (0.95 - 0.4 * Math.min(q, 1) - 0.1 * f), scale: width / W };
  }

  function drawGiantBall(n) {
    if (S.gball === null) return;
    scene.ball(ctx, giantPlace(S.gball), S.gball * 12, sceneState(n));
  }

  function drawGiant(n) {
    if (S.giant === null) return;
    const R = H * 0.12 + S.giant * W * 0.9;
    scene.ball(ctx, { x: W / 2, y: H * 0.8, scale: R / (W * 0.5) }, S.giant * 12, sceneState(n));
  }

  function drawLanes() {
    for (let l = 0; l < S.lit; l++) {
      const p = placeOf(LANES[l]);
      const img = S.rainbow ? sprites.hues[(l + Math.floor(S.t / 333)) % HUES.length] : (S.numRed ? tone() : sprites.white);
      ctx.drawImage(img, p.x - 60 * p.scale, p.y - 90 * p.scale, 120 * p.scale, 180 * p.scale);
    }
  }

  function drawBursts() {
    S.bursts = S.bursts.filter(b => S.t - b.t < 900);
    S.bursts.forEach(b => {
      const e = (S.t - b.t) / 900;
      const R = Math.min(W, H) * 0.35 * e;
      ctx.globalAlpha = 1 - e;
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        const x = b.x + Math.cos(a) * R;
        const y = b.y + Math.sin(a) * R;
        ctx.drawImage(S.numRed ? sprites.red : sprites.hues[b.hue], x - 24, y - 24, 48, 48);
      }
    });
    ctx.globalAlpha = 1;
  }

  const lookup = sel => {
    const el = typeof document.querySelector === 'function' ? document.querySelector(sel) : null;
    return el ? el.getBoundingClientRect() : null;
  };

  function pinsRect() {
    const p = rackPlace();
    return {
      left: p.x - 245 * p.scale, right: p.x + 245 * p.scale,
      top: p.y - 557 * p.scale, bottom: p.y + 20 * p.scale
    };
  }

  function signGeom(r) {
    if (W < 600) {
      const size = r.height * 0.35 * S.signScale;
      return { x: r.left, base: r.top - size * 0.5, size };
    }
    const top = (bar() || { bottom: 0 }).bottom + 20;
    const verdict = passed();
    let size = Math.min(r.height * 0.35, pinsRect().top - 24 - top);
    if (verdict) size = Math.min(size, verdict.top - 8 - top);
    size = Math.max(0, size) * S.signScale;
    return { x: r.right + 32, base: top + 0.8 * size, size };
  }

  function signRect(r) {
    if (S.sign === null) return null;
    const g = signGeom(r);
    ctx.font = `700 ${g.size}px Arial, system-ui, sans-serif`;
    const w = ctx.measureText(S.sign).width;
    return {
      left: g.x, top: g.base - 0.8 * g.size, right: g.x + w,
      bottom: g.base + 0.2 * g.size, width: w, height: g.size
    };
  }

  function drawSign(r, n) {
    if (S.sign === null) return;
    if (S.sign === 'STRIKE') {
      neon.strike(ctx, S.sign, { x: r.left, y: r.top, w: r.width, h: r.height }, { t: S.t, struckAt: S.signAt });
      return;
    }
    const g = signGeom(r);
    neon.sign(ctx, S.sign, g.x, g.base, g.size, neonState(n));
  }

  function drawFlash(p, n) {
    const e = n - S.flashAt;
    if (e >= 120) return;
    ctx.globalAlpha = 1 - e / 120;
    ctx.fillStyle = S.numRed ? '#FF4438' : '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 90 * p.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBall(n) {
    if (S.ball === null) return;
    const b = S.ball;
    scene.ball(ctx, scene.lane(b.gutter ? 1.15 : b.lane, b.depth), b.spin, sceneState(n));
  }

  function glowSprite(rgb) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  }

  function mirror(r) {
    const free = W - r.right;
    const side = S.text.length <= 2 && free >= 126;
    const d = Math.min(200, Math.max(110, W * 0.28), band.bottom - band.top, side ? free - 16 : Infinity);
    const x = side ? (r.right + W) / 2 : (r.left + r.right) / 2;
    return { x, y: -d + S.drop * (band.top + d / 2 + d), d };
  }

  function drawMirror(m, n) {
    const R = m.d / 2;
    ctx.strokeStyle = 'rgba(200,200,210,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m.x, 0);
    ctx.lineTo(m.x, m.y - R);
    ctx.stroke();
    scene.mirror(ctx, m, sceneState(n));
  }

  function beam(x, y, a, half, len) {
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    const px = -Math.sin(a) * half;
    const py = Math.cos(a) * half;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex + px, ey + py);
    ctx.lineTo(ex - px, ey - py);
    ctx.closePath();
    ctx.fill();
  }

  function drawBeams(m) {
    ctx.fillStyle = S.numRed ? beamTone() : 'rgba(255,255,255,0.10)';
    for (let k = 0; k < 3; k++) {
      beam(m.x, m.y, -Math.PI / 2 + 0.7 * Math.sin(S.t * 0.0005 * (k + 1) + k * 2), W * 0.06, H * 1.3);
    }
  }

  function alarmXs() {
    return S.text.length <= 2 ? [W * 0.96] : [W * 0.04, W * 0.96];
  }

  function drawAlarm() {
    if (!S.alarm) return;
    alarmXs().forEach((x, k) => {
      ctx.fillStyle = 'rgba(255,60,60,0.12)';
      beam(x, band.top, Math.PI / 2 + 0.9 * Math.sin(S.t * 0.0012 + k * Math.PI), W * 0.1, H * 1.3);
      ctx.drawImage(sprites.red, x - 24, band.top - 24, 48, 48);
    });
  }

  function drawShock() {
    const e = (S.t - S.shockAt) / 900;
    if (e < 0 || e >= 1) return;
    ctx.globalAlpha = 1 - e;
    LANES.forEach(l => {
      const p = scene.lane(l, e);
      const size = Math.min(100, 120 * p.scale);
      ctx.drawImage(S.numRed ? sprites.red : sprites.hot, p.x - size / 2, p.y - size / 2, size, size);
    });
    ctx.globalAlpha = 1;
  }

  function perimeter(r, s) {
    const w = r.width, h = r.height;
    if (s < w) return { x: r.left + s, y: r.top };
    if (s < w + h) return { x: r.right, y: r.top + s - w };
    if (s < 2 * w + h) return { x: r.right - (s - w - h), y: r.bottom };
    return { x: r.left, y: r.bottom - (s - 2 * w - h) };
  }

  function drawBulbs(r) {
    const n = Math.ceil(2 * (r.width + r.height) / 26);
    const P = 2 * (r.width + r.height);
    for (let i = 0; i < n; i++) {
      const p = perimeter(r, (i / n) * P);
      ctx.globalAlpha = (i + Math.floor(S.t / 150)) % 3 === 0 ? 1 : 0.25;
      ctx.drawImage(S.numRed ? tone() : sprites.bulb, p.x - 6, p.y - 6, 12, 12);
    }
    ctx.globalAlpha = 1;
  }

  function drawGround(b) {
    const pad = 12;
    ctx.save();
    ctx.fillStyle = GROUND;
    ctx.shadowColor = GROUND;
    ctx.shadowBlur = 24 * dpr;
    ctx.shadowOffsetX = (W + 100) * dpr;
    ctx.fillRect(b.left - pad - W - 100, b.top - pad, b.width + 2 * pad, b.height + 2 * pad);
    ctx.restore();
  }

  function drawGrounds() {
    const b = bar();
    if (b) drawGround(b);
    if (passed() && S.words) drawGround(passed());
  }

  const laneOf = l => (l === 0 ? S : amb.lanes[l]);

  function startBall() {
    const choices = S.opening ? [1, 2, 3, 4] : [0, 1, 2, 3, 4];
    let lane;
    do lane = choices[Math.floor(Math.random() * choices.length)]; while (lane === amb.last);
    amb.last = lane;
    amb.balls = [{ lane, start: S.t }];
    amb.next = S.t + 800 + Math.random() * 400;
  }

  function hitLane(l) {
    const L = laneOf(l);
    const down = L.standing.flatMap((up, i) => (up && Math.random() < 0.6 ? [i] : []));
    pins.knock(placeOf(LANES[l]), down, 0.5, placeOf(LANES[l]));
    L.standing = L.standing.map((up, i) => up && !down.includes(i));
    L.downAt = S.t;
  }

  function restand(L) {
    if (L.standing.some(up => !up) && S.t - L.downAt >= RESTAND_MS) L.standing = Array(10).fill(true);
  }

  function updateAmbient() {
    if (amb.balls.length === 0 && S.t >= amb.next) startBall();
    amb.balls.filter(b => S.t - b.start >= BALL_MS).forEach(b => hitLane(b.lane));
    amb.balls = amb.balls.filter(b => S.t - b.start < BALL_MS);
    if (!S.opening) restand(S);
    amb.lanes.slice(1).forEach(restand);
  }

  function drawAmbient() {
    if (amb === null) return;
    amb.lanes.forEach((L, l) => {
      if (l === 0) return;
      pins.rack(ctx, placeOf(LANES[l]), L.standing, Array(10).fill(false), S.power);
    });
    amb.balls.forEach(b => pins.ball(ctx, scene.lane(LANES[b.lane], (S.t - b.start) / BALL_MS), 0.2, S.numRed));
  }

  function paint(n) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const off = shakeOffset(n);
    ctx.save();
    ctx.translate(off.x, off.y);
    scene.paint(ctx, sceneState(n));
    const r = numberRect();
    const m = mirror(r);
    drawBeams(m);
    drawAlarm();
    scene.spots(ctx, sceneState(n));
    drawMirror(m, n);
    drawLanes();
    drawShock();
    const rp = rackPlace();
    drawAmbient();
    pins.rack(ctx, rp, S.standing, S.red, S.power);
    drawFlash(rp, n);
    drawBall(n);
    drawGiantBall(n);
    drawGiant(n);
    drawBursts();
    pins.fly(ctx);
    ctx.restore();
    drawGrounds();
    drawNumber(r, n);
    drawBulbs(r);
    drawSign(r, n);
  }

  function frame() {
    const n = now();
    const dt = last ? Math.min(n - last, 100) : 0;
    last = n;
    S.t += dt;
    S.power += clamp(S.powerTarget - S.power, dt / 120);
    S.push *= 0.94;
    pins.step(dt);
    if (amb !== null) updateAmbient();
    paint(n);
  }

  function kick() {
    if (REDUCED) frame();
  }

  function loop() {
    if (stopped || document.hidden) {
      running = false;
      return;
    }
    try {
      frame();
    } catch (e) {
      if (!failed) console.error(e);
      failed = true;
    }
    frameId = requestAnimationFrame(loop);
  }

  function run() {
    if (REDUCED || running || stopped || document.hidden) return;
    running = true;
    frameId = requestAnimationFrame(loop);
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    scene = window.Scene3.make(W, H);
    band = measureBand();
    sprites = sprites || {
      white: glowSprite('255,255,255'), red: glowSprite('255,60,60'), deep: glowSprite('140,20,30'),
      hot: glowSprite('255,245,235'), bulb: glowSprite('255,210,90'),
      hues: HUES.map(glowSprite)
    };
    kick();
  }

  window.Alley = {
    power(level) {
      S.powerTarget = level;
      kick();
    },
    fit(text) {
      S.fit = text;
      kick();
    },
    number(text, o) {
      S.text = text;
      S.numRed = !!(o && o.red);
      kick();
    },
    hang(deg) {
      S.swing = deg;
      kick();
    },
    breakTube(i) {
      S.broken.push(i);
      kick();
    },
    alarm(on) {
      S.alarm = !!on;
      kick();
    },
    shock() {
      S.shockAt = S.t;
      kick();
    },
    waterfall(count) {
      const r = numberRect();
      pins.waterfall(r.left + r.width / 2, r.top, r.width, count);
      kick();
    },
    touch(x, y) {
      pins.burst({ x, y }, TOUCH_COUNT, S.numRed);
      kick();
    },
    pins(list) {
      list.forEach((up, i) => {
        if (S.standing[i] && !up) S.fallen[i] = true;
      });
      S.standing = list.slice();
      kick();
    },
    red(list) {
      S.red = list.slice();
      kick();
    },
    ball(b) {
      S.ball = b;
      kick();
    },
    hit(strength) {
      pins.knock(rackPlace(), downs(), strength, scene.lane(0, 1));
      S.fallen = Array(10).fill(false);
      S.flashAt = now();
      S.shake = { start: now(), strength };
      kick();
    },
    shower(count) {
      pins.shower(W, H, rackPlace(), count, S.numRed);
      kick();
    },
    sign(text) {
      S.sign = text;
      S.signAt = S.t;
      kick();
    },
    wave() {
      S.waveAt = now();
      kick();
    },
    roll(speed) {
      S.push += speed;
      kick();
    },
    opening(on) {
      S.opening = on;
      kick();
    },
    words(on) {
      S.words = on;
      kick();
    },
    lit(n) {
      S.lit = n;
      kick();
    },
    drop(p) {
      S.drop = p;
      kick();
    },
    throwAll() {
      if (amb !== null) amb.balls = LANES.map((_, l) => ({ lane: l, start: S.t }));
      kick();
    },
    numScale(k) {
      S.numScale = k;
      kick();
    },
    signScale(k) {
      S.signScale = k;
      kick();
    },
    giant(p) {
      S.giant = p;
      kick();
    },
    giantBall(p) {
      S.gball = p;
      kick();
    },
    numHue(h) {
      S.hue = h;
      kick();
    },
    rainbow(on) {
      S.rainbow = !!on;
      kick();
    },
    burst(x, y, hue) {
      S.bursts.push({ x, y, hue, t: S.t });
      kick();
    },
    shake(strength) {
      S.shake = { start: now(), strength };
      kick();
    }
  };

  window.Rain = {
    start(c, o) {
      canvas = c;
      ctx = c.getContext('2d');
      bar = o.bar || (() => lookup('.bar'));
      passed = o.passed || (() => lookup('.verdict'));
      bandEl = o.band || (() => lookup(".band"));
      neon = window.Neon2.make();
      pins = window.Pins.make(window.innerWidth);
      amb = REDUCED ? null : { next: 0, balls: [], last: 0, lanes: LANES.map(() => ({ standing: Array(10).fill(true), downAt: -Infinity })) };
      S.text = o.number;
      S.fit = o.number;
      S.numRed = !!o.failed;
      canvas.style.position = 'fixed';
      canvas.style.left = '0';
      canvas.style.top = '0';
      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('scroll', kick);
      document.addEventListener('visibilitychange', run);
      stopped = false;
      run();
      return {
        numberRect,
        mirrorRect: () => {
          const m = mirror(numberRect());
          return { left: m.x - m.d / 2, right: m.x + m.d / 2, top: m.y - m.d / 2, bottom: m.y + m.d / 2 };
        },
        signRect: () => signRect(numberRect()),
        pinsRect,
        unmount() {
          stopped = true;
          running = false;
          cancelAnimationFrame(frameId);
          window.removeEventListener('resize', resize);
          window.removeEventListener('scroll', kick);
          document.removeEventListener('visibilitychange', run);
        }
      };
    }
  };
})();
});

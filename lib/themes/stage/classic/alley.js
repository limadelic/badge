themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LANES = [0, 0.25, 0.5, 0.75, 1];
  const GREEN_BALLS_AT = 8000;
  const BALL_MS = 700;
  const rand = (a, b) => a + (b - a) * Math.random();
  const RESTAND_MS = 1100;
  const S = {
    text: '', fit: '0', boxText: '0', boxRed: false, numRed: false, swing: null, broken: [], shockAt: -Infinity, sign: null, ball: null, drift: false,
    powerTarget: 1, power: 1, t: 0, push: 0,
    standing: Array(10).fill(true), red: Array(10).fill(false), fallen: Array(10).fill(false),
    waveAt: -Infinity, flashAt: -Infinity, shake: { start: -Infinity, strength: 0 },
    opening: false, words: true, downAt: -Infinity, rest: 1, frozen: 0, haze: false,
    lit: 0, drop: 1, numScale: 1, signScale: 1, giant: null, hue: null, rainbow: false, floorFrom: 0, tOff: 0, bursts: [], shells: [], fallAt: null, fallN: 0, rings: [], sparked: false, alarm: false, signAt: 0, gball: null, tip: null
  };
  const HUES = ['47,230,214', '255,200,60', '80,255,120', '60,200,255', '200,100,255', '255,120,220'];
  const GROUND = 'rgba(8,6,16,0.88)';
  let canvas, ctx, W, H, dpr, scene, band, bar, passed, bandEl, neon, pins, last = 0, running = false, stopped = false, failed = false, frameId = 0, holding = false, shown = -Infinity;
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
  const rackPlace = () => room().rackPlace;
  function room() {
    const r = numberRect();
    const v = passed();
    const b = measureBand();
    const wideRoom = wide();
    const stage = wideRoom
      ? { left: Math.max(W / 2, r.right + 220), right: W, top: b.top, bottom: v ? Math.min(b.bottom, v.top - 8) : b.bottom }
      : oneRed()
        ? { left: r.right + 12, right: W, top: b.top, bottom: v ? v.top - 8 : b.bottom - 56 }
        : { left: 0, right: W, top: r.bottom + 8, bottom: v ? v.top - 8 : b.bottom - 56 };
    const height = wideRoom ? Math.min(180, stage.bottom - stage.top) : 110;
    const unit = pins.rackBox({ x: 0, y: 0, scale: 1 });
    const scale = height / (unit.bottom - unit.top);
    const x = (stage.left + stage.right) / 2;
    const y = (oneRed() ? 330 : stage.bottom) - pins.rackBox({ x: 0, y: 0, scale }).bottom;
    const rackPlace = { x, y, scale };
    return { number: r, verdict: v, stage, rack: pins.rackBox(rackPlace), rackPlace };
  }
  const waveValue = (n) => {
    const e = n - S.waveAt;
    return e < 700 ? e / 700 : -1;
  };
  const oneRed = () => !wide() && S.boxRed && [...S.boxText].length === 1;
  const boxHeight = () => (oneRed() ? 170 : wide() ? band.bottom - band.top : Math.min(110, band.bottom - band.top));
  const neonOpts = () => ({
    height: neon ? numberRect().height : boxHeight(),
    red: S.numRed,
    strike: true
  });
  const numberRoom = r => Math.min(W - 32, W - 16 - r.left - (W >= 900 ? 220 : 0));

  const neonState = (n) => ({
    power: S.power, red: S.numRed, broken: S.broken, t: S.rest > 0 ? S.t : S.frozen, wave: waveValue(n), hue: S.hue
  });
  const swingAngle = () => (S.swing === null ? 0 : S.swing * Math.PI / 180);
  const clock = () => (S.rest > 0 ? S.t : S.frozen);
  const sceneState = (n) => {
    const t = clock();
    const floor = S.ball === null ? t : S.floorFrom;
    return { power: S.power, roll: S.push + (floor - S.tOff) * 0.006, t, wave: waveValue(n), red: S.numRed, spotT: S.drift ? S.t * Math.min(0.2, 6 / (0.09 * W)) : t, dim: S.drift ? 0.14 : 1 };
  };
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
    if (oneRed()) {
      const h = Math.min(170, band.bottom - band.top - 24);
      const w = neon.width(S.boxText, h);
      return { left: 16, top: band.top + 12, right: 16 + w, bottom: band.top + 12 + h, width: w, height: h, sx: 1 };
    }
    const bh = boxHeight() - sway;
    const natW = neon.width(S.boxText, bh);
    let h = bh;
    let sx = 1;
    if (natW > room) h = bh * room / natW;
    else sx = Math.min(1.45, room / natW);
    const w = neon.width(S.boxText, h) * sx;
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
    const w0 = neon.width(S.fit, r.height);
    const f = neon.fit(S.numScale, w0, numberRoom(r));
    const F = S.fallAt === null ? null : neon.fall(S.t - S.fallAt, S.fallN, { w: w0 * f.sx, h: r.height * f.sy, right: r.right, top: r.top, minX: 16, maxX: W - 16, maxY: (passed() ? passed().top : band.bottom) - 8 });
    if (F && F.low && !S.sparked) {
      S.sparked = true;
      S.shake = { start: now(), strength: 8 / 6 };
      S.shells.push({ x: r.left, y: r.top, sparks: shellSparks(), ci: 0, t: S.t });
    }
    if (F) drawCable(F.x, F.y);
    else if (S.swing !== null) drawCable(r.left, r.top);
    ctx.save();
    if (F) {
      ctx.translate(F.x, F.y);
      ctx.rotate(F.angle * Math.PI / 180);
      ctx.translate(-w0 * f.sx, 0);
    } else {
      ctx.translate(r.left, r.bottom);
      ctx.rotate(swingAngle());
      ctx.translate(w0 * f.sx / 2, -r.height / 2);
    }
    ctx.scale(f.sx, f.sy);
    neon.number(ctx, S.text, F ? { x: 0, y: 0, h: r.height } : { x: -w0 / 2, y: -r.height / 2, h: r.height }, Object.assign(neonState(n), { light: f.light }));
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
    const p = giantPlace(S.gball);
    ctx.fillStyle = `rgba(${PALETTE_RGB[2]},0.35)`;
    beam(p.x, p.y, -Math.PI / 2, 30, 200);
    scene.ball(ctx, p, S.gball * 12, sceneState(n));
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

  const shellSprite = ci => (S.numRed ? sprites.redShell : sprites.shell[ci]);

  function drawShells() {
    S.shells = S.shells.filter(b => S.t - b.t < 1100);
    S.shells.forEach(b => {
      const age = (S.t - b.t) / 1000;
      const fade = age <= 0.6 ? 1 : (1.1 - age) / 0.5;
      if (age < 0.25) {
        ctx.globalAlpha = 1 - age / 0.25;
        ctx.drawImage(shellSprite(b.ci), b.x - 45, b.y - 45, 90, 90);
      }
      const u = Math.min(1, age / 0.4);
      const k = u * u * (3 - 2 * u);
      const drop = age > 0.4 ? 120 * (age - 0.4) * (age - 0.4) : 0;
      b.sparks.forEach(sp => {
        const x = b.x + sp.dx * k;
        const y = b.y + sp.dy * k + drop;
        ctx.globalAlpha = fade;
        ctx.strokeStyle = S.numRed ? '#FF4438' : PALETTE[b.ci];
        ctx.lineWidth = sp.w;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - sp.ux * sp.len, y - sp.uy * sp.len);
        ctx.stroke();
        ctx.drawImage(shellSprite(b.ci), x - sp.size / 2, y - sp.size / 2, sp.size, sp.size);
        ctx.drawImage(S.numRed ? sprites.red : sprites.hot, x - 3, y - 3, 6, 6);
      });
    });
    ctx.globalAlpha = 1;
  }

  function shellSparks() {
    return Array.from({ length: Math.round(rand(24, 40)) }, () => {
      const a = rand(0, 2 * Math.PI);
      return { dx: Math.cos(a) * rand(70, 110), dy: Math.sin(a) * rand(70, 110), ux: Math.cos(a), uy: Math.sin(a), len: rand(30, 60), w: rand(4, 6), size: rand(12, 18) };
    });
  }

  function drawSearch() {
    if (!S.opening || S.t >= 3000) return;
    const p = (S.t / 2400) % 1;
    const q = p < 0.5 ? 2 * p : 2 - 2 * p;
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.1 + 0.8 * q) * W / 4;
      const w = 60 + 10 * i;
      ctx.fillStyle = `rgb(${PALETTE_RGB[i]})`;
      ctx.fillRect(x - w / 2, 0, w, H);
    }
    ctx.globalAlpha = 1;
  }

  function drawSwing() {
    if (!S.quiet) return;
    const e = Math.min(1, (S.t - 3000) / 1900);
    const rb = pins.rackBox(rackPlace());
    const cx = (rb.left + rb.right) / 2, cy = (rb.top + rb.bottom) / 2;
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 4; i++) {
      const x = (W * (i + 1)) / 5;
      const a = Math.atan2(cy, cx - x) + 0.2 * Math.sin(S.t * 0.002 + i);
      ctx.fillStyle = `rgb(${PALETTE_RGB[i]})`;
      beam(x, 0, a, 60 * e, Math.hypot(cx - x, cy) + 100);
    }
    ctx.globalAlpha = 1;
  }

  function drawStreaks() {
    if (!S.quiet) return;
    const rb = pins.rackBox(rackPlace());
    const cx = (rb.left + rb.right) / 2;
    ctx.fillStyle = `rgba(${PALETTE_RGB[1]},0.6)`;
    for (let i = 0; i < 12; i++) {
      const p = ((S.t / 1500) + i / 12) % 1;
      const x0 = W * (i + 0.5) / 12;
      const x = x0 + (cx - x0) * p;
      const y = H + (rb.bottom - H) * p;
      const len = 45 + (i * 17) % 41;
      const a = Math.atan2(rb.bottom - H, cx - x0);
      beam(x, y, a, 2.5, len);
    }
  }

  function drawChase() {
    if (!S.quiet) return;
    const s = room().stage;
    const w = s.right - s.left, h = s.bottom - s.top;
    const n = 24, P = 2 * h + w;
    for (let i = 0; i < n; i++) {
      const d = (i / n) * P;
      const p = d < h ? { x: s.left, y: s.bottom - d } : d < h + w ? { x: s.left + d - h, y: s.top } : { x: s.right, y: s.top + d - h - w };
      ctx.globalAlpha = (i + Math.floor(S.t / 333)) % 3 === 0 ? 0.9 : 0.25;
      ctx.drawImage(sprites.bulb, p.x - 7, p.y - 7, 14, 14);
    }
    ctx.globalAlpha = 1;
  }

  function drawRings(r) {
    S.rings = S.rings.filter(g => S.t - g.t < 700);
    S.rings.forEach(g => {
      const e = (S.t - g.t) / 700;
      ctx.globalAlpha = 1 - e;
      ctx.strokeStyle = S.numRed ? RED : '#2FE6D6';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(r.left + r.width / 2, r.top + r.height / 2, 100 + 100 * e, 0, 2 * Math.PI);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  const PALETTE = ['#FF4FA3', '#2FE6D6', '#FFC24B', '#9B7BFF'];
  const PALETTE_RGB = ['255,79,163', '47,230,214', '255,194,75', '155,123,255'];
  const RED = '#FF4438';

  function shellPlace(k) {
    const s = room().stage;
    const mid = (s.top + s.bottom) / 2;
    const onStage = [
      { x: s.left + (s.right - s.left) * 0.25, y: mid },
      { x: s.left + (s.right - s.left) * 0.75, y: mid },
      { x: W / 2, y: mid }
    ];
    if (k % 4 < 3) return onStage[k % 4];
    return Math.floor(k / 4) % 2 ? { x: W - 22, y: mid } : { x: 22, y: mid };
  }

  function clipOutWords() {
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    [numberRect(), passed(), { left: 0, top: 0, right: W, bottom: (bar() || { bottom: 0 }).bottom }].filter(Boolean).forEach(b => ctx.rect(b.left, b.top, b.right - b.left, b.bottom - b.top));
    ctx.clip('evenodd');
  }

  function drawCalmSpots(n) {
    ctx.save();
    clipOutWords();
    scene.spots(ctx, sceneState(n));
    ctx.restore();
  }

  function drawSpots() {
    if (!S.spots) return;
    ctx.globalAlpha = 0.3;
    for (let i = 0; i < 12; i++) {
      const x = W / 2 + Math.cos(S.t * 0.0004 + i * 0.52) * W * 0.5;
      const y = H * 0.5 + Math.sin(S.t * 0.0003 * (1 + i % 3) + i) * H * 0.45;
      ctx.fillStyle = PALETTE[i % 4];
      ctx.beginPath();
      ctx.arc(x, y, 15 + (i * 7) % 11, 0, 2 * Math.PI);
      ctx.fill();
    }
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

  function drawTip(rp) {
    if (S.tip === null) return;
    const k = Math.min(1, (S.t - S.tip.t0) / S.tip.ms);
    if (S.tip.fall) pins.tipRack(ctx, rp, k * 1.3, 1 - k);
    else pins.tipRack(ctx, rp, 0, k);
  }

  function drawBall(n) {
    if (S.ball === null) return;
    const b = S.ball;
    if (b.contact) return drawContact(b, n);
    const place = scene.lane(b.gutter ? 1.15 : b.lane, b.depth);
    scene.ball(ctx, b.size ? { x: place.x, y: place.y, scale: b.size / W } : place, b.spin, Object.assign(sceneState(n), { tap: b.tap }));
  }

  function drawContact(b, n) {
    const to = pins.rackBox(room().rackPlace);
    const cx = (to.left + to.right) / 2, cy = (to.top + to.bottom) / 2;
    const from = scene.lane(0, 1);
    const p = b.depth;
    const place = { x: from.x + (cx - from.x) * p, y: from.y + (cy - from.y) * p, scale: from.scale + (160 / W - from.scale) * p };
    scene.ball(ctx, place, b.spin, sceneState(n));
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
    return [W * 0.96];
  }

  function drawAlarm() {
    if (!S.alarm || S.rest <= 0) return;
    alarmXs().forEach((x, k) => {
      ctx.fillStyle = 'rgba(255,60,60,0.22)';
      beam(x, band.top, (S.t * Math.PI * 2) / 2000 + k * Math.PI, W * 0.1, H * 1.3);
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

  function laneClear(l) {
    const v = passed();
    if (!v) return true;
    const b = pins.rackBox(placeOf(l));
    return b.right <= v.left || b.left >= v.right || b.bottom <= v.top || b.top >= v.bottom;
  }

  function startBall() {
    const choices = S.opening ? [1, 2, 3, 4] : [0, 1, 2, 3, 4];
    const open = choices.filter(l => laneClear(LANES[l]));
    if (open.length === 0) return;
    const fresh = open.filter(l => l !== amb.last);
    const pool = fresh.length ? fresh : open;
    const lane = pool[Math.floor(Math.random() * pool.length)];
    amb.last = lane;
    amb.balls = [{ lane, start: S.t }];
    amb.next = S.t + 800 + Math.random() * 400;
  }

  function hitLane(l) {
    const L = laneOf(l);
    const down = L.standing.flatMap((up, i) => (up && Math.random() < 0.6 ? [i] : []));
    pins.knock(placeOf(LANES[l]), down, 0.5, placeOf(LANES[l]), 500);
    L.standing = L.standing.map((up, i) => up && !down.includes(i));
    L.downAt = S.t;
  }

  function restand(L) {
    if (L.standing.some(up => !up) && S.t - L.downAt >= RESTAND_MS) L.standing = Array(10).fill(true);
  }

  function updateAmbient() {
    if (S.quiet) amb.balls = [];
    if (amb.balls.length === 0 && S.t >= amb.next && !S.quiet && (S.numRed || S.t >= GREEN_BALLS_AT)) startBall();
    amb.balls.filter(b => S.t - b.start >= BALL_MS).forEach(b => hitLane(b.lane));
    amb.balls = amb.balls.filter(b => S.t - b.start < BALL_MS);
    if (!S.opening) restand(S);
    amb.lanes.slice(1).forEach(restand);
  }

  function laneBall(b) {
    const d = (S.t - b.start) / BALL_MS;
    const p = scene.lane(LANES[b.lane], d);
    return S.numRed ? p : { x: p.x, y: p.y, scale: (90 - 30 * d) / 190 };
  }

  function drawAmbient() {
    if (amb === null) return;
    amb.lanes.forEach((L, l) => {
      if (l === 0 || !laneClear(LANES[l])) return;
      pins.rack(ctx, placeOf(LANES[l]), L.standing, Array(10).fill(S.numRed), S.power);
    });
    amb.balls.forEach(b => pins.ball(ctx, laneBall(b), 0.2, S.numRed));
  }

  function drawHaze() {
    const p = (S.t / 12000) % 1;
    const q = p < 0.5 ? 2 * p : 2 - 2 * p;
    const w = W * 0.6;
    ctx.globalAlpha = 0.06;
    ctx.drawImage(sprites.white, -0.1 * W + 1.2 * W * q - w / 2, H * 0.2, w, H * 0.6);
    ctx.globalAlpha = 1;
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
    if (S.rest > 0) drawBeams(m);
    drawAlarm();
    if (S.rest > 0) drawCalmSpots(n);
    if (S.drift) drawCalmSpots(n);
    if (S.rest > 0) drawMirror(m, n);
    drawLanes();
    drawShock();
    const rp = rackPlace();
    if (S.rest > 0) drawAmbient();
    pins.rack(ctx, rp, S.standing, S.red, S.power);
    drawTip(rp);
    drawFlash(rp, n);
    drawBall(n);
    drawGiantBall(n);
    drawGiant(n);
    drawBursts();
    if (S.rest > 0) drawSearch();
    drawSwing();
    drawStreaks();
    drawRings(r);
    drawShells();
    if (S.rest > 0) drawSpots();
    pins.setKeep([{ left: 0, top: 0, right: W, bottom: (bar() || { bottom: 0 }).bottom }, passed(), numberRect()].filter(Boolean));
    pins.fly(ctx);
    ctx.restore();
    if (S.rest > 0) drawGrounds();
    drawNumber(r, n);
    if (S.rest > 0) drawBulbs(r);
    if (S.rest > 0) drawChase();
    drawSign(r, n);
    if (S.haze) drawHaze();
  }

  function frame() {
    const n = now();
    const dt = last ? Math.min(n - last, 100) : 0;
    last = n;
    S.t += dt;
    S.power += clamp(S.powerTarget - S.power, dt / 120);
    S.push *= 0.94;
    pins.step(dt);
    if (amb !== null && S.rest > 0) updateAmbient();
    paint(n);
  }

  function kick() {
    if (REDUCED) frame();
    else if (holding) paint(now());
  }

  function loop() {
    if (stopped || document.hidden || holding) {
      running = false;
      return;
    }
    const n = now();
    if (!S.drift || n - shown >= 50) {
      shown = n;
      try {
        frame();
      } catch (e) {
        if (!failed) console.error(e);
        failed = true;
      }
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
    if (neon) neon.resize(neonOpts()); else neon = window.Neon2.make(neonOpts());
    sprites = sprites || {
      white: glowSprite('255,255,255'), red: glowSprite('255,60,60'), deep: glowSprite('140,20,30'),
      hot: glowSprite('255,245,235'), bulb: glowSprite('255,210,90'),
      hues: HUES.map(glowSprite), shell: PALETTE_RGB.map(glowSprite), redShell: glowSprite('255,68,56')
    };
    kick();
  }

  window.Alley = {
    room,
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
      S.fit = text;
      S.numRed = !!(o && o.red);
      if (neon) neon.resize(neonOpts());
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
    hold(on) {
      holding = on;
      if (!on) return run();
      S.shells = [];
      S.bursts = [];
      S.rings = [];
      pins.clear();
      kick();
    },
    drift(on) {
      S.drift = on;
      kick();
    },
    calm(f) {
      if (f === 0 && S.rest > 0) S.frozen = S.t;
      S.rest = f;
      kick();
    },
    haze(on) {
      S.haze = on;
      kick();
    },
    quiet(on) {
      S.quiet = on;
      if (amb !== null && on) amb.balls = [];
      kick();
    },
    shell(k) {
      const at = shellPlace(k);
      S.shells.push({ x: at.x, y: at.y, sparks: shellSparks(), ci: k % 4, t: S.t });
      S.bursts.push({ x: at.x, y: at.y, hue: k % 6, t: S.t });
      kick();
    },
    spots(on) {
      S.spots = on;
      kick();
    },
    rackHit() {
      const s = room().stage;
      pins.blast({ x: (s.left + s.right) / 2, y: s.top }, 10, 0, 40, 80);
      kick();
    },
    redBlast() {
      const s = room().stage;
      pins.blast({ x: (s.left + s.right) / 2, y: (s.top + s.bottom) / 2 }, 10, 0, 90, 130, true);
      kick();
    },
    spark() {
      const r = numberRect();
      S.shells.push({ x: r.left + r.width * 0.2, y: r.top + r.height * 0.2, sparks: shellSparks(), ci: 0, t: S.t });
      kick();
    },
    lamps() {
      const s = room().stage;
      for (let i = 0; i < 4; i++) {
        S.shells.push({ x: s.left + ((s.right - s.left) * (i + 0.5)) / 4, y: s.top, sparks: shellSparks(), ci: i % 4, t: S.t });
      }
      kick();
    },
    pinsFly() {
      const s = room().stage;
      pins.blast({ x: (s.left + s.right) / 2, y: (s.top + s.bottom) / 2 }, 8, 0, 90, 130, true, 1200);
      kick();
    },
    bigPin() {
      const s = room().stage;
      pins.blast({ x: s.left, y: (s.top + s.bottom) / 2 }, 1, 0, 160, 160, true, 1500);
      kick();
    },
    openBurst(stars, life = 700) {
      const s = room().stage;
      pins.blast({ x: (s.left + s.right) / 2, y: (s.top + s.bottom) / 2 }, 10, stars, 90, 130, S.numRed, life);
      kick();
    },
    sideBurst() {
      const s = room().stage;
      const mid = (s.top + s.bottom) / 2;
      pins.blast({ x: s.left, y: mid }, 6, 6, 90, 130, S.numRed, 1200);
      pins.blast({ x: s.right, y: mid }, 6, 6, 90, 130, S.numRed, 1200);
      kick();
    },
    cornerBurst() {
      const s = room().stage;
      pins.blast({ x: s.left, y: s.top }, 6, 6, 90, 130, S.numRed, 1200);
      pins.blast({ x: s.right, y: s.top }, 6, 6, 90, 130, S.numRed, 1200);
      kick();
    },
    countHit(life = 1200) {
      const s = room().stage;
      pins.blast({ x: (s.left + s.right) / 2, y: (s.top + s.bottom) / 2 }, 10, 6, 90, 130, S.numRed, life);
      kick();
    },
    ring() {
      if (S.t - (S.rings.length ? S.rings[S.rings.length - 1].t : -1000) < 500) return;
      S.rings.push({ t: S.t });
      kick();
    },
    blast() {
      const s = room().stage;
      pins.blast({ x: (s.left + s.right) / 2, y: (s.top + s.bottom) / 2 }, 10, 8, 90, 130);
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
      if (b && S.ball === null) S.floorFrom = clock();
      if (!b && S.ball !== null) S.tOff += clock() - S.floorFrom;
      S.ball = b;
      kick();
    },
    tip() {
      S.tip = { t0: S.t, ms: 600, fall: true };
      S.standing = Array(10).fill(false);
      kick();
    },
    rise() {
      S.tip = { t0: S.t, ms: 800, fall: false };
      kick();
    },
    settle() {
      S.tip = null;
      S.standing = Array(10).fill(true);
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
    unwave() {
      S.waveAt = -Infinity;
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
    breakNumber(n) {
      S.fallAt = S.t;
      S.fallN = n;
      S.sparked = false;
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
      pins = window.Pins.make(window.innerWidth);
      amb = REDUCED ? null : { next: 0, balls: [], last: 0, lanes: LANES.map(() => ({ standing: Array(10).fill(true), downAt: -Infinity })) };
      S.text = o.number;
      S.fit = o.number;
      S.boxText = o.number;
      S.numRed = S.boxRed = !!o.failed;
      canvas.style.position = 'fixed';
      canvas.style.left = '0';
      canvas.style.top = '0';
      resize();
      window.addEventListener('resize', resize);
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
          document.removeEventListener('visibilitychange', run);
        }
      };
    }
  };
})();
});

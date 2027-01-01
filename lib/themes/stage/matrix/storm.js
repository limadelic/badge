themePart(["matrix"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const WHITE = '#FFFFFF', GREEN = '#00FF41', RED = '#FF3B3B', LIME = '#D7FF6B';
  const CELLS = 6, EVERY = 1250, PHONE = 600, PHONE_LANES = 7, BURST = 120;
  const SIDE = 36, RAMP = 24, DIM = 0.25, SWAP = 180;
  const SWEEP = 2500, SWEEP_W = 40, RING = 8, RING_STEP = 20, RING_SWAP = 120, RING_CHARS = 80;
  const BOX_CUT = 0.75, BOX_EDGE = 24, ZONE_EDGE = 8;
  const PRE = 0.18, RISE = 1200;
  const TURN = 2400, TAIL = 160, TAIL_STEP = 8, SHAKE = 900, CRACK_GROW = 900, CRACK_FADE = 900, CRACK_SEGS = 12;
  const KINDS = {green: ['wave', 'number', 'curtain'], red: ['break', 'crack', 'waterfall']};
  const LENGTH = {wave: 1800, number: 1400, curtain: 1600, break: 1800, crack: 1800, waterfall: 1700};
  let st = null;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const glyph = () => window.Rain.glyphs();
  const alpha = k => (k ? 0.6 * (1 - k / CELLS) : 1);
  const rect = b => b && {left: b.left, top: b.top, right: b.left + b.width, bottom: b.top + b.height};
  const overlaps = (x, y, w, h, z) => x < z.right && x + w > z.left && y < z.bottom && y + h > z.top;
  const gap = (x, y, w, h, z) => Math.hypot(Math.max(0, z.left - (x + w), x - z.right), Math.max(0, z.top - (y + h), y - z.bottom));
  const inZone = (x, y, w, h) => st.zones.some(z => overlaps(x, y, w, h, z));
  const level = (x, y, w, h) => st.zones.reduce(
    (f, z) => (overlaps(x, y, w, h, z) ? 0 : Math.min(f, gap(x, y, w, h, z) / RAMP, 1)),
    st.frame ? DIM + (1 - DIM) * Math.min(1, gap(x, y, w, h, st.frame) / RAMP) : 1
  );
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => window.innerWidth < PHONE;
  const budget = () => (phone() ? 60 : 400) - st.load();
  const sizes = () => (phone() ? [90, 110, 130] : [160, 190, 220]);
  const active = (c, now) => now >= c.start && now < c.start + c.dur;
  const yOf = (c, now) => -c.size + (window.innerHeight + c.size) * (now - c.start) / c.dur;
  const sweepX = now => {
    const p = (now % (2 * SWEEP)) / SWEEP;
    return (p <= 1 ? p : 2 - p) * window.innerWidth;
  };
  const point = (L, T, R, B, f) => {
    const w = R - L, h = B - T;
    let s = (((f % 1) + 1) % 1) * 2 * (w + h);
    if (s <= w) return {x: L + s, y: T};
    s -= w;
    if (s <= h) return {x: R, y: T + s};
    s -= h;
    if (s <= w) return {x: R - s, y: B};
    s -= w;
    return {x: L, y: B - s};
  };

  const sprite = (ch, color, size) => {
    const key = ch + color + size;
    if (!st.sprites.has(key)) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(size * 0.8) + 2;
      c.height = Math.ceil(size * 1.2);
      const g = c.getContext('2d');
      g.font = `bold ${size}px monospace`;
      g.fillStyle = color;
      g.fillText(ch, 0, size);
      st.sprites.set(key, c);
    }
    return st.sprites.get(key);
  };

  const share = (x, s) => {
    let free = 0;
    for (let k = 0; k < 8; k++) {
      const y = -s + (window.innerHeight + s) * k / 7;
      if (!inZone(x, y, s * 0.8, s * 1.2)) free++;
    }
    return free / 8;
  };
  const freeX = (x0, s) => {
    const xs = [x0];
    for (let x = 0; x <= window.innerWidth - s * 0.8; x += 8) xs.push(x);
    const shares = xs.map(x => share(x, s));
    const best = Math.max(...shares);
    if (best === 0) return null;
    return pick(xs.filter((x, i) => shares[i] === best));
  };

  const column = (start, dur, x, color) => {
    const size = pick(sizes());
    const at = freeX(x, size);
    if (at === null) return null;
    return {x: at, size, chars: Array.from({length: CELLS}, glyph), color, start, dur};
  };

  const lanes = now => {
    const W = window.innerWidth;
    const n = phone() ? PHONE_LANES : Math.floor(W / 60);
    const lane = (x, size, span) => ({x, size, dur: rnd(span[0], span[1]), next: now});
    const band = Array.from({length: n}, (_, i) => {
      const size = pick([40, 55, 70]);
      return lane((i + 0.5) * W / n - size * 0.4, size, [700, 1200]);
    });
    return [lane(0, SIDE, [1200, 1800]), lane(W - SIDE, SIDE, [1200, 1800])].concat(band);
  };
  const feed = now => {
    st.lanes.forEach(l => {
      while (l.next <= now) {
        st.trains.push({x: l.x, size: l.size, dur: l.dur, start: l.next, chars: Array.from({length: CELLS}, glyph), color: st.color});
        l.next += l.dur * rnd(0.4, 0.7);
      }
    });
    st.trains = st.trains.filter(c => c.start + c.dur > now);
  };

  const cells = (g, c, y0, shift, dx) => {
    const lit = st.openAt === null ? 0 : Math.max(0, 1 - Math.abs(c.x + c.size * 0.4 - sweepX(st.clock)) / SWEEP_W);
    for (let k = 0; k < CELLS; k++) {
      const top = y0 - k * c.size;
      const a = Math.max(alpha(k), lit) * level(c.x + dx, top, Math.ceil(c.size * 0.8) + 2, Math.ceil(c.size * 1.2));
      if (a === 0) continue;
      if (lit > 0.5) st.lit++;
      g.globalAlpha = a;
      g.drawImage(sprite(c.chars[(k + shift) % CELLS], st.openAt !== null && (k === 0 || lit > 0.5) ? WHITE : c.color, c.size), c.x + dx, top);
    }
    g.globalAlpha = 1;
  };
  const drawTrain = (g, c, now) => {
    if (c.gone) return;
    const held = c.hold !== undefined;
    cells(g, c, held ? c.hold : yOf(c, now), Math.floor((now - c.start) / SWAP), held ? Math.round(Math.sin(now / 25) * 3) : 0);
  };

  const ring = (g, now) => {
    if (st.openAt === null || !st.frame) return;
    const b = st.frame, e = RING;
    const L = b.left - e, T = b.top - e, R = b.right + e, B = b.bottom + e;
    const n = Math.floor(2 * (R - L + B - T) / RING_STEP);
    const shift = Math.floor(now / RING_SWAP);
    for (let i = 0; i < n; i++) {
      const p = point(L, T, R, B, i / n);
      const a = 0.6 * level(p.x - 5, p.y - 6, 10, 12);
      if (a === 0) continue;
      g.globalAlpha = a;
      g.drawImage(sprite(st.ring[(i + shift) % RING_CHARS], st.color, 10), p.x - 5, p.y - 6);
    }
    g.globalAlpha = 1;
  };

  const tails = (g, now) => {
    if (st.openAt === null) return;
    const n = TAIL / TAIL_STEP;
    st.cards.forEach((c, i) => {
      const L = c.left - 4, T = c.top - 4, R = c.right + 4, B = c.bottom + 4;
      const P = 2 * (R - L + B - T);
      const head = now / TURN + st.starts[i];
      for (let k = 0; k < n; k++) {
        const p = point(L, T, R, B, head - k * TAIL_STEP / P);
        g.globalAlpha = k ? 0.7 * (1 - k / n) : 1;
        g.fillStyle = k ? (c.failed ? RED : GREEN) : WHITE;
        g.fillRect(p.x - 1, p.y - 1, 3, 3);
      }
    });
    g.globalAlpha = 1;
  };

  const crack = (g, e, now) => {
    if (!st.frame) return;
    const b = st.frame, cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
    const t = now - e.t0;
    const grow = Math.min(1, t / CRACK_GROW);
    const fade = 1 - Math.max(0, t - CRACK_GROW) / CRACK_FADE;
    if (fade <= 0) return;
    [[1, 0, window.innerWidth - cx], [-1, 0, cx], [0, 1, window.innerHeight - cy], [0, -1, cy]].forEach(([dx, dy, reach]) => {
      for (let j = 1; j <= CRACK_SEGS && j / CRACK_SEGS <= grow; j++) {
        g.globalAlpha = 0.7 * fade;
        g.fillStyle = WHITE;
        g.fillRect(cx + dx * reach * j / CRACK_SEGS - 1, cy + dy * reach * j / CRACK_SEGS - 1, 2, 2);
      }
    });
    g.globalAlpha = 1;
  };

  const spark = (x, y, vx, vy, color, life) => {
    if (st.sparks.length < budget()) st.sparks.push({x, y, vx, vy, color, life, max: life, ch: glyph()});
  };
  const burst = () => {
    if (!st.frame) return;
    const b = st.frame;
    const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
    for (let i = 0; i < BURST; i++) spark(cx, cy, rnd(-6, 6), rnd(-12, 0), pick([WHITE, LIME, st.color]), rnd(600, 1200));
  };
  const explode = e => {
    st.trains.forEach(c => {
      if (c.hold === undefined || c.gone) return;
      c.gone = true;
      for (let k = 0; k < CELLS; k++) spark(c.x + c.size * 0.4, c.hold - k * c.size, rnd(-2, 2), rnd(-3, 0), k ? c.color : WHITE, rnd(900, 1400));
    });
    e.exploded = true;
  };

  const startEvent = n => {
    const kind = KINDS[st.mode][n % 3];
    const e = {kind, t0: st.openAt + st.every * n, cols: [], exploded: false};
    if (kind === 'curtain') {
      const w = window.innerWidth;
      e.cols = [0, 1, 2, 3, 4].map(i => column(e.t0, st.lengths.curtain, (i + 0.5) * w / 5, st.color)).filter(c => c);
    }
    if (kind === 'break') st.trains.forEach(c => { if (active(c, e.t0)) c.hold = yOf(c, e.t0); });
    st.evs.push(e);
  };
  const finish = e => {
    if (e.kind === 'number') {
      burst();
    }
  };

  const update = (now, dt) => {
    if (st.events && st.openAt !== null) {
      while (st.openAt + st.every * st.started <= now) startEvent(st.started++);
    }
    st.evs = st.evs.filter(e => {
      if (now - e.t0 < st.lengths[e.kind]) return true;
      finish(e);
      return false;
    });
    st.evs.forEach(e => {
      if (e.kind === 'break' && !e.exploded && now - e.t0 >= SHAKE) explode(e);
      if (e.kind === 'waterfall' && st.frame) {
        const b = st.frame;
        for (let i = 0; i < 3; i++) spark(b.left + rnd(0, b.right - b.left), b.bottom, rnd(-1, 1), rnd(1, 3), RED, rnd(800, 1200));
      }
    });
    st.sparks = st.sparks.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.3;
      p.life -= dt;
      return p.life > 0 && p.y < window.innerHeight + 40;
    });
  };

  const band = (y0, y1, color) => {
    st.g.globalAlpha = 0.3;
    st.g.fillStyle = color;
    st.g.fillRect(0, y0, window.innerWidth, y1 - y0);
    st.g.globalAlpha = 1;
  };

  const unshade = g => {
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(st.shade, 0, 0);
    g.globalCompositeOperation = 'source-over';
  };

  const ramp = (g, x0, y0, x1, y1, a) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, `rgba(0,0,0,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    return gr;
  };
  const corner = (g, cx, cy, f, a) => {
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, f);
    gr.addColorStop(0, `rgba(0,0,0,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    return gr;
  };
  const soften = (g, r, f, a) => {
    const l = r.left, t = r.top, R = r.right, b = r.bottom;
    g.fillStyle = `rgba(0,0,0,${a})`;
    g.fillRect(l, t, R - l, b - t);
    g.fillStyle = ramp(g, l, 0, l - f, 0, a);
    g.fillRect(l - f, t, f, b - t);
    g.fillStyle = ramp(g, R, 0, R + f, 0, a);
    g.fillRect(R, t, f, b - t);
    g.fillStyle = ramp(g, 0, t, 0, t - f, a);
    g.fillRect(l, t - f, R - l, f);
    g.fillStyle = ramp(g, 0, b, 0, b + f, a);
    g.fillRect(l, b, R - l, f);
    g.fillStyle = corner(g, l, t, f, a);
    g.fillRect(l - f, t - f, f, f);
    g.fillStyle = corner(g, R, t, f, a);
    g.fillRect(R, t - f, f, f);
    g.fillStyle = corner(g, l, b, f, a);
    g.fillRect(l - f, b, f, f);
    g.fillStyle = corner(g, R, b, f, a);
    g.fillRect(R, b, f, f);
  };
  const build = () => {
    const c = document.createElement('canvas');
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const g = c.getContext('2d');
    if (st.frame) soften(g, st.frame, BOX_EDGE, BOX_CUT);
    st.zones.forEach(z => soften(g, z, ZONE_EDGE, 1));
    return c;
  };

  const draw = now => {
    const g = st.g, W = window.innerWidth, H = window.innerHeight;
    st.gain = st.openAt === null ? PRE : PRE + (1 - PRE) * Math.min(1, (now - st.openAt) / RISE);
    st.canvas.style.opacity = st.gain;
    st.lit = 0;
    g.clearRect(0, 0, W, H);
    st.trains.filter(c => active(c, now)).forEach(c => drawTrain(g, c, now));
    ring(g, now);
    tails(g, now);
    st.evs.forEach(e => {
      if (e.kind === 'curtain') e.cols.filter(c => active(c, now)).forEach(c => drawTrain(g, c, now));
      if (e.kind === 'wave' && st.frame) {
        const p = Math.min(1, (now - e.t0) / st.lengths.wave);
        const y = st.frame.bottom + (H - st.frame.bottom) * p;
        band(y - 30, y + 30, WHITE);
      }
      if (e.kind === 'crack') crack(g, e, now);
    });
    st.sparks.forEach(p => {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.drawImage(sprite(p.ch, p.color, 14), p.x, p.y);
    });
    unshade(g);
    g.globalAlpha = 1;
  };

  const refresh = () => {
    st.dirty = false;
    st.frame = rect(st.box());
    st.zones = st.zoneOf();
    st.cards = st.cardsOf();
    st.starts = st.cards.map((_, i) => (i * 0.382) % 1);
    st.shade = build();
  };

  const tick = t => {
    st.raf = null;
    if (document.hidden) return;
    if (st.last === null) st.last = t;
    const dt = Math.min(t - st.last, 100);
    st.last = t;
    st.clock += dt;
    try {
      if (st.dirty) refresh();
      feed(st.clock);
      update(st.clock, dt);
      draw(st.clock);
    } catch (e) {
      st.error = e;
    }
    st.raf = requestAnimationFrame(tick);
  };

  const size = () => {
    for (const c of [st.canvas, st.snap]) {
      c.width = window.innerWidth;
      c.height = window.innerHeight;
    }
    st.sprites.clear();
  };
  const mark = () => {
    st.dirty = true;
  };
  const resize = () => {
    size();
    st.dirty = true;
    st.lanes = lanes(st.clock);
    st.trains = [];
  };
  const visibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(st.raf);
      st.raf = null;
      st.last = null;
      
    } else if (st.raf === null) st.raf = requestAnimationFrame(tick);
  };

  const start = o => {
    if (reduced() || st) return;
    const canvas = document.createElement('canvas');
    const z = o.z === undefined ? 1 : o.z;
    canvas.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
    st = {
      mode: o.failed ? 'red' : 'green', color: o.failed ? RED : GREEN, number: String(o.number),
      box: o.box, load: o.load || (() => 0), zoneOf: o.zones || (() => []), cardsOf: o.cards || (() => []),
      zones: [], shade: null, cards: [], starts: [], frame: null, dirty: true,
      events: o.events !== false, every: o.every || EVERY, lengths: Object.assign({}, LENGTH, o.lengths),
      canvas, snap: document.createElement('canvas'), sprites: new Map(),
      g: canvas.getContext('2d'), snapG: null, ring: Array.from({length: RING_CHARS}, glyph),
      lanes: [], trains: [], evs: [], started: 0, sparks: [], openAt: null, lit: 0,
      clock: 0, last: null, raf: null, error: null, gain: PRE
    };
    st.snapG = st.snap.getContext('2d');
    size();
    st.lanes = lanes(0);
    if (o.after) o.after.after(canvas);
    else document.body.append(canvas);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', mark, {passive: true});
    st.raf = requestAnimationFrame(tick);
  };
  const open = () => {
    if (st && st.openAt === null) st.openAt = st.clock;
  };
  const stop = () => {
    if (!st) return;
    
    if (st.raf !== null) cancelAnimationFrame(st.raf);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('resize', resize);
    window.removeEventListener('scroll', mark);
    st.canvas.remove();
    st = null;
  };

  const probe = () => st && ({
    sparks: st.sparks.length, budget: budget(), clock: st.clock,
    trains: st.trains.filter(c => active(c, st.clock)).length, events: st.evs.map(e => e.kind), gain: st.gain,
    held: st.trains.filter(c => c.hold !== undefined && !c.gone).map(c => c.hold),
    cards: st.cards.length, lit: st.lit, sweep: sweepX(st.clock), boxes: st.frame
  });

  window.Storm = {start, open, stop, probe};
}());
});

themePart(["matrix"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const Rain = window.Rain;
  const POOL = 900;
  const SPARK = ['#00FF41', '#00B82F'];
  const RED = '#FF3B3B';
  const pool = [];
  let geo = null;
  let current = null;
  let stopLayer = null;
  let alive = 0;
  let quota = Infinity;

  for (let i = 0; i < POOL; i++) {
    pool.push({ live: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 1, max: 1, size: 12, color: SPARK[0], ch: '0' });
  }

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = () => SPARK[Math.floor(Math.random() * SPARK.length)];
  const secs = c => c.seconds || 0;
  const slow = c => secs(c) > 5;
  const later = (st, t, fn) => {
    let i = st.queue.length;
    while (i > st.next && st.queue[i - 1].t > t) i--;
    st.queue.splice(i, 0, { t, fn });
  };
  const mood = (st, name) => {
    if (st.nFail && Rain.mood) Rain.mood(name);
  };
  const here = () => ({ x: geo.number.x + geo.number.width / 2, y: geo.number.y + geo.number.height / 2 });

  function take() {
    for (let i = 0; i < POOL; i++) if (!pool[i].live) return pool[i];
    return null;
  }

  function oldest() {
    let o = null;
    for (let i = 0; i < POOL; i++) if (pool[i].live && (!o || pool[i].life < o.life)) o = pool[i];
    return o;
  }

  function spawn(x, y, vx, vy, g, life, size, color) {
    if (quota <= 0) return;
    const p = alive >= 400 ? oldest() : take();
    if (!p) return;
    quota--;
    ensure();
    if (!p.live) alive++;
    p.live = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.g = g;
    p.life = life;
    p.max = life;
    p.size = size;
    p.color = color;
    p.ch = Rain.glyphs();
  }

  function step(ctx, now, dt, g) {
    geo = g;
    const ms = dt || 16;
    const k = ms / 16;
    for (let i = 0; i < POOL; i++) {
      const p = pool[i];
      if (!p.live) continue;
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.vy += p.g * k;
      p.life -= ms;
      if (p.life <= 0 || p.y > g.height + 40) {
        p.live = false;
        alive--;
      }
      else Rain.glyph(ctx, p.ch, p.x, p.y, p.size, p.color, p.life / p.max);
    }
    if (!alive) {
      stopLayer();
      stopLayer = null;
    }
  }

  function ensure() {
    if (stopLayer) return;
    stopLayer = Rain.layer('over', step);
  }

  function sparks(x, y, count, color) {
    for (let i = 0; i < count; i++) spawn(x, y, rnd(-6, 6), rnd(-12, 0), 0.3, rnd(600, 1200), rnd(12, 18), color || pick());
  }

  function anim(st, ms, fn, done) {
    let t0 = null;
    let over = false;
    let stop = null;
    const end = () => {
      if (!over) {
        over = true;
        stop();
      }
    };
    stop = Rain.layer('over', (ctx, now) => {
      if (over) return;
      if (t0 === null) t0 = now;
      const u = Math.min(1, (now - t0) / ms);
      fn(u, ctx);
      if (u >= 1) {
        end();
        if (done) done();
      }
    });
    st.anims.push(end);
  }

  function beamX(st, i) {
    const b = geo.band;
    return b.x + (b.width * (i + 0.5)) / st.cukes.length;
  }

  function beam(st, i, wide) {
    const b = geo.band;
    const x = beamX(st, i);
    const n = wide ? 12 : 8;
    const spread = wide ? b.width * 0.08 : 0;
    const color = st.red ? RED : SPARK[0];
    for (let k = 0; k < n; k++) {
      spawn(x + rnd(-spread, spread), b.y - k * 26, 0, b.height / (wide ? 75 : 44), 0, wide ? 1200 : 700, 10, color);
    }
  }

  function light(st, i, wide) {
    st.lit[i] = true;
    st.lamps(i);
    beam(st, i, wide);
  }

  function fail(st, i) {
    const x = beamX(st, i);
    st.red = true;
    st.tintX = x;
    st.lit[i] = true;
    st.lamps(i);
    Rain.hold(250);
    Rain.tear(12, 14);
    mood(st, 'red');
    Rain.tint(0.35, x);
    beam(st, i, false);
  }

  function counted(st, i) {
    const c = st.cukes[i];
    if (!st.nFail) Rain.value(i + 1);
    if (c.passed === false) fail(st, i);
    else if (c.passed === true && !slow(c)) light(st, i, false);
  }

  function slowBeam(st, i) {
    if (st.cukes[i].passed === true) light(st, i, true);
    Rain.pace(3);
  }

  function hit(st, shiftPx, pushPower) {
    const c = here();
    anim(st, 300, u => Rain.shift(shiftPx * Math.cos(u * Math.PI * 3) * (1 - u)));
    Rain.push(c.x, c.y, pushPower);
  }

  function fall(st) {
    const n = geo.number;
    const cx = n.x + n.width / 2;
    anim(st, 180, u => {
      const e = 1 - Math.pow(1 - u, 3);
      const scale = 2.6 - 1.6 * e;
      const left = cx - (n.width * scale) / 2;
      Rain.pose({ dy: -300 * (1 - e), scale, dx: left < 16 ? 16 - left : 0 });
    });
  }

  function party(n, x, y) {
    for (let i = 0; i < n; i++) spawn(x(), y(), rnd(-5, 5), rnd(-6, 2), 0.2, rnd(1600, 2600), rnd(6, 10), pick());
  }

  function burst() {
    party(30, () => rnd(0, geo.width), () => rnd(0, geo.height));
  }

  function corners() {
    const w = geo.width;
    party(20, () => (Math.random() < 0.5 ? rnd(0, w * 0.2) : rnd(w * 0.8, w)), () => rnd(0, geo.height * 0.25));
  }

  function wave(st) {
    const y0 = geo.number.y + geo.number.height;
    const h = geo.height;
    anim(st, 1200, u => st.onWave(y0 + (h + 1 - y0) * u));
  }

  function cracks() {
    const c = here();
    for (let i = 0; i < 20; i++) {
      const a = rnd(0, 2 * Math.PI);
      const s = rnd(2, 6);
      spawn(c.x, c.y, Math.cos(a) * s, Math.sin(a) * s, 0, 1200, 8, RED);
    }
  }

  function drops(st) {
    anim(st, 2000, () => {
      if (Math.random() < 0.7) return;
      const n = geo.number;
      spawn(n.x + Math.random() * n.width, n.y + n.height, 0, rnd(0.5, 1.2), 0.04, 1600, 12, RED);
    });
  }

  function decode(st) {
    const v = st.verdict;
    const word = st.original;
    anim(st, 500, u => {
      const n = Math.floor(u * word.length);
      let s = '';
      for (let j = 0; j < word.length; j++) s += j < n ? word[j] : Rain.glyphs();
      v.textContent = s;
    }, () => {
      v.textContent = word;
    });
  }

  function hitPlan(n) {
    const shifts = [8, 12, 18];
    const pushes = [60, 90, 130];
    const out = [];
    for (let k = 0; k < Math.min(n, 5); k++) {
      out.push({ shift: shifts[Math.min(k, 2)], push: pushes[Math.min(k, 2)] });
    }
    if (n >= 6) out.push({ shift: 18, push: 130 });
    return out;
  }

  function greenEnd(st, t) {
    later(st, t, () => fall(st));
    later(st, t + 180, () => {
      reveal(st);
      hit(st, 8, 70);
      Rain.hold(450);
    });
    later(st, t + 630, () => {
      burst();
      wave(st);
      decode(st);
    });
    later(st, t + 980, corners);
    later(st, t + 1130, () => close(st));
  }

  function redEnd(st, t) {
    const hits = hitPlan(st.nFail);
    const strike = k => {
      hit(st, hits[k].shift, hits[k].push);
      if (k + 1 < hits.length) {
        later(st, st.elapsed + 380, () => strike(k + 1));
        return;
      }
      reveal(st);
      Rain.tint(1, st.tintX);
      cracks();
      drops(st);
      decode(st);
      later(st, st.elapsed + 500, () => close(st));
    };
    later(st, t, () => {
      mood(st, 'red');
      strike(0);
    });
  }

  function plan(st) {
    const w = st.cukes.map(c => Math.log(1 + secs(c) * 100) + 1);
    const total = w.reduce((a, b) => a + b, 0);
    let t = 600;
    st.cukes.forEach((c, i) => {
      t += (3200 * w[i]) / total;
      later(st, t, () => counted(st, i));
      if (slow(c)) {
        later(st, t, () => Rain.pace(0.12));
        t += 350;
        later(st, t, () => slowBeam(st, i));
      }
    });
    if (st.nFail) {
      const K = Math.min(st.nFail, 5);
      for (let k = 0; k < K; k++) later(st, K > 1 ? 300 + (700 * k) / (K - 1) : 300, () => Rain.value(Math.round((st.nFail * (k + 1)) / K)));
    }
    const end = st.nFail ? t + 380 * (hitPlan(st.nFail).length - 1) + 500 : t + 1130;
    st.guard = setTimeout(finish, end + 500);
    if (st.nFail) redEnd(st, t);
    else greenEnd(st, t);
  }

  function startTicker(st) {
    st.stopTicker = Rain.layer('under', (ctx, now, dt, g) => {
      if (st.done) return;
      geo = g;
      if (st.t0 === null) {
        st.t0 = now;
        st.verdict.setAttribute('hidden-run', '');
        Rain.value('0');
      }
      st.elapsed = now - st.t0;
      while (!st.done && st.next < st.queue.length && st.queue[st.next].t <= st.elapsed) {
        st.queue[st.next++].fn();
      }
    }, finish);
  }

  function listen(st) {
    st.handlers = [
      ['scroll', () => {
        if (window.scrollY > 40) finish();
      }],
      ['keydown', finish],
      ['pointerdown', finish]
    ];
    st.handlers.forEach(h => window.addEventListener(h[0], h[1], { passive: true }));
  }

  function unlisten(st) {
    st.handlers.forEach(h => window.removeEventListener(h[0], h[1]));
  }

  function close(st) {
    if (st.closed) return;
    st.closed = true;
    st.done = true;
    clearTimeout(st.guard);
    st.stopTicker();
    unlisten(st);
    quota = Infinity;
    Rain.open(false);
    Rain.pace(1);
    Rain.pose();
    if (st.onEnd) st.onEnd();
  }

  function reveal(st) {
    st.verdict.removeAttribute('hidden-run');
  }

  function finish() {
    const st = current;
    if (!st || st.closed) return;
    st.done = true;
    Rain.value(st.nFail || st.nPass, true);
    st.verdict.textContent = st.original;
    reveal(st);
    try {
      st.anims.forEach(end => end());
      st.cukes.forEach((c, i) => {
        if ((c.passed === true || c.passed === false) && !st.lit[i]) {
          st.lit[i] = true;
          st.lamps(i);
        }
      });
      if (st.nFail) {
        mood(st, 'red');
        Rain.tint(1, geo ? beamX(st, st.cukes.map(c => c.passed === false).lastIndexOf(true)) : null);
      }
    } finally {
      close(st);
    }
  }

  function start(opts) {
    const cukes = opts.cukes;
    const st = {
      cukes,
      lamps: opts.lamps,
      verdict: opts.verdict,
      onEnd: opts.onEnd,
      onWave: opts.onWave || (() => {}),
      original: opts.verdict.textContent,
      nPass: cukes.filter(c => c.passed === true).length,
      nFail: cukes.filter(c => c.passed === false).length,
      red: false,
      tintX: 0,
      lit: [],
      queue: [],
      next: 0,
      t0: null,
      elapsed: 0,
      anims: [],
      handlers: [],
      stopTicker: () => {},
      done: false,
      closed: false
    };
    current = st;
    quota = 60;
    Rain.open(true);
    st.verdict.setAttribute('aria-label', st.nFail ? 'failed' : 'passed');
    mood(st, st.nFail ? 'red' : 'green');
    if (!st.nFail) Rain.value(st.nPass);
    if (Rain.reduced) return finish();
    startTicker(st);
    Rain.pace(5);
    plan(st);
    listen(st);
  }

  window.Show = { start, finish, sparks, count: () => alive };
}());
});

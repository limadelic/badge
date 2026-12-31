themePart(["matrix", "classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const FLASH = 600;
  const FLARES = 3;
  const EDGE = 40;
  const HOLD = 2000;
  const BURST = 200;
  const WAVE = 6000;
  const WAVE_MS = 700;
  const MOTION = '(prefers-reduced-motion: reduce)';
  const timers = new Set();
  const intervals = [];
  const listeners = [];
  const cards = new Map();
  const flares = [];
  let active = false;
  let arts = [];
  let onRun = () => {};
  let bar = () => 0;
  let obs = null;
  let raf = 0;
  let last = 0;
  let width = 0;
  let jumping = false;
  let lastScroll = 0;
  let lastY = 0;
  let samples = [];
  let live = null;
  let waving = [];

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const drop = id => {
    clearTimeout(id);
    timers.delete(id);
  };
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    listeners.push(() => target.removeEventListener(type, fn, opts));
  };
  const scrollOf = () => window.scrollY || 0;

  const head = el => el.classList.contains('tags') || el.classList.contains('hrow');
  const parts = art => [...art.childNodes].filter(el => el.nodeType === 1 && !el.classList.contains('cuke-stage')).flatMap(el => el.classList.contains('what') ? [...el.childNodes].filter(c => c.nodeType === 1 && !head(c)) : [el]);
  const put = (el, y, x, h) => {
    el.style.setProperty('--y', `${y}px`);
    el.style.setProperty('--x', `${x}px`);
    el.style.setProperty('--h', `${h}px`);
  };
  const unmask = art => parts(art).forEach(el => {
    el.classList.remove('cuke-mask');
    ['--y', '--x', '--h'].forEach(k => el.style.removeProperty(k));
  });
  const boxes = el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const base = el.getBoundingClientRect();
    const lines = [];
    for (const b of range.getClientRects()) {
      const y = b.top - base.top;
      const line = lines.find(l => Math.abs(l.y - y) < 1);
      if (line) {
        line.right = Math.max(line.right, b.right - base.left);
        line.h = Math.max(line.h, b.height);
      } else lines.push({part: el, y, h: b.height, right: b.right - base.left, top: b.top + scrollOf()});
    }
    return lines.sort((a, b) => a.y - b.y);
  };
  const measure = c => {
    const box = c.art.getBoundingClientRect();
    c.top = box.top + scrollOf();
    c.h = box.height;
    c.lines = [];
    c.groups = [];
    for (const el of parts(c.art)) {
      const ls = boxes(el);
      if (!ls.length) continue;
      c.groups.push({el, from: c.lines.length, to: c.lines.length + ls.length - 1});
      c.lines.push(...ls);
    }
    const raw = c.lines.map(l => Math.min(400, Math.max(120, l.right * 2)));
    const S = raw.reduce((n, r) => n + r, 0);
    const T = Math.min(1800, Math.max(900, S));
    c.dur = raw.map(r => (r * T) / S);
  };
  const record = art => ({art, done: false, near: false, failed: art.classList.contains('failed'), lines: null, groups: [], dur: [], i: 0, t: 0, seen: null, wasIn: false, top: 0, h: 0});

  const frac = c => (c.i < c.lines.length ? Math.min(1, c.t / c.dur[c.i]) : 0);
  const render = c => {
    const f = frac(c);
    for (const g of c.groups) {
      if (g.from > c.i) {
        put(g.el, 0, 0, 0);
        continue;
      }
      g.el.classList.add('cuke-lit');
      if (g.to < c.i) {
        const l = c.lines[g.to];
        put(g.el, l.y + l.h, 0, 0);
      } else {
        const l = c.lines[c.i];
        put(g.el, l.y, f * l.right, l.h);
      }
    }
  };
  const flare = art => {
    const now = performance.now();
    while (flares.length && now - flares[0] >= 1000) flares.shift();
    if (flares.length >= FLARES) return;
    flares.push(now);
    art.classList.add('cuke-flash');
    later(() => art.classList.remove('cuke-flash'), FLASH);
  };
  const unstage = () => {
    if (!live || !live.stage) return;
    live.stage.parentNode.removeChild(live.stage);
    live.stage = null;
    live.band = null;
    live.trail = null;
  };
  const unlive = () => {
    if (!live) return;
    live.c.art.classList.remove('live');
    if (live.cursor.parentNode) live.cursor.parentNode.removeChild(live.cursor);
    unstage();
    live = null;
  };
  const complete = (c, mode) => {
    if (c.done) return;
    c.done = true;
    if (c.lines && c.lines.length) {
      c.i = c.lines.length;
      render(c);
    }
    parts(c.art).forEach(el => el.classList.add('cuke-lit'));
    if (live && live.c === c) unstage();
    c.art.classList.remove('idle');
    c.art.classList.add('ran');
    unmask(c.art);
    if (mode === 'stop') return;
    if (mode === 'run') flare(c.art);
    onRun(c.art);
  };
  const writeTo = (c, n) => {
    c.i = n + 1;
    c.t = 0;
    c.seen = null;
    if (c.i >= c.lines.length) return complete(c, 'run');
    render(c);
  };
  const step = (c, now, dt, y, h, b) => {
    const line = c.lines[c.i];
    if (line.top + line.h <= y + b) return writeTo(c, c.i);
    if (jumping) {
      c.seen = null;
      return;
    }
    const shown = line.top < y + h && line.top + line.h > y;
    c.seen = shown ? c.seen ?? now : null;
    if (c.t === 0 && c.seen !== null && now - c.seen >= HOLD) return writeTo(c, c.i);
    if (c.seen === null || (c.t === 0 && line.top + EDGE > y + h)) return;
    c.t += dt;
    if (c.t >= c.dur[c.i]) {
      c.t -= c.dur[c.i];
      c.i++;
      c.t = 0;
      c.seen = null;
      if (c.i >= c.lines.length) return complete(c, 'run');
    }
    render(c);
  };
  const place = () => {
    const c = live.c;
    const l = c.lines[Math.min(c.i, c.lines.length - 1)];
    if (live.cursor.parentNode !== l.part) l.part.appendChild(live.cursor);
    if (!live.band) return;
    const y = l.top - c.top + frac(c) * l.h;
    live.band.style.setProperty('transform', `translateY(${y}px)`);
    live.trail.style.setProperty('transform', `translateY(calc(${y}px - 3em))`);
  };
  const pickLive = (y, h) => {
    const mid = y + h / 2;
    let best = null;
    let gap = Infinity;
    for (const c of cards.values()) {
      if (!c.wasIn) continue;
      const d = Math.abs(c.top + c.h / 2 - mid);
      if (d < gap) {
        gap = d;
        best = c;
      }
    }
    if (live && live.c === best) return;
    unlive();
    if (!best) return;
    const art = best.art;
    live = {c: best, cursor: document.createElement('span'), stage: null, band: null, trail: null};
    live.cursor.classList.add('cuke-cursor');
    art.classList.add('live');
    if (!best.done) {
      const stage = document.createElement('span');
      stage.classList.add('cuke-stage');
      const trail = document.createElement('span');
      trail.classList.add('cuke-trail');
      const band = document.createElement('span');
      band.classList.add('cuke-light');
      const head = document.createElement('span');
      head.classList.add('cuke-light-head');
      band.appendChild(head);
      stage.appendChild(trail);
      stage.appendChild(band);
      art.appendChild(stage);
      live.stage = stage;
      live.band = band;
      live.trail = trail;
    }
    place();
  };
  const frame = () => {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(100, now - last);
    last = now;
    if (jumping && now - lastScroll > BURST) jumping = false;
    const y = scrollOf();
    const h = window.innerHeight;
    const b = bar();
    for (const c of cards.values()) {
      if (c.done) continue;
      if (!c.lines) {
        if (!c.near) continue;
        if (c.failed) {
          complete(c, 'run');
          continue;
        }
        measure(c);
      }
      if (!c.lines.length) {
        complete(c, 'end');
        continue;
      }
      const end = c.lines[c.lines.length - 1];
      if (end.top + end.h <= y + b) {
        complete(c, 'end');
        continue;
      }
      if (c.top < y + h && c.top + c.h > y) c.wasIn = true;
      else if (c.wasIn) {
        complete(c, 'end');
        continue;
      }
      if (!c.wasIn) continue;
      step(c, now, dt, y, h, b);
    }
    pickLive(y, h);
    if (live) place();
  };

  const watch = entries => entries.forEach(e => {
    const c = cards.get(e.target);
    if (!c) return;
    c.near = e.isIntersecting;
    if (!c.near && c.wasIn) complete(c, 'end');
  });
  const scrolled = () => {
    const now = performance.now();
    const y = scrollOf();
    const d = Math.abs(y - lastY);
    lastY = y;
    lastScroll = now;
    samples = samples.filter(s => now - s.t <= BURST);
    samples.push({t: now, d});
    const moved = samples.reduce((n, s) => n + s.d, 0);
    jumping = moved > 1.5 * window.innerHeight;
  };
  const clicked = e => cards.forEach(c => {
    if (!c.done && c.art.contains(e.target)) complete(c, 'end');
  });
  const fill = () => cards.forEach(c => {
    if (!c.done && c.wasIn) complete(c, 'end');
  });
  const reread = c => {
    if (c.done || !c.lines) return;
    if (c.wasIn) complete(c, 'end');
    else c.lines = null;
  };
  const resized = () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    cards.forEach(reread);
  };
  const toggled = e => cards.forEach(c => {
    if (c.art.contains(e.target)) reread(c);
  });
  const fonts = () => cards.forEach(reread);
  const visibility = () => {
    if (document.hidden) fill();
  };
  const finishAll = () => cards.forEach(c => complete(c, 'end'));

  const wave = () => {
    if (document.hidden) return;
    const cmds = [...cards.values()].filter(c => c.wasIn && !c.done).flatMap(c => [...c.art.querySelectorAll('.x-cmd')]);
    cmds.forEach((c, i) => {
      c.style.setProperty('--wave', `${Math.round((i / cmds.length) * WAVE_MS)}ms`);
      c.classList.add('cuke-wave');
    });
    waving = cmds;
    later(() => cmds.forEach(c => c.classList.remove('cuke-wave')), 2 * WAVE_MS);
  };

  const start = opts => {
    if (active) stop();
    active = true;
    arts = [...opts.articles];
    onRun = opts.onRun || (() => {});
    const b = opts.bar ?? 0;
    bar = typeof b === 'function' ? b : () => b;
    lastY = scrollOf();
    lastScroll = performance.now();
    last = lastScroll;
    on(window, 'beforeprint', finishAll);
    if (matchMedia(MOTION).matches || matchMedia('print').matches || typeof IntersectionObserver === 'undefined') {
      arts.forEach(a => cards.set(a, record(a)));
      finishAll();
      return;
    }
    arts.forEach(a => {
      cards.set(a, record(a));
      a.classList.add('idle');
      parts(a).forEach(el => {
        el.classList.add('cuke-mask');
        put(el, 0, 0, 0);
      });
    });
    obs = new IntersectionObserver(watch, {rootMargin: '100% 0px'});
    arts.forEach(a => obs.observe(a));
    intervals.push(setInterval(wave, WAVE));
    on(window, 'scroll', scrolled, {passive: true});
    width = window.innerWidth;
    on(window, 'resize', resized);
    on(document, 'keydown', e => {
      if (e.key === 'Escape') fill();
    });
    on(document, 'click', clicked);
    on(document, 'toggle', toggled, {capture: true});
    on(document, 'visibilitychange', visibility);
    if (document.fonts) document.fonts.ready.then(fonts);
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    if (obs) obs.disconnect();
    obs = null;
    cards.forEach(c => complete(c, 'stop'));
    [...timers].forEach(id => drop(id));
    intervals.splice(0).forEach(id => clearInterval(id));
    listeners.splice(0).forEach(off => off());
    unlive();
    waving.forEach(c => c.classList.remove('cuke-wave'));
    waving = [];
    arts.forEach(a => {
      a.classList.remove('idle');
      unmask(a);
    });
    arts = [];
    cards.clear();
    flares.splice(0);
    jumping = false;
    samples = [];
  };

  window.Cuke = {start, stop};
})();
}, "cukes");

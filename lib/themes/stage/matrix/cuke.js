themePart(["matrix"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const MAX = 4;
  const GAP = 180;
  const SWEEP = 180;
  const HOLD = 250;
  const FLASH = 500;
  const TICK = 16;
  const LIVE = 200;
  const WAVE = 6000;
  const WAVE_MS = 700;
  const WAIT = 120;
  const BURST = 200;
  const JUMP = 1.5;
  const TALL = 600;
  const MOTION = '(prefers-reduced-motion: reduce)';
  const ITEM = '.x-step, .x-doc, .x-table';
  const RATIOS = Array.from({length: 101}, (_, i) => i / 100);
  const timers = new Set();
  const intervals = [];
  const listeners = [];
  const jobs = new Map();
  const played = new Set();
  const inView = new Set();
  const queue = [];
  let waving = [];
  let active = false;
  let arts = [];
  let onRun = () => {};
  let obs = null;
  let nextAt = 0;
  let lastY = 0;
  let lastT = 0;
  let samples = [];
  let jumping = false;
  let bar = () => 0;
  let liveArt = null;
  let cursor = null;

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

  const texts = (node, out = []) => {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) out.push(c);
      else texts(c, out);
    }
    return out;
  };
  const letters = el => texts(el).reduce((n, t) => n + [...t.data].length, 0);
  const split = el => texts(el).filter(t => t.data.length).map(t => {
    const parent = t.parentNode;
    const spans = [...t.data].map(ch => {
      const s = document.createElement('span');
      s.classList.add('cuke-ch');
      s.textContent = ch;
      parent.insertBefore(s, t);
      return s;
    });
    parent.removeChild(t);
    return {t, parent, spans};
  });

  const kindOf = (el, i, fail) => {
    if (i === fail) return 'hold';
    return el.classList.contains('x-step') ? 'type' : 'sweep';
  };
  const durOf = (s, sweep, per) => {
    if (s.kind === 'type') return s.n * per;
    if (s.kind === 'sweep') return sweep;
    if (s.kind === 'wait') return WAIT;
    return HOLD;
  };
  const plan = art => {
    const items = [...art.querySelectorAll(ITEM)];
    const fail = art.classList.contains('failed') ? items.findIndex(e => e.classList.contains('fail')) : -1;
    const cut = fail < 0 ? items.length : fail + 1;
    const shown = items.slice(0, cut).map((el, i) => ({el, kind: kindOf(el, i, fail), n: 0}));
    for (const s of shown) if (s.kind === 'type') s.n = letters(s.el);
    const L = shown.reduce((n, s) => n + s.n, 0);
    const outputs = shown.map((s, i) => s.kind === 'sweep' && !!shown[i - 1] && shown[i - 1].kind === 'type');
    const O = shown.filter(s => s.kind === 'sweep').length;
    const W = outputs.filter(Boolean).length;
    const tall = art.getBoundingClientRect().height > TALL;
    const T = Math.min(tall ? 1800 : 1400, Math.max(900, 350 + 8 * L));
    const sweep = O ? Math.min(SWEEP, (0.3 * T) / O) : 0;
    const per = L ? (T - sweep * O - WAIT * W) / L : 0;
    const parts = [];
    shown.forEach((s, i) => {
      if (outputs[i]) parts.push({el: s.el, kind: 'wait', n: 0});
      parts.push(s);
    });
    let at = 0;
    const segs = parts.map(s => {
      const dur = durOf(s, sweep, per);
      const seg = {...s, per, start: at, dur, end: at + dur, began: false, done: false};
      at += dur;
      return seg;
    });
    return {art, segs, total: at, rest: items.slice(cut), k: 0, t0: 0, timer: null, band: null, v0: 0, v1: 1};
  };

  const begin = s => {
    s.began = true;
    if (s.kind === 'wait') return;
    s.el.classList.add('cuke-lit');
    if (s.kind === 'type') {
      s.recs = split(s.el);
      s.spans = s.recs.flatMap(r => r.spans);
      s.el.classList.add('cuke-typing');
    } else if (s.kind === 'sweep') {
      s.el.classList.add('cuke-sweep');
      s.el.style.setProperty('--sweep', '0%');
    }
  };
  const partial = (s, e) => {
    if (s.kind === 'type') {
      const upto = Math.min(s.spans.length - 1, Math.floor((e - s.start) / s.per));
      s.spans.forEach((c, i) => {
        if (i <= upto) c.classList.add('cuke-on');
        if (i === upto) c.classList.add('cuke-head');
        else c.classList.remove('cuke-head');
      });
    } else if (s.kind === 'sweep') {
      s.el.style.setProperty('--sweep', `${Math.min(100, ((e - s.start) / s.dur) * 100)}%`);
    }
  };
  const complete = s => {
    if (s.done) return;
    if (!s.began) begin(s);
    s.done = true;
    if (s.kind === 'type') {
      s.recs.forEach(r => {
        r.parent.insertBefore(r.t, r.spans[0]);
        r.spans.forEach(c => r.parent.removeChild(c));
      });
      s.el.classList.remove('cuke-typing');
    } else if (s.kind === 'sweep') {
      s.el.classList.remove('cuke-sweep');
    }
  };

  const light = (j, e) => {
    if (!j.stage) {
      j.stage = document.createElement('span');
      j.stage.classList.add('cuke-stage');
      j.trail = document.createElement('span');
      j.trail.classList.add('cuke-trail');
      j.band = document.createElement('span');
      j.band.classList.add('cuke-light');
      const head = document.createElement('span');
      head.classList.add('cuke-light-head');
      j.band.appendChild(head);
      j.stage.appendChild(j.trail);
      j.stage.appendChild(j.band);
      j.art.appendChild(j.stage);
    }
    const f = Math.min(0.9, j.v0 + (j.v1 - j.v0) * (e / j.total));
    const y = `${f * j.art.getBoundingClientRect().height}px`;
    j.band.style.setProperty('transform', `translateY(${y})`);
    j.trail.style.setProperty('transform', `translateY(calc(${y} - 3em))`);
  };
  const settle = (j, mode) => {
    drop(j.timer);
    j.timer = null;
    j.segs.forEach(s => complete(s));
    j.rest.forEach(el => el.classList.add('cuke-lit'));
    j.art.classList.remove('idle');
    j.art.classList.add('ran');
    if (j.stage) j.stage.parentNode.removeChild(j.stage);
    j.stage = null;
    j.band = null;
    j.trail = null;
    jobs.delete(j.art);
    if (mode === 'stop') return;
    drain();
    if (mode === 'run') {
      j.art.classList.add('cuke-flash');
      later(() => j.art.classList.remove('cuke-flash'), FLASH);
    }
    onRun(j.art);
  };
  const advance = j => {
    const e = performance.now() - j.t0;
    while (j.k < j.segs.length && j.segs[j.k].end <= e) complete(j.segs[j.k++]);
    if (j.k === j.segs.length) return settle(j, 'run');
    const s = j.segs[j.k];
    if (!s.began) begin(s);
    partial(s, e);
    light(j, e);
    j.timer = later(() => advance(j), Math.max(1, Math.min(TICK, s.end - e)));
  };
  const schedule = art => {
    const j = plan(art);
    jobs.set(art, j);
    const now = performance.now();
    const at = Math.max(now, nextAt);
    nextAt = at + GAP;
    j.timer = later(() => {
      j.timer = null;
      j.t0 = performance.now();
      advance(j);
    }, at - now);
  };
  const drain = () => {
    while (!jumping && queue.length && jobs.size < MAX) schedule(queue.shift());
  };
  const cut = art => {
    const j = jobs.get(art);
    if (j) settle(j, 'end');
  };
  const cutAll = () => [...jobs.keys()].forEach(art => cut(art));
  const instant = art => settle(plan(art), 'end');
  const play = art => {
    if (played.has(art)) return;
    played.add(art);
    if (jumping) instant(art);
    else if (jobs.size >= MAX) queue.push(art);
    else schedule(art);
  };
  const fill = () => {
    const rest = queue.splice(0);
    cutAll();
    rest.forEach(art => instant(art));
    samples = [];
    jumping = true;
    later(() => {
      jumping = false;
    }, BURST);
  };
  const finishAll = () => {
    queue.splice(0).forEach(art => instant(art));
    arts.forEach(a => {
      if (played.has(a)) cut(a);
      else {
        played.add(a);
        instant(a);
      }
    });
  };

  const seen = e => {
    const r = e.boundingClientRect;
    return e.isIntersecting && e.intersectionRect.height >= Math.min(0.35 * r.height, 200) && r.top >= bar();
  };
  const once = art => {
    if (played.has(art)) return;
    played.add(art);
    instant(art);
  };
  const leave = (art, r) => {
    const i = queue.indexOf(art);
    if (i >= 0) {
      queue.splice(i, 1);
      instant(art);
    }
    if (r.bottom <= 0) {
      cut(art);
      once(art);
    }
  };
  const watch = entries => entries.forEach(e => {
    const art = e.target;
    if (!e.isIntersecting) {
      inView.delete(art);
      leave(art, e.boundingClientRect);
      return;
    }
    inView.add(art);
    if (document.hidden) return;
    if (seen(e)) play(art);
    else if (e.boundingClientRect.top < bar()) once(art);
  });
  const scrolled = () => {
    const now = performance.now();
    const y = window.scrollY || 0;
    const paused = now - lastT > BURST;
    const d = Math.abs(y - lastY);
    lastY = y;
    lastT = now;
    if (paused) {
      samples = [];
      return;
    }
    samples = samples.filter(s => now - s.t <= BURST);
    samples.push({t: now, d});
    if (samples.reduce((n, s) => n + s.d, 0) > JUMP * window.innerHeight) fill();
  };
  const clicked = e => [...jobs.keys()].forEach(art => {
    if (art.contains(e.target)) cut(art);
  });
  const visibility = () => {
    if (document.hidden) return cutAll();
    [...inView].forEach(art => play(art));
  };

  const unlive = () => {
    if (liveArt) liveArt.classList.remove('live');
    if (cursor && cursor.parentNode) cursor.parentNode.removeChild(cursor);
    liveArt = null;
    cursor = null;
  };
  const reach = () => {
    const h = window.innerHeight;
    for (const [art, j] of jobs) {
      const r = art.getBoundingClientRect();
      if (r.height <= h) {
        j.v0 = 0;
        j.v1 = 1;
      } else {
        j.v0 = Math.min(1, Math.max(0, -r.top / r.height));
        j.v1 = Math.min(1, Math.max(0, (h - r.top) / r.height));
      }
    }
  };
  const place = () => {
    const steps = liveArt.querySelectorAll('.x-step');
    const last = steps[steps.length - 1];
    if (cursor && last && last.lastChild !== cursor) last.appendChild(cursor);
  };
  const pickLive = () => {
    if (document.hidden) return;
    reach();
    if (!inView.size) return unlive();
    const mid = window.innerHeight / 2;
    let best = null;
    let gap = Infinity;
    for (const art of inView) {
      const r = art.getBoundingClientRect();
      const d = Math.abs((r.top + r.bottom) / 2 - mid);
      if (d < gap) {
        gap = d;
        best = art;
      }
    }
    if (best === liveArt) return place();
    unlive();
    liveArt = best;
    best.classList.add('live');
    cursor = document.createElement('span');
    cursor.classList.add('cuke-cursor');
    place();
  };
  const wave = () => {
    if (document.hidden) return;
    const cmds = [...inView].flatMap(art => [...art.querySelectorAll('.x-cmd')]);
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
    lastY = window.scrollY || 0;
    lastT = performance.now();
    intervals.push(setInterval(pickLive, LIVE));
    on(window, 'beforeprint', finishAll);
    if (matchMedia(MOTION).matches || matchMedia('print').matches || typeof IntersectionObserver === 'undefined') {
      finishAll();
      return;
    }
    arts.forEach(a => a.classList.add('idle'));
    obs = new IntersectionObserver(watch, {threshold: RATIOS});
    arts.forEach(a => obs.observe(a));
    intervals.push(setInterval(wave, WAVE));
    on(window, 'scroll', scrolled, {passive: true});
    on(document, 'keydown', fill);
    on(document, 'click', clicked);
    on(document, 'visibilitychange', visibility);
  };
  const stop = () => {
    if (!active) return;
    active = false;
    if (obs) obs.disconnect();
    obs = null;
    [...jobs.values()].forEach(j => settle(j, 'stop'));
    [...timers].forEach(id => drop(id));
    intervals.splice(0).forEach(id => clearInterval(id));
    listeners.splice(0).forEach(off => off());
    unlive();
    waving.forEach(c => c.classList.remove('cuke-wave'));
    waving = [];
    arts.forEach(a => a.classList.remove('idle'));
    arts = [];
    played.clear();
    inView.clear();
    queue.splice(0);
    jumping = false;
    samples = [];
    nextAt = 0;
  };

  window.Cuke = {start, stop};
})();
}, "cukes");

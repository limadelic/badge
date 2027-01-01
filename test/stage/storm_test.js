const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const green = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const red = JSON.parse(fs.readFileSync(path.join(path.dirname(process.argv[3]), 'red.json'), 'utf8'));
const DRAW = ['clearRect', 'drawImage', 'fillRect', 'fillText'];
const WINDOWS = [[0, 3], [4, 6], [7, 8], [12, 13], [24, 25]];
const inWindow = t => WINDOWS.some(([a, b]) => t >= a * 1000 && t < b * 1000);
const failures = [];
const check = (name, fn) => {
  try { fn(); } catch (e) { failures.push(`${name}: ${e.message}`); }
};

const hooks = {
  'matrix/show.js': text => text
    .replace('window.Show = { start, finish, sparks, count: () => alive };', m => `${m} globalThis.__show = window.Show;`)
    .replace('if (!p.live) alive++;', 'if (!p.live) alive++; else (globalThis.__ev = globalThis.__ev || []).push(p.life / p.max);'),
  'matrix/cukes.js': text => text.replace("for (const c of main.querySelectorAll('.card'))", "for (const c of (globalThis.__cardsOf ? globalThis.__cardsOf() : main.querySelectorAll('.card')))"),
  'matrix/storm.js': text => text
    .replace('window.Storm = {start, open, stop, probe};', m => `${m} globalThis.__storm = window.Storm;`)
    .replace('const start = o => {', 'const start = o => { globalThis.__opts = o;')
    .split('window.Rain.value(').join("globalThis.__rv(window.Rain, 'value', "),
};

function hook(file) {
  const key = path.relative(stage, file);
  if (!hooks[key]) return file;
  const dir = path.join(os.tmpdir(), 'storm-hooked');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, key.replace('/', '-'));
  fs.writeFileSync(out, hooks[key](fs.readFileSync(file, 'utf8')));
  return out;
}

function world(width, reduced) {
  const { window, load } = stand();
  let now = 0;
  let seq = 0;
  const frames = new Map();
  const timers = new Map();
  const canvases = [];
  const doc = window.document;
  const writes = { n: 0, on: false };
  const listeners = new Map();
  const observers = [];
  let sampler = null;
  const ctx = e => new Proxy({}, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 0.6 * parseFloat((/(\d+)px/.exec(t.font || '') || [0, 16])[1]) * String(text).length });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'drawImage') return img => {
        e.log.push(now);
        if (img && img.height === 17) e.sparks = (e.sparks || 0) + 1;
      };
      if (DRAW.includes(k)) return () => e.log.push(now);
      return () => {};
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
  const later = (cb, ms, every) => {
    seq++;
    timers.set(seq, { at: now + ms, cb, every });
    return seq;
  };
  const track = (name, target) => {
    const add = target.addEventListener;
    const remove = target.removeEventListener;
    target.addEventListener = (type, fn, opts) => {
      if (!listeners.has(name + type)) listeners.set(name + type, new Set());
      listeners.get(name + type).add(fn);
      if (add) add.call(target, type, fn, opts);
    };
    target.removeEventListener = (type, fn, opts) => {
      listeners.get(name + type)?.delete(fn);
      if (remove) remove.call(target, type, fn, opts);
    };
  };
  const listenerCount = () => [...listeners.values()].reduce((n, set) => n + set.size, 0);
  window.__rv = (o, k, ...a) => { window.__rvCount = (window.__rvCount || 0) + 1; return o[k](...a); };
  window.innerWidth = width;
  window.Opening = true;
  window.DOMRect = class {
    constructor(x = 0, y = 0, w = 0, h = 0) {
      Object.assign(this, { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h });
    }
  };
  window.IntersectionObserver = class {
    constructor(cb) {
      this.cb = cb;
      this.targets = new Set();
      observers.push(this);
    }
    observe(t) { this.targets.add(t); }
    unobserve(t) { this.targets.delete(t); }
    disconnect() { this.targets.clear(); }
  };
  track('window', window);
  track('document', doc);
  window.performance = { now: () => now };
  window.requestAnimationFrame = cb => { seq++; frames.set(seq, cb); return seq; };
  window.cancelAnimationFrame = id => { frames.delete(id); };
  window.setTimeout = (cb, ms = 0) => later(cb, ms, null);
  window.setInterval = (cb, ms = 0) => later(cb, ms, ms);
  window.clearTimeout = id => { timers.delete(id); };
  window.clearInterval = id => { timers.delete(id); };
  window.matchMedia = q => ({ matches: reduced && /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
  doc.createElement = tag => {
    const e = element(tag);
    e.log = [];
    e.remove = () => { e.removed = true; };
    e.after = n => { n.afterOf = e; };
    e.matches = () => false;
    e.textContent = '';
    const store = {};
    for (const k of ['textContent', 'value', 'innerHTML', 'innerText']) Object.defineProperty(e, k, {
      configurable: true,
      get: () => store[k] ?? '',
      set: v => { if (writes.on) writes.n++; store[k] = v; }
    });
    if (tag === 'canvas') {
      canvases.push(e);
      e.getContext = () => ctx(e);
    }
    return e;
  };
  doc.querySelector = sel => (sel === '#rain' ? canvases.find(c => c.id === 'rain') || null : element('div'));
  parts.scripts
    .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(hook(path.join(stage, s.file))));
  const fire = () => {
    for (const [id, t] of timers) {
      if (t.at > now) continue;
      if (t.every) t.at = now + t.every;
      else timers.delete(id);
      t.cb();
    }
  };
  const tick = (ms, step = 16) => {
    for (let i = 0; i < ms / step; i++) {
      now += step;
      fire();
      const due = [...frames.values()];
      frames.clear();
      due.forEach(cb => cb(now));
      if (sampler && step === 16) sampler(now);
    }
  };
  const run = to => {
    while (now < to) {
      writes.on = now >= 8000;
      tick(inWindow(now) ? 16 : 100, inWindow(now) ? 16 : 100);
    }
    writes.on = false;
  };
  const storm = () => canvases.find(c => !c.removed && /z-index/.test(c.style.cssText || ''));
  return {
    window,
    now: () => now,
    run,
    frames,
    timers,
    storm,
    writes,
    listeners: listenerCount,
    observers,
    sample: fn => { sampler = fn; },
    mount: report => window.THEMES.matrix.mount(element('div'), report, { bar: element('header'), search: element('input'), kind: 'cukes' }),
    unmount: () => window.THEMES.matrix.unmount()
  };
}

function card(window, i, failed) {
  return {
    getBoundingClientRect: () => new window.DOMRect(10, 100 * i + 10, 300, 80),
    classList: { contains: c => c === 'failed' && failed },
    parentElement: null
  };
}

function page(label, report, width) {
  const cards = [card(null, 0, false), card(null, 1, true), card(null, 2, false)];
  const w = world(width, false);
  cards.forEach((c, i) => { c.getBoundingClientRect = () => new w.window.DOMRect(10, 100 * i + 10, 300, 80); });
  w.window.__cardsOf = () => cards;
  const before = w.listeners();
  const samples = [];
  let io = null;
  w.sample(now => {
    const show = w.window.__show ? w.window.__show.count() : 0;
    const p = w.window.__storm && w.window.__storm.probe();
    samples.push({ t: now, show, storm: p ? p.sparks : 0 });
  });
  w.window.Calm = { size: 1, move: 'full' };
  w.mount(report);
  w.run(500);
  const pre = w.storm() ? w.storm().style.opacity : undefined;
  check(`${label} opacity before open at most 0.18`, () => assert.ok(pre <= 0.18, `${pre}`));
  w.run(3000);
  io = w.observers.find(o => o.targets.size === 3);
  check(`${label} cards observer`, () => assert.ok(io, 'no card observer with three targets'));
  if (io) io.cb([{ target: cards[0], isIntersecting: true }, { target: cards[1], isIntersecting: true }, { target: cards[2], isIntersecting: false }]);
  w.run(25000);
  w.sample(null);
  const s = w.storm();
  check(`${label} opacity after open is 1`, () => assert.equal(s && s.style.opacity, 1, `${s && s.style.opacity}`));
  check(`${label} movement in 7 s, 12 s, 24 s windows`, () => {
    assert.ok(s, 'no second canvas');
    for (const sec of [7, 12, 24]) {
      const n = s.log.filter(t => t >= sec * 1000 && t < (sec + 1) * 1000).length;
      assert.ok(n >= 30, `second ${sec} has ${n} draws`);
    }
  });
  const sumMax = Math.max(...samples.map(x => x.show + x.storm));
  const top = samples.reduce((a, x) => (x.show + x.storm > a.show + a.storm ? x : a));
  console.log(`${label} ${width}: show plus storm max ${sumMax} at ${top.t} ms`);
  check(`${label} ${width} show plus storm at most 400`, () => assert.ok(sumMax <= 400, `${sumMax}`));
  console.log(`${label} ${width}: text writes after 8 s ${w.writes.n}`);
  check(`${label} a: no text written by storm`, () => assert.equal(w.writes.n, 0, `${w.writes.n} writes`));
  console.log(`${label} ${width}: Rain.value calls from storm ${w.window.__rvCount || 0}`);
  check(`${label} Rain.value from storm`, () => assert.equal(w.window.__rvCount || 0, 0, `${w.window.__rvCount} calls`));
  const shown = w.window.__opts ? w.window.__opts.cards() : [];
  console.log(`${label} ${width}: cards in set ${shown.length}, failed ${shown.filter(r => r.failed).length}`);
  check(`${label} cards: visible outer only, one failed`, () => {
    assert.equal(shown.length, 2, `${shown.length} cards`);
    assert.equal(shown.filter(r => r.failed).length, 1, 'failed flag');
  });
  w.unmount();
  const left = { canvas: w.storm() ? 1 : 0, frames: w.frames.size, timers: w.timers.size, listeners: w.listeners() - before, observers: w.observers.reduce((n, o) => n + o.targets.size, 0), cards: w.window.__opts ? w.window.__opts.cards().length : 0 };
  console.log(`${label} unmount: ${JSON.stringify(left)}`);
  check(`${label} c: nothing left after unmount`, () => assert.deepEqual(left, { canvas: 0, frames: 0, timers: 0, listeners: 0, observers: 0, cards: 0 }));
}

function quiet(report) {
  const w = world(390, false);
  w.mount(report);
  w.run(25000);
  check('default movement: no storm canvas', () => assert.equal(w.storm(), undefined, 'storm canvas'));
}

function reduced(report) {
  const w = world(390, true);
  w.window.Calm = { size: 1, move: 'full' };
  w.mount(report);
  w.run(2000);
  const s = w.storm();
  const before = s ? s.log.length : 0;
  w.run(22000);
  const after = s ? s.log.length : 0;
  console.log(`b: canvas ${s ? 'present' : 'absent'}, ${after - before} draws from 2 s to 22 s`);
  check('b: reduced motion draws nothing after the first picture', () => assert.equal(after, before, `${after - before} draws`));
}

check('green/red 390', () => {
  page('green', green, 390);
  page('red', red, 390);
});
check('green 1280', () => page('green', green, 1280));
check('reduced motion', () => reduced(green));
quiet(green);

if (failures.length) {
  failures.forEach(f => console.log(`red ${f}`));
  process.exitCode = 1;
} else console.log('storm ok');

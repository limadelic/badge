const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { stand, element } = require('./stand');

const cuke = process.argv[2];
const shared = process.argv[3];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const green = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
const stub = path.join(os.tmpdir(), 'idle-theme-stub.js');
fs.writeFileSync(stub, 'themePart = (names, part) => part(window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver);');
const failures = [];
const check = (name, fn) => {
  try { fn(); console.log(`ok ${name}`); } catch (e) { failures.push(name); console.log(`red ${name}: ${e.message}`); }
};

const cls = () => {
  const set = new Set();
  return { set, add: c => set.add(c), remove: c => set.delete(c), contains: c => set.has(c) };
};

function world(calm) {
  const { window, load } = stand();
  let now = 0;
  let seq = 0;
  let frameCount = 0;
  const frames = new Map();
  const timers = new Map();
  const listeners = [];
  const observers = [];
  window.performance = { now: () => now };
  window.scrollY = 0;
  window.innerHeight = 800;
  window.Calm = calm;
  window.Opening = true;
  window.addEventListener = (type, fn) => listeners.push({ type, fn });
  window.removeEventListener = (type, fn) => {
    const i = listeners.findIndex(l => l.type === type && l.fn === fn);
    if (i >= 0) listeners.splice(i, 1);
  };
  window.requestAnimationFrame = cb => { frames.set(++seq, cb); return seq; };
  window.cancelAnimationFrame = id => { frames.delete(id); };
  window.setTimeout = (cb, ms = 0) => { timers.set(++seq, { at: now + ms, cb }); return seq; };
  window.setInterval = (cb, ms) => { timers.set(++seq, { at: now + ms, cb, every: ms }); return seq; };
  window.clearTimeout = id => { timers.delete(id); };
  window.clearInterval = id => { timers.delete(id); };
  window.matchMedia = () => ({ matches: false });
  window.IntersectionObserver = class {
    constructor(cb) { this.cb = cb; this.targets = []; observers.push(this); }
    observe(t) { this.targets.push(t); }
    disconnect() { this.targets = []; }
  };
  const rectAt = (top, h) => ({ top: top - window.scrollY, bottom: top - window.scrollY + h, left: 0, right: 120, width: 120, height: h });
  const node = tag => {
    const el = element(tag);
    el.nodeType = 1;
    el.classList = cls();
    el.appendChild = c => { c.parentNode = el; el.kids.push(c); return c; };
    el.removeChild = c => { el.kids.splice(el.kids.indexOf(c), 1); c.parentNode = null; return c; };
    return el;
  };
  window.document.createElement = node;
  window.document.createRange = () => ({
    selectNodeContents(el) { this.el = el; },
    getClientRects() { return [this.el.getBoundingClientRect()]; }
  });
  const card = D => {
    const art = node('article');
    const cmd = node('span');
    art.getBoundingClientRect = () => rectAt(D, 48);
    art.querySelectorAll = () => [cmd];
    art.contains = () => false;
    [0, 1, 2].forEach(k => {
      const p = node('span');
      p.getBoundingClientRect = () => rectAt(D + k * 20, 16);
      art.appendChild(p);
    });
    return { art, cmd };
  };
  const run = to => {
    while (now < to) {
      now += 16;
      for (const [id, t] of [...timers]) {
        if (t.at > now) continue;
        if (t.every) t.at = now + t.every;
        else timers.delete(id);
        t.cb();
      }
      const due = [...frames.values()];
      frames.clear();
      frameCount += due.length;
      due.forEach(cb => cb(now));
    }
  };
  const framesIn = (from, to) => {
    run(from);
    const a = frameCount;
    run(to);
    return frameCount - a;
  };
  const intervals = () => [...timers.values()].filter(t => t.every === 6000).length;
  const calls = type => listeners.filter(l => l.type === type).length;
  const fire = (type) => listeners.filter(l => l.type === type).forEach(l => l.fn({ type }));
  const start = () => {
    load(stub);
    load(cuke);
    const a = card(100);
    const b = card(1000);
    window.Cuke.start({ articles: [a.art, b.art], bar: () => 0, onRun: () => {} });
    return { a, b };
  };
  return { window, run, framesIn, intervals, calls, fire, start, observers, setNow: t => { now = t; }, now: () => now };
}

check('calm: no frame in second 12 with the cards out of work', () => {
  const w = world({ size: 1, move: 'calm' });
  const { a } = w.start();
  w.observers[0].cb([{ target: a.art, isIntersecting: true }]);
  assert.strictEqual(w.framesIn(11000, 12000), 0);
});

check('off: no frame in second 12 with the cards out of work', () => {
  const w = world({ size: 1, move: 'off' });
  const { a } = w.start();
  w.observers[0].cb([{ target: a.art, isIntersecting: true }]);
  assert.strictEqual(w.framesIn(11000, 12000), 0);
});

check('no window.Calm: no frame in second 12 with the cards out of work', () => {
  const w = world(undefined);
  const { a } = w.start();
  w.observers[0].cb([{ target: a.art, isIntersecting: true }]);
  assert.strictEqual(w.framesIn(11000, 12000), 0);
});

check('card that comes into view later gets its light, then the loop stops', () => {
  const w = world({ size: 1, move: 'calm' });
  const { a, b } = w.start();
  w.observers[0].cb([{ target: a.art, isIntersecting: true }, { target: b.art, isIntersecting: false }]);
  w.run(5000);
  w.observers[0].cb([{ target: b.art, isIntersecting: true }]);
  w.run(6000);
  w.window.scrollY = 600;
  w.fire('scroll');
  w.run(30000);
  assert.ok(b.art.classList.contains('ran'));
  assert.ok(!b.art.classList.contains('idle'));
  assert.ok(b.art.childNodes.every(p => p.classList.contains('cuke-lit')));
  assert.strictEqual(w.framesIn(30000, 31000), 0);
});

check('full starts one wave interval, calm stops it, full again gives one', () => {
  const w = world({ size: 1, move: 'full' });
  w.start();
  assert.strictEqual(w.intervals(), 1);
  w.window.Calm = { size: 1, move: 'calm' };
  w.fire('calm');
  assert.strictEqual(w.intervals(), 0);
  w.window.Calm = { size: 1, move: 'full' };
  w.fire('calm');
  w.fire('calm');
  assert.strictEqual(w.intervals(), 1);
});

check('full starts frames for a card in view', () => {
  const w = world({ size: 1, move: 'calm' });
  const { a } = w.start();
  w.observers[0].cb([{ target: a.art, isIntersecting: true }]);
  w.window.Calm = { size: 1, move: 'full' };
  w.fire('calm');
  assert.ok(w.framesIn(0, 2000) > 0);
});

check('after stop: no interval, no frame, no calm listener', () => {
  const w = world({ size: 1, move: 'full' });
  w.start();
  w.window.Cuke.stop();
  assert.strictEqual(w.intervals(), 0);
  assert.strictEqual(w.calls('calm'), 0);
  assert.strictEqual(w.framesIn(0, 2000), 0);
});

const hooks = {
  'matrix/show.js': text => text.replace('if (st.onEnd) st.onEnd();', 'globalThis.__ends = (window.__ends || 0) + 1; if (st.onEnd) st.onEnd();'),
  'matrix/storm.js': text => text.replace('const open = () => {', 'const open = () => { globalThis.__opens = (window.__opens || 0) + 1;').replace('window.Storm = {', 'globalThis.__st = () => st; window.Storm = {'),
};
function hookFile(file) {
  const key = path.relative(stage, file);
  if (!hooks[key]) return file;
  const dir = path.join(os.tmpdir(), 'idle-hooked');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, key.replace('/', '-'));
  fs.writeFileSync(out, hooks[key](fs.readFileSync(file, 'utf8')));
  return out;
}
const FULL = { size: 1, move: 'full' };
const CALM = { size: 1, move: 'calm' };
const OFF = { size: 1, move: 'off' };
function mounted(calm) {
  const { window, load } = stand();
  let now = 0;
  let seq = 0;
  const frames = new Map();
  const timers = new Map();
  const canvases = [];
  const listeners = [];
  const doc = window.document;
  const later = (cb, ms, every) => {
    seq++;
    timers.set(seq, { at: now + ms, cb, every });
    return seq;
  };
  const ctx = () => new Proxy({}, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 6 * String(text).length });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
  window.innerWidth = 390;
  window.DOMRect = class {
    constructor(x = 0, y = 0, w = 0, h = 0) {
      Object.assign(this, { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h });
    }
  };
  window.IntersectionObserver = class {
    constructor() { this.targets = new Set(); }
    observe(t) { this.targets.add(t); }
    unobserve(t) { this.targets.delete(t); }
    disconnect() { this.targets.clear(); }
  };
  window.performance = { now: () => now };
  window.requestAnimationFrame = cb => { seq++; frames.set(seq, cb); return seq; };
  window.cancelAnimationFrame = id => { frames.delete(id); };
  window.setTimeout = (cb, ms = 0) => later(cb, ms, null);
  window.setInterval = (cb, ms = 0) => later(cb, ms, ms);
  window.clearTimeout = id => { timers.delete(id); };
  window.clearInterval = id => { timers.delete(id); };
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.addEventListener = (type, fn) => listeners.push({ type, fn });
  window.removeEventListener = (type, fn) => {
    const i = listeners.findIndex(l => l.type === type && l.fn === fn);
    if (i >= 0) listeners.splice(i, 1);
  };
  window.dispatchEvent = e => listeners.filter(l => l.type === e.type).forEach(l => l.fn(e));
  doc.createElement = tag => {
    const e = element(tag);
    e.remove = () => { e.removed = true; };
    e.after = n => { n.afterOf = e; };
    e.matches = () => false;
    if (tag === 'canvas') {
      canvases.push(e);
      e.getContext = () => ctx();
    }
    return e;
  };
  doc.querySelector = sel => (sel === '#rain' ? canvases.find(c => c.id === 'rain') || null : element('div'));
  parts.scripts
    .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(hookFile(path.join(stage, s.file))));
  window.Calm = calm;
  window.Opening = true;
  const fire = () => {
    for (const [id, t] of [...timers]) {
      if (t.at > now) continue;
      if (t.every) t.at = now + t.every;
      else timers.delete(id);
      t.cb();
    }
  };
  const run = to => {
    while (now < to) {
      now += 16;
      window.__now = now;
      fire();
      const due = [...frames.values()];
      frames.clear();
      due.forEach(cb => cb(now));
    }
  };
  const live = () => canvases.filter(c => !c.removed && /z-index/.test(c.style.cssText || ''));
  return {
    window,
    run,
    canvases: live,
    mount: () => window.THEMES.matrix.mount(element('div'), green, { bar: element('header'), search: element('input'), kind: 'cukes' }),
    unmount: () => window.THEMES.matrix.unmount(),
    calm: v => { window.Calm = v; window.dispatchEvent({ type: 'calm' }); },
  };
}
check('calm to full after the opening: open once, full light, an event', () => {
  const w = mounted(CALM);
  w.mount();
  w.run(30000);
  assert.strictEqual(w.window.__opens || 0, 0);
  w.calm(FULL);
  assert.strictEqual(w.window.__opens, 1);
  w.run(60000);
  const st = w.window.__st();
  assert.strictEqual(st.gain, 1);
  assert.ok(st.started > 0, 'no event');
  assert.strictEqual(w.window.__opens, 1);
});
check('full, calm, full: second storm opens once, one canvas', () => {
  const w = mounted(FULL);
  w.mount();
  w.run(30000);
  assert.strictEqual(w.window.__opens, 1);
  w.calm(CALM);
  assert.strictEqual(w.canvases().length, 0);
  w.run(33000);
  w.calm(FULL);
  w.run(35000);
  assert.strictEqual(w.window.__opens, 2);
  assert.strictEqual(w.canvases().length, 1);
  w.run(90000);
  assert.strictEqual(w.window.__st().gain, 1);
  assert.ok(w.window.__st().started > 0, 'no event');
});
check('calm to full during the opening: open once, at the end', () => {
  const w = mounted(CALM);
  w.mount();
  w.run(2000);
  w.calm(FULL);
  assert.strictEqual(w.window.__opens || 0, 0);
  w.run(30000);
  assert.strictEqual(w.window.__opens, 1);
});
check('off during the opening: end at once, callbacks once', () => {
  const w = mounted(FULL);
  w.mount();
  w.run(2000);
  w.calm(OFF);
  assert.strictEqual(w.window.__ends, 1);
  w.run(30000);
  assert.strictEqual(w.window.__ends, 1);
  assert.strictEqual(w.canvases().length, 0);
});
check('off at the mount: end at once, callbacks once, no opening', () => {
  const w = mounted(OFF);
  w.mount();
  assert.strictEqual(w.window.__ends, 1);
  w.run(30000);
  assert.strictEqual(w.window.__ends, 1);
  assert.strictEqual(w.canvases().length, 0);
});

if (failures.length) { console.log(`failed ${failures.length}`); process.exit(1); }
console.log('idle ok');

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const DIR = process.argv[2];
const SHARED = process.argv[3];
const RO = process.argv[4];
const CLASSIC = ['scene.js', 'neon.js', 'pins.js', 'alley.js', 'game.js', 'glue.js'];
const MATRIX = ['rain.js', 'show.js', 'live.js', 'cuke.js', 'syntax.js', 'cukes.js'];
const PARAMS = 'window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver';
const CUKES = [{ name: 'a', seconds: 1, passed: true }, { name: 'b', seconds: 1, passed: true }, { name: 'c', seconds: 1, passed: true }];
const TOLERANCE = 50;

const node = () => new Proxy(function () {}, {
  get: (t, k) => {
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === Symbol.iterator) return function* () {};
    if (k === 'then') return undefined;
    if (!(k in t)) t[k] = node();
    return t[k];
  },
  set: (t, k, v) => {
    t[k] = v;
    return true;
  },
  apply: () => node(),
  construct: () => node()
});

const boot = () => {
  let clock = 0;
  let next = 1;
  const timers = new Map();
  const frames = new Map();
  const listeners = [];
  const canvases = [];
  const errors = [];
  const docListeners = [];
  class Canvas {
    constructor() {
      this.width = 0;
      this.height = 0;
      this.style = {};
      canvases.push(this);
    }
    getContext() {
      return new Proxy({}, {
        get: (t, k) => {
          if (k in t) return t[k];
          t[k] = k === 'measureText' ? txt => ({ width: 8 * String(txt).length, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 }) : () => node();
          return t[k];
        },
        set: (t, k, v) => {
          t[k] = v;
          return true;
        }
      });
    }
  }
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  const s = {
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    scrollY: 0,
    performance: { now: () => clock },
    location: { search: '', href: '' },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener: (type, fn) => listeners.push({ type, fn }),
    removeEventListener: (type, fn) => {
      const i = listeners.findIndex(l => l.type === type && l.fn === fn);
      if (i >= 0) listeners.splice(i, 1);
    },
    requestAnimationFrame: f => {
      const id = next++;
      frames.set(id, f);
      return id;
    },
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (f, ms = 0) => {
      const id = next++;
      timers.set(id, { at: clock + ms, f, every: null });
      return id;
    },
    clearTimeout: id => timers.delete(id),
    setInterval: (f, ms = 0) => {
      const id = next++;
      timers.set(id, { at: clock + ms, f, every: ms });
      return id;
    },
    clearInterval: id => timers.delete(id),
    OffscreenCanvas: Canvas,
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
    MutationObserver: Observer,
    WeakRef,
    URLSearchParams,
    console: { log() {}, error: e => errors.push(e) },
    document: node()
  };
  s.window = s;
  s.document.addEventListener = (type, fn) => docListeners.push({ type, fn });
  s.document.removeEventListener = (type, fn) => {
    const i = docListeners.findIndex(l => l.type === type && l.fn === fn);
    if (i >= 0) docListeners.splice(i, 1);
  };
  s.document.createElement = tag => tag === 'canvas' ? new Canvas() : node();
  s.document.querySelectorAll = sel => sel === '.switch button' ? [node(), node()] : [];
  s.document.fonts = { ready: Promise.resolve() };
  s.document.body = { classList: { contains: () => false, add() {}, remove() {}, toggle() {} } };
  s.Rain = { start: () => { throw new Error('matrix Rain called by classic'); } };
  vm.createContext(s);
  vm.runInContext(fs.readFileSync(SHARED + 'host.js', 'utf8'), s, { filename: 'host.js' });
  CLASSIC.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  MATRIX.forEach(f => vm.runInContext(fs.readFileSync(RO + f, 'utf8'), s, { filename: f }));
  const keys = Object.keys(s).sort();
  const root = node();
  const page = { root, bar: node(), kind: 'cukes', search: node() };
  const run = { tree: [], passed: 0 };
  const b = { s, timers, frames, listeners, docListeners, calls: [], canvases, errors, keys, page, run, cur: null, runs: [] };
  b.clock = () => clock;
  b.advance = ms => {
    for (let i = 0; i < ms / 16; i++) {
      clock += 16;
      [...timers.entries()].sort((a, c) => a[1].at - c[1].at).forEach(([id, t]) => {
        if (!timers.has(id) || t.at > clock) return;
        if (t.every) t.at += t.every;
        else timers.delete(id);
        t.f();
      });
      const due = [...frames.values()];
      frames.clear();
      due.forEach(f => f(clock));
    }
  };
  return b;
};

s => s;

const stubs = b => {
  const { s } = b;
  const spy = (o, k, name) => {
    const f = o[k];
    o[k] = (...a) => {
      b.calls.push(name);
      return f(...a);
    };
  };
  s.themePart(['classic'], w => {
    const r = b.cur;
    spy(w.Rain.start(new (w.OffscreenCanvas)(), { number: '3', failed: false, bar: node(), passed: node() }), 'unmount', 'rain');
    spy(w.Live, 'stop', 'live');
    w.Live.start({ failed: false });
    w.Opening = true;
    spy(w.Show.start({ cukes: CUKES, lamps: () => {}, verdict: { setAttribute() {}, removeAttribute() {} }, onEnd: () => r.ends.push(b.clock()), onWave: () => r.waves.push(b.clock()) }), 'unmount', 'show');
  });
  s.themePart(['matrix'], w => {
    const r = b.cur;
    w.Rain.start(new (w.OffscreenCanvas)(), { number: '3', failed: false, band: () => ({ left: 0, top: 0, width: 100, height: 20, right: 100, bottom: 20 }) });
    w.Show.start({ cukes: CUKES, lamps: () => {}, verdict: { textContent: '', setAttribute() {}, removeAttribute() {} }, onEnd: () => r.ends.push(b.clock()), onWave: () => r.waves.push(b.clock()) });
  });
};

const mount = (b, theme) => {
  b.cur = { theme, mountAt: b.clock(), ends: [], waves: [] };
  b.runs.push(b.cur);
  b.calls = [];
  b.s.THEMES[theme].mount(b.page.root, b.run, b.page);
};

const stop = (b, theme) => {
  b.s.THEMES[theme].unmount();
  b.s.THEMES[theme].unmount();
  assert.deepStrictEqual(b.errors, [], 'no error');
  assert.strictEqual(b.timers.size, 0, `${theme}: timer left`);
  assert.strictEqual(b.frames.size, 0, `${theme}: frame left`);
  assert.strictEqual(b.listeners.length, 0, `${theme}: listener left`);
  if (theme === 'classic') ['live', 'rain', 'show'].forEach(n => assert.ok(b.calls.includes(n), `classic: ${n} unmount not called`));
  assert.strictEqual(b.docListeners.length, 0, `${theme}: document listener left`);
  assert.strictEqual(b.canvases.filter(c => c.width !== 0 || c.height !== 0).length, 0, `${theme}: canvas left`);
  assert.deepStrictEqual(Object.keys(b.s).sort(), b.keys, `${theme}: window keys changed`);
};

const duration = r => r.ends.length === 1 ? r.ends[0] - r.mountAt : null;
const same = (a, b, what) => assert.ok(Math.abs(a - b) <= TOLERANCE, `${what}: ${a} vs ${b}`);

const sequence = (X, ref) => {
  const b = boot();
  stubs(b);
  const order = ['matrix', 'classic', 'matrix', 'classic'];
  order.forEach((theme, i) => {
    mount(b, theme);
    if (i < order.length - 1) b.advance(X);
    else b.advance(12000);
    stop(b, theme);
  });
  const complete = b.runs.filter(r => r.ends.length === 1);
  complete.forEach(r => {
    const d = duration(r);
    if (ref[r.theme] === undefined) ref[r.theme] = d;
    same(d, ref[r.theme], `${r.theme} opening after mount at ${X} ms switch`);
  });
  assert.ok(b.runs[b.runs.length - 1].ends.length === 1, `last ${b.runs[b.runs.length - 1].theme} opening ends`);
  return b.runs;
};

const ref = {};
[60000, 8000, 500].forEach(ms => {
  const runs = sequence(ms, ref);
  console.log(`switch ${ms} ms: ${runs.map(r => `${r.theme}:${duration(r)}`).join(' ')}`);
});

const tap = boot();
stubs(tap);
mount(tap, 'matrix');
tap.advance(3000);
stop(tap, 'matrix');
mount(tap, 'classic');
tap.advance(300);
stop(tap, 'classic');
mount(tap, 'matrix');
tap.advance(12000);
stop(tap, 'matrix');
const back = tap.runs[tap.runs.length - 1];
assert.strictEqual(back.ends.length, 1, 'tap back plays to end');
same(duration(back), ref.matrix, 'tap back opening');
console.log(`tap back at 0.3 s: matrix:${duration(back)}`);
console.log('switchTest ok');

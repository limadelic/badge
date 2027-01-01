const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const DIR = process.argv[2];
const SHARED = process.argv[3];
const CLASSIC = ['scene.js', 'neon.js', 'pins.js', 'alley.js', 'game.js', 'glue.js'];
const CASES = {
  red: { text: '3 failed', cukes: [{ name: 'a', seconds: 1, passed: false }, { name: 'b', seconds: 1, passed: false }, { name: 'c', seconds: 1, passed: false }] },
  green: { text: '264 passed', cukes: [{ name: 'a', seconds: 1, passed: true }, { name: 'b', seconds: 1, passed: true }, { name: 'c', seconds: 1, passed: true }] }
};
const SPY = ['number', 'words', 'pins', 'red'];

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

const run = which => {
  let clock = 0;
  let next = 1;
  const timers = new Map();
  const frames = new Map();
  const log = [];
  const bar = { textContent: CASES[which].text };
  class Canvas {
    constructor() {
      this.width = 0;
      this.height = 0;
      this.style = {};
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
    addEventListener() {},
    removeEventListener() {},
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
    console: { log() {}, error: e => log.push({ t: clock, call: 'error', args: String(e) }) },
    document: node()
  };
  s.window = s;
  s.document.createElement = tag => tag === 'canvas' ? new Canvas() : node();
  s.document.querySelector = sel => sel === '.result' ? bar : node();
  s.document.querySelectorAll = () => [];
  s.document.fonts = { ready: Promise.resolve() };
  s.document.body = { classList: { contains: () => false, add() {}, remove() {}, toggle() {} } };
  vm.createContext(s);
  vm.runInContext(fs.readFileSync(SHARED + 'host.js', 'utf8'), s, { filename: 'host.js' });
  const before = bar.textContent;
  CLASSIC.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  const verdict = { setAttribute() {}, removeAttribute() {} };
  s.themePart(['classic'], w => {
    SPY.forEach(name => {
      const orig = w.Alley[name];
      w.Alley[name] = (...a) => {
        log.push({ t: clock, call: name, args: JSON.stringify(a[0] ?? null) + (a[1] ? JSON.stringify(a[1]) : '') });
        return orig.apply(w.Alley, a);
      };
    });
    w.Rain.start(new Canvas(), { number: '3', failed: which === 'red', bar: node(), passed: node() });
    w.Opening = true;
    w.Show.start({ cukes: CASES[which].cukes, lamps: () => {}, verdict, onEnd: () => log.push({ t: clock, call: 'onEnd' }), onWave: () => {} });
  });
  s.THEMES.classic.mount(node(), { tree: [], passed: 0 }, { root: node(), bar: node(), kind: 'cukes', search: node() });
  for (let i = 0; i < 1000; i++) {
    clock += 16;
    [...timers.entries()].forEach(([id, t]) => {
      if (!timers.has(id) || t.at > clock) return;
      if (t.every) t.at += t.every;
      else timers.delete(id);
      t.f();
    });
    const due = [...frames.values()];
    frames.clear();
    due.forEach(f => f(clock));
  }
  s.THEMES.classic.unmount();
  return { log, before, after: bar.textContent };
};

const TOLERANCE = 150;
const red = run('red');
const green = run('green');
const find = (log, call, pred = () => true) => log.find(e => e.call === call && pred(e));

assert.strictEqual(red.before, '3 failed', 'red: bar text before theme');
assert.strictEqual(red.after, '3 failed', 'red: bar text covered or changed by theme');
console.log('redBarText ok');

assert.strictEqual(green.before, '264 passed', 'green: bar text before theme');
assert.strictEqual(green.after, '264 passed', 'green: bar text changed by theme');
const passed = find(green.log, 'words', e => e.args === 'true');
const strike = find(green.log, 'pins', e => e.args.startsWith('[false'));
assert.ok(passed && strike, 'green: passed and STRIKE happen');
assert.ok(Math.abs(passed.t - strike.t) <= TOLERANCE, `green: passed ${passed.t} ms, STRIKE ${strike.t} ms`);
assert.ok(passed.t >= 4500 && passed.t <= 4700, `green: passed at ${passed.t} ms, want about 4.6 s`);
console.log(`greenPassedAtStrike ok: passed ${passed.t} ms, STRIKE ${strike.t} ms`);
console.log('wordsTest ok');

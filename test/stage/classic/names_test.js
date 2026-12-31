const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const DIR = process.argv[2];
const SHARED = process.argv[3];
const FILES = ['host.js', 'scene.js', 'neon.js', 'pins.js', 'alley.js', 'game.js', 'glue.js'];
const at = f => (f === 'host.js' ? SHARED : DIR) + f;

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

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}

class Canvas {
  constructor() {
    this.width = 0;
    this.height = 0;
  }
  getContext() {
    return node();
  }
}

const errors = [];
const timers = new Map();
const frames = new Map();
let next = 1;
let clock = 0;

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
  setTimeout: f => {
    const id = next++;
    timers.set(id, f);
    return id;
  },
  clearTimeout: id => timers.delete(id),
  setInterval: f => {
    const id = next++;
    timers.set(id, f);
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
s.document.querySelectorAll = sel => sel === '.switch button' ? [node(), node()] : [];
s.document.fonts = { ready: Promise.resolve() };
s.document.body = { classList: { contains: () => false, add() {}, remove() {}, toggle() {} } };
vm.createContext(s);
FILES.slice(0, 1).forEach(f => vm.runInContext(fs.readFileSync(at(f), 'utf8'), s, { filename: f }));
const before = Object.keys(s).sort();
FILES.slice(1).forEach(f => vm.runInContext(fs.readFileSync(at(f), 'utf8'), s, { filename: f }));

const run = { tree: [], passed: 0 };
const page = { root: node(), bar: node(), kind: 'cukes', search: node() };
const themed = Object.keys(s).filter(k => !before.includes(k));
console.log('names on the real window after load: ' + themed.join(' ') || 'none');
for (let i = 0; i < 2; i++) {
  s.THEMES.classic.mount(page.root, run, page);
  s.THEMES.classic.unmount();
}

assert.deepStrictEqual(errors, []);
assert.strictEqual(timers.size, 0);
assert.strictEqual(frames.size, 0);
assert.deepStrictEqual(themed, []);
assert.deepStrictEqual(Object.keys(s).filter(k => !before.includes(k)), []);
console.log('namesOnRealWindow none');

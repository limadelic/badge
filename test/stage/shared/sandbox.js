const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PARTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'lib', 'themes', 'stage', 'shared', 'parts.json'), 'utf8'));

const fallback = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : fallback()),
  set: () => true,
  apply: () => fallback(),
  construct: () => fallback()
});

const drop = (list, type, fn) => {
  const i = list.findIndex(l => l.type === type && l.fn === fn);
  if (i >= 0) list.splice(i, 1);
};

const classSet = (name = () => '') => {
  const set = new Set();
  return {
    add: c => set.add(c),
    remove: c => set.delete(c),
    toggle: (c, on) => {
      const v = on ?? !set.has(c);
      if (v) set.add(c); else set.delete(c);
      return v;
    },
    contains: c => set.has(c) || name().split(' ').includes(c)
  };
};

const boot = (stage, runFile, kind = 'cukes', geo = null) => {
  const FILES = PARTS.scripts.filter(part => [null, kind].includes(part.kind)).map(part => part.file.split('/'));
  const canvases = [];
  const made = [];
  const errors = [];
  const timers = new Map();
  const frames = new Map();
  const listeners = [];
  const docListeners = [];
  const observers = new Set();
  let glyphs = [];
  const draws = [];
  let clock = 0;
  let next = 1;
  let main;

  const ctx = new Proxy({}, {
    get: (t, k) => {
      if (k === 'fillText') return text => glyphs.push(String(text));
      if (k === 'drawImage') return (src, ...a) => draws.push({ src, a });
      if (k === 'measureText') return text => ({ width: 8 * String(text).length, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 });
      return fallback();
    },
    set: () => true
  });

  const elem = tag => {
    const handlers = [];
    const e = {
      tag,
      textContent: '',
      value: '',
      className: '',
      children: [],
      attrs: {},
      dataset: {},
      width: 0,
      height: 0,
      style: geo ? { vars: {}, setProperty(k, v) { this.vars[k] = v; }, removeProperty(k) { delete this.vars[k]; } } : { setProperty() {}, removeProperty() {} },
      classList: geo ? classSet(() => String(e.className)) : { add() {}, remove() {}, toggle() {}, contains: () => false },
      get scrollHeight() { return geo ? geo.box(e).scrollHeight : 0; },
      get clientHeight() { return geo ? geo.box(e).clientHeight : 0; },
      dispatch: (type, event) => handlers.filter(h => h.type === type).forEach(h => h.fn(event)),
      append(...c) { e.children.push(...c); },
      appendChild(c) { e.children.push(c); return c; },
      setAttribute(k, v) { e.attrs[k] = String(v); },
      getAttribute(k) { return e.attrs[k] ?? null; },
      removeAttribute() {},
      addEventListener(type, fn) { if (geo) handlers.push({ type, fn }); },
      removeEventListener() {},
      remove() {},
      replaceChildren() {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => (geo && geo.rect(e)) || { left: 0, top: 0, right: 100, bottom: 20, width: 100, height: 20 },
      contains: () => false,
      closest: () => null,
      focus() {},
      prepend() {},
      getContext: () => ctx
    };
    return new Proxy(e, {
      get: (t, k) => (k in t ? t[k] : fallback()),
      set: (t, k, v) => { t[k] = v; return true; }
    });
  };

  class Observer {
    constructor() { observers.add(this); }
    observe() {}
    unobserve() {}
    disconnect() { observers.delete(this); }
  }

  const s = {
    innerWidth: 1280,
    innerHeight: 800,
    scrollBar: 0,
    devicePixelRatio: 1,
    scrollY: 0,
    performance: { now: () => clock, getEntriesByType: () => [{ type: s.navigation }] },
    location: { search: '', href: '', hash: '' },
    scrollTo: o => { s.scrollY = o.top; },
    matchMedia: q => ({ matches: geo ? geo.media(q) : s.reduced === true, addEventListener() {}, removeEventListener() {} }),
    addEventListener: (type, fn) => listeners.push({ type, fn }),
    removeEventListener: (type, fn) => drop(listeners, type, fn),
    dispatchEvent: event => listeners.filter(l => l.type === event.type).forEach(l => l.fn(event)),
    Event: class {
      constructor(type) {
        this.type = type;
      }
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
    DOMRect: class {
      constructor(x, y, width, height) {
        Object.assign(this, { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height });
      }
    },
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
    MutationObserver: Observer,
    WeakRef,
    URLSearchParams,
    console: { log() {}, error: e => errors.push(e) }
  };
  s.window = s;
  s.document = {
    createElement: tag => {
      const e = elem(tag);
      made.push(e);
      if (tag === 'canvas') canvases.push(e);
      return e;
    },
    createTextNode: text => {
      const e = elem('#text');
      e.textContent = text;
      return e;
    },
    querySelectorAll: sel => (sel === '.switch button' ? [elem('button'), elem('button')] : []),
    querySelector: () => null,
    getElementById: id => made.find(e => e.id === id) || null,
    readyState: 'loading',
    elementFromPoint: () => null,
    addEventListener: (type, fn) => docListeners.push({ type, fn }),
    removeEventListener: (type, fn) => drop(docListeners, type, fn),
    documentElement: elem('html'),
    body: elem('body'),
    fonts: { ready: Promise.resolve() },
    hidden: false
  };

  Object.defineProperties(s.document.documentElement, { clientWidth: { get: () => s.innerWidth - s.scrollBar }, clientHeight: { get: () => s.innerHeight } });
  vm.createContext(s);
  FILES.forEach(([dir, file]) => vm.runInContext(fs.readFileSync(path.join(stage, dir, file), 'utf8'), s, { filename: file }));

  const advance = (ms, step = 16) => {
    for (let i = 0; i < ms / step; i++) {
      clock += step;
      [...timers.entries()].sort((a, b) => a[1].at - b[1].at).forEach(([id, t]) => {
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

  const mount = (theme, data) => {
    made.length = 0;
    glyphs = [];
    main = elem('main');
    main.keep = undefined;
    main.classList = classSet();
    s.THEMES[theme].mount(main, data, { bar: elem('header'), search: elem('input'), kind });
  };

  const unmount = theme => s.THEMES[theme].unmount();

  const verdict = () => made.filter(e => e.tag === 'strong' && /^(\d+ )?(passed|failed|no run)$/.test(e.textContent)).map(e => e.textContent).pop();
  const cards = () => made.filter(e => /(^|\s)cuke(\s|$)/.test(String(e.className))).length;

  const fire = (type, event) => listeners.filter(l => l.type === type).forEach(l => l.fn(event));

  const leftovers = theme => {
    assert.deepStrictEqual(errors, [], `${theme}: no error`);
    assert.strictEqual(timers.size, 0, `${theme}: timer left`);
    assert.strictEqual(frames.size, 0, `${theme}: frame left`);
    assert.strictEqual(listeners.length, 0, `${theme}: listener left`);
    assert.strictEqual(docListeners.length, 0, `${theme}: document listener left`);
    assert.strictEqual(observers.size, 0, `${theme}: observer left`);
    assert.strictEqual(canvases.filter(c => c.width !== 0 || c.height !== 0).length, 0, `${theme}: canvas left`);
  };

  const red = () => {
    const r = JSON.parse(JSON.stringify(JSON.parse(fs.readFileSync(runFile, 'utf8'))));
    let n = 0;
    const walk = node => {
      if (node.type === 'scenario') {
        if (n++ < 3) node.status = 'failed';
        return node.status;
      }
      const statuses = (node.children || []).map(walk);
      if (node.children) node.status = statuses.includes('failed') ? 'failed' : 'passed';
      return node.status;
    };
    r.tree.forEach(walk);
    r.failed = 3;
    r.passed = r.total - 3;
    return r;
  };

  return {
    s,
    advance,
    mount,
    unmount,
    verdict,
    cards,
    fire,
    leftovers,
    red,
    frames,
    timers,
    listeners,
    glyphs: () => glyphs,
    draws: () => draws,
    root: () => main,
    result: () => made.filter(e => /(^|\s)result(\s|$)/.test(String(e.className))).pop(),
    green: () => JSON.parse(fs.readFileSync(runFile, 'utf8')),
    made: () => made,
    errors
  };
};

module.exports = { boot };

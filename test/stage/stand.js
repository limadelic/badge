const fs = require('fs');
const vm = require('vm');
const { recorder } = require('./classic/draw_recorder');

function rect() {
  return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, toJSON() { return this; } };
}

function anything() {
  return new Proxy(() => anything(), {
    get: (_, key) => key === Symbol.toPrimitive || key === 'valueOf' ? () => 0 : anything(),
    set: () => true,
    apply: () => anything()
  });
}

function classes() {
  const set = new Set();
  return {
    add: (...names) => names.forEach(n => set.add(n)),
    remove: (...names) => names.forEach(n => set.delete(n)),
    toggle: (name, force) => {
      const on = force ?? !set.has(name);
      on ? set.add(name) : set.delete(name);
      return on;
    },
    contains: name => set.has(name)
  };
}

function element(tag) {
  const kids = [];
  return {
    tag,
    kids,
    value: '',
    scrollTop: 0,
    scrolled: [],
    scrollIntoView(options) {
      this.scrolled.push(options);
    },
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: classes(),
    append: (...items) => kids.push(...items),
    afters: [],
    after(...items) {
      items.forEach(item => { item.anchor = this; });
      this.afters.push(...items);
    },
    prepend: (...items) => kids.unshift(...items),
    insertBefore: item => kids.push(item),
    get lastChild() {
      return kids[kids.length - 1];
    },
    get childNodes() {
      return kids;
    },
    replaceChildren: (...items) => kids.splice(0, kids.length, ...items),
    getContext: () => new Proxy(anything(), { get: (ctx, key) => key === 'measureText' ? () => ({ width: 8 }) : ctx[key] }),
    setAttribute() {},
    removeAttribute() {},
    hasAttribute: () => false,
    matches: () => false,
    getAttribute: () => null,
    addEventListener() {},
    removeEventListener() {},
    remove() {},
    focus() {},
    contains: () => false,
    querySelector: () => element('div'),
    querySelectorAll: () => [],
    closest: () => element('div'),
    getBoundingClientRect: rect
  };
}

function canvas(e) {
  e.draws = [];
  e.getContext = () => (e.ctx = e.ctx || recorder(e.draws, false));
  return e;
}

function reach(roots) {
  const seen = new Set();
  const walk = n => {
    if (!n || typeof n !== 'object' || seen.has(n)) return;
    seen.add(n);
    (n.kids || []).forEach(walk);
    (n.afters || []).forEach(walk);
  };
  roots.forEach(walk);
  return seen;
}

function clock(window) {
  let now = 0;
  let seq = 0;
  const frames = new Map();
  const timers = new Map();
  const later = (cb, ms = 0, every) => {
    seq++;
    timers.set(seq, { at: now + ms, cb, every });
    return seq;
  };
  Object.assign(window, {
    performance: { now: () => now },
    requestAnimationFrame: cb => { seq++; frames.set(seq, cb); return seq; },
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (cb, ms) => later(cb, ms),
    clearTimeout: id => timers.delete(id),
    setInterval: (cb, ms) => later(cb, ms, ms),
    clearInterval: id => timers.delete(id)
  });
  const step = frame => {
    now += frame;
    for (const [id, job] of timers) {
      if (job.at > now) continue;
      if (job.every) job.at = now + job.every;
      else timers.delete(id);
      job.cb();
    }
    const due = [...frames.values()];
    frames.clear();
    due.forEach(cb => cb(now));
  };
  return { step, now: () => now };
}

class Observer {
  observe() {}
  disconnect() {}
}

function stand() {
  const window = {
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
    MutationObserver: Observer
  };
  const document = {
    body: element('body'),
    documentElement: element('html'),
    createElement: tag => element(tag),
    createTextNode: textContent => ({ textContent, kids: [] }),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {}
  };
  Object.assign(window, {
    window,
    document,
    console,
    URLSearchParams,
    location: { search: '' },
    performance: { now: () => 0 },
    innerHeight: 800,
    innerWidth: 1280,
    devicePixelRatio: 1,
    scrollY: 0
  });
  const context = vm.createContext(window);
  return {
    window,
    load: (file, source = fs.readFileSync(file, 'utf8')) => vm.runInContext(source, context)
  };
}

module.exports = { stand, element, reach, clock, canvas };

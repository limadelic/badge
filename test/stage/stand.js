const fs = require('fs');
const vm = require('vm');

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

function element(tag) {
  const kids = [];
  return {
    tag,
    kids,
    value: '',
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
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
    MutationObserver: Observer,
    OffscreenCanvas: class {}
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

module.exports = { stand, element };

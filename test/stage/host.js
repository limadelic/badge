const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const log = [];
const seen = {};
const root = {};
const run = {};
const bar = {};
const search = {};

const window = {
  requestAnimationFrame: () => 1,
  cancelAnimationFrame() {},
  setTimeout: () => 1,
  clearTimeout() {},
  setInterval: () => 1,
  clearInterval() {},
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }),
  IntersectionObserver: class {},
  ResizeObserver: class {},
  MutationObserver: class {},
  OffscreenCanvas: class {}
};

const document = {
  documentElement: { dataset: {} },
  body: { append() {} },
  querySelectorAll: () => [],
  createElement: tag => ({ tag, isConnected: false, remove() {} }),
  addEventListener() {},
  removeEventListener() {}
};

vm.runInNewContext(fs.readFileSync(process.argv[2], 'utf8'), { window, document });

function part(name) {
  return win => {
    seen[name] = win.PAGE;
    log.push(`${name} start`);
    win.onUnmount(() => log.push(`${name} stop`));
  };
}

window.themePart(['a'], part('a'));
window.themePart(['b'], part('b'));

const THEMES = window.THEMES;

THEMES.a.mount(root, run, { bar, search });
assert.deepEqual(log, ['a start']);
assert.equal(seen.a.root, root);
assert.equal(seen.a.run, run);
assert.equal(seen.a.bar, bar);
assert.equal(seen.a.search, search);

THEMES.b.mount(root, run, { bar, search });
assert.deepEqual(log, ['a start', 'a stop', 'b start']);
assert.equal(seen.b.bar, bar);

THEMES.a.unmount();
assert.deepEqual(log, ['a start', 'a stop', 'b start']);

THEMES.b.unmount();
assert.deepEqual(log, ['a start', 'a stop', 'b start', 'b stop']);

console.log('host ok');

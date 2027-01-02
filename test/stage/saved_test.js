const assert = require('assert');
const path = require('path');
const { stand } = require('./stand');

const shared = process.argv[2];
const KEY = 'cukes.calm';
const OLD = '{"size":2,"move":"off"}';

function world({ raw, reduced = false } = {}) {
  const { window, load } = stand();
  const store = new Map();
  const reads = [];
  if (raw !== undefined) store.set(KEY, raw);
  window.localStorage = {
    getItem: key => {
      reads.push(key);
      return store.has(key) ? store.get(key) : null;
    },
    setItem: (key, value) => store.set(key, value)
  };
  window.matchMedia = () => ({ matches: reduced });
  load(path.join(shared, 'calm.js'));
  return { window, reads };
}

const none = world();
const old = world({ raw: OLD });

assert.deepStrictEqual(JSON.stringify(old.window.Calm), JSON.stringify(none.window.Calm), 'old saved values are not read');
assert.deepStrictEqual(old.reads, [], 'no storage read');
assert.equal(old.window.Calm.move, 'calm', 'old move off is not loaded');
assert.equal(world({ raw: OLD, reduced: true }).window.Calm.move, 'off', 'reduced motion is off');
assert.equal(world({ reduced: true }).window.Calm.move, 'off', 'reduced motion is off with no storage');

console.log('saved ok');

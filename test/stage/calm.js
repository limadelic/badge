const assert = require('assert');
const path = require('path');
const { stand } = require('./stand');

const shared = process.argv[2];
const KEY = 'cukes.calm';

function world({ raw, reduced = false } = {}) {
  const { window, load } = stand();
  const store = new Map();
  if (raw !== undefined) store.set(KEY, raw);
  const events = [];
  window.localStorage = {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, value)
  };
  window.matchMedia = () => ({ matches: reduced });
  window.Event = class {
    constructor(type) {
      this.type = type;
    }
  };
  window.dispatchEvent = e => {
    events.push(e.type);
    return true;
  };
  load(path.join(shared, 'calm.js'));
  return { window, store, events };
}

const values = w => [w.window.Calm.size, w.window.Calm.move];

assert.deepEqual(values(world()), [1, 'calm'], 'defaults with no storage');
assert.deepEqual(values(world({ raw: '{nope' })), [1, 'calm'], 'broken json');
assert.deepEqual(values(world({ raw: 'null' })), [1, 'calm'], 'null json');
assert.deepEqual(values(world({ raw: '{"size":3,"move":"loud"}' })), [1, 'calm'], 'out of range');
assert.deepEqual(values(world({ raw: '{"size":"2","move":"calm"}' })), [1, 'calm'], 'size must be a number');
assert.deepEqual(values(world({ raw: '{"size":2,"move":"off"}' })), [2, 'off'], 'stored values');
assert.deepEqual(values(world({ raw: '{"size":2,"move":"full"}' })), [2, 'calm'], 'saved full loads as calm');
assert.deepEqual(values(world({ raw: '{"size":2,"move":"off"}', reduced: true })), [2, 'off'], 'reduced motion is off');

const reduced = world({ raw: '{"size":2,"move":"off"}', reduced: true });
reduced.window.setCalm({ move: 'calm', size: 1.5 });
assert.deepEqual(values(reduced), [1.5, 'off'], 'reduced motion keeps move off on change');
assert.equal(reduced.store.get(KEY), '{"size":1.5,"move":"off"}', 'reduced motion does not overwrite move');

const w = world();
w.window.setCalm({ size: 1.5 });
assert.deepEqual(values(w), [1.5, 'calm'], 'size change');
assert.deepEqual(w.events, ['calm'], 'change dispatches calm');
assert.deepEqual(JSON.parse(w.store.get(KEY)), { size: 1.5, move: 'calm' }, 'size is stored');

w.window.setCalm({ move: 'off' });
assert.deepEqual(values(w), [1.5, 'off'], 'move change');
assert.deepEqual(w.events, ['calm', 'calm'], 'each change dispatches calm');
assert.deepEqual(JSON.parse(w.store.get(KEY)), { size: 1.5, move: 'off' }, 'move is stored');

w.window.setCalm({ move: 'full' });
assert.deepEqual(values(w), [1.5, 'off'], 'full is not offered');

w.window.setCalm({ size: 9, move: 'loud' });
assert.deepEqual(values(w), [1.5, 'off'], 'bad values keep the last good ones');

console.log('calm ok');

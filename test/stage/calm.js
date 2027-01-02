const assert = require('assert');
const path = require('path');
const { stand } = require('./stand');

const shared = process.argv[2];

function world({ raw, reduced = false } = {}) {
  const { window, load } = stand();
  const store = new Map();
  if (raw !== undefined) store.set('cukes.calm', raw);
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

const move = w => w.window.Calm.move;

assert.equal(move(world()), 'calm', 'defaults to calm with no storage');
assert.equal(move(world({ raw: '{"move":"off"}' })), 'calm', 'a saved off is not read');
assert.equal(move(world({ raw: '{"size":2,"move":"off"}', reduced: true })), 'off', 'reduced motion is off');

const w = world({ raw: '{"move":"off"}' });
w.window.setCalm({ move: 'off' });
assert.equal(move(w), 'off', 'change to off');
assert.equal(w.window.document.documentElement.dataset.motion, 'off', 'motion attribute follows');
assert.deepEqual(w.events, ['calm'], 'change dispatches calm');
assert.equal(w.store.get('cukes.calm'), '{"move":"off"}', 'nothing is written');

w.window.setCalm({ move: 'full' });
assert.equal(move(w), 'off', 'full is not offered');

const r = world({ reduced: true });
r.window.setCalm({ move: 'calm' });
assert.equal(move(r), 'off', 'reduced motion stays off');

console.log('calm ok');

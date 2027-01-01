const assert = require('assert');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];

const control = (tag, attrs = {}) => {
  const e = element(tag);
  e.attrs = {};
  e.handlers = {};
  e.setAttribute = (k, v) => { e.attrs[k] = v; };
  e.addEventListener = (type, fn) => { e.handlers[type] = fn; };
  return Object.assign(e, attrs);
};

function world(reduced, store = new Map(), wide = false) {
  const { window, load } = stand();
  window.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  window.matchMedia = q => ({ matches: q.includes('reduce') ? reduced : wide, addEventListener() {} });
  window.Event = class {
    constructor(type) {
      this.type = type;
    }
  };
  window.dispatchEvent = () => true;
  const range = control('input');
  const group = element('div');
  const calm = element('div');
  calm.querySelector = sel => (sel === 'input[type=range]' ? range : sel === '[role=group]' ? group : null);
  const bar = element('header');
  bar.querySelector = sel => (sel === '.calm' ? calm : null);
  window.document.querySelector = sel => (sel === '.bar' ? bar : null);
  window.document.createElement = tag => (tag === 'button' ? control('button') : element(tag));
  load(path.join(shared, 'calm.js'));
  load(path.join(shared, 'knobs.js'));
  return { window, range, moves: group.kids, calm };
}

const pressed = w => w.moves.map(b => b.attrs['aria-pressed']);

const w = world(false);
assert.deepEqual(w.moves.map(b => b.dataset.move), ['off', 'calm'], 'only off and calm are offered');
assert.equal(w.range.value, '1', 'letters show the size');
assert.deepEqual(pressed(w), ['false', 'true'], 'calm is pressed at start');
assert.equal(w.calm.open, false, 'panel folds on phones');

assert.equal(world(false, new Map(), true).calm.open, true, 'panel stands open on wide screens');

w.moves[0].handlers.click();
assert.equal(w.window.Calm.move, 'off', 'click sets movement');
assert.deepEqual(pressed(w), ['true', 'false'], 'off is pressed after click');

w.range.value = '1.5';
w.range.handlers.input();
assert.equal(w.window.Calm.size, 1.5, 'letters set size');
assert.equal(w.range.value, '1.5', 'letters keep the size');

const store = new Map();
const first = world(false, store);
first.moves[0].handlers.click();
first.range.value = '2';
first.range.handlers.input();
const again = world(false, store);
assert.equal(again.window.Calm.move, 'off', 'movement is kept after reload');
assert.equal(again.window.Calm.size, 2, 'letters are kept after reload');
assert.deepEqual(pressed(again), ['true', 'false'], 'movement is shown after reload');
assert.equal(again.range.value, '2', 'letters are shown after reload');

const still = world(true);
assert.deepEqual(still.moves.map(b => b.disabled), [true, true], 'reduced motion disables movement');
assert.equal(still.window.Calm.move, 'off', 'reduced motion is off');

console.log('knobs ok');

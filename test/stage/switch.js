const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(process.argv[3]);

const { window, load } = stand();

let now = 0;
let nextId = 1;
const frames = new Map();
const timers = new Map();
const listeners = [];

const reads = [];
window.performance = { now: () => {
  reads.push(now);
  return now;
} };
window.requestAnimationFrame = fn => {
  const id = nextId++;
  frames.set(id, fn);
  return id;
};
window.cancelAnimationFrame = id => frames.delete(id);
window.setTimeout = (fn, ms = 0) => {
  const id = nextId++;
  timers.set(id, { fn, at: now + ms });
  return id;
};
window.clearTimeout = id => timers.delete(id);
window.setInterval = (fn, ms) => {
  const id = nextId++;
  timers.set(id, { fn, at: now + ms, every: ms });
  return id;
};
window.clearInterval = window.clearTimeout;

function track(target) {
  target.addEventListener = (type, fn) => listeners.push({ target, type, fn });
  target.removeEventListener = (type, fn) => {
    const i = listeners.findIndex(l => l.target === target && l.type === type && l.fn === fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}

track(window);
track(window.document);

function button(name) {
  const b = element('button');
  b.dataset.theme = name;
  b.attrs = {};
  b.clicks = [];
  b.setAttribute = (k, v) => {
    b.attrs[k] = v;
  };
  b.addEventListener = (type, fn) => b.clicks.push({ type, fn });
  b.removeEventListener = (type, fn) => {
    const i = b.clicks.findIndex(l => l.type === type && l.fn === fn);
    if (i >= 0) b.clicks.splice(i, 1);
  };
  b.click = () => b.clicks.filter(l => l.type === 'click').forEach(l => {
    if (b.clicks.includes(l)) l.fn();
  });
  return b;
}

const root = element('div');
root.dataset.first = 'matrix';
const search = element('input');
const bar = element('header');
bar.children = bar.kids;
bar.kids.push(search);
const names = ['matrix', 'second', 'broken'];
const buttons = names.map(button);
bar.querySelectorAll = () => buttons;

const styles = names.map(name => {
  const s = element('style');
  s.dataset = { theme: name, kind: 'cukes' };
  s.media = 'not all';
  return s;
});
window.document.querySelectorAll = () => styles;
window.document.getElementById = () => root;
window.document.querySelector = sel => ({ '.bar': bar, 'input[type=search]': search })[sel];

window.REPORT = run;
load(path.join(shared, 'host.js'));

const clean = name => () => assert.deepEqual([frames.size, timers.size, listeners.length], [0, 0, 0], `${name} mounts on a clean page`);

window.themePart(['matrix'], clean('matrix'));
window.themePart(['second'], clean('second'));
window.themePart(['second'], (win, doc, raf, caf, st, ct, si, ci, add) => {
  const loop = () => raf(loop);
  raf(loop);
  si(() => {}, 100);
  st(() => {}, 5000);
  add('scroll', () => {});
});
window.themePart(['broken'], (win, doc, raf, caf, st, ct, si, ci, add) => {
  const loop = () => raf(loop);
  raf(loop);
  si(() => {}, 100);
  st(() => {}, 5000);
  add('scroll', () => {});
  throw new Error('broken mount');
});

parts.scripts
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));
const saved = new Map([['cukes.theme', 'neon']]);
const errors = [];
console.error = e => errors.push(e);
window.localStorage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
load(path.join(shared, 'cukes_switch.js'));

function check(name) {
  assert.equal(window.document.documentElement.dataset.theme, name, 'running theme');
  assert.deepEqual(styles.map(s => [s.dataset.theme, s.media]), names.map(t => [t, t === name ? 'all' : 'not all']), `${name} styles`);
  assert.deepEqual(buttons.map(b => [b.dataset.theme, b.attrs['aria-pressed']]), names.map(t => [t, String(t === name)]), `${name} pressed`);
  assert.deepEqual(buttons.map(b => b.clicks.length), buttons.map(() => (name === 'matrix' ? 2 : 1)), `${name} click listeners`);
}

function tap(name, at) {
  now = at;
  reads.length = 0;
  buttons.find(b => b.dataset.theme === name).click();
  check(name);
  assert.equal(saved.get('cukes.theme'), name, 'chosen theme is kept');
  if (name === 'matrix') assert.ok(reads.length && reads.every(r => r === at), `matrix clock reads ${reads} at ${at}`);
}

check('matrix');
assert.equal(errors.length, 0, 'unknown saved is no error');

for (const [name, at] of [['matrix', 8000], ['second', 8000], ['matrix', 60000], ['second', 60000]]) tap(name, at);

tap('matrix', 60000);
const before = [frames.size, timers.size, listeners.length];
buttons.find(b => b.dataset.theme === 'broken').click();
check('matrix');
assert.deepEqual([frames.size, timers.size, listeners.length], before, 'failed theme leaves nothing');
assert.equal(errors.length, 1, 'failed theme error is seen');
assert.equal(saved.get('cukes.theme'), 'matrix', 'failed theme is not kept');

console.log('switch ok');

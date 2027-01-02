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
const bars = ['matrix', 'second', 'matrix second'].map(theme => {
  const s = element('style');
  s.dataset = { theme, kind: 'cukes', part: 'bar' };
  s.media = 'not all';
  return s;
});
window.document.querySelectorAll = sel => (sel === 'style[data-part="bar"]' ? bars : [...styles, ...bars]);
window.document.getElementById = () => root;
window.document.querySelector = sel => ({ '.bar': bar, 'input[type=search]': search })[sel];

let scrolls = 0;
window.DOMRect = class { constructor(x = 0, y = 0, width = 0, height = 0) { Object.assign(this, { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }); } };
window.REPORT = run;
load(path.join(shared, 'host.js'));

const clean = name => () => assert.deepEqual([frames.size, timers.size, listeners.length], [0, 0, 0], `${name} mounts on a clean page`);

const mounts = { matrix: 0, second: 0 };
const unmounts = { matrix: 0, second: 0 };
window.themePart(['matrix'], clean('matrix'));
window.themePart(['matrix'], win => { mounts.matrix++; win.onUnmount(() => unmounts.matrix++); });
window.themePart(['second'], win => { mounts.second++; win.onUnmount(() => unmounts.second++); });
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
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind) && s.file !== 'shared/host.js')
  .forEach(s => load(path.join(stage, s.file)));
const saved = new Map([['cukes.theme', 'neon']]);
const errors = [];
console.error = e => errors.push(e);
window.localStorage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
window.themePart(['matrix'], win => { win.PAGE.signs = () => scrolls++; });
load(path.join(shared, 'cukes_switch.js'));

function settle() {
  [...frames].forEach(([id, fn]) => { frames.delete(id); fn(now); });
  [...timers].forEach(([id, t]) => { if (t.at <= now) { timers.delete(id); t.fn(); } });
}

const barsOn = () => bars.filter(s => s.media === 'all').map(s => s.dataset.theme);
const pressed = () => buttons.filter(b => b.attrs['aria-pressed'] === 'true').map(b => b.dataset.theme);
const look = name => buttons.find(b => b.dataset.theme === name);

function check(name) {
  assert.deepEqual(bars.map(s => s.media), bars.map(s => (s.dataset.theme.split(' ').includes(name) ? 'all' : 'not all')), `${name} bar colors`);
  assert.equal(window.document.documentElement.dataset.theme, name, 'running theme');
  assert.deepEqual(styles.map(s => [s.dataset.theme, s.media]), names.map(t => [t, t === name ? 'all' : 'not all']), `${name} styles`);
  assert.deepEqual(buttons.map(b => [b.dataset.theme, b.attrs['aria-pressed']]), names.map(t => [t, String(t === name)]), `${name} pressed`);
  assert.deepEqual(buttons.map(b => b.clicks.length), buttons.map(() => (name === 'matrix' ? 2 : 1)), `${name} click listeners`);
}

function tap(name, at) {
  now = at;
  reads.length = 0;
  look(name).click();
  settle();
  check(name);
  assert.equal(saved.get('cukes.theme'), name, 'chosen theme is kept');
  if (name === 'matrix') assert.ok(reads.length && reads.every(r => r === at), `matrix clock reads ${reads} at ${at}`);
}

check('matrix');
assert.deepEqual(errors.map(e => String(e.stack).slice(0, 300)), [], 'load errors');
assert.deepEqual(mounts, { matrix: 1, second: 0 }, 'the load builds at once');
assert.equal(errors.length, 0, 'unknown saved is no error');

for (const [name, at] of [['second', 8000], ['matrix', 8000], ['second', 60000], ['matrix', 60000]]) tap(name, at);

const before = [frames.size, timers.size, listeners.length];
look('broken').click();
settle();
check('matrix');
assert.deepEqual([frames.size, timers.size, listeners.length], before, 'failed theme leaves nothing');
assert.equal(errors.length, 1, 'failed theme error is seen');
assert.equal(saved.get('cukes.theme'), 'matrix', 'failed theme is not kept');

now = 90000;
const counts = () => ({ mounts: { ...mounts }, unmounts: { ...unmounts }, scrolls });

let was = counts();
look('second').click();
assert.equal(window.document.documentElement.dataset.theme, 'matrix', 'the build waits for a frame');
assert.deepEqual(mounts, was.mounts, 'no mount at the click');
assert.deepEqual(pressed(), ['second'], 'the pressed button is at once');
assert.deepEqual(barsOn(), ['second', 'matrix second'], 'the color of the new look is at once');
settle();
check('second');
assert.deepEqual(mounts, { ...was.mounts, second: was.mounts.second + 1 }, 'the second look is built one time');

was = counts();
look('matrix').click();
look('matrix').click();
assert.deepEqual(mounts, was.mounts, 'no build before the frame of a double click');
settle();
check('matrix');
assert.deepEqual(mounts, { ...was.mounts, matrix: was.mounts.matrix + 1 }, 'a double click builds the last look one time');
assert.deepEqual(unmounts, { ...was.unmounts, second: was.unmounts.second + 1 }, 'a double click unmounts the old look one time');

was = counts();
look('second').click();
look('matrix').click();
settle();
check('matrix');
assert.deepEqual(mounts, was.mounts, 'a click back on the look that is on builds nothing');
assert.deepEqual(unmounts, was.unmounts, 'a click back on the look that is on does not unmount');
assert.equal(scrolls, was.scrolls + 1, 'a click back sends the scroll that brings the signs back');

was = counts();
look('matrix').click();
settle();
assert.deepEqual(mounts, was.mounts, 'the same click again builds nothing');
assert.deepEqual(unmounts, was.unmounts, 'the same click again does not unmount');
assert.equal(scrolls, was.scrolls + 1, 'the same click again sends the scroll');

console.log('switch ok');

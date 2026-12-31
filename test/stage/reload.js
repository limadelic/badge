const assert = require('assert');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const { window, load } = stand();

const saved = new Map([['cukes.theme', 'second']]);
window.localStorage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };

const mounted = [];
window.THEMES = Object.fromEntries(['matrix', 'second'].map(name => [name, {
  mount: () => mounted.push(name),
  unmount: () => {}
}]));
window.REPORT = {};

const buttons = ['matrix', 'second'].map(name => {
  const b = element('button');
  b.dataset.theme = name;
  b.attrs = {};
  b.setAttribute = (k, v) => { b.attrs[k] = v; };
  b.addEventListener = () => {};
  return b;
});
const bar = element('header');
bar.children = bar.kids;
bar.querySelectorAll = () => buttons;
const root = element('div');
root.dataset.first = 'matrix';
window.document.querySelector = sel => ({ '.bar': bar, 'input[type=search]': element('input') })[sel];
window.document.getElementById = () => root;

load(path.join(shared, 'cukes_switch.js'));

assert.deepEqual(mounted, ['second'], 'chosen theme is mounted after reload');
assert.deepEqual(buttons.map(b => b.attrs['aria-pressed']), ['false', 'true'], 'chosen theme is pressed after reload');

console.log('reload ok');

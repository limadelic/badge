const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(process.argv[3]);

const { window, load } = stand();
parts.scripts
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

const frames = [];
const scrolls = [];
const clicks = [];
const byId = {};
let jumped = null;

window.requestAnimationFrame = fn => frames.push(fn);
window.scrollTo = to => scrolls.push(to);
window.document.addEventListener = (type, fn) => clicks.push(fn);
window.document.getElementById = id => {
  jumped = byId[id];
  return jumped;
};

function walk(node, fn) {
  if (typeof node !== 'object') return;
  fn(node);
  node.kids.forEach(kid => walk(kid, fn));
}

const nodes = [];
const root = element('div');
const bar = element('header');
const search = element('input');
const listen = {};
search.addEventListener = (type, fn) => {
  listen[type] = fn;
};

window.THEMES.matrix.mount(root, run, { bar, search, kind: 'cukes' });

walk(root, n => {
  nodes.push(n);
  if (n.id) byId[n.id] = n;
  n.querySelector = sel => sel === 'h4' ? null : element('div');
  n.closest = sel => sel === '[hidden]' ? (n.hidden ? n : null) : element('div');
});

search.value = 'edit';
listen.input();

function tap(target) {
  clicks.forEach(fn => fn({ target, preventDefault() {} }));
}

const row = nodes.find(n => n.className === 'item');
frames.length = 0;
scrolls.length = 0;
tap({ closest: sel => sel === 'div.item > a' ? { parentElement: row } : null });
assert.equal(frames.length, 1, 'tap on a feature name jumps');
frames.shift()();
assert.ok(scrolls.length > 0, 'tap on a feature name scrolls to its hit');
assert.ok(!jumped.hidden, 'tap on a feature name goes to a shown cuke');

scrolls.length = 0;
frames.length = 0;
const gone = nodes.find(n => n.id && n.hidden);
gone.classList = { contains: () => true, add() {}, remove() {} };
tap({ closest: sel => sel === 'a[href^="#"]' ? { hash: '#' + gone.id } : null });
frames.shift()();
assert.equal(scrolls.length, 0, 'hidden target does not scroll the page');

console.log('search ok');

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const [shared, runFile] = process.argv.slice(2);
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));

function walk(node, fn) {
  if (typeof node !== 'object') return;
  fn(node);
  node.kids.forEach(kid => walk(kid, fn));
}

const { window, load } = stand();
window.requestAnimationFrame = () => 1;
window.Calm = { move: 'calm' };
parts.scripts
  .filter(s => s.themes.some(t => ['matrix', 'classic', 'vice'].includes(t)) && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

const search = element('input');
const listeners = [];
search.addEventListener = (type, fn) => listeners.push({ type, fn });
search.removeEventListener = (type, fn) => {
  const i = listeners.findIndex(l => l.type === type && l.fn === fn);
  if (i >= 0) listeners.splice(i, 1);
};
const bar = element('header');

function mount(theme) {
  const root = element('div');
  const lead = element('div');
  window.THEMES[theme].mount(root, run, { bar, lead, search, kind: 'cukes' });
  let none = null;
  walk(root, n => { if (n.className === 'none') none = n; });
  assert.ok(none, `${theme}: no-hit line exists`);
  assert.strictEqual(lead.kids.at(-1), search, `${theme}: the search is the last child of the lead box`);
  return { root, none, unmount: () => window.THEMES[theme].unmount() };
}

function type(text) {
  search.value = text;
  listeners.filter(l => l.type === 'input').forEach(l => l.fn());
}

const matrix = mount('matrix');
type('logs in');
assert.strictEqual(matrix.none.hidden, true, 'matrix: a hit hides the no-hit line');
matrix.unmount();
assert.deepStrictEqual(listeners.map(l => l.type), [], 'matrix: no search listener left after unmount');

const classic = mount('classic');
const before = matrix.none.hidden;
type('zzqx');
assert.strictEqual(classic.none.hidden, false, 'classic: a no-hit shows the no-hit line');
assert.strictEqual(matrix.none.hidden, before, 'matrix: an old page does not hear the search');
classic.unmount();
assert.deepStrictEqual(listeners.map(l => l.type), [], 'classic: no search listener left after unmount');

const vice = mount('vice');
vice.unmount();
assert.deepStrictEqual(listeners.map(l => l.type), [], 'vice: no search listener left after unmount');

console.log('search listener ok');

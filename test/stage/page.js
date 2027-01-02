const assert = require('assert');
const path = require('path');
const { stand, element } = require('./stand');

const { window, load } = stand();
window.Rain = { start: () => ({ numberRect: () => ({ right: 0 }) }) };
['host.js', 'nest.js', 'page.js'].forEach(file => load(path.join(process.argv[2], file)));

const text = node => typeof node === 'string' ? node : [node.textContent, ...node.kids.map(text)].join(' ');

const root = element('div');
const bar = element('header');
const search = element('input');
const run = {
  passed: 2,
  tree: [{
    type: 'file',
    name: 'adder_spec.rb',
    groups: {},
    children: [{ type: 'example', name: 'adds two numbers', status: 'passed', seconds: 0.01 }]
  }]
};

window.THEMES.matrix.mount(root, run, { bar, search, kind: 'specs' });

assert.ok(text(root).includes('adds two numbers'), 'spec name is rendered');
assert.ok(text(root).includes('2 passed'), 'pass count is rendered');
assert.ok(text(bar).includes('2 passed'), 'bar shows the result');

const has = cls => e => (e.className || '').split(' ').includes(cls);
const all = (e, pred) => (e.kids || []).flatMap(k => [...(pred(k) ? [k] : []), ...all(k, pred)]);
const spec = name => ({ type: 'file', name, groups: {}, children: [{ type: 'example', name: `${name} works`, status: 'passed', seconds: 0.01 }] });
const names = ['alpha_spec.rb', 'login_spec.rb', 'zeta_spec.rb'];

function checkOrder(ordered, expected) {
  const view = element('div');
  const tree = [spec('alpha_spec.rb'), { type: 'folder', name: 'dir', children: [spec('login_spec.rb')] }, spec('zeta_spec.rb')];
  window.THEMES.matrix.mount(view, { ...run, ordered, tree }, { bar: element('header'), search: element('input'), kind: 'specs' });
  const side = all(view, e => e.tag === 'aside')[0];
  const rows = all(side, has('item')).map(item => all(item, has('name'))[0].textContent);
  const cards = all(view, has('terminal')).map(card => names.find(n => text(card).includes(n)));
  assert.deepStrictEqual(rows, expected, `specs side list, ordered ${ordered}`);
  assert.deepStrictEqual(cards, expected, `specs cards follow the side list, ordered ${ordered}`);
}

checkOrder(true, ['alpha_spec.rb', 'login_spec.rb', 'zeta_spec.rb']);
checkOrder(false, ['alpha_spec.rb', 'zeta_spec.rb', 'login_spec.rb']);

console.log('page ok');

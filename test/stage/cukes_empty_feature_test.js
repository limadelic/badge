const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const run = {
  repo: 'site',
  date: '2026-12-31T17:37:19Z',
  seconds: 1,
  total: 1,
  passed: 1,
  failed: 0,
  pending: 0,
  tree: [
    { type: 'file', name: 'home', count: 1, seconds: 1, status: 'passed', children: [
      { type: 'scenario', name: 'a welcome banner', rule: 'Greeting', status: 'passed', seconds: 1, steps: [] }
    ] },
    { type: 'file', name: 'empty', count: 0, seconds: 0, status: 'passed', children: [] }
  ]
};

const b = boot(stage, runFile, 'cukes');
const s = b.s;
const create = s.document.createElement;
s.document.createElement = tag => {
  const e = create(tag);
  Object.defineProperty(e, 'lastChild', { get() { return this.children[this.children.length - 1]; } });
  return e;
};
let onInput = () => {};
const search = s.document.createElement('input');
search.addEventListener = (type, fn) => { if (type === 'input') onInput = fn; };
const main = s.document.createElement('main');
const bar = s.document.createElement('header');
s.THEMES.matrix.mount(main, run, { bar, search, kind: 'cukes' });

const has = (e, name) => new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(e.className));
const articles = () => b.made().filter(e => e.tag === 'article' && has(e, 'terminal'));
const scenariosOf = art => {
  const out = [];
  const walk = node => {
    if (has(node, 'scenario')) out.push(node);
    (node.children || []).forEach(walk);
  };
  walk(art);
  return out;
};
const empty = () => articles().find(a => scenariosOf(a).length === 0);
const found = () => articles().find(a => scenariosOf(a).length > 0);
const none = () => b.made().find(e => e.className === 'none');
const typeSearch = text => {
  search.value = text;
  onInput();
};

for (const art of articles()) art.querySelector = sel => (sel.includes('scenario') ? scenariosOf(art).find(n => n.hidden !== true) || null : null);
b.made().filter(e => e.tag === 'main' && has(e, 'terminals')).forEach(m => {
  m.querySelectorAll = sel => (sel === 'article.terminal' ? articles() : []);
});

assert.strictEqual(none().hidden, true, 'no none line with no search');
assert.deepStrictEqual(b.made().filter(e => has(e, 'folder')).map(e => e.textContent), ['1 cuke', '0 cukes'], 'file head says one cuke in the singular');
assert.deepStrictEqual(b.made().filter(e => has(e, 'count') && /cuke/.test(e.textContent)).map(e => e.textContent), ['1 cuke'], 'rule head says one cuke in the singular');

typeSearch('zzz');
assert.strictEqual(empty().hidden, true, 'a feature without scenarios is hidden by a search that finds nothing');
assert.strictEqual(none().hidden, false, 'the none line shows when no cuke is found');

typeSearch('welcome');
assert.strictEqual(empty().hidden, true, 'a feature without scenarios is hidden by a search that finds a cuke');
assert.strictEqual(found().hidden, false, 'a feature with a cuke found is shown');
assert.strictEqual(none().hidden, true, 'the none line is hidden when a cuke is found');

typeSearch('');
assert.strictEqual(empty().hidden, false, 'a feature without scenarios comes back when the search is empty');
assert.strictEqual(none().hidden, true, 'the none line is hidden with an empty search');

s.THEMES.matrix.unmount();
assert.deepStrictEqual(b.errors, [], 'no error');
console.log('cukes empty feature ok');

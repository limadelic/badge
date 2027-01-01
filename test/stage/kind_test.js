const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const run = {
  repo: 'site',
  date: '2026-12-31T17:37:19Z',
  seconds: 1,
  tree: [{ type: 'folder', name: 'site', children: [
    { type: 'file', name: 'home', count: 2, children: [] },
    { type: 'file', name: 'about', count: 2, children: [] }
  ] }]
};

const b = boot(stage, runFile, 'cukes');
const s = b.s;

const text = file => (file.name === 'home' ? 'welcome banner' : 'contact form');
s.Kind = ({ el }) => ({
  count: (folder, file) => (folder ? `folder ${folder.files.length}` : `file ${file.name}`),
  searchEmpty: (files, q) => {
    for (const f of files) if (!f.recs.length) f.article.hidden = !!q && !text(f).includes(q);
    return files.some(f => !f.recs.length && !f.article.hidden);
  },
  head: file => `${file.name} ready`,
  body: file => [el('p', 'extra', `body of ${file.name}`)],
  order: files => [...files].reverse(),
  words: () => ({ band: 'own band', verdict: 'own verdict', also: 'own also', result: 'own result' }),
  none: 'nothing like that',
  unit: 'own features',
  figures: () => [],
  rain: () => ({ number: '7', words: ['a word'] })
});

const root = s.document.createElement('main');
const bar = s.document.createElement('header');
const search = s.document.createElement('input');
let onInput = () => {};
search.addEventListener = (type, fn) => { if (type === 'input') onInput = fn; };
s.THEMES.matrix.mount(root, run, { bar, search, kind: 'cukes' });

const walk = (node, fn) => {
  fn(node);
  (node.children || []).forEach(kid => walk(kid, fn));
};
const all = pred => {
  const out = [];
  [root, bar].forEach(top => walk(top, n => { if (pred(n)) out.push(n); }));
  return out;
};
const textsOf = pred => all(pred).map(n => n.textContent);
const articles = all(n => n.tag === 'article' && /(^|\s)terminal(\s|$)/.test(String(n.className)));
const extra = art => {
  const out = [];
  walk(art, n => { if (n.className === 'extra') out.push(n.textContent); });
  return out;
};
const named = name => articles.find(a => extra(a)[0] === `body of ${name}`);
const none = () => all(n => n.className === 'none')[0];
const typeSearch = text => {
  search.value = text;
  onInput();
};

assert.deepStrictEqual(textsOf(n => n.className === 'count'), ['folder 2', 'file home', 'file about'], 'side list counts');
assert.deepStrictEqual(articles.map(a => extra(a)[0]), ['body of about', 'body of home'], 'order and body');
assert.strictEqual(textsOf(n => n.className === 'sr')[0], 'own band', 'band words');
assert.ok(textsOf(n => n.tag === 'strong').includes('own verdict'), 'verdict word');
assert.ok(textsOf(n => /(^|\s)result(\s|$)/.test(String(n.className))).includes('own result'), 'bar result word');
assert.ok(textsOf(n => n.className === 'features').includes('own features'), 'features word');
assert.strictEqual(none().textContent, 'nothing like that', 'empty search text');

typeSearch('banner');
assert.strictEqual(named('home').hidden, false, 'a file found by its text is shown');
assert.strictEqual(named('about').hidden, true, 'a file not found by the text is hidden');

typeSearch('zzz');
assert.strictEqual(named('home').hidden, true, 'a miss hides the file');

typeSearch('');
assert.strictEqual(named('home').hidden, false, 'an empty search shows the file');

s.THEMES.matrix.unmount();
assert.deepStrictEqual(b.errors, [], 'no error');

console.log('kind ok');

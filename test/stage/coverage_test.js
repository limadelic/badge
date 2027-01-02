const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'coverage', 'run.json');
const b = boot(stage, runFile, 'cukes');
const s = b.s;
vm.runInContext(fs.readFileSync(path.join(stage, 'coverage', 'coverage.js'), 'utf8'), s, { filename: 'coverage.js' });
const run = b.green();

const root = s.document.createElement('main');
const bar = s.document.createElement('header');
const search = s.document.createElement('input');
let onInput = () => {};
search.addEventListener = (type, fn) => { if (type === 'input') onInput = fn; };
const calls = [];
const layer = s.Monitors.layer;
const fits = s.Monitors.fits;
s.Monitors.layer = (wall, figs) => { calls.push({ layer: figs }); return layer(wall, figs); };
s.Monitors.fits = (...args) => { calls.push({ fits: args[5] }); return fits(...args); };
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
const article = id => articles.find(a => a.id === id);
const inside = (art, pred) => {
  const out = [];
  walk(art, n => { if (pred(n)) out.push(n); });
  return out;
};
const typeSearch = text => {
  search.value = text;
  onInput();
};

assert.deepStrictEqual(textsOf(n => n.className === 'count'), ['47.0%', '85.7%', '80.0%', '100%'], 'side list counts');
assert.deepStrictEqual(articles.map(a => a.id), ['file-c-rb', 'file-a-rb', 'file-b-rb'], 'least covered first');
assert.strictEqual(textsOf(n => n.className === 'sr')[0], '64.5% of lines covered', 'band words');
assert.ok(textsOf(n => n.tag === 'strong').includes('partial'), 'verdict word');
assert.ok(textsOf(n => /(^|\s)result(\s|$)/.test(String(n.className))).includes('64.5%'), 'bar result word');
assert.ok(textsOf(n => n.className === 'features').includes('files'), 'unit word');

const wordsOf = n => n.textContent || n.children.map(wordsOf).join('');
const heads = id => inside(article(id), n => n.className === 'folder').map(wordsOf);
assert.deepStrictEqual(heads('file-c-rb'), ['47.0% of lines · 2.9% of branches'], 'head with branches');
assert.deepStrictEqual(heads('file-b-rb'), ['lib · 100% of lines'], 'head without branches');

const links = id => inside(inside(article(id), n => n.className === 'ranges')[0], n => n.tag === 'a').map(n => [n.textContent, n.href]);
const sha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
assert.deepStrictEqual(links('file-a-rb'), [
  ['2-4', `https://github.com/owner/eli/blob/${sha}/lib/a.rb#L2-L4`],
  ['7', `https://github.com/owner/eli/blob/${sha}/lib/a.rb#L7`]
], 'range links with sha');
assert.deepStrictEqual(links('file-c-rb'), [
  ['3', `https://github.com/owner/eli/blob/${sha}/c.rb#L3`],
  ['9-12', `https://github.com/owner/eli/blob/${sha}/c.rb#L9-L12`]
], 'single and range links');
assert.strictEqual(wordsOf(inside(article('file-a-rb'), n => n.className === 'ranges')[0]), '2-4, 7', 'ranges read with commas');
assert.ok(require('fs').readFileSync(require('path').join(__dirname, '../../lib/themes/stage/coverage/coverage.css'), 'utf8').includes('white-space: nowrap'), 'range links do not wrap');
assert.match(fs.readFileSync(path.join(stage, 'coverage', 'coverage.css'), 'utf8'), /\.item > a \{\s*min-width: 0;/, 'a deep row gives its room to the count');
assert.strictEqual(inside(article('file-b-rb'), n => n.className === 'ranges').length, 0, 'quiet row has no ranges');
assert.deepStrictEqual(inside(article('file-a-rb'), n => n.className === 'sidehead').map(n => n.textContent), ['Lines not covered'], 'small title');

const figs = s.Kind({ R: run, el: () => ({}), where: () => '', clock: () => 'today 17:37' }).figures();
assert.strictEqual(JSON.stringify(figs), JSON.stringify([
  ['64.5%', 'lines', 'pass'],
  ['15.9%', 'branches', 'pass'],
  [3, 'files', 'pass'],
  ['17:37', 'today', 'wait']
]), 'monitors figures');

const bare = { ...run, branches: null };
const noBranch = s.Kind({ R: bare, el: () => ({}), where: () => '', clock: () => 'today 17:37' }).figures();
assert.strictEqual(JSON.stringify(noBranch.slice(0, 3)), JSON.stringify([['64.5%', 'lines', 'pass'], [11, 'missed', 'fail'], [3, 'files', 'pass']]), 'no branch figures');
assert.strictEqual(noBranch.length, 4, 'four figures when no branches');
assert.strictEqual(noBranch.some(f => f[1] === 'branches'), false, 'no branches figure');

typeSearch('lib/a');
assert.strictEqual(article('file-a-rb').hidden, false, 'a file found by its path is shown');
assert.strictEqual(article('file-c-rb').hidden, true, 'a file not found by its path is hidden');

typeSearch('zzz');
assert.ok(all(n => n.className === 'none')[0].textContent === 'No file has that.', 'empty search text');

typeSearch('');
assert.strictEqual(article('file-c-rb').hidden, false, 'an empty search shows the file');

const dumpText = n => [n.tag, n.className, n.textContent, ...Object.entries(n.attrs), ...Object.entries(n.dataset).map(([k, v]) => `${k}=${v}`), ...(n.children || []).map(dumpText)].join(' ');
assert.ok(!/undefined|NaN/.test(dumpText(root) + dumpText(bar)), 'no undefined or NaN in the dump');

s.THEMES.matrix.unmount();
['matrix', 'classic', 'vice'].forEach(theme => {
  const page = s.document.createElement('main');
  s.THEMES[theme].mount(page, run, { bar: s.document.createElement('header'), search: s.document.createElement('input'), kind: 'cukes' });
  assert.ok(inside(page, n => n.className === 'also').some(n => n.textContent === '15.9% of branches covered'), `${theme}: branch sentence in band`);
  s.THEMES[theme].unmount();
});
const noCode = [
  { path: 'empty.rb', feature: { lines: { covered: 0, total: 0 } } },
  { path: 'half.rb', feature: { lines: { covered: 1, total: 2 } } }
];
const kind = s.Kind({ R: run, el: () => ({}), where: () => '', clock: () => 'today 17:37' });
assert.strictEqual(JSON.stringify(kind.order(noCode).map(f => f.path)), JSON.stringify(['half.rb', 'empty.rb']), 'a file with no code lines comes last');
assert.strictEqual(kind.rain().number, '64', 'rain number is the whole percent');
const full = { ...run, lines: { ...run.lines, percent: '100%' } };
assert.strictEqual(s.Kind({ R: full, el: () => ({}), where: () => '', clock: () => 'today 17:37' }).rain().number, '100', 'rain number for 100');
const monitorCalls = data => {
  calls.length = 0;
  s.THEMES.matrix.mount(s.document.createElement('main'), data, { bar: s.document.createElement('header'), search: s.document.createElement('input'), kind: 'cukes' });
  s.THEMES.matrix.unmount();
  return [...calls];
};
const withBranches = monitorCalls(run);
assert.strictEqual(JSON.stringify(withBranches.find(c => c.layer).layer.slice(0, 3)), JSON.stringify(figs.slice(0, 3)), 'layer gets the kind figures');
assert.strictEqual(withBranches.find(c => c.layer).layer.length, 4, 'four figures with branches');
assert.strictEqual(withBranches.find(c => c.fits).fits, 4, 'fits gets four with branches');
const withoutBranches = monitorCalls(bare);
assert.strictEqual(withoutBranches.find(c => c.layer).layer.length, 4, 'four figures without branches');
assert.strictEqual(withoutBranches.find(c => c.fits).fits, withoutBranches.find(c => c.layer).layer.length, 'fits gets the length of the list');
assert.deepStrictEqual(b.errors, [], 'no error');
const cukeWords = /feature|scenario|step|cuke/i;
const spokenBy = top => {
  const out = [];
  walk(top, n => {
    if (!(n.children || []).length && n.textContent) out.push(n.textContent);
    ['aria-label', 'title', 'alt', 'placeholder'].forEach(k => {
      const v = (n.attrs && n.attrs[k]) || (typeof n[k] === 'string' ? n[k] : '');
      if (v) out.push(v);
    });
  });
  return out;
};
for (const name of ['matrix', 'classic', 'vice']) {
  const view = s.document.createElement('main');
  const top = s.document.createElement('header');
  const box = s.document.createElement('input');
  let type = () => {};
  box.addEventListener = (t, fn) => { if (t === 'input') type = fn; };
  s.THEMES[name].mount(view, run, { bar: top, search: box, kind: 'cukes' });
  box.value = 'zzz';
  type();
  assert.ok(spokenBy(view).includes('No file has that.'), `${name}: the none line shows after a search with no result`);
  assert.deepStrictEqual(spokenBy(view).concat(spokenBy(top)).filter(t => cukeWords.test(t)), [], `${name}: no cuke word is spoken`);
  s.THEMES[name].unmount();
}
const fileHeads = all(n => /(^|\s)x-heading(\s|$)/.test(String(n.className)) && /(^|\s)x-feature(\s|$)/.test(String(n.className)));
assert.strictEqual(fileHeads.length, 3, 'each file keeps its feature heading');
fileHeads.forEach(h => assert.deepStrictEqual(h.children.map(c => c.className), ['x-title'], 'the name alone, no word before it'));

console.log('coverage ok');

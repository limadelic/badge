process.env.TZ = 'Etc/GMT+5';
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
const countWord = count => s.Kind({ R: { ...run, count }, el: () => ({}), where: () => '', clock: () => 'today 17:37' }).figures()[2][1];
assert.strictEqual(countWord(1), 'file', 'one file is singular');
assert.strictEqual(countWord(2), 'files', 'two files is plural');
assert.strictEqual(countWord(0), 'files', 'zero files is plural');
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
const signs = (mutate = run => run) => {
  const vb = boot(stage, runFile, 'cukes', {
    media: () => false,
    box: () => ({ scrollHeight: 0, clientHeight: 0 }),
    rect: e => {
      if (e.tag === 'header') return { left: 0, top: 0, right: 1468, bottom: 48, width: 1468, height: 48 };
      if (e.className === 'monitors') return { left: 0, top: 0, right: 1468, bottom: 704, width: 1468, height: 704 };
      if (e.className === 'verdict') return { left: 32, right: 600, top: 330, bottom: 360, width: 568, height: 30 };
      if (e.className === 'page') return { left: 0, right: 1468, top: 400, bottom: 900, width: 1468, height: 500 };
      return undefined;
    }
  });
  const vs = vb.s;
  Object.assign(vs, { innerWidth: 1468, innerHeight: 704, scrollBar: 0, THEME: 'vice' });
  vm.runInContext(fs.readFileSync(path.join(stage, 'coverage', 'coverage.js'), 'utf8'), vs, { filename: 'coverage.js' });
  vm.runInContext(fs.readFileSync(path.join(stage, 'shared', 'monitors.js'), 'utf8'), vs, { filename: 'monitors.js' });
  vm.runInContext(fs.readFileSync(path.join(stage, 'vice', 'wall.js'), 'utf8'), vs, { filename: 'wall.js' });
  const main = vs.document.createElement('main');
  vs.THEMES.vice.mount(main, mutate(vb.green()), { bar: vs.document.createElement('header'), search: vs.document.createElement('input'), kind: 'cukes' });
  vb.fire('resize', {});
  vb.fire('scroll', {});
  vb.advance(16);
  return vb.made().filter(e => String(e.className).includes('screen')).map(e => ({ visible: e.style.visibility === 'visible', texts: e.children.map(c => String(c.textContent)) }));
};
const shown = signs();
assert.deepStrictEqual(shown.map(s => s.visible), [true, true, true, true], 'vice: all four signs are seen');
assert.deepStrictEqual(shown.map(s => s.texts), [['64.5%', 'lines'], ['15.9%', 'branches'], ['3', 'files'], ['12:37', 'Dec 31, 2026']], 'vice: the four signs in order');
const noBranchSigns = signs(r => ({ ...r, branches: null }));
assert.strictEqual(noBranchSigns[1].texts[1], 'missed', 'vice: without branches the second sign says missed');
const oneFileSigns = signs(r => ({ ...r, count: 1 }));
assert.strictEqual(oneFileSigns[2].texts[1], 'file', 'vice: one file, the third sign says file');

const verdictOf = (lines, branches) => s.Kind({ R: { ...run, lines, branches }, el: () => ({}), where: () => '', clock: () => 'today 17:37' }).words().verdict;
assert.strictEqual(verdictOf({ covered: 31, total: 31, percent: '100%' }, { covered: 156, total: 157, percent: '99.4%' }), 'partial', 'all lines, one branch missed is partial');
assert.strictEqual(verdictOf({ covered: 31, total: 31, percent: '100%' }, { covered: 157, total: 157, percent: '100%' }), 'full', 'all lines and all branches is full');
assert.strictEqual(verdictOf({ covered: 31, total: 31, percent: '100%' }, null), 'full', 'all lines and no branches is full');
assert.strictEqual(verdictOf({ covered: 30, total: 31, percent: '96.8%' }, null), 'partial', 'lines not all is partial');

console.log('coverage ok');

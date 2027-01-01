const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const TITLE = 74;
const rect = (top, height) => ({ left: 0, top, right: 100, bottom: top + height, width: 100, height });

const geo = tops => ({
  media: () => false,
  box: () => ({ scrollHeight: 0, clientHeight: 0 }),
  rect: e => {
    if (e.tag === 'header' && e.className !== 'title') return rect(0, 48);
    if (e.tag === 'article' && tops[e.id]) return rect(tops[e.id][0], tops[e.id][1]);
    return undefined;
  }
});

const marked = (runFile, coverage, theme, top) => {
  const tops = {};
  const b = boot(stage, runFile, 'cukes', geo(tops));
  const s = b.s;
  Object.assign(s, { innerWidth: 800, innerHeight: 800, scrollBar: 0 });
  if (coverage) vm.runInContext(fs.readFileSync(path.join(stage, 'coverage', 'coverage.js'), 'utf8'), s, { filename: 'coverage.js' });
  const main = s.document.createElement('main');
  const bar = s.document.createElement('header');
  const search = s.document.createElement('input');
  s.THEMES[theme].mount(main, b.green(), { bar, search, kind: 'cukes' });
  const arts = b.made().filter(e => e.tag === 'article' && /(^|\s)terminal(\s|$)/.test(e.className));
  const at = arts.findIndex(a => a.id === 'file-b-rb');
  arts.forEach((a, i) => {
    a.hidden = false;
    tops[a.id] = i === at ? [top, 98] : i === at - 1 ? [-200, 200] : [1000, 200];
    a.querySelector = sel => (sel === 'header.title' ? { getBoundingClientRect: () => ({ top: tops[a.id][0], bottom: tops[a.id][0] + TITLE, height: TITLE }) } : null);
  });
  b.fire('resize', {});
  b.fire('scroll', {});
  b.advance(16);
  return Object.fromEntries(b.made().filter(e => e.className === 'item').map(i => [i.children[0].href, i.classList.contains('here')]));
};

const coverage = path.join(__dirname, 'coverage', 'run.json');
const cukes = path.join(__dirname, 'shared', 'run.json');

for (const theme of ['matrix', 'classic']) {
  const near = marked(coverage, true, theme, 48 + 16.4);
  assert.strictEqual(near['#file-b-rb'], true, `${theme} coverage: a file at line plus 16.4 is marked`);
  assert.strictEqual(near['#file-a-rb'], false, `${theme} coverage: the file before is not marked`);
  const far = marked(coverage, true, theme, 48 + 40);
  assert.strictEqual(far['#file-b-rb'], false, `${theme} coverage: a file at line plus 40 is not marked`);
}
const cuk = marked(cukes, false, 'matrix', 48 + 16.4);
assert.strictEqual(Object.values(cuk).includes(true), false, 'cukes: the same numbers mark nothing');
console.log('here ok');

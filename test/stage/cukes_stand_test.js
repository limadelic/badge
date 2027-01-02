const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const THEMES = ['matrix', 'classic', 'vice'];

const b = boot(stage, runFile, 'cukes');
const fixture = b.green();
const green = () => Object.assign(JSON.parse(JSON.stringify(fixture)), { repo: 'plum' });

const layer = b.s.Monitors.layer;
let slowSeen = true;
b.s.Monitors.layer = (wall, figs) => {
  const made = layer(wall, figs);
  made.update = () => figs.map(([, word]) => word !== 'slowest' || slowSeen);
  return made;
};

const line = (theme, seen) => {
  slowSeen = seen;
  b.mount(theme, green());
  b.advance(100);
  b.unmount(theme);
  const verdict = b.made().filter(e => e.className === 'verdict').pop();
  return verdict;
};

const text = verdict => verdict.children.map(e => e.textContent).join('');

const SEEN = '266 passed · 0 failed · 74 seconds · plum';
const UNSEEN = '266 passed · 0 failed · 74 seconds · 16s slowest · plum';

for (const theme of THEMES) {
  assert.strictEqual(text(line(theme, true)), SEEN, `${theme}: slowest sign seen`);
  assert.strictEqual(text(line(theme, false)), UNSEEN, `${theme}: slowest sign not seen`);
  const stand = line(theme, false).children.find(e => e.textContent === '16s slowest');
  assert.strictEqual(stand.tag, 'a', `${theme}: the stand-in is a link`);
  assert.ok(String(stand.href).startsWith('#'), `${theme}: the link goes to the scenario`);
}

const geo = { rect: () => null, box: () => ({ scrollHeight: 0, clientHeight: 0 }), media: () => false };
const look = boot(stage, runFile, 'cukes', geo);
const doc = look.s.document;
const buttons = ['matrix', 'classic', 'vice'].map(name => Object.assign(doc.createElement('button'), { textContent: name }));
const bar = doc.createElement('header');
bar.querySelectorAll = () => buttons;
const madeLayer = look.s.Monitors.layer;
let slow = true;
look.s.Monitors.layer = (wall, figs) => {
  const made = madeLayer(wall, figs);
  made.update = () => figs.map(([, word]) => word !== 'slowest' || slow);
  return made;
};
look.s.THEMES.matrix.mount(doc.createElement('main'), green(), { bar, search: doc.createElement('input'), kind: 'cukes' });
look.advance(100);
assert.strictEqual(text(look.made().filter(e => e.className === 'verdict').pop()), SEEN, 'matrix: seen before a look change');
slow = false;
buttons[1].dispatch('click', {});
assert.strictEqual(text(look.made().filter(e => e.className === 'verdict').pop()), UNSEEN, 'a look change places the line at once');

const at = (W, H) => ({
  rect: e => {
    const c = String(e.className || '');
    if (c.includes('monitors')) return { left: 0, top: 0, right: W, bottom: H, width: W, height: H };
    if (c.includes('verdict')) return { left: 32, right: W - 32, top: 200, bottom: 240, width: W - 64, height: 40 };
    if (c.includes('bar')) return { left: 0, right: W, top: 0, bottom: 60, width: W, height: 60 };
    if (c.includes('page')) return { left: 0, right: W, top: 300, bottom: H, width: W, height: H - 300 };
    return null;
  },
  box: () => ({ scrollHeight: 0, clientHeight: 0 }),
  media: q => /max-width: 599px/.test(q) && W <= 599
});
const real = (theme, W, H) => {
  const sized = boot(stage, runFile, 'cukes', at(W, H));
  sized.s.innerWidth = W;
  sized.s.innerHeight = H;
  const bar = sized.s.document.createElement('header');
  bar.className = 'bar';
  bar.querySelectorAll = () => [];
  sized.s.THEMES[theme].mount(sized.s.document.createElement('main'), green(), { bar, search: sized.s.document.createElement('input'), kind: 'cukes' });
  sized.advance(100);
  return text(sized.made().filter(e => e.className === 'verdict').pop());
};

for (const theme of THEMES) assert.strictEqual(real(theme, 390, 844), UNSEEN, `${theme} at 390: no sign is seen, the slowest is on the line`);
assert.strictEqual(real('matrix', 899, 900), UNSEEN, 'matrix at 899: the walls are hidden below 900, the slowest is on the line');
assert.strictEqual(real('vice', 1288, 700), SEEN, 'vice at 1288: the wall is under the verdict, the slowest is seen');

console.log('cukes stand ok');

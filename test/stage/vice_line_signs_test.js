const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
let view = { width: 1288, height: 700 };
const rect = e => {
  if (e.tag === 'header') return { left: 0, top: 0, right: view.width, bottom: view.width < 1200 ? 56 : 48, width: view.width, height: view.width < 1200 ? 56 : 48 };
  if (e.className === 'monitors') return { left: 0, top: 0, right: view.width, bottom: view.height, width: view.width, height: view.height };
  if (e.className === 'verdict') return { left: 16, top: 420, right: 420, bottom: 460, width: 404, height: 40 };
  if (e.className === 'page') return { left: 0, top: 320, right: view.width, bottom: view.height, width: view.width, height: view.height - 320 };
  return e.rect || null;
};
const geo = { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect, media: () => false };
const SIZES = [[900, 700], [900, 613], [885, 700], [1000, 700], [1000, 800], [1288, 700], [1288, 500], [390, 800]];
const NAMES = ['passed', 'failed', 'slowest', 'duration'];

const screens = b => b.made().filter(e => /(^|\s)screen(\s|$)/.test(String(e.className)));
const line = b => b.made().filter(e => e.className === 'verdict').pop().children;

const size = (b, W, H) => {
  view = { width: W, height: H };
  b.s.innerWidth = W;
  b.s.innerHeight = H;
};

const check = (b, where) => {
  const signs = screens(b);
  assert.strictEqual(signs.length, 4, `${where}: four signs`);
  const parts = line(b);
  const text = parts.map(p => p.textContent);
  const shown = signs.map(s => s.style.visibility === 'visible');
  signs.forEach((s, i) => assert.ok(!shown[i] || s.children[1].style.display !== 'none', `${where}: a sign that is seen shows its word`));
  if (where.endsWith('1288x700')) assert.ok(shown.every(Boolean), `${where}: all four signs are whole`);
  const in_line = t => parts.find(p => t(p));
  NAMES.forEach((name, i) => {
    if (shown[i]) return;
    const ok = name === 'passed' || name === 'failed'
      ? text.some(t => new RegExp(`\\d+ ${name}`).test(t))
      : name === 'slowest' ? in_line(p => /slowest$/.test(p.textContent) && p.href === signs[i].href)
      : in_line(p => p.title && p.title === signs[i].children[0].title);
    assert.ok(ok, `${where}: the ${name} sign is hidden and its text is nowhere in the line "${text.join('')}"`);
  });
  assert.ok(text.length && !parts[0].className.includes('sep'), `${where}: no separator first`);
  assert.ok(!parts[parts.length - 1].className.includes('sep'), `${where}: no separator last`);
  parts.forEach((p, i) => assert.ok(i === 0 || !(p.className.includes('sep') && parts[i - 1].className.includes('sep')), `${where}: doubled separator`));
  return text.join('');
};

for (const [W, H] of SIZES) {
  const b = boot(stage, runFile, 'cukes', geo);
  size(b, W, H);
  b.s.THEME = 'vice';
  b.mount('vice', b.green());
  b.advance(100);
  check(b, `vice ${W}x${H}`);
}

const b = boot(stage, runFile, 'cukes', geo);
size(b, 1288, 700);
b.s.THEME = 'vice';
b.mount('vice', b.green());
b.advance(100);
const wide = check(b, 'vice 1288 before the resize');
const hover = screens(b)[3].children[0].title;
assert.ok(typeof hover === 'string' && hover !== '', 'vice 1288x700: the time sign has a hover text');
assert.strictEqual(line(b).find(p => p.className === 'time').title, hover, 'vice 1288x700: the plain time in the line has the title of its sign');
size(b, 900, 700);
b.fire('resize', {});
check(b, 'vice 1288 to 900');
size(b, 1288, 700);
b.fire('resize', {});
assert.strictEqual(check(b, 'vice 900 back to 1288'), wide, 'the line at 1288 is the same after the resize');

const real = boot(stage, runFile, 'cukes', geo);
size(real, 900, 613);
real.s.THEME = 'vice';
real.mount('vice', Object.assign(JSON.parse(JSON.stringify(real.green())), { passed: 1178, failed: 1, seconds: 310.25 }));
real.advance(100);
assert.ok(check(real, 'vice 900x613 real figures').includes('5:10 minutes'), 'vice 900x613: 5:10 minutes is in the line');
const time = screens(real)[3];
assert.strictEqual(time.style.visibility, 'hidden', 'vice 900x613: the time sign is hidden');
const timeInLine = line(real).find(p => p.className === 'time');
assert.ok(typeof timeInLine.title === 'string' && timeInLine.title !== '', 'vice 900x613: the time in the line has a hover text');
assert.strictEqual(timeInLine.title, time.children[0].title, 'vice 900x613: the hover text is the one of the time sign');
assert.strictEqual(time.children[1].style.display, 'none', 'vice 900x613: the time sign word is hidden');

console.log('vice line signs ok');

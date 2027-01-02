const assert = require('assert');
const fs = require('fs');
const path = require('path');
const css = require('./css');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'themes', 'stage', 'matrix', 'cukes.js'), 'utf8');

const grab = marker => {
  let i = src.indexOf('{', src.indexOf(marker));
  let depth = 0;
  for (; ; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) break;
  }
  return src.slice(src.indexOf(marker), i + 1);
};
const pick = re => src.match(re)[0];
const gapSrc = pick(/const gap = [^;]*;/);
const sunkSrc = pick(/const sunk = \(\) =>[^;]*;/);
const lineSrc = pick(/const line = \(\) => Math\.max\([^;]*;/);
const highSrc = pick(/const high = [^;]*;/);
const body = [gapSrc, sunkSrc, lineSrc, grab('const headOf'), highSrc, grab('const stay'), grab('function targetOf'), grab('function offOf'), grab('function place(sec')].join('\n');

const scene = ({ stop, max = 10000, under = true, top, h, titleTop = 70, head = 0, bar = 60 }) => new Function(`
  let scrollY = 0, landedSec = null, landedTop = 0, solid = [], stopY = ${under ? stop : 0};
  const innerHeight = 700;
  const window = {scrollTo: ({top}) => { scrollY = Math.max(0, Math.min(top, ${max})); }};
  const cls = new Set(${under} ? ['under'] : []);
  const root = {classList: {
    contains: c => cls.has(c),
    toggle: (c, on) => { on ? cls.add(c) : cls.delete(c); return on; },
    remove: c => cls.delete(c)
  }};
  const bar = {getBoundingClientRect: () => ({bottom: ${bar}})};
  const rect = (y, hh) => ({top: y - scrollY, bottom: y - scrollY + hh, height: hh});
  const title = {getBoundingClientRect: () => rect(${titleTop}, 26)};
  const headEl = {closest: () => null, offsetParent: {}, getBoundingClientRect: () => rect(${top} - ${head}, ${head})};
  const rule = {querySelector: s => (s === 'article.card' ? sec : s === ':scope > .rulehead h3' ? headEl : null)};
  const mk = (y, hh) => {
    const tags = {closest: () => null, offsetParent: {}, getBoundingClientRect: () => rect(y + 13, 20)};
    const k = new Set();
    return {
      offsetHeight: hh,
      classList: {add: c => k.add(c), remove: c => k.delete(c), contains: c => k.has(c)},
      closest: s => (s === 'section.rule' && ${head} ? rule : s === 'article.terminal' ? {querySelector: () => title} : null),
      querySelector: s => (s === ':scope > .what > .tags' ? tags : null),
      getBoundingClientRect: () => rect(y, hh)
    };
  };
  const sec = mk(${top}, ${h});
  ${body}
  return {
    place: (s = sec) => place(s, ''),
    scrolled: () => stay(),
    hand: y => { scrollY = y; },
    state: () => ({scrollY, over: cls.has('over')}),
    card: mk,
    sec
  };
`)();

const looks = { vice: 296, matrix: 281, classic: 248 };

for (const [look, stop] of Object.entries(looks)) {
  const fits = scene({ stop, top: 1000, h: 300 });
  fits.place();
  assert.deepStrictEqual(fits.state(), { scrollY: 1000 - stop - 16, over: false }, `${look} fits`);

  const tall = scene({ stop, top: 1200, h: 452 });
  tall.place();
  assert.deepStrictEqual(tall.state(), { scrollY: 1121, over: true }, `${look} slowest 452 goes over`);
  tall.scrolled();
  assert.strictEqual(tall.state().over, true, `${look} the jump's own scroll keeps over`);
  tall.hand(1300);
  tall.scrolled();
  assert.deepStrictEqual(tall.state(), { scrollY: 1300, over: false }, `${look} first hand scroll ends over`);

  const high = scene({ stop, top: 400, h: 900 });
  high.place();
  assert.deepStrictEqual(high.state(), { scrollY: 321, over: true }, `${look} higher than the window`);

  const clamped = scene({ stop, max: 1000, top: 1200, h: 452 });
  clamped.place();
  clamped.scrolled();
  assert.deepStrictEqual(clamped.state(), { scrollY: 1000, over: true }, `${look} clamped jump keeps over`);

  const calm = scene({ stop, under: false, top: 1200, h: 452 });
  calm.place();
  assert.deepStrictEqual(calm.state(), { scrollY: 1121, over: false }, `${look} without under nothing changes`);
}

const near = scene({ stop: 296, top: 1000, h: 452, titleTop: 984 });
near.place();
const first = near.state().scrollY;
for (let i = 0; i < 4; i++) near.place();
assert.deepStrictEqual(near.state(), { scrollY: first, over: true }, 'a title over the card keeps its place');

const tight = scene({ stop: 296, top: 1000, h: 340, head: 40 });
tight.place();
assert.strictEqual(tight.state().over, true, 'a card of 340 with a head of 40 does not fit');

const alone = scene({ stop: 296, top: 1000, h: 340 });
alone.place();
assert.strictEqual(alone.state().over, false, 'a card of 340 alone fits');

const hand = scene({ stop: 296, top: 1200, h: 452 });
hand.place();
hand.hand(1122);
hand.scrolled();
assert.strictEqual(hand.state().over, false, 'a hand scroll of 1 px ends over');

const drift = scene({ stop: 296, top: 1200, h: 452 });
drift.place();
drift.hand(1121.4);
drift.scrolled();
assert.strictEqual(drift.state().over, true, 'a fraction of 0.4 px does not end over');

const sticky = scene({ stop: 296, top: 1200, h: 452, head: 40 });
sticky.place();
sticky.hand(1122);
sticky.scrolled();
assert.strictEqual(sticky.state().over, false, 'a sticky head does not keep over');

const ground = scene({ stop: 296, top: 1200, h: 452 });
ground.place();
assert.ok(ground.sec.classList.contains('solid'), 'the card in front gets the solid ground');
const next = ground.card(1500, 452);
ground.place(next);
assert.ok(!ground.sec.classList.contains('solid'), 'the jump takes the ground off the card before');
assert.ok(next.classList.contains('solid'), 'the jump puts the ground on the next card');

const paints = {
  vice: { files: ['vice/vice.css', 'vice/look.css', 'shared/monitors.css'], ground: '--solid', color: '#2A0F4D' },
  classic: { files: ['classic/classic.css', 'shared/monitors.css'], ground: '--ground', color: '#0B0710' },
  matrix: { files: ['matrix/cukes.css', 'shared/monitors.css'], ground: '--ground', color: '#050805' }
};
const STAGE = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const paint = (rules, root, card, prop) => css.cascade(rules, [{ tag: 'body', classes: root }, { tag: 'article', classes: card }], prop);
const over = ['under', 'over'];
const solidFill = 'var(--solid, var(--ground))';

for (const [look, { files, ground, color }] of Object.entries(paints)) {
  const rules = css.loadRules(files.map(f => path.join(STAGE, f)));
  const decl = name => rules.flatMap(r => r.decls).find(d => d.prop === name);
  assert.strictEqual(decl(ground).value, color, `${look} the ground is the given color`);
  if (look === 'vice') assert.strictEqual(decl('--veil').value, 'var(--panel)', 'vice layer is the card ground');
  assert.strictEqual(paint(rules, over, ['card', 'solid'], 'background-color').value, solidFill, `${look} the card in front has its solid ground`);
  assert.strictEqual(paint(rules, over, ['card', 'solid'], 'background-image').value, 'linear-gradient(var(--veil), var(--veil))', `${look} the layer is on the card only`);
  assert.strictEqual(css.cascade(rules, [{ tag: 'body', classes: over }, { tag: 'div', classes: ['rulehead', 'solid'] }], 'background-image'), null, `${look} the head keeps its own look`);
  assert.strictEqual(css.cascade(rules, [{ tag: 'body', classes: over }, { tag: 'div', classes: ['rulehead', 'solid'] }], 'background-color').value, solidFill, `${look} the head has the solid ground`);
  assert.strictEqual(paint(rules, ['under'], ['card', 'solid'], 'background-color'), null, `${look} the first hand scroll takes it off`);
  assert.strictEqual(paint(rules, over, ['card', 'failed', 'solid'], 'background-color').value, solidFill, `${look} a failed card keeps the solid ground`);
  assert.ok(paint(rules, over, ['card', 'failed', 'solid'], '--edge').value, `${look} a failed card keeps its red layer`);
}
const real = {
  vice: { stop: 296, h: 587 },
  classic: { stop: 248, h: 566 },
  matrix: { stop: 281, h: 566 }
};
for (const [look, { stop, h }] of Object.entries(real)) {
  const card = scene({ stop, bar: 48, top: 1200, h });
  card.place();
  const box = card.sec.getBoundingClientRect();
  assert.ok(card.state().over, `${look} the real card is over`);
  assert.deepStrictEqual({ top: box.top, bottom: box.bottom }, { top: 67, bottom: 67 + h }, `${look} lands under the bar`);
  assert.ok(box.top >= 48 && box.bottom <= 700, `${look} ends inside the window`);
}
const rules = css.loadRules([path.join(__dirname, '..', '..', 'lib', 'themes', 'stage', 'shared', 'monitors.css')], 1288);
const signs = ['today', 'pass', 'fail', 'wait'];
const screen = (root, cls) => [{ tag: 'body', classes: root }, { tag: 'div', classes: ['monitors'] }, { tag: 'div', classes: ['screen', cls] }];
const text = (root, cls, tag) => [...screen(root, cls), { tag, classes: [] }];
const overRoot = ['under', 'over'], underRoot = ['under'];
for (const cls of signs) {
  assert.ok((css.cascade(rules, screen(overRoot, cls), 'visibility') || {}).value?.startsWith('hidden'), `over on: the ${cls} sign is hidden`);
  for (const tag of ['b', 'small']) assert.strictEqual(css.cascade(rules, text(overRoot, cls, tag), 'visibility'), null, `over on: the ${cls} ${tag} takes no own visibility`);
  assert.strictEqual(css.cascade(rules, screen(underRoot, cls), 'visibility'), null, `over off: the ${cls} sign is back`);
}
assert.strictEqual(css.cascade(rules, [{ tag: 'body', classes: overRoot }, { tag: 'div', classes: ['monitors'] }], 'visibility'), null, 'over on: the boards stay');
console.log('over ok');

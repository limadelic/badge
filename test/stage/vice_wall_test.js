const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const STAGE = process.argv[2];
const BAR = 48;
const VERDICT = { left: 32, right: 411, top: 296, bottom: 332 };
const FIGURES = [[300, 'passed', 'pass'], [0, 'failed', 'fail'], [0, 'waiting', 'wait'], ['14:32', 'today', 'today']];

const ctx = { window: {}, Math };
ctx.document = { createElement: () => ({ children: [], style: {}, append(...c) { this.children.push(...c); }, setAttribute() {} }) };
vm.createContext(ctx);
for (const f of ['vice/wall.js', 'shared/monitors.js']) vm.runInContext(fs.readFileSync(path.join(STAGE, f), 'utf8'), ctx);
const M = ctx.window.Monitors;
const wall = ctx.window.WALLS.vice;

const view = (W, H) => ({ width: W, height: H });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.5, `${msg}: ${a} vs ${b}`);

const show = (W, H, figures = FIGURES, under = true) => {
  const l = M.layer(wall, figures);
  l.update(view(W, H), BAR, VERDICT, { top: 0 }, true, under);
  return l;
};
const faces = l => l.el.children.slice(1);
const visible = l => faces(l).map(s => s.style.visibility === 'visible');
const words = l => faces(l).map(s => s.children[1].style.display !== 'none');

const q1273 = M.place(wall, 1273, 700);
near(q1273[0][0][0], 204.26, '1273x700 sign 1 top left x');
near(q1273[0][0][1], 117.46, '1273x700 sign 1 top left y');
near(q1273[3][0][0], 1085.01, '1273x700 sign 4 top left x');
near(q1273[3][0][1], 95.23, '1273x700 sign 4 top left y');

const q1920 = M.place(wall, 1920, 800);
near(q1920[0][0][0], 392.37, '1920x800 sign 1 top left x');
near(q1920[0][0][1], 146.09, '1920x800 sign 1 top left y');
near(q1920[3][0][0], 1636.19, '1920x800 sign 4 top left x');
near(q1920[3][0][1], 114.70, '1920x800 sign 4 top left y');

assert.deepEqual(visible(show(1273, 700)), [true, true, true, true], 'all four under at 1273x700');
assert.deepEqual(visible(show(885, 700)), [false, true, true, false], 'under at 885x700 the two signs out of the window are hidden');
assert.deepEqual(words(show(1273, 700)), [true, true, true, true], 'the word shows on all four at 1273x700');

const small = show(885, 500);
assert.deepEqual(words(small), [true, true, false, false], 'in 885x500 the words of the two smallest signs go');
assert.deepEqual(visible(small), [true, true, true, true], 'in 885x500 the number of the smallest sign stays');
assert.equal(faces(small)[3].children[0].textContent, '14:32', 'the number of the smallest sign is still 14:32');

const long = show(1273, 700, [['14:32', 'Dec 31, 2026', 'pass'], [0, 'failed', 'fail'], [0, 'waiting', 'wait'], ['14:32', 'today', 'today']]);
const box = M.flat(M.place(wall, 1273, 700)[0]);
assert.equal(box.width, 773, 'sign 1 is 773 flat units wide');
const font = parseFloat(faces(long)[0].style.fontSize);
assert.ok(font < 112, `long text gets a smaller font: ${font}`);
assert.ok(font * 7.62 <= box.width - 64, `long text stays inside box.width - 64: ${font * 7.62}`);

const lines = M.layer(wall, FIGURES);
lines.update(view(1273, 700), BAR, VERDICT, { top: 0 }, true, true);
assert.deepEqual(faces(lines).map(s => s.className.split(' ').includes('single')), [true, false, true, true], 'one line signs carry the single class');

const inside = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};

wall.screens.forEach((q, i) => q.forEach(p => assert.ok(inside(p, wall.frames[i]), `screen ${i} corner ${p} inside its frame`)));

const pct = ([x, y]) => [x / 1468 * 100, y / 704 * 100];
const framed = p => wall.frames.some(f => inside(pct(p), f));

assert.ok(framed([552, 215]), 'the middle plane is a frame');
assert.ok(framed([637, 220]), 'the upper tow line is a frame');
assert.ok(framed([637, 245]), 'the lower tow line is a frame');
assert.ok(framed([745, 236]), 'the middle rim is a frame');
assert.ok(!framed([1, 1]), 'the sky is in no frame');
assert.ok(!framed([840, 46]), 'the sky just above the blimp is in no frame');
wall.frames.forEach((f, i) => f.forEach(([x, y]) => assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, `frame ${i} point ${x} ${y} inside the picture`)));

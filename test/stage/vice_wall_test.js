const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const STAGE = process.argv[2];
const BAR = 48;
const VERDICT = { left: 32, right: 411, top: 296, bottom: 332 };
const FIGURES = [[300, 'passed', 'pass'], [0, 'failed', 'fail'], [0, 'waiting', 'wait'], ['14:32', 'today', 'today']];

const ctx = { window: {}, Math };
ctx.document = { documentElement: { style: { setProperty() {} } }, createElement: () => ({ children: [], style: {}, append(...c) { this.children.push(...c); }, setAttribute() {} }) };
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

const FIXED = {
  '1288x700': { signs: [[[217.06,117.44],[412.43,129.5],[411.48,178.6],[217.06,169.34]],[[713.44,102.64],[855.11,134.13],[854.16,194.31],[709.77,174.88]],[[543.9,241.58],[712.49,250.84],[712.49,292.5],[543.9,286.96]],[[1097.79,95.2],[1235.79,103.55],[1235.79,138.76],[1097.79,132.3]]], left: [[213.26,112.81],[416.1,126.7],[415.15,182.31],[212.44,172.08]], right: [[1094.94,91.55],[1238.51,101.72],[1238.51,141.56],[1094.94,134.13]] },
  '1288x613': { signs: [[[263.27,113.78],[448.35,125.21],[447.45,171.72],[263.27,162.95]],[[733.52,99.76],[867.73,129.6],[866.82,186.61],[730.04,168.2]],[[572.9,231.39],[732.61,240.16],[732.61,279.63],[572.9,274.38]],[[1097.63,92.72],[1228.37,100.63],[1228.37,133.98],[1097.63,127.87]]], left: [[259.66,109.4],[451.83,122.55],[450.93,175.24],[258.89,165.54]], right: [[1094.93,89.26],[1230.94,98.9],[1230.94,136.64],[1094.93,129.6]] },
  '1440x900': { signs: [[[77.02,138.74],[332.32,154.5],[331.07,218.66],[77.02,206.56]],[[725.66,119.4],[910.78,160.55],[909.54,239.19],[720.86,213.8]],[[504.12,300.96],[724.42,313.06],[724.42,367.5],[504.12,360.26]],[[1227.91,109.68],[1408.23,120.59],[1408.23,166.6],[1227.91,158.16]]], left: [[72.04,132.69],[337.11,150.84],[335.87,223.51],[70.98,210.14]], right: [[1224.18,104.91],[1411.79,118.2],[1411.79,170.26],[1224.18,160.55]] },
  '1920x1080': { signs: [[[242.7,157.91],[551.93,177],[550.43,254.71],[242.7,240.06]],[[1028.38,134.48],[1252.61,184.33],[1251.1,279.58],[1022.57,248.83]],[[760.03,354.4],[1026.87,369.06],[1026.87,435],[760.03,426.23]],[[1636.73,122.72],[1855.16,135.93],[1855.16,191.65],[1636.73,181.44]]], left: [[236.67,150.58],[557.74,172.56],[556.24,260.59],[235.38,244.39]], right: [[1632.22,116.94],[1859.46,133.04],[1859.46,196.09],[1632.22,184.33]] }
};
const round = a => JSON.parse(JSON.stringify(a, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
for (const [size, want] of Object.entries(FIXED)) {
  const [W, H] = size.split('x').map(Number);
  assert.deepEqual(round(M.place(wall, W, H)), want.signs, `${size} sign places and sizes`);
  const f = M.frames(wall, W, H);
  assert.deepEqual(round(f[0]), want.left, `${size} left cut`);
  assert.deepEqual(round(f[3]), want.right, `${size} right cut`);
}

assert.equal(wall.frames[2].length, 4, 'the middle board frame is straight');
[[609, 221], [552, 215], [745, 236]].forEach(p => assert.ok(framed(p), `middle plane point ${p} is in the cut`));
assert.ok(!framed([500.5, 228.5]), 'a point of the old propeller disc is out of the cut');
for (let y = 212; y <= 232; y += 0.5) assert.ok(framed([612, y]), `fin to body point 612,${y} is in the cut`);
[[560, 180], [700, 150], [612, 200], [593.5, 187.5]].forEach(p => assert.ok(!framed(p), `sky point ${p} is out of the cut`));

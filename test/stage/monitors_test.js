const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const BAR = 48;
const VERDICT = { left: 32, right: 411, top: 296, bottom: 332 };

const ctx = { window: {}, Math };
ctx.document = { createElement: () => ({ children: [], style: {}, append(...c) { this.children.push(...c); }, setAttribute() {} }) };
vm.createContext(ctx);
for (const f of ['classic/wall.js', 'matrix/wall.js', 'shared/monitors.js']) vm.runInContext(fs.readFileSync(path.join(STAGE, f), 'utf8'), ctx);
const M = ctx.window.Monitors;
const wall = ctx.window.WALLS.classic;
const wallM = ctx.window.WALLS.matrix;

const expected = (W, H) => {
  const s = Math.max(W / wall.width, H / wall.height);
  return wall.screens.map(c => c.map(([x, y]) => [x / 100 * wall.width * s, y / 100 * wall.height * s]));
};

const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.5, `${msg}: ${a} vs ${b}`);

for (const [W, H] of [[1280, 800], [1440, 900], [1920, 1080], [2560, 1440]]) {
  const got = M.place(wall, W, H), want = expected(W, H);
  got.forEach((q, i) => q.forEach((p, j) => {
    close(p[0], want[i][j][0], `${W}x${H} screen ${i} corner ${j} x`);
    close(p[1], want[i][j][1], `${W}x${H} screen ${i} corner ${j} y`);
  }));
}

for (const [W, H] of [[1280, 800], [1440, 900]]) {
  const q = M.place(wall, W, H)[0];
  const box = M.flat(q), t = M.homography(box.width, box.height, q);
  const at = (x, y) => M.map(t, x, y);
  close(at(0, 0)[0], q[0][0], 'homography top left x');
  close(at(box.width, box.height)[1], q[2][1], 'homography bottom right y');
}

const MEASURED = [
  [[125, 123], [377, 145], [375, 285], [125, 280]],
  [[412, 148], [653, 152], [652, 286], [412, 285]],
  [[691, 152], [933, 146], [932, 285], [691, 286]],
  [[966, 144], [1218, 124], [1218, 281], [966, 284]]
];
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.5, `${msg}: ${a} vs ${b}`);

assert.equal(wallM.fit, 'width', 'matrix wall fits the width');
for (const [W, H] of [[1280, 800], [1440, 900], [1920, 1080], [2560, 1440]]) {
  const got = M.place(wallM, W, H), s = W / 1344;
  got.forEach((q, i) => q.forEach((p, j) => {
    near(p[0], MEASURED[i][j][0] * s, `${W}x${H} matrix screen ${i} corner ${j} x`);
    near(p[1], MEASURED[i][j][1] * s, `${W}x${H} matrix screen ${i} corner ${j} y`);
  }));
}

const view = (W, H) => ({ width: W, height: H });

const VH = 36;
const BAND = W => Math.min(460, Math.max(260, 380 + (W - 1280) * 0.125));
const pageTop = (W, H) => BAR + (H <= 860 ? Math.max(292, 0.175 * W) : BAND(W));
const verdictTop = (W, H) => pageTop(W, H) - (H <= 860 ? 8 : 40) - VH;

const shownAt = (W, H, scroll = 0, w = wall) => {
  const top = verdictTop(W, H);
  const places = M.place(w, W, H);
  const whole = M.whole(places, view(W, H));
  const qs = places.map(q => q.map(([x, y]) => [x, y - scroll]));
  return qs.map(q => {
    const box = M.flat(q), t = M.homography(box.width, box.height, q);
    const v = { left: VERDICT.left, right: VERDICT.right, top: top - scroll, bottom: top + VH - scroll };
    return whole && M.shows(t, box, q, view(W, H), BAR, v, { top: pageTop(W, H) - scroll });
  });
};

assert.deepEqual(shownAt(1280, 800), [true, true, true, true], 'all four show at 1280x800');
assert.deepEqual(shownAt(1280, 720), [true, true, true, true], 'all four show at 1280x720');
assert.deepEqual(shownAt(1440, 900), [true, true, true, true], 'all four show at 1440x900');
assert.deepEqual(shownAt(1920, 950), [true, true, true, true], 'all four show at 1920x950');
assert.deepEqual(shownAt(1920, 1080), [true, true, true, true], 'all four show at 1920x1080');
assert.deepEqual(shownAt(1920, 860), [true, true, true, true], 'all four show at 1920x860');
assert.deepEqual(shownAt(2560, 800), [true, true, true, true], 'all four show at 2560x800');
assert.deepEqual(shownAt(900, 700, 0, wallM), [true, true, true, true], 'matrix all four show at 900x700');
assert.ok(shownAt(900, 1000).every(s => !s), 'none shows at 900x1000');
assert.ok(shownAt(1000, 900).every(s => !s), 'none shows at 1000x900');
assert.ok(shownAt(1440, 900, 200).every(s => !s), 'none shows scrolled 200 at 1440x900');

assert.equal(M.when('today 14:32')[0], '14:32');
assert.equal(M.when('today 14:32')[1], 'today');
assert.equal(M.when('Dec 31, 14:32')[1], 'Dec 31');
assert.equal(M.when('Dec 31, 2026, 14:32')[1], 'Dec 31, 2026');

const zero = M.layer(wall, [[0, 'passed', 'pass']]);
zero.update({ width: 1280, height: 800 }, BAR, VERDICT, { top: 428 });
assert.equal(zero.el.children[1].className, 'screen pass calm');

const SB = theme => {
  const sb = boot(STAGE, RUN, 'cukes');
  sb.mount(theme, sb.green());
  return sb.made().filter(e => e.className === 'monitors').length;
};

assert.equal(SB('classic'), 1, 'classic mount has one monitors layer');
assert.equal(SB('matrix'), 1, 'matrix mount has one monitors layer');
assert.equal(SB('vice'), 1, 'vice mount has one monitors layer');

const sv = boot(STAGE, RUN, 'cukes');
sv.mount('classic', sv.green());
sv.unmount('classic');
sv.mount('vice', sv.green());
assert.equal(sv.made().filter(e => e.className === 'monitors').length, 1, 'after switch to vice one layer');

const sb = boot(STAGE, RUN, 'cukes');
sb.mount('classic', sb.green());
sb.unmount('classic');
sb.mount('matrix', sb.green());
assert.equal(sb.made().filter(e => e.className === 'monitors').length, 1, 'after switch to matrix one layer');
sb.unmount('matrix');
sb.mount('classic', sb.green());
assert.equal(sb.made().filter(e => e.className === 'monitors').length, 1, 'back in classic there is one layer');

const shift = (q, dx) => q.map(([x, y]) => [x + dx, y]);
const BASE = {
  q: [[600, 100], [800, 100], [800, 300], [600, 300]],
  view: { width: 1000, height: 800 },
  bar: 48,
  verdict: { left: 500, right: 900, top: 600, bottom: 702 },
  page: { top: 500 }
};
const reason = over => {
  const o = { ...BASE, ...over };
  const box = M.flat(o.q), t = M.homography(box.width, box.height, o.q);
  return M.shows(t, box, o.q, o.view, o.bar, o.verdict, o.page);
};

assert.equal(reason({}), true, 'clear window shows');
assert.equal(reason({ verdict: { left: 500, right: 900, top: 200, bottom: 302 } }), false, 'word box over the glass');
assert.equal(reason({ page: { top: 200 } }), false, 'page top over the lowest corner');
assert.equal(reason({ q: shift(BASE.q, -700) }), false, 'text cut by the left side');
assert.equal(reason({ bar: 200 }), false, 'text under the bar');

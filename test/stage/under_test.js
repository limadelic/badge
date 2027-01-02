const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const THEME = process.argv[4];
const COVERAGE_RUN = path.join(__dirname, 'coverage', 'run.json');
const VH = 31;
const SCROLLBAR = 15;
const BAND = W => Math.min(460, Math.max(260, 380 + (W - 1280) * 0.125));
const rect = (top, height) => ({ left: 0, top, right: 100, bottom: top + height, width: 100, height });

const pageTop = (theme, W, H, bar) => {
  if (theme === 'vice') return bar + Math.max(0.1826 * W, (H - bar) * 0.3807) + 52;
  return bar + (theme === 'matrix' ? 0.222 * W + 16 : (H <= 860 ? Math.max(292, 0.175 * W) : BAND(W)));
};
const verdictBottom = (theme, W, H, bar) => pageTop(theme, W, H, bar) - (theme === 'matrix' ? 17 : 8);

const geo = st => ({
  media: () => false,
  box: () => ({ scrollHeight: 0, clientHeight: 0 }),
  rect: e => {
    if (e.tag === 'header') return rect(0, st.bar);
    if (e.className === 'monitors') return { left: 0, top: 0, right: st.W, bottom: st.H, width: st.W, height: st.H };
    if (e.className === 'page') return rect(pageTop(st.theme, st.W, st.H, st.bar) - st.scroll, 2000);
    if (e.className === 'verdict') {
      const bottom = verdictBottom(st.theme, st.W, st.H, st.bar) - st.scroll;
      return { left: 32, right: 411, top: bottom - VH, bottom, width: 379, height: VH };
    }
    return undefined;
  }
});

const box = (theme, W, H, bar = 48, scroll = 0, coverage = false) => {
  const st = { theme, W: W - SCROLLBAR, H, bar, scroll };
  const sb = boot(STAGE, coverage ? COVERAGE_RUN : RUN, 'cukes', geo(st));
  sb.st = st;
  if (coverage) vm.runInContext(fs.readFileSync(path.join(STAGE, 'coverage', 'coverage.js'), 'utf8'), sb.s, { filename: 'coverage.js' });
  Object.assign(sb.s, { innerWidth: W, innerHeight: H, scrollBar: SCROLLBAR, scrollY: scroll });
  sb.mount(theme, sb.green());
  sb.fire('scroll', {});
  sb.advance(16);
  sb.scrollTo = y => {
    st.scroll = y;
    sb.s.scrollY = y;
    sb.fire('scroll', {});
    sb.advance(16);
  };
  return sb;
};

const under = sb => sb.root().classList.contains('under');
const walled = sb => sb.root().classList.contains('walled');
const shown = sb => sb.made().filter(e => (e.className || '').startsWith('screen')).map(e => e.style.visibility === 'visible');
const all = sb => shown(sb).length === 4 && shown(sb).every(Boolean);
const front = sb => sb.made().find(e => e.className === 'front');

const Mon = box('classic', 1288, 700).s.Monitors;
const synth = {
  fit: 'width',
  width: 100,
  height: 100,
  screens: [[[0, 0], [10, 0], [10, 10], [0, 10]], [[20, 0], [30, 0], [30, 10], [20, 10]], [[40, 0], [50, 0], [50, 10], [40, 10]], [[150, 0], [160, 0], [160, 10], [150, 10]]]
};
const aboveVerdict = { left: 0, right: 100, top: 50, bottom: 60 };
assert.ok(Mon.fits(synth, { width: 100, height: 100 }, 0, aboveVerdict, { top: 0 }, 3), 'fits counts only the three figures');
assert.ok(!Mon.fits(synth, { width: 100, height: 100 }, 0, aboveVerdict, { top: 0 }), 'fits with four screens fails when the fourth is out');

for (const theme of ['classic', 'matrix'].filter(t => t === THEME)) {
  const sr = box(theme, 1288, 700);
  sr.scrollTo(200);
  sr.fire('resize', {});
  assert.ok(under(sr), `${theme} resized while scrolled stays under`);
  assert.ok(under(box(theme, 1288, 700, 48, 200)), `${theme} mounted while scrolled is under`);
}

for (const [theme, rest, old] of [['matrix', '311px', '225px'],['classic', '304px', '232px']].filter(([t]) => t === THEME)) {
  const sb = box(theme, 1288, 700);
  const list = sb.made().find(e => e.className === 'list');
  assert.strictEqual(list.style.vars['--rest'], rest, `${theme} under the list rests at the page top less the bar`);
  assert.strictEqual(list.style.vars['--list-h'], '652px', `${theme} under the list is the screen less the bar`);

  const shorter = box(theme, 1288, 600);
  const back = shorter.made().find(e => e.className === 'list');
  assert.ok(!under(shorter), `${theme} shorter screen is not under`);
  assert.strictEqual(back.style.vars['--list-h'], old, `${theme} not under the list has its old height`);
}

const inside = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};

for (const theme of ['classic', 'matrix'].filter(t => t === THEME)) {
  const sb = box(theme, 1288, 700);
  assert.ok(walled(sb) && under(sb), `${theme} 1288x700 is under`);
  assert.ok(all(sb), `${theme} 1288x700 shows all four texts`);

  const tall = box(theme, 1288, 660);
  assert.ok(walled(tall) && under(tall), `${theme} 1288x660 is under`);
  assert.ok(all(tall), `${theme} 1288x660 shows all four texts`);

  const low = box(theme, 1288, 600);
  assert.ok(!under(low), `${theme} 1288x600 has less than 300 px under the verdict`);

  const short = box(theme, 1288, 560);
  short.scrollTo(400);
  short.fire('resize', {});
  assert.ok(!under(short), `${theme} 1288x560 resized while scrolled stays not under`);
  assert.ok(!under(box(theme, 1288, 560, 48, 400)), `${theme} 1288x560 mounted while scrolled stays not under`);

  for (const y of [200, 800, 1500]) {
    const sc = box(theme, 1288, 700);
    sc.scrollTo(y);
    assert.ok(under(sc), `${theme} stays under scrolled ${y}`);
    assert.ok(all(sc), `${theme} shows all four texts scrolled ${y}`);
  }

  const wall = sb.s.WALLS[theme];
  const M = sb.s.Monitors;
  const owner = theme === 'classic' ? [0, 0, 1, 1] : [0, 1, 2, 3];
  const places = M.place(wall, 1273, 700), outlines = M.frames(wall, 1273, 700);
  places.forEach((q, i) => q.forEach((p, j) => {
    assert.ok(inside(p, outlines[owner[i]]), `${theme} glass ${i} corner ${j} inside its outline`);
  }));
  assert.ok(front(sb), `${theme} has the front layer`);
  assert.match(front(sb).style.clipPath, /^path\('M[^']*Z( M[^']*Z)*'\)$/, `${theme} front is clipped to the frames`);

  const gone = box(theme, 1288, 700);
  gone.unmount(theme);
  assert.ok(!under(gone) && !walled(gone), `${theme} after unmount no under and no walled`);
  gone.leftovers(theme);
}

for (const theme of ['classic', 'matrix'].filter(t => t === THEME)) {
  const sb = box(theme, 1288, 700);
  const stopOf = x => x.s.document.documentElement.style.vars['--stop'];
  assert.ok(parseFloat(stopOf(sb)) > 0, `${theme} 1288x700 under sets --stop`);

  assert.strictEqual(stopOf(box(theme, 1288, 600)), undefined, `${theme} 1288x600 not under has no --stop`);

  const gone = box(theme, 1288, 700);
  gone.unmount(theme);
  assert.strictEqual(stopOf(gone), undefined, `${theme} after unmount has no --stop`);
  gone.leftovers(theme);
}

if (THEME === 'classic') {
  const wide = box('classic', 1000, 700);
  assert.ok(under(wide), 'classic 1000x700 has 368 px under the verdict, so it is under');

  const M = box('classic', 1288, 700).s.Monitors;
  const three = M.layer(box('classic', 1288, 700).s.WALLS.classic, [[1, 'a', 'pass'], [2, 'b', 'fail'], [0, 'c', 'wait']]);
  three.update({ width: 1273, height: 700 }, 48, { left: 32, right: 411, top: 301, bottom: 332 }, { top: 340 }, true, true);
  const threeShown = three.el.children.filter(e => (e.className || '').startsWith('screen')).map(e => e.style.visibility === 'visible');
  assert.deepEqual(threeShown, [true, true, true], 'three figures give three texts, all shown');
}

if (THEME === 'vice') {
  const vice = box('vice', 1288, 700);
  assert.ok(under(vice), 'vice 1288x700 is under');
  assert.ok(front(vice), 'vice has the front layer');

  const WIDTHS = [900, 1100, 1288, 1440, 1600, 1800, 1920];
  const HEIGHTS = [613, 660, 700, 800, 1000, 1100];
  const wholeSigns = sb => sb.s.Monitors.place(sb.s.WALLS.vice, sb.s.innerWidth - SCROLLBAR, sb.s.innerHeight)
    .map(q => q.every(([x, y]) => x >= 0 && x <= sb.s.innerWidth - SCROLLBAR && y >= 0 && y <= sb.s.innerHeight));
  const resize = (sb, W, H) => {
    Object.assign(sb.st, { W: W - SCROLLBAR, H });
    Object.assign(sb.s, { innerWidth: W, innerHeight: H });
    sb.fire('resize', {});
    sb.advance(16);
  };
  const checkSigns = (sb, page) => {
    for (const W of WIDTHS) for (const H of HEIGHTS) {
      resize(sb, W, H);
      const whole = wholeSigns(sb);
      for (const y of [0, 200, 600]) {
        sb.scrollTo(y);
        assert.ok(under(sb), `${page} vice ${W}x${H} scrolled ${y} is not under`);
        whole.forEach((w, i) => { if (w) assert.ok(shown(sb)[i], `${page} vice ${W}x${H} scrolled ${y} sign ${i} is whole and empty`); });
      }
    }
  };
  checkSigns(box('vice', 1288, 700), 'cukes');
  checkSigns(box('vice', 1288, 700, 48, 0, true), 'coverage');
}

console.log(path.basename(__filename), 'ok');

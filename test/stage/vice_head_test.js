const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const SCROLLBAR = 15;
const rect = (top, height) => ({ left: 0, top, right: 100, bottom: top + height, width: 100, height });

const pageTop = (W, H, bar) => bar + Math.max(0.1826 * W, (H - bar) * 0.3807) + 52;
const verdictBottom = (W, H, bar) => pageTop(W, H, bar) - 8;

const geo = st => ({
  media: () => false,
  box: () => ({ scrollHeight: 0, clientHeight: 0 }),
  rect: e => {
    if (e.tag === 'header') return rect(0, st.bar);
    if (e.className === 'monitors') return { left: 0, top: 0, right: st.W, bottom: st.H, width: st.W, height: st.H };
    if (e.className === 'page') return rect(pageTop(st.W, st.H, st.bar), 2000);
    if (e.className === 'verdict') {
      const bottom = verdictBottom(st.W, st.H, st.bar);
      return { left: 32, right: 411, top: bottom - 31, bottom, width: 379, height: 31 };
    }
    return undefined;
  }
});

const box = (theme, W, H, red = false) => {
  const st = { W: W - SCROLLBAR, H, bar: 48 };
  const sb = boot(STAGE, RUN, 'cukes', geo(st));
  Object.assign(sb.s, { innerWidth: W, innerHeight: H, scrollBar: SCROLLBAR, scrollY: 0 });
  sb.mount(theme, red ? sb.red() : sb.green());
  sb.fire('scroll', {});
  sb.advance(16);
  return sb;
};

const walled = sb => sb.root().classList.contains('walled');
const under = sb => sb.root().classList.contains('under');
const shown = sb => sb.made().filter(e => (e.className || '').startsWith('screen')).map(e => e.style.visibility === 'visible');
const all = sb => shown(sb).length === 4 && shown(sb).every(Boolean);
const front = sb => sb.made().find(e => e.className === 'front');
const verdict = sb => sb.made().find(e => e.className === 'verdict');
const words = e => `${e.textContent}${e.children.map(c => (typeof c === 'string' ? c : words(c))).join('')}`;
const stopOf = sb => sb.s.document.documentElement.style.vars['--stop'];

const big = box('vice', 1288, 700);
assert.ok(walled(big) && under(big), 'vice 1288x700 is walled and under');
assert.ok(front(big), 'vice 1288x700 has the front layer');
assert.ok(all(big), 'vice 1288x700 shows four screens');

for (const W of [1000, 900]) {
  for (const red of [false, true]) {
    const sb = box('vice', W, 700, red);
    const r = red ? sb.red() : sb.green();
    const text = words(verdict(sb));
    assert.ok(walled(sb) && under(sb), `vice ${W}x700 ${red ? 'red' : 'green'} is walled and under`);
    assert.ok(text.includes(red ? `${r.failed} failed` : `${r.passed} passed`), `vice ${W}x700 strong`);
    assert.ok(text.includes(red ? `${r.passed} passed` : '0 failed'), `vice ${W}x700 first tally`);
    assert.ok(text.includes('0 waiting'), `vice ${W}x700 second tally`);
    assert.ok(text.includes('eli'), `vice ${W}x700 repo`);
    assert.ok(verdict(sb).children.some(e => e.className === 'time'), `vice ${W}x700 time`);
    assert.ok(verdict(sb).children.some(e => e.className === 'date'), `vice ${W}x700 date`);
  }
}

assert.ok(!walled(box('vice', 800, 700)), 'vice 800x700 is not walled');

const short = box('vice', 1288, 460);
assert.ok(walled(short) && !under(short), 'vice 1288x460 is walled and not under');

const tall = box('vice', 1288, 560);
assert.ok(walled(tall) && under(tall), 'vice 1288x560 is walled and under');

const gone = box('vice', 1288, 700);
gone.unmount('vice');
assert.ok(!walled(gone) && !under(gone), 'vice after unmount has no walled and no under');
assert.strictEqual(stopOf(gone), undefined, 'vice after unmount has no --stop');
gone.leftovers('vice');

for (const theme of ['classic', 'matrix']) {
  assert.strictEqual(box(theme, 1288, 700).verdict(), 'passed', `${theme} green verdict is passed`);
}

console.log(path.basename(__filename), 'ok');

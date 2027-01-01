const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const VH = 31;
const VERDICT = { left: 32, right: 411 };

const BAND = W => Math.min(460, Math.max(260, 380 + (W - 1280) * 0.125));
const rect = (top, height) => ({ left: 0, top, right: 100, bottom: top + height, width: 100, height });

const pageTop = (st, theme) => {
  if (theme === 'vice') return st.bar + Math.max(0.1826 * st.W, (st.H - st.bar) * 0.3807) + 52;
  if (theme === 'matrix') return st.bar + 0.222 * st.W + 16;
  return st.bar + (st.H <= 860 ? Math.max(292, 0.175 * st.W) : BAND(st.W));
};

const verdictBottom = (st, theme) => pageTop(st, theme) - (theme === 'matrix' ? 17 : 8);

const geo = (st, theme) => ({
  media: () => false,
  box: () => ({ scrollHeight: 0, clientHeight: 0 }),
  rect: e => {
    if (e.tag === 'header') return rect(0, st.bar);
    if (e.className === 'monitors') return { left: 0, top: 0, right: st.W, bottom: st.H, width: st.W, height: st.H };
    if (e.className === 'page') return rect(pageTop(st, theme), 2000);
    if (e.className === 'verdict') return { ...VERDICT, top: verdictBottom(st, theme) - VH, bottom: verdictBottom(st, theme), width: 379, height: VH };
    return undefined;
  }
});

const box = (theme, W, H, bar = 48) => {
  const st = { W, H, bar };
  const sb = boot(STAGE, RUN, 'cukes', geo(st, theme));
  Object.assign(sb.s, { innerWidth: W, innerHeight: H });
  sb.mount(theme, sb.green());
  sb.fire('scroll', {});
  sb.advance(16);
  sb.st = st;
  return sb;
};

const walled = sb => sb.root().classList.contains('walled');
const shown = sb => sb.made().filter(e => (e.className || '').startsWith('screen')).map(e => e.style.visibility === 'visible');
const all = sb => shown(sb).every(Boolean);
const none = sb => shown(sb).every(s => !s);

assert.ok(walled(box('classic', 1280, 800)), 'classic at 1280x800 is walled');
assert.ok(!walled(box('classic', 1000, 900)), 'classic at 1000x900 is not walled');

const resized = box('classic', 1280, 800);
Object.assign(resized.s, { innerWidth: 1000, innerHeight: 900 });
Object.assign(resized.st, { W: 1000, H: 900 });
resized.fire('resize', {});
assert.ok(!walled(resized), 'classic resized to 1000x900 is not walled');
Object.assign(resized.s, { innerWidth: 1280, innerHeight: 800 });
Object.assign(resized.st, { W: 1280, H: 800 });
resized.fire('resize', {});
assert.ok(walled(resized), 'classic resized back to 1280x800 is walled');

assert.ok(walled(box('matrix', 1000, 900)), 'matrix at 1000x900 is walled');
assert.ok(walled(box('vice', 1000, 900)), 'vice at 1000x900 is walled');
assert.ok(!walled(box('vice', 800, 700)), 'vice at 800x700 is not walled');

const gone = box('classic', 1280, 800);
gone.unmount('classic');
assert.ok(!walled(gone), 'after unmount no walled class');
gone.leftovers('classic');

const bar48 = box('classic', 1000, 700, 48);
assert.ok(walled(bar48), 'classic 1000x700 with bar 48 is walled');
assert.ok(all(bar48), 'classic 1000x700 with bar 48 shows all four ' + JSON.stringify(shown(bar48)));

const bar56 = box('classic', 1000, 700, 56);
assert.ok(walled(bar56), 'classic 1000x700 with bar 56 is walled');
assert.ok(all(bar56), 'classic 1000x700 with bar 56 shows all four ' + JSON.stringify(shown(bar56)));

const bar88 = box('classic', 1000, 700, 88);
assert.ok(!walled(bar88), 'classic 1000x700 with bar 88 is not walled');
assert.ok(none(bar88), 'classic 1000x700 with bar 88 shows no text');

console.log(path.basename(__filename), 'ok');

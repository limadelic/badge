const assert = require('assert');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const SCROLLBAR = 15;
const BAR = 48;
const VH = 31;
const rect = (top, height) => ({ left: 0, top, right: 100, bottom: top + height, width: 100, height });

const geo = (W, H) => ({
  media: () => false,
  box: () => ({ scrollHeight: 0, clientHeight: 0 }),
  rect: e => {
    if (e.tag === 'header') return rect(0, BAR);
    if (e.className === 'monitors') return { left: 0, top: 0, right: W, bottom: H, width: W, height: H };
    if (e.className === 'page') return rect(BAR + 0.222 * W + 16, 2000);
    if (e.className === 'verdict') {
      const bottom = BAR + 0.222 * W + 16 - 17;
      return { left: 32, right: 411, top: bottom - VH, bottom, width: 379, height: VH };
    }
    return undefined;
  }
});

const bounds = q => ({
  left: Math.min(...q.map(p => p[0])), right: Math.max(...q.map(p => p[0])),
  top: Math.min(...q.map(p => p[1])), bottom: Math.max(...q.map(p => p[1]))
});

for (const [W, H] of [[1288, 700], [1920, 1080], [2560, 1440]]) {
  const sb = boot(STAGE, RUN, 'cukes', geo(W - SCROLLBAR, H));
  Object.assign(sb.s, { innerWidth: W, innerHeight: H, scrollBar: SCROLLBAR, scrollY: 0 });
  sb.mount('matrix', sb.green());
  sb.fire('scroll', {});
  sb.advance(16);
  const frames = sb.s.Monitors.frames(sb.s.WALLS.matrix, W - SCROLLBAR, H).map(bounds);
  const letters = sb.draws().filter(d => d.a.length === 8).map(({ a }) => ({ left: a[4], top: a[5], right: a[4] + a[6], bottom: a[5] + a[7] }));
  assert.ok(letters.length > 0, `${W}x${H} no letters drawn`);
  for (const l of letters) {
    for (const f of frames) {
      const meets = l.left < f.right && l.right > f.left && l.top < f.bottom && l.bottom > f.top;
      assert.ok(!meets, `${W}x${H} letter ${JSON.stringify(l)} meets frame ${JSON.stringify(f)}`);
    }
  }
}

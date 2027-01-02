const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const STAGE = process.argv[2];
const ctx = { window: {}, Math };
vm.createContext(ctx);
for (const f of ['vice/wall.js', 'shared/monitors.js']) vm.runInContext(fs.readFileSync(path.join(STAGE, f), 'utf8'), ctx);
const M = ctx.window.Monitors;
const wall = ctx.window.WALLS.vice;

const right = (W, H) => Math.max(...M.place(wall, W, H)[3].map(p => p[0]));
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.5, `${msg}: ${a} vs ${b}`);

near(right(900, 700), 892, '900x700 the duration ends 8 px inside');
near(right(900, 800), 892, '900x800 the duration ends 8 px inside');
assert.ok(right(1000, 700) <= 1000, '1000x700 the duration fits today');
assert.ok(right(1200, 700) <= 1200, '1200x700 the duration fits today');
assert.ok(right(1288, 700) <= 1288, '1288x700 the duration fits today');
assert.ok(right(900, 600) <= 900, '900x600 the duration fits today');

assert.equal(M.share(wall, 900, 600), 0.85, '900x600 keeps the share');
assert.equal(M.share(wall, 1000, 700), 0.85, '1000x700 keeps the share');
assert.equal(M.share(wall, 1200, 700), 0.85, '1200x700 keeps the share');
assert.equal(M.share(wall, 1288, 700), 0.85, '1288x700 keeps the share');
assert.ok(M.share(wall, 900, 700) > 0.85 && M.share(wall, 900, 700) <= 1, '900x700 rises');

for (const [W, H] of [[900, 600], [900, 700], [900, 800], [1000, 700]]) {
  const s = Math.max(W / wall.width, (H - wall.top) / wall.height), Ws = wall.width * s;
  const dx = (W - Ws) * M.share(wall, W, H);
  assert.ok(dx <= 0 && dx + Ws >= W, `${W}x${H} the picture leaves no stripe`);
}

const css = fs.readFileSync(path.join(STAGE, 'vice/wall.css'), 'utf8');
assert.ok(css.includes('url(planes.webp) var(--wall-share, 85%) var(--bar-h)'), 'the picture takes the same share');

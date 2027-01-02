const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const rect = (e, view) => {
  if (e.tag === 'header') return { left: 0, top: 0, right: view.width, bottom: view.bar, width: view.width, height: view.bar };
  if (e.className === 'monitors') return { left: 0, top: 0, right: view.width, bottom: view.height, width: view.width, height: view.height };
  if (e.className === 'verdict') return { left: 16, top: 420, right: 420, bottom: 460, width: 404, height: 40 };
  if (e.className === 'page') return { left: 0, top: 320, right: view.width, bottom: view.height, width: view.width, height: view.height - 320 };
  return e.rect || null;
};

const backdrop = (W, H, bar, [x, y]) => {
  const s = Math.max(W / 1468, (H - bar) / 704);
  return [x / 100 * 1468 * s + (W - 1468 * s) * 0.85, y / 100 * 704 * s + bar];
};

const check = (W, H, bar) => {
  const view = { width: W, height: H, bar };
  const geo = { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect: e => rect(e, view), media: () => false };
  const b = boot(stage, runFile, 'cukes', geo);
  b.s.innerWidth = W;
  b.s.innerHeight = H;
  b.s.THEME = 'vice';
  b.mount('vice', b.green());
  b.advance(100);
  const front = b.made().find(e => e.style && e.style.clipPath);
  const [x, y] = front.style.clipPath.match(/M(-?[\d.]+) (-?[\d.]+)/).slice(1).map(Number);
  const [wx, wy] = backdrop(W, H, bar, b.s.WALLS.vice.frames[0][0]);
  assert.ok(Math.abs(x - wx) <= 0.5 && Math.abs(y - wy) <= 0.5, `${W}x${H} bar ${bar}: frame corner ${x} ${y} vs css ${wx} ${wy}`);
};

for (const [W, H] of [[900, 700], [900, 613], [1000, 800], [1288, 700], [1288, 500], [1600, 900]]) check(W, H, W < 1200 ? 56 : 48);

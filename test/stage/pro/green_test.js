const assert = require('assert');
const vm = require('vm');
const {load} = require('./rig');
const {main, sandbox} = load(process.argv[2]);
sandbox.Opening = true;
const canvas = () => ({width: 0, height: 0, getContext: () => main.ctx});
const verdictEl = () => ({getBoundingClientRect: () => ({left: 0, top: 368, right: sandbox.innerWidth, bottom: 408, width: sandbox.innerWidth, height: 40})});
const noClipOver = w => assert.ok(!main.ops.some(o => o[0] === 'rect' && o[1] === 0 && o[2] === 0 && o[3] === w && o[4] !== sandbox.innerHeight && o[4] !== 88), 'clip over the whole width');
const groundAfterScene = () => {
  const ops = main.ops;
  const at = ops.findIndex(o => o[0] === 'set' && o[1] === 'shadowBlur' && o[2] === 24);
  assert.ok(at >= 0, 'no verdict ground');
  const lastDraw = ops.reduce((i, o, k) => (o[0] === 'drawImage' ? k : i), -1);
  assert.ok(at > lastDraw, 'verdict ground not after the scene');
  assert.ok(ops.some(o => o[0] === 'set' && o[1] === 'shadowColor' && o[2] === 'rgba(5,6,8,0.85)'), 'ground alpha not 0.85');
  assert.ok(ops.some(o => o[0] === 'fillRect' && o[3] === sandbox.innerWidth + 16 && o[4] === 56), 'ground not verdict plus 8 px');
  assert.ok(ops.some(o => o[0] === 'fillRect' && o[1] === 0 && o[2] === 88 && o[3] === sandbox.innerWidth && o[4] === 16), 'no header fade');
};
const fire = ms => {
  sandbox.now = ms;
  [...sandbox.timers].forEach(([id, t]) => {
    if (t.due <= ms) {
      sandbox.timers.delete(id);
      t.f();
    }
  });
};
const step = ms => {
  const run = [...sandbox.pending.values()];
  sandbox.pending.clear();
  run.forEach(f => f(ms));
};
const boxOf = b => ({x: b.x, y: b.y, w: b.w, h: b.h, right: b.x + b.w, bottom: b.y + b.h});
const big = b => Math.max(b.w, b.h) >= 60;
const key = b => [b.x, b.y, b.w, b.h].map(v => Math.round(v)).join(',');
const keys = list => list.map(key).sort().join('|');
const texts = () => main.ops.filter(o => o[0] === 'fillText').map(o => o[1]);
const tagged = (boxes, tag) => boxes.filter(b => b.tag === tag);

function reset(w, h) {
  sandbox.innerWidth = w;
  sandbox.innerHeight = h;
  sandbox.now = 0;
  sandbox.Calm = undefined;
  main.ops.length = 0;
  sandbox.pending.clear();
  sandbox.timers.clear();
  sandbox.listeners.length = 0;
}

let stood = [];
function frameAt(r, ms, onFrame) {
  main.ops.length = 0;
  fire(ms);
  step(ms);
  if (main.ops.length) stood = [...main.ops];
  else main.ops.push(...stood);
  return r.boxes().map(b => ({...boxOf(b), tag: b.tag}));
}

function run(w, h) {
  reset(w, h);
  const waves = [], ends = [];
  const show = vm.runInContext('Show', sandbox);
  const r = show.start({canvas: canvas(), number: 1234, failed: false, band: () => ({top: 88, bottom: 408}), verdict: verdictEl(),
    onWave: () => waves.push(1), onEnd: () => ends.push(1)});
  const nr = r.numberRect();
  const rocketBox = [];
  let prev = null, moved = 0, stars = 0;
  for (let ms = 0; ms <= 12000; ms += 500) {
    const all = frameAt(r, ms);
  noClipOver(sandbox.innerWidth);
  groundAfterScene();
    const fg = all.filter(big);
    const rocket = tagged(all, 'rocket')[0];
    if (ms === 0 && w === 390) assert.ok(rocket.y + rocket.h === 364, 'foot not at 364 at 390');
    const clip = main.ops.filter(o => o[0] === 'rect' && o[1] === 0 && o[2] === 0 && o[4] === 88);
    assert.ok(clip.length >= 1, `header not cut out at ${ms} ms`);
    const clipNr = main.ops.filter(o => o[0] === 'rect' && o[1] === nr.left && o[2] === nr.top);
    if (ms >= 5200) assert.ok(clipNr.length >= 1, `number box not cut out at ${ms} ms`);
    if (ms <= 4000) {
      assert.ok(rocket, `no rocket at ${ms} ms`);
      assert.ok(rocket.y >= 88 && rocket.bottom <= 368, `rocket outside the band at ${ms} ms`);
      const count = main.ops.filter(o => o[0] === 'fillText' && /^T-/.test(o[1]));
      assert.strictEqual(count.length, 1, `count missing at ${ms} ms`);
      const font = main.ops.filter(o => o[0] === 'set' && o[1] === 'font').pop();
      const px = Number(font[2].match(/(\d+)px/)[1]);
      assert.ok(px >= 44, `count smaller than 44 px at ${ms} ms`);
      assert.ok(10 + count[0][1].length * 0.6 * px < rocket.x, `count over the rocket at ${ms} ms`);
    }
    const plates = tagged(all, 'plate');
    if (ms <= 4000) {
      assert.strictEqual(plates.length, Math.min(17, Math.floor(ms / 250) + 1), `plate count at ${ms} ms`);
      plates.forEach(p => assert.ok(p.w >= 30 && p.w <= 70, `plate size at ${ms} ms`));
      const lit = [400, 1200, 2000, 2800, 3200].filter(t => ms >= t).length;
      const engines = main.ops.filter(o => o[0] === 'drawImage').length - 1;
      assert.strictEqual(engines, 2 * lit, `engines at ${ms} ms`);
    }
    assert.ok(all.length <= 400, `parts over 400 at ${ms} ms`);
    if (ms >= 4600 && ms <= 5400) assert.ok(rocket, `rocket gone too early at ${ms} ms`);
    if (ms >= 5600 && ms < 7500) assert.ok(!rocket, `rocket still in view at ${ms} ms`);
    if (ms >= 5200 && ms < 6700) {
      assert.ok(texts().includes('LIFTOFF'), `no LIFTOFF at ${ms} ms`);
      assert.ok(!texts().join('').includes('1234'), `number shown during LIFTOFF at ${ms} ms`);
      const stage = tagged(all, 'stage')[0], ring = tagged(all, 'ring')[0];
      assert.ok(stage.right <= nr.left, `stage over the word at ${ms} ms`);
      assert.ok(ring.x >= nr.right, `ring over the word at ${ms} ms`);
    }
    if (ms >= 6700 && ms < 8000) assert.ok(texts().join('').includes('1234'), `number missing at ${ms} ms`);
    if (prev && ms <= 7000) {
      const before = new Set(prev.map(key));
      assert.ok(fg.some(b => !before.has(key(b))), `nothing 60 px or more moved at ${ms} ms`);
      moved++;
    }
    if (prev && ms >= 8000) {
      assert.strictEqual(keys(fg), keys(prev), `a large thing moved at ${ms} ms`);
      if (keys(all.filter(b => !big(b))) !== keys(prev.all.filter(b => !big(b)))) stars++;
    }
    prev = fg;
    prev.all = all;
  }
  assert.strictEqual(waves.length, 1, 'onWave once');
  assert.strictEqual(ends.length, 1, 'onEnd once');
  assert.ok(stars > 0, 'stars drift after the end');
  r.unmount();
  assert.strictEqual(sandbox.timers.size, 0, 'no timer after unmount');
  assert.strictEqual(sandbox.pending.size, 0, 'no frame after unmount');
  assert.strictEqual(sandbox.listeners.length, 0, 'no listener after unmount');
  console.log(`${w}x${h} ok, number box ${nr.left.toFixed(1)},${nr.top.toFixed(1)} ${nr.width.toFixed(1)}x${nr.height.toFixed(1)}, moves ${moved}, star steps ${stars}`);
}

function calmEvent(w, h) {
  reset(w, h);
  const ends = [];
  const show = vm.runInContext('Show', sandbox);
  const r = show.start({canvas: canvas(), number: 1234, failed: false, band: () => ({top: 88, bottom: 408}), verdict: verdictEl(),
    onWave: () => {}, onEnd: () => ends.push(1)});
  frameAt(r, 2000);
  assert.strictEqual(ends.length, 0, 'no end during the opening');
  sandbox.Calm = {move: 'off'};
  sandbox.listeners.filter(l => l.type === 'calm').forEach(l => l.f());
  assert.strictEqual(sandbox.pending.size, 0, 'off stops the frames at once');
  assert.strictEqual(ends.length, 1, 'off gives onEnd once at once');
  assert.ok(texts().join('').includes('1234'), 'off shows the true number');
  frameAt(r, 2500);
  assert.strictEqual(ends.length, 1, 'onEnd stays once');
  sandbox.Calm = {move: 'calm'};
  sandbox.listeners.filter(l => l.type === 'calm').forEach(l => l.f());
  assert.strictEqual(sandbox.pending.size, 1, 'calm moves again at once');
  r.unmount();
  assert.strictEqual(sandbox.listeners.length, 0, 'calm listener out at unmount');
  console.log(`${w}x${h} calm event ok`);
}

run(360, 640);
run(390, 844);
run(1280, 800);
calmEvent(390, 844);
console.log('green_test ok');

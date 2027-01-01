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
const whiteFlash = (w, h) => {
  let fill = '';
  return main.ops.some(o => {
    if (o[0] === 'set' && o[1] === 'fillStyle') fill = String(o[2]);
    return o[0] === 'fillRect' && o[1] === 0 && o[2] === 0 && o[3] === w && o[4] === h && /255,\s*255,\s*255,\s*(0\.[5-9]|1)\)|#fff/i.test(fill);
  });
};
const texts = () => main.ops.filter(o => o[0] === 'fillText').map(o => o[1]);
const tagged = (boxes, tag) => boxes.filter(b => b.tag === tag);
const drawImages = () => main.ops.filter(o => o[0] === 'drawImage').length;

function reset(w, h) {
  sandbox.innerWidth = w;
  sandbox.innerHeight = h;
  sandbox.now = 0;
  sandbox.Calm = undefined;
  sandbox.reduced = false;
  main.ops.length = 0;
  sandbox.pending.clear();
  sandbox.timers.clear();
  sandbox.listeners.length = 0;
}

let stood = [];
function frame(r, ms) {
  main.ops.length = 0;
  fire(ms);
  step(ms);
  if (main.ops.length) stood = [...main.ops];
  else main.ops.push(...stood);
  noClipOver(sandbox.innerWidth);
  groundAfterScene();
  return r.boxes();
}

function red(w, h, n, move) {
  reset(w, h);
  const ends = [], waves = [];
  const show = vm.runInContext('Show', sandbox);
  const r = show.start({canvas: canvas(), number: n, failed: true, band: () => ({top: 88, bottom: 408}), verdict: verdictEl(),
    move, onWave: () => waves.push(1), onEnd: () => ends.push(1)});
  const nr = r.numberRect(), base = 364, blows = Math.min(n, 8), seenX = new Set();
  let prevAng = null, smokeY = null, endsAt = null;
  for (let ms = 0; ms <= 9000; ms += 100) {
    const all = frame(r, ms);
    const s = ms / 1000;
    const rocket = tagged(all, 'rocket')[0];
    assert.ok(rocket, `no rocket at ${ms} ms`);
    if (ms === 0 && w === 390) assert.ok(Math.abs(rocket.w - 120) < 0.01 && rocket.y + rocket.h === 364, 'fins not 120 px wide or foot not at 364');
    if (ms <= 3800) {
      const count = main.ops.filter(o => o[0] === 'fillText' && /^T-/.test(o[1]));
      if (ms < 4600) {
        assert.strictEqual(count.length, 1, `count missing at ${ms} ms`);
        const px = Number(main.ops.filter(o => o[0] === 'set' && o[1] === 'font').pop()[2].match(/(\d+)px/)[1]);
        assert.ok(px >= 44, `count under 44 px at ${ms} ms`);
        assert.ok(10 + count[0][1].length * 0.6 * px < rocket.x, `count over the rocket at ${ms} ms`);
      }
      assert.ok(tagged(all, 'beam').length === 1, `no alarm beam at ${ms} ms`);
      const beam = tagged(all, 'beam')[0];
      if (prevAng !== null && ms % 1000 === 0) assert.notStrictEqual(beam.ang, prevAng, `alarm beam did not turn at ${ms} ms`);
      prevAng = ms % 1000 === 0 ? beam.ang : prevAng;
    }
    if (ms >= 3900 && ms < 4000) assert.ok(rocket.y + rocket.h > base - 1, 'rocket moved before ignition');
    if (ms === 4300) assert.ok(rocket.y + rocket.h <= base - 35 && rocket.y + rocket.h >= base - 45, `rocket not lifted 40 px at ${ms} ms`);
    if (ms >= 4000 && ms < 5900) {
      tagged(all, 'puff').forEach(p => {
        assert.ok(p.w >= 90 && p.h >= 90, `puff under 90 px at ${ms} ms`);
        seenX.add(Math.round(p.x));
      });
    }
    if (ms >= 5100 && ms < 5500) {
      const t = main.ops.filter(o => o[0] === 'translate')[0];
      assert.ok(Math.max(Math.abs(t[1]), Math.abs(t[2])) >= 3, `no shake at ${ms} ms`);
      assert.ok(Math.abs(t[1]) <= 6 && Math.abs(t[2]) <= 6, `shake over 6 px at ${ms} ms`);
    }
    if (ms === 5600) assert.ok(main.ops.some(o => o[0] === 'rotate' && Math.abs(o[1] - 8 * Math.PI / 180) < 1e-9), 'not at 8 degrees');
    if (ms >= 4000 && ms < 5600) assert.ok(tagged(all, 'smoke').length > 0, `no dark smoke at ${ms} ms`);
    if (ms >= 5600 && ms < 6700) {
      assert.ok(texts().includes('HOLD'), `no HOLD at ${ms} ms`);
      assert.ok(!texts().join('').includes(String(n)), `number shown during HOLD at ${ms} ms`);
    }
    if (ms >= 6700 && ms < 9000) {
      assert.ok(texts().join('').includes(String(n)), `number missing at ${ms} ms`);
      assert.ok(!texts().includes('HOLD'), `HOLD still shown at ${ms} ms`);
    }
    if (ms >= 7000) {
      assert.ok(rocket.x < w / 2 - rocket.w && rocket.y >= 408, `rocket not down and left at ${ms} ms`);
      assert.ok(main.ops.some(o => o[0] === 'set' && o[1] === 'globalAlpha' && o[2] <= 0.36), `not dim at ${ms} ms`);
      assert.ok(!whiteFlash(w, h), 'full white flash');
    }
    if (ms >= 7000 && move !== 'full') assert.ok(tagged(all, 'beam').length === 0, `beam after 7 s at ${ms} ms`);
    if (ms >= 7000) {
      const smoke = tagged(all, 'smoke')[0];
      if (smokeY !== null && smoke) assert.ok(Math.abs(smoke.y - smokeY) <= 5, `smoke too fast at ${ms} ms`);
      smokeY = smoke ? smoke.y : null;
      assert.ok(drawImages() <= 1 || move === 'full', `flames after 7 s at ${ms} ms`);
    }
  }
  assert.strictEqual(seenX.size, blows, `puff count ${seenX.size} not ${blows}`);
  assert.strictEqual(waves.length, 1, 'wave once');
  assert.strictEqual(ends.length, 1, 'onEnd once');
  r.unmount();
  assert.strictEqual(sandbox.timers.size, 0, 'no timer after unmount');
  assert.strictEqual(sandbox.pending.size, 0, 'no frame after unmount');
  assert.strictEqual(sandbox.listeners.length, 0, 'no listener after unmount');
  console.log(`${w}x${h} failures ${n} ${move || 'calm'} ok, puffs ${seenX.size}, number box ${nr.left.toFixed(1)},${nr.top.toFixed(1)} ${nr.width.toFixed(1)}x${nr.height.toFixed(1)}`);
}

function off(w, h) {
  reset(w, h);
  const ends = [];
  const r = vm.runInContext('Show', sandbox).start({canvas: canvas(), number: 3, failed: true,
    band: () => ({top: 88, bottom: 408}), verdict: verdictEl(), move: 'off', onWave: () => {}, onEnd: () => ends.push(1)});
  assert.strictEqual(ends.length, 1, 'off gives onEnd once at once');
  assert.strictEqual(sandbox.pending.size, 0, 'off has no frame loop');
  assert.ok(texts().includes('3'), 'off shows the true number');
  r.unmount();
  console.log(`${w}x${h} off ok`);
}

[1, 3, 12].forEach(n => {
  red(360, 640, n);
  red(390, 844, n);
  red(1280, 800, n);
});
red(390, 844, 3, 'full');
off(390, 844);
console.log('red_test ok');

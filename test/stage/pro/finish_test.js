const assert = require('assert');
const vm = require('vm');
const {load} = require('./rig');
const {main, sandbox} = load(process.argv[2]);
sandbox.Opening = true;
const canvas = () => ({width: 0, height: 0, getContext: () => main.ctx});
const verdict = n => ({textContent: '', getBoundingClientRect: () => ({left: 0, top: 368, right: 390, bottom: 408, width: 390, height: 40})});
const texts = () => main.ops.filter(o => o[0] === 'fillText').map(o => o[1]);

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
const advance = (from, to) => {
  for (let ms = from; ms <= to; ms += 100) {
    main.ops.length = 0;
    fire(ms);
    step(ms);
  }
};

function start(n, failed, move) {
  sandbox.now = 0;
  sandbox.Calm = undefined;
  sandbox.timers.clear();
  sandbox.pending.clear();
  sandbox.listeners.length = 0;
  sandbox.innerWidth = 390;
  sandbox.innerHeight = 844;
  main.ops.length = 0;
  const c = {waves: 0, ends: 0};
  const r = vm.runInContext('Show', sandbox).start({canvas: canvas(), number: n, failed, move,
    band: () => ({top: 88, bottom: 408}), verdict: verdict(n), onWave: () => c.waves++, onEnd: () => c.ends++});
  return {r, c};
}

const show = () => vm.runInContext('Show', sandbox);
const live = () => vm.runInContext('Live', sandbox);
const label = (n, failed, at, how) => `${failed ? 'red' : 'green'} ${at / 1000} s ${how}`;

for (const [n, failed] of [[1234, false], [12, true]]) {
  for (const at of [3000, 10000]) {
    {
      const name = label(n, failed, at, 'finish');
      const {c} = start(n, failed);
      advance(0, at);
      const natural = at >= (failed ? 7000 : 7500);
      main.ops.length = 0;
      show().finish();
      if (natural) {
        assert.strictEqual(main.ops.length, 0, `${name}: nothing after the end`);
      } else {
        assert.ok(texts().join('').includes(String(n)), `${name}: true number on the still picture`);
        assert.ok(sandbox.pending.size <= 1, `${name}: finish keeps at most one loop frame`);
      }
      assert.strictEqual(c.waves, 1, `${name}: onWave once`);
      assert.strictEqual(c.ends, 1, `${name}: onEnd once`);
      show().finish();
      advance(at, at + 5000);
      assert.strictEqual(c.waves, 1, `${name}: onWave still once`);
      assert.strictEqual(c.ends, 1, `${name}: onEnd still once`);
      console.log(`${name} ok`);
    }
    {
      const name = label(n, failed, at, 'off event');
      const {c} = start(n, failed);
      advance(0, at);
      sandbox.Calm = {move: 'off'};
      sandbox.listeners.filter(l => l.type === 'calm').forEach(l => l.f());
      assert.strictEqual(sandbox.pending.size, 0, `${name}: frames stop at once`);
      assert.ok(texts().join('').includes(String(n)), `${name}: true number on the still picture`);
      assert.strictEqual(c.waves, 1, `${name}: onWave once`);
      assert.strictEqual(c.ends, 1, `${name}: onEnd once`);
      show().finish();
      assert.strictEqual(c.ends, 1, `${name}: onEnd stays once`);
      console.log(`${name} ok`);
    }
  }
}
{
  const {r, c} = start(1234, false);
  advance(0, 2000);
  r.unmount();
  show().finish();
  assert.strictEqual(c.ends, 0, 'unmount then finish: no onEnd');
  assert.strictEqual(c.waves, 0, 'unmount then finish: no onWave');
  assert.strictEqual(sandbox.pending.size, 0, 'unmount leaves no frame');
  console.log('unmount then finish ok');
}
{
  const outside = {closest: () => null};
  const {r} = start(1234, false);
  advance(0, 3000);
  main.ops.length = 0;
  show().finish();
  assert.ok(!main.ops.some(o => o[0] === 'translate'), 'calm finish: draws no dive');
  r.unmount();
  const tapped = start(1234, false);
  advance(0, 3000);
  main.ops.length = 0;
  sandbox.listeners.filter(l => l.type === 'click').forEach(l => l.f({isTrusted: true, target: outside}));
  assert.ok(!main.ops.some(o => o[0] === 'translate'), 'calm tap: draws no dive');
  tapped.r.unmount();
  console.log('live calm ok');
}
{
  const {r, c} = start(1234, false, 'off');
  advance(0, 3000);
  show().finish();
  assert.strictEqual(sandbox.pending.size, 0, 'off finish: no frame waits');
  assert.strictEqual(c.ends, 1, 'off finish: onEnd once');
  r.unmount();
  sandbox.reduced = true;
  const still = start(1234, false);
  advance(0, 3000);
  assert.strictEqual(sandbox.pending.size, 0, 'reduced motion: no frame waits');
  show().finish();
  assert.strictEqual(sandbox.pending.size, 0, 'reduced finish: no frame waits');
  still.r.unmount();
  sandbox.reduced = false;
  console.log('off and reduced ok');
}
{
  const {r} = start(1234, false, 'full');
  advance(0, 3000);
  show().finish();
  assert.strictEqual(sandbox.pending.size, 0, 'full finish: stops in the end picture');
  r.unmount();
  console.log('full finish ok');
}
const glyphs = () => {
  let style = null;
  return main.ops.reduce((a, o) => {
    if (o[0] === 'set' && o[1] === 'fillStyle') style = o[2];
    if (o[0] === 'fillText' && /^\d$/.test(o[1])) a.push({d: o[1], style});
    return a;
  }, []);
};
const fireCalm = () => sandbox.listeners.filter(l => l.type === 'calm').forEach(l => l.f());
{
  const {r} = start(1234, false, 'full');
  advance(0, 1000);
  live().dive();
  const nr = r.numberRect();
  const over = o => o[0] === 'fillRect' && o[1] === nr.left && o[2] === nr.top && o[3] === nr.width && o[4] === nr.height;
  let hit = false;
  for (let ms = 1100; ms <= 4000; ms += 100) {
    main.ops.length = 0;
    fire(ms);
    step(ms);
    if (main.ops.some(over)) hit = true;
  }
  assert.ok(!hit, 'ruling 2: nothing drawn over the number box in full');
  r.unmount();
  console.log('ruling 2 ok');
}
{
  const {r} = start(12, true, 'full');
  const seen = [];
  for (let ms = 0; ms <= 10000; ms += 100) {
    main.ops.length = 0;
    fire(ms);
    step(ms);
    seen.push(...glyphs());
  }
  assert.ok(seen.length > 0, 'ruling 1: red draws glyphs');
  assert.ok(seen.every(g => g.style === '#FF3B30'), 'ruling 1: red never draws green');
  advance(10100, 10100);
  main.ops.length = 0;
  fire(10200);
  step(10200);
  assert.strictEqual(glyphs().map(g => g.d).join(''), '12', 'ruling 1: only the failures as the big number');
  r.unmount();
  console.log('ruling 1 ok');
}
{
  const {c} = start(1234, false);
  advance(0, 9000);
  assert.ok(sandbox.pending.size <= 1, 'ruling 3: calm keeps one loop frame');
  assert.strictEqual(sandbox.timers.size, 0, 'ruling 3: calm leaves no timer');
  assert.strictEqual(c.ends, 1, 'ruling 3: calm ends once');
  const asked = sandbox.asked;
  advance(9100, 12000);
  assert.ok(sandbox.asked > asked, 'ruling 4: calm at rest keeps its slow loop');
  sandbox.Calm = {move: 'full'};
  fireCalm();
  assert.strictEqual(sandbox.pending.size, 1, 'ruling 3: calm to full starts the loop');
  sandbox.Calm = {move: 'calm'};
  fireCalm();
  advance(9100, 9100);
  assert.ok(sandbox.pending.size <= 1, 'ruling 3: full to calm no double loop');
  sandbox.Calm = {move: 'full'};
  fireCalm();
  assert.strictEqual(sandbox.pending.size, 1, 'ruling 3: full again, one loop');
  sandbox.Calm = {move: 'off'};
  fireCalm();
  assert.strictEqual(sandbox.pending.size, 0, 'ruling 3: off stops the loop');
  assert.strictEqual(sandbox.timers.size, 0, 'ruling 3: off leaves no timer');
  const offAsked = sandbox.asked;
  advance(9200, 12000);
  assert.strictEqual(sandbox.asked, offAsked, 'ruling 4: off asks no frame');
  console.log('ruling 3 ok');
  console.log('ruling 4 ok');
}
{
  const el = names => ({closest: sel => (sel.split(', ').some(s => names.includes(s)) ? {} : null)});
  const bar = el(['.bar']), field = el(['input']), outside = el([]);
  const tap = (target, type = 'click', isTrusted = true) => sandbox.listeners.filter(l => l.type === type).forEach(l => l.f({isTrusted, target}));
  const knobs = [['letters slider', null], ['off', 'off'], ['calm', 'calm'], ['full', 'full'], ['motion', null], ['features', null], ['next', null]];
  for (const [n, failed] of [[1234, false], [12, true]]) {
    const label = failed ? 'red' : 'green';
    for (const [name, move] of knobs) {
      const {r, c} = start(n, failed);
      advance(0, 3000);
      tap(bar);
      tap(bar, 'touchstart');
      assert.strictEqual(c.ends, 0, `${label} ${name}: a tap in the bar does not end`);
      assert.ok(sandbox.pending.size > 0, `${label} ${name}: still running`);
      if (move) {
        sandbox.Calm = {move};
        fireCalm();
      }
      assert.strictEqual(c.ends, move === 'off' ? 1 : 0, `${label} ${name}: only off ends it`);
      r.unmount();
    }
    {
      const {r, c} = start(n, failed);
      advance(0, 3000);
      sandbox.listeners.filter(l => l.type === 'keydown').forEach(l => l.f({isTrusted: true, target: field}));
      tap(field);
      assert.strictEqual(c.ends, 0, `${label} search field: typing and a tap do not end`);
      r.unmount();
    }
    for (const type of ['click', 'touchstart']) {
      const {r, c} = start(n, failed);
      advance(0, 3000);
      tap(outside, type);
      assert.strictEqual(c.ends, 1, `${label} ${type} outside: ends at once`);
      assert.ok(sandbox.pending.size <= 1, `${label} ${type} outside: at most one loop frame`);
      assert.ok(texts().join('').includes(String(n)), `${label} ${type} outside: true number`);
      r.unmount();
    }
    {
      const {r, c} = start(n, failed);
      advance(0, 3000);
      tap(outside, 'click', false);
      assert.strictEqual(c.ends, 0, `${label} untrusted tap: does not end`);
      r.unmount();
    }
    {
      const {r} = start(n, failed);
      r.unmount();
      assert.strictEqual(sandbox.listeners.filter(l => l.type === 'click' || l.type === 'touchstart').length, 0, `${label} unmount removes the tap`);
    }
  }
  console.log('tap ok');
}
console.log('finish_test ok');

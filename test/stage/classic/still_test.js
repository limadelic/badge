const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const FILES = ['scene.js', 'neon.js', 'pins.js', 'alley.js', 'game.js'];
const any = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()),
  set: () => true,
  apply: () => any()
});
const round = v => Math.round(v * 10) / 10;
function recCtx(pics) {
  const st = { globalAlpha: 1, font: '10px sans' };
  return new Proxy({}, {
    get: (t, k) => {
      if (k in st) return st[k];
      if (k === 'clearRect') return () => pics.push([]);
      if (k === 'drawImage') return (img, x, y, w, h) => pics[pics.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha]);
      if (k === 'fillRect') return (x, y, w, h) => pics[pics.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha, st.fillStyle]);
      if (k === 'measureText') return text => ({ width: 6 * String(text).length });
      return () => any();
    },
    set: (t, k, v) => { st[k] = v; return true; }
  });
}
function sandbox(W, H) {
  let clock = 0;
  let frames = [];
  let timers = [];
  let nextId = 1;
  const s = {
    themePart: (names, part) => part(s, s.document, s.requestAnimationFrame, s.cancelAnimationFrame, s.setTimeout, s.clearTimeout, s.setInterval, s.clearInterval, s.addEventListener, s.removeEventListener, s.matchMedia, s.IntersectionObserver, s.ResizeObserver, s.MutationObserver),
    innerWidth: W,
    innerHeight: H,
    devicePixelRatio: 1,
    scrollY: 0,
    performance: { now: () => clock },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: f => { frames.push(f); return nextId++; },
    cancelAnimationFrame() {},
    setTimeout: (fn, ms) => { timers.push({ at: clock + ms, fn }); return nextId++; },
    clearTimeout() {},
    setInterval: (fn, ms) => {
      const tick = () => { fn(); timers.push({ at: clock + ms, fn: tick }); };
      timers.push({ at: clock + ms, fn: tick });
      return nextId++;
    },
    clearInterval() {},
    addEventListener() {},
    removeEventListener() {},
    console,
    document: { hidden: false, createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => any() }), addEventListener() {}, removeEventListener() {}, querySelector: () => null }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);
  s.errors = [];
  s.advance = ms => {
    for (let i = 0; i < ms / 16; i++) {
      clock += 16;
      const due = frames;
      frames = [];
      due.forEach(f => {
        try { f(clock); } catch (e) { s.errors.push(e); }
      });
      const ready = timers.filter(t => t.at <= clock);
      timers = timers.filter(t => t.at > clock);
      ready.forEach(t => t.fn());
    }
  };
  return s;
}
const bar = () => ({ top: 40, bottom: 80, left: 0, right: 390, width: 390, height: 40 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: 390, width: 390, height: 100 });
const rest = f => JSON.stringify(f);
const spotDraw = d => d.length === 5 && Math.abs(d[2] - 2 * d[3]) < 0.2 && Math.abs(d[0] + d[2] / 2) < 0.2 && Math.abs(d[1] + d[3] / 2) < 0.2;
const noSpots = f => JSON.stringify(f.filter(d => !spotDraw(d) && d[4] !== 0.06));

function rig(W, failures) {
  const s = sandbox(W, 844);
  const listeners = {};
  s.addEventListener = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  s.removeEventListener = (type, fn) => { listeners[type] = (listeners[type] || []).filter(f => f !== fn); };
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  const numbers = [];
  const number = s.Alley.number;
  s.Alley.number = (...a) => { numbers.push(a[0]); return number(...a); };
  const pics = [];
  const canvas = { width: 0, height: 0, style: {}, getContext: () => recCtx(pics) };
  const el = { removeAttribute() {}, setAttribute() {} };
  let ended = 0;
  s.Rain.start(canvas, { number: String(failures || 10), failed: failures > 0, bar, passed: verdict });
  number(String(failures || 10), { red: failures > 0 });
  s.advance(300);
  const mount = () => s.Show.start({ cukes: Array.from({ length: 10 }, (_, i) => ({ passed: i >= failures })), lamps: () => {}, verdict: el, onEnd: () => { ended++; }, onWave: () => {} });
  const mode = move => {
    s.Calm = { move };
    listeners.calm.forEach(f => f());
  };
  return { s, numbers, pics, mount, mode, ended: () => ended };
}

function check(W, failures) {
  const name = `${failures ? 'red' : 'green'} ${W}`;
  const final = String(failures || 10);
  const t = rig(W, failures);
  const { s, numbers, pics } = t;

  const from = pics.length;
  s.Calm = { move: 'off' };
  let api = t.mount();
  s.advance(9000);
  const settled = pics.slice(from).map(rest);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw`);
  assert.ok(settled.length > 0, `${name}: mount draws`);
  assert.ok(settled.every(p => p === settled[0]), `${name}: mount draws no opening frame`);
  assert.deepStrictEqual(numbers, [final], `${name}: true number at mount`);
  assert.strictEqual(t.ended(), 1, `${name}: onEnd once at mount`);

  const end = pics[pics.length - 1];
  t.mode('calm');
  const calmFrom = pics.length;
  s.advance(2000);
  pics.slice(calmFrom).forEach((p, i) => assert.strictEqual(noSpots(p), noSpots(end), `${name}: calm's picture ${i} shows no opening part`));
  t.mode('full');
  const fullFrom = pics.length;
  s.advance(10000);
  assert.strictEqual(pics.length - fullFrom, 0, `${name}: no frame loop after full`);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw after full`);
  assert.deepStrictEqual(numbers, [final], `${name}: number kept after full`);

  t.mode('off');
  s.advance(2000);
  const quiet = pics.length;
  s.advance(2000);
  assert.strictEqual(pics.length - quiet, 0, `${name}: no frame loop after off`);
  assert.deepStrictEqual(numbers, [final], `${name}: number kept after off`);

  t.mode('full');
  s.advance(2000);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw after second full`);

  api.unmount();
  api = t.mount();
  s.advance(2000);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw after remount`);
  assert.deepStrictEqual(numbers, [final, final], `${name}: true number at remount`);
  assert.strictEqual(t.ended(), 2, `${name}: onEnd once at remount`);
  console.log(`${name} ok`);
}

function idle(W, failures, move) {
  const name = `${failures ? 'red' : 'green'} ${W} idle ${move}`;
  const t = rig(W, failures);
  const { s, pics } = t;
  t.mount();
  s.advance(9000);
  const view = move === 'calm' ? noSpots : rest;
  const end = view(pics[pics.length - 1]);
  t.mode(move);
  s.Live.start({ failed: failures > 0 });
  const from = pics.length;
  s.advance(40000);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw`);
  assert.ok(pics.slice(from).map(view).every(p => p === end), `${name}: 40 s hold the end picture`);
  console.log(`${name} ok`);
}

[[390, 0], [1280, 0], [390, 3], [1280, 3]].forEach(([W, failures]) => check(W, failures));
['calm', 'full'].forEach(move => idle(1280, 0, move));
console.log('still_test ok');

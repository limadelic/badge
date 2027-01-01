const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const any = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()),
  set: () => true,
  apply: () => any()
});
const round = v => Math.round(v * 10) / 10;
function recCtx(frames) {
  const st = { globalAlpha: 1, font: '10px sans' };
  return new Proxy({}, {
    get: (t, k) => {
      if (k in st) return st[k];
      if (k === 'clearRect') return () => frames.push([]);
      if (k === 'drawImage') return (img, x, y, w, h) => frames[frames.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha]);
      if (k === 'fillRect') return (x, y, w, h) => frames[frames.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha, st.fillStyle]);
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

const rest = f => JSON.stringify(f.filter(d => d[4] !== 0.06));
const cases = [[0, 3000], [0, 10000], [3, 3000], [3, 10000]];

function run(failures, at) {
  const s = sandbox(390, 844);
  const listeners = {};
  s.addEventListener = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  s.removeEventListener = (type, fn) => { listeners[type] = (listeners[type] || []).filter(f => f !== fn); };
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  const numbers = [];
  const number = s.Alley.number;
  s.Alley.number = (...a) => { numbers.push(a[0]); return number(...a); };
  const frames = [];
  let off = false;
  const asks = [];
  const ask = s.requestAnimationFrame;
  s.requestAnimationFrame = f => { if (off) asks.push(f); return ask(f); };
  const canvas = { width: 0, height: 0, style: {}, getContext: () => recCtx(frames) };
  let ended = 0;
  const el = { removeAttribute() {}, setAttribute() {} };
  s.Rain.start(canvas, { number: String(failures || 10), failed: failures > 0, bar, passed: verdict });
  s.Opening = true; s.Show.start({ cukes: Array.from({ length: Math.max(10, failures) }, (_, i) => ({ passed: i >= failures })), lamps: () => {}, verdict: el, onEnd: () => { ended++; }, onWave: () => {} });
  s.advance(at);
  s.Calm = { move: 'off' };
  const before = frames.length;
  off = true;
  listeners.calm.forEach(f => f());
  s.Show.finish();
  const drawn = frames.length - before;
  s.advance(2000);
  return { s, ended, numbers, asks, drawn, later: frames.length - before - drawn };
}

cases.forEach(([failures, at]) => {
  const name = `${failures ? 'red' : 'green'} off at ${at}`;
  const { s, ended, numbers, asks, drawn, later } = run(failures, at);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw`);
  assert.strictEqual(ended, 1, `${name}: onEnd once, got ${ended}`);
  assert.strictEqual(numbers[numbers.length - 1], String(failures || 10), `${name}: true number`);
  assert.strictEqual(drawn, 1, `${name}: end picture drawn once, got ${drawn}`);
  assert.strictEqual(later, 0, `${name}: no frame after the end picture`);
  assert.ok(asks.length <= 1, `${name}: at most one frame asked after off, got ${asks.length}`);
  console.log(`${name} ok`);
});
console.log('finish_test ok');

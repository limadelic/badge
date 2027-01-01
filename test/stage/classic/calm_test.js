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

const pale = c => c === '#fff' || c === 'white' || (String(c).startsWith('rgb') && String(c).match(/\d+(\.\d+)?/g).slice(0, 3).every(v => Number(v) >= 200));
const washes = (frames, W, H) => frames.flatMap((f, i) => f.filter(d => d.length === 6 && d[2] * d[3] > W * H / 3 && d[4] > 0.15 && pale(d[5])).map(d => [i, d]));

function run(W, H, failures, move) {
  const s = sandbox(W, H);
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  const frames = [];
  const canvas = { width: 0, height: 0, style: {}, getContext: () => recCtx(frames) };
  let ended = 0;
  const el = { removeAttribute() {}, setAttribute() {} };
  s.Rain.start(canvas, { number: String(failures || 10), failed: failures > 0, bar, passed: verdict });
  s.Opening = true; s.Show.start({ cukes: Array.from({ length: Math.max(10, failures) }, (_, i) => ({ passed: i >= failures })), lamps: () => {}, verdict: el, onEnd: () => { ended++; }, onWave: () => {}, move });
  s.advance(8000);
  const from = frames.length;
  s.advance(4000);
  return { s, ended, window8: frames.slice(from), frames };
}
const haze = f => f.filter(d => d[4] === 0.06);
const rest = f => JSON.stringify(f.filter(d => d[4] !== 0.06));

function calmCase(W, failures) {
  const { s, ended, window8 } = run(W, 844, failures, 'calm');
  const first = rest(window8[0]);
  const name = `${W} calm ${failures}`;
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  assert.strictEqual(ended, 1, `${name}: onEnd once, got ${ended}`);
  window8.forEach((f, i) => {
    assert.strictEqual(haze(f).length, 1, `${name}: one haze at frame ${i}`);
    assert.strictEqual(rest(f), first, `${name}: only the haze moves, frame ${i}`);
  });
  const xs = new Set(window8.map(f => haze(f)[0][0]));
  assert.ok(xs.size > 100, `${name}: haze drifts, ${xs.size} places`);
  console.log(`${name} ok, frames ${window8.length}, haze places ${xs.size}`);
}

function offCase(W, failures) {
  const { s, ended, window8 } = run(W, 844, failures, 'off');
  const name = `${W} off ${failures}`;
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  assert.strictEqual(ended, 1, `${name}: onEnd once, got ${ended}`);
  assert.strictEqual(window8.filter(f => haze(f).length).length, 0, `${name}: no haze`);
  assert.ok(window8.length <= 1, `${name}: one picture at most, got ${window8.length}`);
  console.log(`${name} ok`);
}

function fullCase(W, failures) {
  const { s, ended, window8 } = run(W, 844, failures, 'full');
  const name = `${W} full ${failures}`;
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  assert.strictEqual(ended, 1, `${name}: onEnd once, got ${ended}`);
  assert.ok(new Set(window8.map(rest)).size > 1, `${name}: still moves`);
  console.log(`${name} ok`);
}

[0, 3].forEach(n => assert.deepStrictEqual(washes(run(390, 844, n, 'calm').frames, 390, 844), [], `red or green ${n}: no pale wash`));

[390, 1280].forEach(W => {
  calmCase(W, 0);
  offCase(W, 0);
  fullCase(W, 0);
});
console.log('calm_test ok');

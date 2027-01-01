const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
if (N === '2') console.log('*2 files load: each FAIL below is a behaviour fault');
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 20;
const W = 390;
const H = 844;

const any = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()),
  set: () => true,
  apply: () => any()
});

const pixels = font => Number(/([\d.]+)px/.exec(String(font))[1]);

function makeCtx() {
  return new Proxy({ canvas: { width: 0 }, font: '10px sans' }, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 0.6 * pixels(t.font) * String(text).length });
      return () => any();
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
}

const makeCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => makeCtx() });

function sandbox() {
  let clock = 0;
  let frames = [];
  let timers = [];
  let nextId = 1;
  const runTimers = () => {
    timers.filter(t => t.at <= clock).forEach(t => {
      if (!timers.includes(t)) return;
      timers = timers.filter(x => x !== t);
      t.fn();
    });
  };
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
    document: {
      hidden: false,
      createElement: makeCanvas,
      addEventListener() {},
      removeEventListener() {},
      querySelector: () => null
    }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);
  s.now = () => clock;
  s.advance = ms => {
    for (let i = 0; i < ms / 16; i++) {
      clock += 16;
      const due = frames;
      frames = [];
      due.forEach(f => f(clock));
      runTimers();
    }
  };
  return s;
}

const bar = () => ({ top: 40, bottom: 120, left: 0, right: W, width: W, height: 80 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: W, width: W, height: 100 });

const passedEl = () => ({
  hidden: false,
  setAttribute() { this.hidden = true; },
  removeAttribute() { this.hidden = false; }
});

function start(failures, el) {
  const s = sandbox();
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed: failures > 0, bar, passed: verdict });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true;
  s.Show.start({ cukes, lamps: () => {}, verdict: el, onEnd: () => {} });
  return s;
}

function greenPassedAt4500() {
  const el = passedEl();
  const s = start(0, el);
  s.advance(4500);
  assert.ok(!el.hidden, 'passed visible on green at 4.5 s');
}

function redPassedAt0s() {
  const el = passedEl();
  const s = start(16, el);
  s.advance(16);
  assert.ok(!el.hidden, 'passed visible on red at 0 s');
}

const cases = { greenPassedAt4500, redPassedAt0s };
let bad = false;
Object.entries(cases).forEach(([name, run]) => {
  try {
    run();
    console.log(name + ' ok');
  } catch (e) {
    bad = true;
    console.log(name + ' FAIL ' + e.stack);
  }
});
process.exitCode = bad ? 1 : 0;

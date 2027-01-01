const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 20;
const MOUNTS = 10;

const any = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any),
  set: () => true,
  apply: () => any
});

const pixels = font => Number(/([\d.]+)px/.exec(String(font))[1]);

function makeCtx() {
  return new Proxy({ canvas: { width: 0 }, font: '10px sans' }, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 0.6 * pixels(t.font) * String(text).length });
      return () => any;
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
  const reg = {};
  const errors = [];
  const set = e => (reg[e] = reg[e] || new Set());
  const listener = {
    addEventListener: (e, f) => set(e).add(f),
    removeEventListener: (e, f) => set(e).delete(f)
  };
  const addTimer = (fn, ms, every) => {
    const id = nextId++;
    timers.push({ id, at: clock + ms, ms, every, fn });
    return id;
  };
  const drop = id => { timers = timers.filter(t => t.id !== id); };
  const runTimers = () => {
    timers.filter(t => t.at <= clock).forEach(t => {
      if (!timers.includes(t)) return;
      if (t.every) t.at += t.ms;
      else drop(t.id);
      t.fn();
    });
  };
  const s = {
    themePart: (names, part) => part(s, s.document, s.requestAnimationFrame, s.cancelAnimationFrame, s.setTimeout, s.clearTimeout, s.setInterval, s.clearInterval, s.addEventListener, s.removeEventListener, s.matchMedia, s.IntersectionObserver, s.ResizeObserver, s.MutationObserver),
  
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 1,
    scrollY: 0,
    performance: { now: () => clock },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: f => {
      const id = nextId++;
      frames.push({ id, f });
      return id;
    },
    cancelAnimationFrame: id => { frames = frames.filter(x => x.id !== id); },
    setTimeout: (fn, ms) => addTimer(fn, ms, false),
    setInterval: (fn, ms) => addTimer(fn, ms, true),
    clearTimeout: drop,
    clearInterval: drop,
    ...listener,
    console: { error: (...a) => errors.push(a) },
    document: {
      ...listener,
      hidden: false,
      createElement: makeCanvas,
      querySelector: () => null
    }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);
  s.errors = errors;
  s.timers = () => timers.length;
  s.frames = () => frames.length;
  s.open = () => Object.keys(reg).filter(e => reg[e].size > 0);
  s.advance = ms => {
    for (let i = 0; i < ms / 32; i++) {
      clock += 32;
      const due = frames;
      frames = [];
      due.forEach(x => {
        try { x.f(clock); } catch (e) { errors.push(e); }
      });
      runTimers();
    }
  };
  return s;
}

const bar = () => ({ top: 40, bottom: 120, left: 0, right: 390, width: 390, height: 80 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: 390, width: 390, height: 100 });

const SCRIPTS = FILES.map(f => new vm.Script(fs.readFileSync(DIR + f, 'utf8'), { filename: f }));

function load(s) {
  SCRIPTS.forEach(x => x.runInContext(s));
}

function mountRain(s) {
  return s.Rain.start(makeCanvas(), { number: String(TESTS), failed: false, bar, passed: verdict });
}

function mountShow(s, failures) {
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true;
  return s.Show.start({
    cukes,
    lamps: () => {},
    verdict: { setAttribute() {}, removeAttribute() {} },
    onEnd: () => {}
  });
}

function assertClean(s, label) {
  assert.strictEqual(s.timers(), 0, `${label}: timers`);
  assert.strictEqual(s.frames(), 0, `${label}: frames`);
  assert.deepStrictEqual(s.open(), [], `${label}: listeners`);
}

function rainOnly() {
  const s = sandbox();
  load(s);
  const rain = mountRain(s);
  s.advance(500);
  rain.unmount();
  assertClean(s, 'rain');
  s.advance(3000);
  assertClean(s, 'rain later');
}

function showOnly(failures) {
  const s = sandbox();
  load(s);
  const rain = mountRain(s);
  const show = mountShow(s, failures);
  s.Live.start({ failed: false });
  s.advance(12000);
  s.Live.dive();
  show.unmount();
  rain.unmount();
  assertClean(s, 'show');
  s.advance(9000);
  assertClean(s, 'show later');
  assert.strictEqual(s.errors.length, 0, 'no error');
}

function tenMounts() {
  const s = sandbox();
  load(s);
  for (let i = 0; i < MOUNTS; i++) {
    const rain = mountRain(s);
    const show = mountShow(s, i % 2 ? 0 : 16);
    assert.strictEqual(s.frames(), 2, `mount ${i}: rain and show frames pending`);
    s.Live.start({ failed: false });
    s.advance(12000);
    show.unmount();
    rain.unmount();
    assertClean(s, `mount ${i}`);
  }
  assert.strictEqual(s.errors.length, 0, 'no error');
}

const cases = {
  rainOnly,
  showGreen: () => showOnly(0),
  showRed: () => showOnly(16),
  tenMounts
};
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

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const FILES = ['scene.js', 'neon.js', 'pins.js', 'alley.js', 'game.js'];
const ALLEY = ['ball', 'tip', 'rise', 'settle', 'hold'];
const TESTS = 20;
const CANVAS = { tagName: 'CANVAS', closest: () => null };
const BAND = { tagName: 'DIV', closest: sel => (sel === '.band' ? {} : null) };
const CARD = { tagName: 'DIV', closest: sel => (sel.includes('article') ? {} : null) };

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

function sandbox(W, H) {
  let clock = 0;
  let frames = [];
  let timers = [];
  let nextId = 1;
  const listeners = {};
  const docListeners = {};
  const adds = [];
  const removes = [];
  const on = map => (e, f, o) => {
    adds.push({ e, f, o });
    (map[e] = map[e] || []).push(f);
  };
  const off = map => (e, f) => {
    removes.push({ e, f });
    map[e] = (map[e] || []).filter(x => x !== f);
  };
  const schedule = (fn, ms, every) => {
    const id = nextId++;
    const tick = () => {
      if (every) timers.push({ id, at: clock + ms, fn: tick });
      fn();
    };
    timers.push({ id, at: clock + ms, fn: tick });
    return id;
  };
  const cancel = id => { timers = timers.filter(t => t.id !== id); };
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
    setTimeout: (fn, ms) => schedule(fn, ms, false),
    clearTimeout: cancel,
    setInterval: (fn, ms) => schedule(fn, ms, true),
    clearInterval: cancel,
    addEventListener: on(listeners),
    removeEventListener: off(listeners),
    console,
    document: {
      hidden: false,
      createElement: makeCanvas,
      addEventListener: on(docListeners),
      removeEventListener: off(docListeners),
      querySelector: () => null
    }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);
  s.now = () => clock;
  s.errors = [];
  s.adds = adds;
  s.removes = removes;
  s.live = e => (listeners[e] || []).length + (docListeners[e] || []).length;
  s.emit = (e, ev) => (listeners[e] || []).slice().forEach(f => f(ev));
  s.clickAt = (target, x = 0, y = 0) => (docListeners.click || []).slice().forEach(f => f({ target, clientX: x, clientY: y }));
  s.advance = (ms, step = 16) => {
    for (let i = 0; i < ms / step; i++) {
      clock += step;
      if (!s.document.hidden) {
        const due = frames;
        frames = [];
        due.forEach(f => {
          try { f(clock); } catch (e) { s.errors.push(e); }
        });
      }
      runTimers();
    }
  };
  return s;
}

const bar = () => ({ top: 40, bottom: 120, left: 0, right: 390, width: 390, height: 80 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: 390, width: 390, height: 100 });

function spy(s, obj, name, log) {
  const f = obj[name];
  obj[name] = (...a) => {
    log.push({ t: s.now(), name, args: a });
    return f(...a);
  };
}

function start(W, H, failures) {
  const s = sandbox(W, H);
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  const log = [];
  const made = [];
  const make = s.Pins.make;
  s.Pins = {
    make: w => {
      const p = make(w);
      spy(s, p, 'burst', log);
      made.push(p);
      return p;
    }
  };
  ALLEY.forEach(name => spy(s, s.Alley, name, log));
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed: failures > 0, bar, passed: verdict });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true;
  const handle = s.Show.start({
    cukes,
    lamps: () => {},
    verdict: { setAttribute() {}, removeAttribute() {} },
    onEnd: () => {}
  });
  s.Live.start({ failed: failures > 0 });
  return { s, log, handle, pins: made[0] };
}

const tapBalls = (r, from = 0) => r.log.filter(e => e.name === 'ball' && e.t >= from && e.args[0] && e.args[0].tap && e.args[0].depth < 0.01);

function tapGreen(W, H, target) {
  const r = start(W, H, 0);
  r.s.advance(9000, 100);
  const parts = r.pins.count();
  r.s.clickAt(target);
  r.s.advance(100);
  assert.strictEqual(tapBalls(r).length, 1, 'one ball on a tap on free ground');
  assert.strictEqual(r.pins.count(), parts, 'no part on a tap on free ground');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

const FRAME = { tagName: 'MAIN', closest: () => null };

function tapFrame(W, H) {
  const r = start(W, H, 0);
  r.s.advance(9000, 100);
  r.s.clickAt(FRAME);
  r.s.advance(100);
  assert.strictEqual(tapBalls(r).length, 0, 'no ball on a tap on the free frame');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

function tapCard(W, H, failures) {
  const r = start(W, H, failures);
  r.s.advance(9000, 100);
  const parts = r.pins.count();
  r.s.clickAt(CARD);
  r.s.advance(100);
  assert.strictEqual(tapBalls(r).length, 0, 'no ball on a tap on a card');
  assert.strictEqual(r.pins.count(), parts, 'no part on a tap on a card');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

function tapRed() {
  const r = start(390, 844, 16);
  r.s.advance(9000, 100);
  r.s.clickAt(CANVAS);
  r.s.advance(100);
  assert.strictEqual(tapBalls(r).length, 0, 'no ball on red');
}

function tapOff() {
  const r = start(390, 844, 0);
  r.s.advance(9000, 100);
  r.s.Calm = { move: 'off' };
  r.s.clickAt(CANVAS);
  r.s.advance(100);
  assert.strictEqual(tapBalls(r).length, 0, 'no ball when calm is off');
}

function fromPoint() {
  const r = start(390, 844, 0);
  r.s.advance(9000, 100);
  r.s.clickAt(CANVAS, 60, 234);
  r.s.advance(5300);
  r.s.clickAt(BAND, 300, 600);
  r.s.advance(100);
  const lanes = tapBalls(r).map(e => e.args[0].lane);
  assert.deepStrictEqual(lanes, [0.5, 0.5], 'both balls start at lane 0.5, not at the finger');
}

function passive() {
  const r = start(390, 844, 0);
  r.s.advance(9000, 100);
  r.s.adds
    .filter(a => /touch|pointer|wheel|scroll/.test(a.e))
    .forEach(a => assert.strictEqual(a.o && a.o.passive, true, `${a.e} listener is passive`));
}

function tenTaps(W, H) {
  const r = start(W, H, 0);
  r.s.advance(9000, 100);
  for (let i = 0; i < 10; i++) {
    r.s.clickAt(CANVAS);
    r.s.advance(200);
  }
  assert.strictEqual(tapBalls(r).length, 1, 'ten taps in 2 s give one ball');
  r.s.advance(5200);
  const from = r.s.now();
  r.s.clickAt(CANVAS);
  r.s.advance(100);
  assert.strictEqual(tapBalls(r, from).length, 1, 'a tap 2 s after the end gives one ball');
}

function unmount() {
  const r = start(390, 844, 0);
  r.s.advance(9000, 100);
  r.handle.unmount();
  ['click', 'keydown', 'wheel', 'touchstart', 'calm'].forEach(e => assert.strictEqual(r.s.live(e), 0, `${e} listener left`));
  const from = r.s.now();
  const before = r.pins.count();
  r.s.clickAt(CANVAS);
  r.s.advance(5000);
  assert.strictEqual(tapBalls(r, from).length, 0, 'no ball after unmount');
  assert.strictEqual(r.pins.count(), before, 'no spark after unmount');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

function unmountRolling() {
  const r = start(390, 844, 0);
  r.s.advance(9000, 100);
  r.s.clickAt(CANVAS);
  r.s.advance(500);
  const from = r.s.now();
  r.handle.unmount();
  r.s.advance(5000);
  const after = r.log.filter(e => e.t >= from && ['tip', 'rise', 'settle'].includes(e.name));
  assert.strictEqual(after.length, 0, 'the rolling ball stops at unmount');
  assert.strictEqual(tapBalls(r, from + 1).length, 0, 'no ball steps after unmount');
  assert.strictEqual(r.s.live('click'), 0, 'click listener left');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

function lookTap(failures) {
  const r = start(390, 844, failures);
  r.s.advance(5000, 100);
  r.s.clickAt(CANVAS);
  r.s.advance(100);
  assert.strictEqual(tapBalls(r).length, failures ? 0 : 1, 'tap during the look');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

const cases = {
  tapGreenNarrow: () => tapGreen(390, 844, CANVAS),
  tapGreenNarrowBand: () => tapGreen(390, 844, BAND),
  tapGreenWide: () => tapGreen(1280, 800, CANVAS),
  tapCardNarrowGreen: () => tapCard(390, 844, 0),
  tapFrameNarrow: () => tapFrame(390, 844),
  tapFrameWide: () => tapFrame(1280, 800),
  tapCardNarrowRed: () => tapCard(390, 844, 16),
  tapCardWideGreen: () => tapCard(1280, 800, 0),
  tapCardWideRed: () => tapCard(1280, 800, 16),
  tapRed: tapRed,
  tapOff: tapOff,
  fromPoint,
  passive,
  capNarrow: () => tenTaps(390, 844),
  capWide: () => tenTaps(1280, 800),
  unmount,
  unmountRolling,
  green: () => lookTap(0),
  red: () => lookTap(16)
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

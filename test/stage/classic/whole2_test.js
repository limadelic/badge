const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 200;
const RED = process.env.SIDE === 'red';
const FAILS = [40, 90, 150];

const sink = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : sink),
  set: () => true,
  apply: () => sink
});

const size = font => {
  const m = /([\d.]+)px/.exec(String(font));
  return m ? +m[1] : 10;
};

function makeCtx() {
  const base = { canvas: { width: 0 } };
  return new Proxy(base, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 0.6 * size(t.font) * String(text).length });
      if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      return sink;
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
}

const makeCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => makeCtx() });

const on = (map, e, f) => { (map[e] = map[e] || []).push(f); };
const off = (map, e, f) => { map[e] = (map[e] || []).filter(g => g !== f); };

function sandbox(W, H) {
  let clock = 0;
  let frames = [];
  let timers = [];
  let nextId = 1;
  const listeners = {};
  const docListeners = {};
  const errors = [];

  const addTimer = (fn, ms, every) => {
    const id = nextId++;
    timers.push({ id, at: clock + ms, ms, every, fn });
    return id;
  };
  const runTimers = () => {
    timers.filter(t => t.at <= clock).forEach(t => {
      if (!timers.includes(t)) return;
      if (t.every) t.at += t.ms;
      else timers = timers.filter(x => x !== t);
      t.fn();
    });
  };

  const s = {
    themePart: (names, part) => part(s, s.document, s.requestAnimationFrame, s.cancelAnimationFrame, s.setTimeout, s.clearTimeout, s.setInterval, s.clearInterval, s.addEventListener, s.removeEventListener, s.matchMedia, s.IntersectionObserver, s.ResizeObserver, s.MutationObserver),
  
    innerWidth: W,
    innerHeight: H,
    devicePixelRatio: 2,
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
    clearTimeout: id => { timers = timers.filter(t => t.id !== id); },
    clearInterval: id => { timers = timers.filter(t => t.id !== id); },
    addEventListener: (e, f) => on(listeners, e, f),
    removeEventListener: (e, f) => off(listeners, e, f),
    console: { error: (...a) => errors.push(a) },
    document: {
      hidden: false,
      createElement: makeCanvas,
      addEventListener: (e, f) => on(docListeners, e, f),
      removeEventListener: (e, f) => off(docListeners, e, f),
      querySelector: () => null
    }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);

  s.errors = errors;
  s.count = e => (listeners[e] || []).length + (docListeners[e] || []).length;
  s.emit = e => (listeners[e] || []).slice().forEach(f => f({}));
  s.fire = e => (docListeners[e] || []).slice().forEach(f => f({}));
  s.now = () => clock;
  s.advance = ms => {
    for (let i = 0; i < ms / 32; i++) {
      clock += 32;
      if (!s.document.hidden) {
        const due = frames;
        frames = [];
        due.forEach(x => {
          try { x.f(clock); } catch (e) { s.errors.push(e); }
        });
      }
      runTimers();
    }
  };
  return s;
}

const cukesOf = failed => Array.from({ length: TESTS }, (_, i) => ({
  name: `t${i}`, seconds: 1, passed: !(failed && FAILS.includes(i))
}));

const band = (W, H) => () => ({ top: H * 0.25, bottom: H * 0.75, height: H * 0.5, left: 0, right: W, width: W });

const SCRIPTS = FILES.map(f => new vm.Script(fs.readFileSync(DIR + f, 'utf8'), { filename: f }));

function load(s) {
  SCRIPTS.forEach(x => x.runInContext(s));
}

function wrapPaint(s, throwAt) {
  const counter = { paints: 0 };
  const make = s.Scene3.make;
  s.Scene3 = {
    make: (w, h) => {
      const scene = make(w, h);
      const paint = scene.paint;
      scene.paint = (ctx, st) => {
        counter.paints++;
        if (counter.paints === throwAt) throw new Error('boom');
        return paint(ctx, st);
      };
      return scene;
    }
  };
  return counter;
}

function show(s, failed, lamps, ends, verdictState) {
  const verdict = { setAttribute() {}, removeAttribute() { verdictState.shown = true; } };
  s.Opening = true;
  return s.Show.start({
    cukes: cukesOf(failed),
    lamps: i => lamps.push(i),
    verdict,
    onEnd: () => ends.push(s.now()),
    onWave: () => {}
  });
}

function checkEnd(s, lamps, ends, verdictState, failed) {
  assert.strictEqual(ends.length, 1, 'onEnd once');
  assert.ok(ends[0] <= (failed ? 7600 : 8100), `end at ${ends[0]}`);
  assert.strictEqual(lamps.length, TESTS, 'every lamp');
  assert.strictEqual(new Set(lamps).size, TESTS, 'each lamp once');
  assert.ok(verdictState.shown, 'verdict shown');
}

function plain(W, H, failed) {
  const s = sandbox(W, H);
  load(s);
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed, band: band(W, H) });
  const lamps = [], ends = [], v = { shown: false };
  show(s, failed, lamps, ends, v);
  s.advance(9000);
  checkEnd(s, lamps, ends, v, failed);
  s.Live.start({ failed });
  s.scrollY = 400;
  s.emit('scroll');
  s.advance(12000);
  assert.strictEqual(ends.length, 1, 'onEnd still once');
  assert.strictEqual(s.errors.length, 0, 'no error');
}

function hiddenStart(W, H, failed) {
  const s = sandbox(W, H);
  load(s);
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed, band: band(W, H) });
  const lamps = [], ends = [], v = { shown: false };
  s.document.hidden = true;
  show(s, failed, lamps, ends, v);
  s.advance(9000);
  checkEnd(s, lamps, ends, v, failed);
  s.document.hidden = false;
  s.fire('visibilitychange');
  s.advance(2000);
  assert.strictEqual(ends.length, 1, 'onEnd still once after return');
  assert.strictEqual(s.errors.length, 0, 'no error');
}

function hiddenMid(W, H, failed) {
  const s = sandbox(W, H);
  load(s);
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed, band: band(W, H) });
  const lamps = [], ends = [], v = { shown: false };
  show(s, failed, lamps, ends, v);
  s.advance(3000);
  s.document.hidden = true;
  s.advance(4000);
  s.document.hidden = false;
  s.fire('visibilitychange');
  s.advance(2000);
  checkEnd(s, lamps, ends, v, failed);
  assert.strictEqual(s.errors.length, 0, 'no error');
}

function throwInFrame(W, H, failed) {
  const s = sandbox(W, H);
  load(s);
  const counter = wrapPaint(s, 3);
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed, band: band(W, H) });
  const lamps = [], ends = [], v = { shown: false };
  show(s, failed, lamps, ends, v);
  s.advance(9000);
  checkEnd(s, lamps, ends, v, failed);
  assert.strictEqual(s.errors.length, 1, 'error logged once');
  assert.ok(counter.paints > 100, `loop lives: ${counter.paints} paints`);
}

function unmountInCount(W, H, failed) {
  const s = sandbox(W, H);
  load(s);
  const rain = s.Rain.start(makeCanvas(), { number: String(TESTS), failed, band: band(W, H) });
  const lamps = [], ends = [], v = { shown: false };
  const handle = show(s, failed, lamps, ends, v);
  s.advance(2000);
  const before = lamps.length;
  handle.unmount();
  rain.unmount();
  s.advance(9000);
  assert.strictEqual(ends.length, 0, 'no end after unmount');
  assert.strictEqual(lamps.length, before, 'no lamp after unmount');
  assert.strictEqual(v.shown, false, 'no verdict after unmount');
  assert.strictEqual(s.count('resize') + s.count('scroll') + s.count('visibilitychange'), 0, 'listeners gone');
  assert.strictEqual(s.errors.length, 0, 'no error');
}

function tenMounts(W, H) {
  const s = sandbox(W, H);
  load(s);
  for (let i = 0; i < 10; i++) s.Rain.start(makeCanvas(), { number: String(TESTS), failed: false, band: band(W, H) }).unmount();
  assert.strictEqual(s.count('resize') + s.count('scroll') + s.count('visibilitychange'), 0, 'ten mounts leave nothing');
  s.advance(500);
  assert.strictEqual(s.errors.length, 0, 'no error');
}

function numberRun(W, H, failed, mode) {
  const s = sandbox(W, H);
  load(s);
  const drawn = [];
  const verdictLog = [];
  const number = s.Alley.number;
  s.Alley.number = (text, o) => {
    drawn.push(text);
    if (mode === 'throw' && text === '0') throw new Error('boom');
    return number(text, o);
  };
  const verdict = {
    setAttribute: k => verdictLog.push('set ' + k),
    removeAttribute: k => verdictLog.push('remove ' + k)
  };
  s.document.hidden = mode === 'noFrame';
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed, band: band(W, H) });
  const ends = [];
  s.Opening = true;
  s.Show.start({ cukes: cukesOf(failed), lamps: () => {}, verdict, onEnd: () => ends.push(s.now()), onWave: () => {} });
  const expected = failed ? String(FAILS.length) : String(TESTS);
  s.advance(mode === 'firstFrame' ? 16 : 9000);
  if (mode === 'firstFrame') {
    assert.deepStrictEqual(drawn, ['0']);
    assert.deepStrictEqual(verdictLog, failed ? [] : ['set hidden-run']);
    return;
  }
  assert.strictEqual(ends.length, 1, 'onEnd once');
  assert.strictEqual(drawn[drawn.length - 1], expected, 'true number at end');
  if (mode === 'noFrame') {
    assert.ok(!drawn.includes('0'), 'no zero without a frame');
    assert.deepStrictEqual(verdictLog, ['remove hidden-run']);
  }
  if (mode === 'end') assert.strictEqual(drawn.filter(t => t === '0').length, 1, 'zero once at start');
}

const cases = {
  plain, hiddenStart, hiddenMid, throwInFrame, unmountInCount,
  noFrame: (W, H, f) => numberRun(W, H, f, 'noFrame'),
  firstFrame: (W, H, f) => numberRun(W, H, f, 'firstFrame'),
  end: (W, H, f) => numberRun(W, H, f, 'end'),
  throwFirst: (W, H, f) => numberRun(W, H, f, 'throw')
};
let bad = false;
[[390, 844], [1920, 1080]].forEach(([W, H]) => {
  [RED].forEach(failed => {
    Object.entries(cases).forEach(([name, run]) => {
      const label = `${W}x${H} ${failed ? 'red' : 'green'} ${name}`;
      try {
        run(W, H, failed);
        console.log(label + ' ok');
      } catch (e) {
        bad = true;
        console.log(label + ' FAIL ' + e.stack);
      }
    });
  });
  if (!RED) try {
    tenMounts(W, H);
    console.log(`${W}x${H} tenMounts ok`);
  } catch (e) {
    bad = true;
    console.log(`${W}x${H} tenMounts FAIL ` + e.stack);
  }
});
process.exitCode = bad ? 1 : 0;

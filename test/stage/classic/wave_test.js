const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 20;
const W = 390;
const H = 844;
const EPS = 20;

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
  const listeners = {};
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
    addEventListener: (e, f) => { (listeners[e] = listeners[e] || []).push(f); },
    removeEventListener: (e, f) => { listeners[e] = (listeners[e] || []).filter(x => x !== f); },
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
  s.errors = [];
  s.emit = (e, ev) => (listeners[e] || []).slice().forEach(f => f(ev));
  s.advance = ms => {
    for (let i = 0; i < ms / 16; i++) {
      clock += 16;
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

const bar = () => ({ top: 40, bottom: 120, left: 0, right: W, width: W, height: 80 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: W, width: W, height: 100 });

const WAVES = {
  record: s => y => s.waves.push({ t: s.now(), y }),
  throws: () => () => { throw new Error('boom'); },
  none: () => undefined
};

function start(failures, mode = 'record') {
  const s = sandbox();
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed: false, bar, passed: verdict });
  s.waves = [];
  const ends = [];
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true;
  s.Show.start({
    cukes,
    lamps: () => {},
    verdict: { setAttribute() {}, removeAttribute() {} },
    onEnd: () => ends.push(s.now()),
    onWave: WAVES[mode](s)
  });
  return { s, ends, waves: s.waves };
}

const near = (t, want, tol = EPS) => assert.ok(Math.abs(t - want) <= tol, `at ${t}, want ${want}`);
const rising = waves => waves.every((w, i) => i === 0 || w.y >= waves[i - 1].y);

function green() {
  const r = start(0);
  r.s.advance(9000);
  assert.strictEqual(r.s.errors.length, 0, 'no frame errors');
  assert.strictEqual(r.ends.length, 1, 'opening ends once');
  assert.ok(r.waves.length > 0, 'wave runs');
  near(r.waves[0].t, 4600);
  assert.ok(r.waves.every(w => w.t >= 4600 && w.t < 5300 + 16), 'one wave of 700 ms');
  assert.ok(rising(r.waves), 'one wave, rising from 0');
  assert.ok(r.waves.every(w => w.y >= 0 && w.y <= H), 'y within the page');
  assert.ok(r.waves[r.waves.length - 1].y >= 0.98 * H, 'wave ends at the page bottom');
}

function red() {
  const r = start(16);
  r.s.advance(9000);
  assert.strictEqual(r.s.errors.length, 0, 'no frame errors');
  assert.ok(r.waves.length > 0, 'wave runs');
  near(r.waves[0].t, 3800);
  assert.ok(r.waves.every(w => w.t >= 3800 && w.t < 4500 + 16), 'one wave of 700 ms');
  assert.ok(rising(r.waves), 'one wave, rising from 0');
}

function skip() {
  const r = start(0);
  r.s.advance(4800);
  const before = r.waves.length;
  assert.ok(before > 0, 'wave started before the skip');
  r.s.emit('click', { isTrusted: true, timeStamp: r.s.now(), target: {} });
  r.s.advance(3000);
  assert.strictEqual(r.waves.length, before, 'no wave after a skip');
  assert.strictEqual(r.ends.length, 1, 'skip ends the opening');
}

function throwing() {
  [0, 16].forEach(f => {
    const r = start(f, 'throws');
    r.s.advance(9000);
    assert.strictEqual(r.s.errors.length, 0, 'no frame errors');
    assert.strictEqual(r.ends.length, 1, `opening ends once with ${f} failures`);
    near(r.ends[0], f ? 7000 : 7500);
  });
}

function missing() {
  [0, 16].forEach(f => {
    const r = start(f, 'none');
    r.s.advance(9000);
    assert.strictEqual(r.s.errors.length, 0, 'no frame errors');
    assert.strictEqual(r.ends.length, 1, `opening ends once with ${f} failures`);
  });
}

const cases = { green, red, skip, throwing, missing };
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

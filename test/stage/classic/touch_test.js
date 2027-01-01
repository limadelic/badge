const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 20;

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
  const adds = [];
  const removes = [];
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
    addEventListener: (e, f, o) => {
      adds.push({ e, f, o });
      (listeners[e] = listeners[e] || []).push(f);
    },
    removeEventListener: (e, f) => {
      removes.push({ e, f });
      listeners[e] = (listeners[e] || []).filter(x => x !== f);
    },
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
  s.adds = adds;
  s.removes = removes;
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

const bar = () => ({ top: 40, bottom: 120, left: 0, right: 390, width: 390, height: 80 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: 390, width: 390, height: 100 });

function spy(s, obj, name, log) {
  const f = obj[name];
  obj[name] = (...a) => {
    log.push({ t: s.now(), name, args: a });
    return f(...a);
  };
}

function start(W, H, failures, trace, verdictBox) {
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
  s.Rain.start(trace ? recCanvas(s, trace) : makeCanvas(), { number: String(TESTS), failed: failures > 0, bar, passed: verdictBox ? () => verdictBox : verdict });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true;
  const handle = s.Show.start({
    cukes,
    lamps: () => {},
    verdict: { setAttribute() {}, removeAttribute() {} },
    onEnd: () => {}
  });
  return { s, log, handle, pins: made[0] };
}

const press = (s, x, y) => s.emit('pointerdown', { clientX: x, clientY: y, preventDefault() {} });

const noSpark = (W, H, failures, at, verdictBox) => {
  const r = start(W, H, failures, undefined, verdictBox);
  r.s.advance(9000);
  const before = r.pins.count();
  press(r.s, at.x, at.y);
  assert.strictEqual(r.pins.count() - before, 0, 'no spark, the opening rules stay');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
};

const VERDICT_390 = { top: 238, bottom: 290, left: 15, right: 250, width: 235, height: 52 };

const GROUND = { x: 60, y: 234 };
const CARD_390 = { x: 120, y: 265 };
const CARD_1280 = { x: 120, y: 650 };

const cases = {
  tapGroundNarrowGreen: () => noSpark(390, 844, 0, GROUND),
  tapGroundNarrowRed: () => noSpark(390, 844, 16, GROUND),
  tapGroundWideGreen: () => noSpark(1280, 800, 0, GROUND),
  tapGroundWideRed: () => noSpark(1280, 800, 16, GROUND),
  tapCardNarrowGreen: () => noSpark(390, 844, 0, CARD_390, VERDICT_390),
  tapCardNarrowRed: () => noSpark(390, 844, 16, CARD_390, VERDICT_390),
  tapCardWideGreen: () => noSpark(1280, 800, 0, CARD_1280, verdict()),
  tapCardWideRed: () => noSpark(1280, 800, 16, CARD_1280, verdict())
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

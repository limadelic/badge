const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const SCRIPTS = FILES.map(f => new vm.Script(fs.readFileSync(DIR + f, 'utf8'), { filename: f }));
const TESTS = 40;
const W = 390;
const H = 844;
const FAILS = [1, 3, 40];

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
    for (let i = 0; i < ms / 32; i++) {
      clock += 32;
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

const quietVerdict = () => ({ setAttribute() {}, removeAttribute() {} });

function start(failures, move) {
  const s = sandbox();
  SCRIPTS.forEach(x => x.runInContext(s));
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed: failures > 0, bar, passed: verdict });
  const log = [];
  Object.keys(s.Alley).forEach(k => {
    const f = s.Alley[k];
    s.Alley[k] = (...a) => {
      log.push({ t: s.now(), name: k, args: a });
      return f(...a);
    };
  });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true;
  s.Show.start({
    cukes,
    lamps: () => {},
    verdict: quietVerdict(),
    onEnd: () => {},
    move
  });
  const calls = (name, from = 0, to = Infinity) => log.filter(e => e.name === name && e.t >= from && e.t < to);
  return { s, calls };
}

const lastOf = list => list[list.length - 1].args[0];

function throwOnce(s) {
  const throwAll = s.Alley.throwAll;
  let thrown = false;
  s.Alley.throwAll = (...a) => {
    if (!thrown && s.now() >= 2000) {
      thrown = true;
      throw new Error('boom');
    }
    return throwAll(...a);
  };
}

const endings = {
  opening: () => {},
  skip: s => {
    s.advance(3000);
    s.emit('click', { isTrusted: true, timeStamp: s.now(), target: {} });
  },
  hidden: s => { s.document.hidden = true; },
  guard: s => {
    s.advance(1000);
    s.document.hidden = true;
  },
  error: throwOnce
};

function lastNumber() {
  FAILS.forEach(f => Object.entries(endings).forEach(([name, script], i) => {
    const r = start(f, i % 2 ? 'full' : 'calm');
    script(r.s);
    r.s.advance(9000);
    assert.strictEqual(lastOf(r.calls('number')), String(f), `${name} with ${f} failures`);
  }));
}

function afterOpening() {
  const r = start(16, 'full');
  r.s.advance(30000);
  assert.strictEqual(r.s.errors.length, 0, 'no frame errors');
  const names = ['giant', 'alarm', 'waterfall', 'breakTube', 'throwAll', 'hit', 'shock'];
  const events = names.flatMap(n => r.calls(n, 7000, 30000)).map(e => e.t).sort((a, b) => a - b);
  let last = 7000;
  events.forEach(t => {
    assert.ok(t - last <= 3000, `gap ${t - last} ms before ${t}`);
    last = t;
  });
  assert.ok(30000 - last <= 3000, `gap ${30000 - last} ms at the end`);
}

const cases = { afterOpening, lastNumber };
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

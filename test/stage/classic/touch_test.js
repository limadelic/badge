const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 20;
const PARTS = 8;
const NARROW = { width: 390, height: 844, cap: 160 };
const WIDE = { width: 1280, height: 800, cap: 400 };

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
  spy(s, s.Alley, 'touch', log);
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

function fromPoint() {
  const r = start(390, 844, 0);
  const before = r.pins.count();
  press(r.s, 120, 300);
  const touches = r.log.filter(e => e.name === 'touch');
  assert.strictEqual(touches.length, 1, 'one touch call');
  assert.strictEqual(touches[0].args[0], 120, 'touch x');
  assert.strictEqual(touches[0].args[1], 300, 'touch y');
  const bursts = r.log.filter(e => e.name === 'burst');
  assert.strictEqual(bursts.length, 1, 'one burst');
  assert.strictEqual(bursts[0].args[0].x, 120, 'parts start x');
  assert.strictEqual(bursts[0].args[0].y, 300, 'parts start y');
  assert.strictEqual(r.pins.count() - before, PARTS, 'parts added');
}

function passive() {
  const r = start(390, 844, 0);
  const add = r.s.adds.find(a => a.e === 'pointerdown');
  assert.strictEqual(add.o.passive, true, 'listener is passive');
  const calls = [];
  r.s.emit('pointerdown', { clientX: 10, clientY: 20, preventDefault: () => calls.push('preventDefault') });
  assert.strictEqual(calls.length, 0, 'no preventDefault');
}

function capAt({ width, height, cap }) {
  const r = start(width, height, 0);
  for (let i = 0; i < 50; i++) {
    press(r.s, (i * 37) % width, (i * 53) % height);
    assert.ok(r.pins.count() <= cap, `count ${r.pins.count()} over ${cap}`);
  }
  assert.strictEqual(r.pins.count(), cap, 'cap reached');
}

function unmount() {
  const r = start(390, 844, 0);
  const add = r.s.adds.find(a => a.e === 'pointerdown');
  r.handle.unmount();
  assert.ok(r.s.removes.some(x => x.e === 'pointerdown' && x.f === add.f), 'listener removed');
  const before = r.pins.count();
  press(r.s, 120, 300);
  assert.strictEqual(r.pins.count(), before, 'no parts after unmount');
}

function lookTouch(failures) {
  const r = start(390, 844, failures);
  r.s.advance(5000);
  const t = r.s.now();
  press(r.s, 200, 400);
  const bursts = r.log.filter(e => e.name === 'burst' && e.t === t);
  assert.strictEqual(bursts.length, 1, 'touch parts during the look');
  assert.strictEqual(bursts[0].args[0].x, 200, 'parts start x');
  assert.strictEqual(bursts[0].args[0].y, 400, 'parts start y');
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

function recCanvas(s, trace) {
  const ctx = makeCtx();
  let at = { x: 0, y: 0 };
  const rec = new Proxy(ctx, {
    get: (t, k) => {
      if (k === 'translate') return (x, y) => { at = { x, y }; trace.push({ t: s.now(), x, y }); };
      if (k === 'scale') return sx => trace.push({ t: s.now(), x: at.x, y: at.y, s: sx });
      return t[k];
    }
  });
  return { width: 0, height: 0, style: {}, getContext: () => rec };
}

const GROUND_PAD = 12;
const inside = (box, p) => p.x >= box.left - GROUND_PAD && p.x <= box.right + GROUND_PAD && p.y >= box.top - GROUND_PAD && p.y <= box.bottom + GROUND_PAD;

function tapAt9s(W, H, failures, verdictBox) {
  const trace = [];
  const r = start(W, H, failures, trace, verdictBox);
  r.s.advance(9000);
  const t0 = r.s.now();
  press(r.s, 60, 234);
  r.s.advance(232);
  const t200 = Math.min(...trace.filter(p => p.t >= t0 + 200).map(p => p.t));
  const seen = trace.filter(p => p.t === t200 && p.s !== undefined && Math.hypot(p.x - 60, p.y - 234) <= 200);
  const visible = seen.filter(p => p.s >= 0.2 && !inside(bar(), p) && !inside(verdictBox || verdict(), p));
  assert.ok(visible.length >= 4, `${visible.length} visible parts at 200 ms`);
  assert.strictEqual(r.s.errors.length, 0, 'no error');
}

const VERDICT_390 = { top: 238, bottom: 290, left: 15, right: 250, width: 235, height: 52 };

const cases = {
  tapNarrowGreen: () => tapAt9s(390, 844, 0, VERDICT_390),
  tapNarrowRed: () => tapAt9s(390, 844, 16, VERDICT_390),
  tapWideGreen: () => tapAt9s(1280, 800, 0),
  tapWideRed: () => tapAt9s(1280, 800, 16),
  fromPoint,
  passive,
  capNarrow: () => capAt(NARROW),
  capWide: () => capAt(WIDE),
  unmount,
  green: () => lookTouch(0),
  red: () => lookTouch(16)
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

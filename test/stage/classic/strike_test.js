const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { hit, union, recorder, labelled, seed } = require('./draw_recorder.js');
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
  const state = { fillStyle: '#000', font: '10px sans', canvas: { width: 0 } };
  return new Proxy(state, {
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
      createElement: null,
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
const quietVerdict = () => ({ setAttribute() {}, removeAttribute() {} });

const recording = draws => {
  let made = 0;
  return () => {
    const ctx = recorder(made++ === 0 ? draws : null);
    return { width: 0, height: 0, style: {}, getContext: () => ctx };
  };
};

function start(draws = null, wrap = () => {}) {
  const s = sandbox();
  s.document.createElement = draws ? recording(draws) : makeCanvas;
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  wrap(s);
  s.Rain.start(s.document.createElement(),{ number: String(TESTS), failed: false, bar, passed: verdict });
  const log = [];
  Object.keys(s.Alley).forEach(k => {
    const f = s.Alley[k];
    s.Alley[k] = (...a) => {
      log.push({ t: s.now(), name: k, args: a });
      return f(...a);
    };
  });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: true }));
  s.Opening = true;
  s.Show.start({ cukes, lamps: () => {}, verdict: quietVerdict(), onEnd: () => {} });
  const calls = (name, from = 0, to = Infinity) => log.filter(e => e.name === name && e.t >= from && e.t < to);
  return { s, calls };
}

function contact() {
  const r = start();
  r.s.advance(7000);
  const hits = r.calls('hit');
  const rolls = r.calls('giantBall').filter(e => e.args[0] !== null && e.args[0] <= 1);
  assert.ok(rolls.length > 0, 'a ball rolls up the lane');
  assert.ok(hits.length > 0, 'pins are hit');
  assert.ok(hits[0].t >= rolls[rolls.length - 1].t, 'no pin is hit before the ball is at the pins');
}

function noPinMovesBeforeContact() {
  const r = start();
  r.s.advance(4500);
  assert.strictEqual(r.calls('hit').length, 0, 'no pins fly before the contact at 4.6 s');
}

function strikeHoldsOnePointTwo() {
  const r = start();
  r.s.advance(7000);
  const on = r.calls('sign').find(e => e.args[0] === 'STRIKE');
  const off = r.calls('sign').find(e => e.args[0] === null && e.t > on.t);
  assert.ok(on && off, 'STRIKE is shown and taken away');
  assert.ok(off.t - on.t >= 1200, `STRIKE stands ${off.t - on.t} ms, needs 1200`);
}

function noNumberWhileStrike() {
  const r = start();
  r.s.advance(7000);
  const on = r.calls('sign').find(e => e.args[0] === 'STRIKE').t;
  const off = r.calls('sign').find(e => e.args[0] === null && e.t > on).t;
  const shown = r.calls('numScale', on, off).filter(e => e.args[0] > 0);
  assert.strictEqual(shown.length, 0, 'no number while STRIKE stands');
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function pinPositions(pins) {
  const pos = [];
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (t, k) => (k === 'translate' ? (x, y) => pos.push({ x, y }) : k in t ? t[k] : () => any()),
    set: (t, k, v) => { t[k] = v; return true; }
  });
  pins.fly(ctx);
  return pos;
}

function pinsFlyAway() {
  const s = sandbox();
  s.document.createElement = makeCanvas;
  vm.runInContext(fs.readFileSync(DIR + `pins.js`, 'utf8'), s, { filename: `pins.js` });
  const pins = s.Pins.make(W);
  const from = { x: 200, y: 440 };
  assert.strictEqual(pinPositions(pins).length, 0, 'no pin before the knock');
  pins.knock({ x: 200, y: 520, scale: 1 }, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.5, from);
  const at0 = pinPositions(pins);
  pins.step(100);
  const at1 = pinPositions(pins);
  assert.strictEqual(at0.length, 10, 'ten pins fly');
  assert.ok(at0.every((p, i) => dist(at1[i], from) > dist(p, from)), 'every pin flies away from the contact');
}

function labelNeon(s) {
  const makeNeon = s.Neon2.make;
  s.Neon2.make = (...a) => {
    const n = makeNeon(...a);
    labelled(n, { strike: 'sign', sign: 'sign', number: 'number' });
    return n;
  };
}

function strikeFullLight() {
  const draws = [];
  const r = start(draws, labelNeon);
  const frames = [];
  for (let f = 0; f < 7000 / 16; f++) {
    draws.length = 0;
    r.s.advance(16);
    frames.push({ t: r.s.now(), draws: draws.slice() });
  }
  const on = r.calls('sign').find(e => e.args[0] === 'STRIKE').t;
  const off = r.calls('sign').find(e => e.args[0] === null && e.t > on).t;
  assert.ok(off - on >= 1000, `STRIKE stands ${off - on} ms, needs 1000`);
  const held = frames.filter(f => f.t > on && f.t < off);
  assert.ok(held.length > 0, 'frames while STRIKE stands');
  held.forEach(f => {
    const visible = f.draws.map((d, i) => ({ ...d, i })).filter(d => d.visible);
    const sign = visible.filter(d => d.label === 'sign');
    assert.ok(sign.some(d => d.alpha === 1), `STRIKE not at full light at ${f.t} ms`);
    const last = sign[sign.length - 1].i;
    const box = union(sign.map(d => d.box));
    const over = visible.filter(d => d.i > last && d.label !== 'sign' && hit(d.box, box));
    assert.strictEqual(over.length, 0, `${over.length} draws over STRIKE at ${f.t} ms`);
  });
}

const cases = { contact, noPinMovesBeforeContact, strikeHoldsOnePointTwo, noNumberWhileStrike, pinsFlyAway, strikeFullLight };
let bad = false;
Object.entries(cases).forEach(([name, run]) => {
  try {
    run();
    console.log(name + ' ok');
  } catch (e) {
    bad = true;
    console.log(name + ' FAIL ' + e.message);
  }
});
process.exitCode = bad ? 1 : 0;

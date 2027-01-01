const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const FILES = ['scene.js', 'neon.js', 'pins.js', 'alley.js', 'game.js'];
const any = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()),
  set: () => true,
  apply: () => any()
});
const round = v => Math.round(v * 10) / 10;
function recCtx(pics) {
  const st = { globalAlpha: 1, font: '10px sans' };
  return new Proxy({}, {
    get: (t, k) => {
      if (k in st) return st[k];
      if (k === 'clearRect') return () => pics.push([]);
      if (k === 'drawImage') return (img, x, y, w, h) => pics[pics.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha]);
      if (k === 'fillRect') return (x, y, w, h) => pics[pics.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha, st.fillStyle]);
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
  const docListeners = {};
  const cancelled = new Set();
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
    setInterval: (fn, ms) => {
      const id = nextId++;
      const tick = () => {
        if (cancelled.has(id)) return;
        fn();
        timers.push({ at: clock + ms, fn: tick });
      };
      timers.push({ at: clock + ms, fn: tick });
      return id;
    },
    clearInterval: id => { cancelled.add(id); },
    addEventListener() {},
    removeEventListener() {},
    console,
    document: {
      hidden: false,
      createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => any() }),
      addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
      removeEventListener(type, fn) { docListeners[type] = (docListeners[type] || []).filter(f => f !== fn); },
      querySelector: () => null
    }
  };
  s.window = s;
  s.docListeners = docListeners;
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
const rest = f => JSON.stringify(f);
const near = (a, b, tol) => Object.is(a, b) || Math.abs(a - b) <= tol;
const sameDraw = (a, b) => {
  const beam = a[4] === 0.06;
  return a.length === b.length && near(a[4], b[4], 0.02) && (beam || (near(a[0], b[0], 1) && near(a[1], b[1], 1) && near(a[2], b[2], 1) && near(a[3], b[3], 1))) && a[5] === b[5];
};
const same = (a, b) => a.length === b.length && a.every((d, i) => sameDraw(d, b[i]));
const TAP = { target: { tagName: 'CANVAS', closest: () => null } };

function rig(W, failures) {
  const s = sandbox(W, 844);
  const listeners = {};
  s.addEventListener = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  s.removeEventListener = (type, fn) => { listeners[type] = (listeners[type] || []).filter(f => f !== fn); };
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  const pinsMade = [];
  const makePins = s.Pins.make;
  s.Pins.make = (...a) => {
    const p = makePins(...a);
    pinsMade.push(p);
    return p;
  };
  const spies = { ballStarts: 0, shells: 0, hits: 0 };
  let prev = null;
  const ball = s.Alley.ball;
  s.Alley.ball = b => {
    if (b !== null && prev === null) spies.ballStarts++;
    prev = b;
    return ball(b);
  };
  const shell = s.Alley.shell;
  s.Alley.shell = (...a) => { spies.shells++; return shell(...a); };
  const hit = s.Alley.hit;
  s.Alley.hit = (...a) => { spies.hits++; return hit(...a); };
  const pics = [];
  const canvas = { width: 0, height: 0, style: {}, getContext: () => recCtx(pics) };
  const el = { removeAttribute() {}, setAttribute() {} };
  let ended = 0;
  let flying = 0;
  s.Rain.start(canvas, { number: String(failures || 10), failed: failures > 0, bar, passed: verdict });
  s.advance(300);
  const mount = () => s.Show.start({ cukes: Array.from({ length: 10 }, (_, i) => ({ passed: i >= failures })), lamps: () => {}, verdict: el, onEnd: () => { ended++; }, onWave: () => {} });
  const mode = move => {
    s.Calm = { move };
    listeners.calm.forEach(f => f());
  };
  const scroll = () => {
    s.scrollY += 30;
    (listeners.scroll || []).forEach(f => f({}));
  };
  const tap = () => (s.docListeners.click || []).forEach(f => f(TAP));
  const adv = ms => {
    for (let i = 0; i < ms / 16; i++) {
      s.advance(16);
      flying = Math.max(flying, pinsMade.reduce((a, p) => a + p.count(), 0));
    }
  };
  return { s, pics, spies, mount, mode, scroll, tap, adv, ended: () => ended, flying: () => flying, resetFlying: () => { flying = 0; } };
}

function check(W, failures) {
  const name = `${failures ? 'red' : 'green'} ${W}`;
  const t = rig(W, failures);
  const { s, pics, spies } = t;
  t.mount();
  t.adv(9000);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw at mount`);
  assert.strictEqual(t.ended(), 1, `${name}: onEnd once at mount`);
  s.Live.start({ failed: failures > 0 });
  Object.keys(spies).forEach(k => { spies[k] = 0; });
  t.resetFlying();
  const base = pics.length;

  const still = pics[pics.length - 1];
  for (let i = 0; i < 20; i++) {
    t.scroll();
    t.adv(16);
  }
  assert.strictEqual(pics.length - base, 0, `${name}: 20 scrolls draw no frame`);
  assert.ok(same(pics[pics.length - 1], still), `${name}: same picture after the scrolls`);
  assert.strictEqual(spies.ballStarts, 0, `${name}: scroll starts no ball`);

  const rolls = failures === 0 ? 1 : 0;
  const before = pics[pics.length - 1];
  t.tap();
  t.adv(1000);
  assert.strictEqual(spies.ballStarts, rolls, `${name}: one tap starts ${rolls ? "one" : "no"} ball`);
  if (rolls) assert.ok(pics.length - base > 0, `${name}: the ball draws`);
  t.adv(3000);
  const quiet = pics.length;
  t.adv(2000);
  assert.strictEqual(pics.length - quiet, 0, `${name}: no frame loop 4 s after the tap`);
  assert.ok(same(pics[pics.length - 1], before), `${name}: same picture after the tap`);

  t.adv(4000);
  const starts = spies.ballStarts;
  for (let i = 0; i < 10; i++) {
    t.tap();
    t.adv(208);
  }
  t.adv(4000);
  assert.strictEqual(spies.ballStarts - starts, rolls, `${name}: ten taps in 2 s make ${rolls ? "one" : "no"} ball`);

  t.mode('off');
  t.adv(2000);
  const offFrom = pics.length;
  const starts2 = spies.ballStarts;
  t.tap();
  t.adv(2000);
  assert.strictEqual(pics.length - offFrom, 0, `${name}: off, a tap draws nothing`);
  assert.strictEqual(spies.ballStarts - starts2, 0, `${name}: off, a tap starts no ball`);

  assert.strictEqual(spies.shells, 0, `${name}: no shells in the ball test`);
  assert.strictEqual(spies.hits, 0, `${name}: no hit in the ball test`);
  assert.strictEqual(t.flying(), 0, `${name}: no pins fly`);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw`);
  console.log(`${name} ok`);
}

[[390, 0], [1280, 0], [390, 3], [1280, 3]].forEach(([W, failures]) => check(W, failures));
console.log('ball_test ok');

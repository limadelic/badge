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
const spotDraw = d => d.length === 5 && Math.abs(d[2] - 2 * d[3]) < 0.2 && Math.abs(d[0] + d[2] / 2) < 0.2 && Math.abs(d[1] + d[3] / 2) < 0.2;
const noSpots = f => f.filter(d => !spotDraw(d));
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
  s.Calm = { move: 'calm' };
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
  assert.strictEqual(spies.ballStarts, 0, `${name}: scroll starts no ball`);

  t.mode('calm');
  t.adv(1000);
  const quietFrom = pics.length;
  for (let i = 0; i < 20; i++) t.adv(16);
  const calmQuiet = pics.length - quietFrom;
  const scrollFrom = pics.length;
  const calmStill = pics[pics.length - 1];
  for (let i = 0; i < 20; i++) {
    t.scroll();
    t.adv(16);
  }
  assert.strictEqual(pics.length - scrollFrom, calmQuiet, `${name}: calm, 20 scrolls add no frame to the clock's count`);
  assert.ok(same(noSpots(pics[pics.length - 1]), noSpots(calmStill)), `${name}: calm, same picture after the scrolls apart from spots`);

  const rolls = failures === 0 ? 1 : 0;
  const before = pics[pics.length - 1];
  t.tap();
  t.adv(1000);
  assert.strictEqual(spies.ballStarts, rolls, `${name}: one tap starts ${rolls ? "one" : "no"} ball`);
  if (rolls) assert.ok(pics.length - base > 0, `${name}: the ball draws`);
  t.adv(3000);
  assert.ok(same(noSpots(pics[pics.length - 1]), noSpots(before)), `${name}: same picture after the tap`);

  t.adv(4000);
  const starts = spies.ballStarts;
  for (let i = 0; i < 10; i++) {
    t.tap();
    t.adv(208);
  }
  t.adv(4000);
  assert.strictEqual(spies.ballStarts - starts, rolls, `${name}: ten taps in 2 s make ${rolls ? "one" : "no"} ball`);

  t.mode('off');
  const offQuiet = pics.length;
  t.adv(4000);
  assert.strictEqual(pics.length - offQuiet, 0, `${name}: off after the ball, no frame loop`);
  const offBase = pics.length;
  const offStill = pics[pics.length - 1];
  for (let i = 0; i < 20; i++) {
    t.scroll();
    t.adv(16);
  }
  assert.strictEqual(pics.length - offBase, 0, `${name}: 20 scrolls draw no frame`);
  assert.ok(same(pics[pics.length - 1], offStill), `${name}: same picture after the scrolls`);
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

const drift = (a, b) => (a.length === b.length ? Math.max(0, ...a.map((p, i) => Math.max(Math.abs(p[0] - b[i][0]), Math.abs(p[1] - b[i][1])))) : Infinity);

function floorCase(W, mode) {
  const name = `${W} ${mode} floor`;
  const s = sandbox(W, 844);
  const listeners = {};
  s.addEventListener = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  assert.strictEqual(vm.runInContext('typeof window.scrollY', s), 'number', `${name}: the code sees scrollY`);
  const pics = [];
  const marks = [];
  const picture = recCtx(pics);
  const ctx = new Proxy({}, {
    get: (t, k) => {
      if (k === 'clearRect') return () => { picture.clearRect(); marks.push([]); };
      if (k === 'moveTo' || k === 'lineTo') return (x, y) => { if (!marks.length) marks.push([]); marks[marks.length - 1].push([x, y]); };
      return picture[k];
    },
    set: (t, k, v) => { picture[k] = v; return true; }
  });
  const canvas = { width: 0, height: 0, style: {}, getContext: () => ctx };
  const el = { removeAttribute() {}, setAttribute() {} };
  let balls = 0;
  const ball = s.Alley.ball;
  s.Alley.ball = b => { if (b !== null) balls++; return ball(b); };
  s.Calm = { size: 1, move: mode };
  s.Rain.start(canvas, { number: '10', failed: false, bar, passed: verdict });
  s.Show.start({ cukes: Array.from({ length: 10 }, () => ({ passed: true })), lamps: () => {}, verdict: el, onEnd: () => s.Live.start({ failed: false }), onWave: () => {} });
  s.Show.finish();
  let now = 0;
  const seen = [];
  const step = ms => {
    for (let i = 0; i < ms / 16; i++) {
      s.advance(16);
      now += 16;
      while (seen.length < pics.length) seen.push({ t: now, marks: marks[seen.length] });
    }
  };
  const tap = () => (s.docListeners.click || []).forEach(f => f(TAP));
  step(9000);
  const before = seen[seen.length - 1].marks;
  for (let y = 100; y <= 600; y += 100) {
    s.scrollY = y;
    (listeners.scroll || []).forEach(f => f({}));
    step(160);
  }
  step(1000);
  const scrolled = seen[seen.length - 1].marks;
  const moved = drift(scrolled, before);
  assert.ok(moved <= 0.1, `${name}: the marks move ${moved.toFixed(2)} px when the page scrolls to 600`);
  if (mode === 'off') {
    assert.strictEqual(s.errors.length, 0, `${name}: no throw`);
    return console.log(`${name} ok: marks move ${moved.toFixed(2)} px`);
  }
  const tap1 = now;
  tap();
  step(3500);
  tap();
  step(1500);
  assert.strictEqual(s.errors.length, 0, `${name}: no throw`);
  assert.ok(balls > 0, `${name}: the taps roll a ball`);
  const win = seen.filter(f => f.t >= tap1 - 500 && f.t <= tap1 + 5000);
  const ref = win[0].marks;
  let move = 0;
  win.forEach(f => f.marks.forEach((p, i) => {
    move = Math.max(move, Math.abs(p[0] - ref[i][0]), Math.abs(p[1] - ref[i][1]));
  }));
  assert.ok(win.length > 0 && ref.length > 0, `${name}: marks drawn`);
  assert.ok(move <= 0.1, `${name}: the marks move ${move.toFixed(2)} px from 0.5 s before the tap to 5 s after`);
  console.log(`${name} ok: ${win.length} pictures, marks move ${move.toFixed(2)} px`);
}

[390, 1280].forEach(W => ['calm', 'off'].forEach(mode => floorCase(W, mode)));
[[390, 0], [1280, 0], [390, 3], [1280, 3]].forEach(([W, failures]) => check(W, failures));
console.log('ball_test ok');

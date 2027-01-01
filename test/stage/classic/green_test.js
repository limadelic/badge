const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 10;
const W = 390;
const H = 844;
const EPS = 40;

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

function sandbox(w = W, h = H) {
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
  
    innerWidth: w,
    innerHeight: h,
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

const band = (w = W, h = H) => ({ top: h * 0.25, bottom: h * 0.75, height: h * 0.5, left: 0, right: w, width: w });

function recCtx(log) {
  let stack = [], m = [1, 0, 0, 1, 0, 0], alpha = 1, style = '#000', pts = [];
  const tr = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const t = {
    beginPath: () => { pts = []; },
    moveTo: (x, y) => { pts = [tr(x, y)]; },
    lineTo: (x, y) => pts.push(tr(x, y)),
    fill: () => {
      const a = /,([\d.]+)\)$/.exec(String(style));
      log.push({ kind: 'fill', pts, alpha: alpha * (a ? Number(a[1]) : 1) });
    },
    get fillStyle() { return style; },
    set fillStyle(v) { style = v; },
    save: () => stack.push({ m: m.slice(), alpha }),
    restore: () => { const k = stack.pop(); if (k) { m = k.m; alpha = k.alpha; } },
    translate: (x, y) => { const [a, b, c, d, e, f] = m; m = [a, b, c, d, a * x + c * y + e, b * x + d * y + f]; },
    scale: (sx, sy) => { m = [m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[4], m[5]]; },
    setTransform: (a, b, c, d, e, f) => { m = [a, b, c, d, e, f]; },
    drawImage: (img, x, y, w) => log.push({ kind: 'image', x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5], size: (w === undefined ? img.width : w) * Math.hypot(m[0], m[1]), alpha }),
    fillRect: (x, y, w) => log.push({ kind: 'rect', size: w, alpha }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    get globalAlpha() { return alpha; },
    set globalAlpha(v) { alpha = v; }
  };
  return new Proxy(t, { get: (o, k) => (k in o ? o[k] : () => {}) });
}

function burstDraws(w, h) {
  const log = [];
  const s = sandbox(w, h);
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  s.Rain.start({ width: 0, height: 0, style: {}, getContext: () => recCtx(log) }, { number: String(TESTS), failed: false, band: () => band(w, h), bar: () => band(w, h), passed: () => ({ top: 600, bottom: 700, left: 0, right: w, width: w, height: 100 }) });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: true }));
  s.Opening = true;
  s.Show.start({ cukes, lamps: () => {}, verdict: { setAttribute() {}, removeAttribute() {} }, onEnd: () => {} });
  for (let k = 0; k < 19; k++) {
    log.length = 0;
    s.advance(16);
  }
  const pins = log.filter(d => d.kind === 'image' && d.size >= 50 && d.size <= 130 && d.alpha >= 0.6 && d.x >= 0 && d.x <= w && d.y >= 0 && d.y <= h);
  assert.ok(pins.length >= 8, `${pins.length} pins of 50 px or more at alpha 0.6 at ${w}x${h} at 0.3 s`);
  const beams = log.filter(d => d.kind === 'rect' && d.alpha >= 0.3);
  assert.ok(beams.length >= 2, `${beams.length} light beams at ${w}x${h} at 0.3 s`);
}

const len = e => Math.hypot((e.pts[1][0] + e.pts[2][0]) / 2 - e.pts[0][0], (e.pts[1][1] + e.pts[2][1]) / 2 - e.pts[0][1]);
const wid = e => Math.hypot(e.pts[1][0] - e.pts[2][0], e.pts[1][1] - e.pts[2][1]);
const triangles = d => d.filter(e => e.kind === 'fill' && e.pts.length === 3);

function lightAt() {
  const log = [];
  const s = sandbox();
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  s.Rain.start({ width: 0, height: 0, style: {}, getContext: () => recCtx(log) }, { number: String(TESTS), failed: false, band });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: true }));
  s.Opening = true;
  s.Show.start({ cukes, lamps: () => {}, verdict: { setAttribute() {}, removeAttribute() {} }, onEnd: () => {} });
  const seen = {};
  while (s.now() < 4400) {
    log.length = 0;
    s.advance(16);
    [3300, 3800, 4400].forEach(t => { if (!seen[t] && s.now() >= t) seen[t] = log.slice(); });
  }
  [3300, 3800, 4400].forEach(t => {
    const d = seen[t];
    const bright = d.filter(e => e.kind === 'image' && e.size === 14 && e.alpha >= 0.9).length;
    assert.ok(bright >= 6, `${bright} bright edge bulbs at ${t} ms, want 6 or more`);
    const beams = triangles(d).filter(e => e.alpha >= 0.35 && len(e) >= 200);
    assert.ok(beams.length >= 4, `${beams.length} lit beams on the rack at ${t} ms, want 4 or more`);
    const streaks = triangles(d).filter(e => e.alpha >= 0.6 && len(e) >= 40 && len(e) <= 90 && Math.abs(wid(e) - 5) <= 0.5);
    assert.ok(streaks.length >= 12, `${streaks.length} floor streaks at ${t} ms, want 12 or more`);
  });
  assert.ok(triangles(seen[4400]).some(e => Math.abs(len(e) - 200) <= 10), 'giant ball tail 200 px at 4.4 s');
  console.log('lit at 3.3, 3.8, 4.4 s: bulbs, beams, streaks and tail present');
}

function run(setup) {
  const s = sandbox();
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  if (setup) setup(s);
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed: false, band });
  const log = [];
  Object.keys(s.Alley).forEach(k => {
    const f = s.Alley[k];
    s.Alley[k] = (...a) => {
      log.push({ t: s.now(), name: k, args: a });
      return f(...a);
    };
  });
  const ends = [];
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: true }));
  s.Opening = true;
  s.Show.start({
    cukes,
    lamps: () => {},
    verdict: { setAttribute() {}, removeAttribute() {} },
    onEnd: () => ends.push(s.now()),
    move: 'full'
  });
  return { s, log, ends, calls: (name, from = 0, to = Infinity) => log.filter(e => e.name === name && e.t >= from && e.t < to) };
}

const near = (t, want, tol = EPS) => assert.ok(Math.abs(t - want) <= tol, `at ${t}, want ${want}`);

function timeline() {
  const r = run();
  const { s, log, ends, calls } = r;
  s.advance(23000);
  assert.strictEqual(s.errors.length, 0, 'no frame errors');
  assert.strictEqual(ends.length, 1, 'opening ends once');
  near(ends[0], 8000);

  const lit = calls('lit', 0, 1000);
  assert.deepStrictEqual(lit.map(e => e.args[0]), [0, 1, 2, 3, 4, 5]);
  lit.slice(1).forEach((e, i) => near(e.t, 200 * i));

  const drop = calls('drop', 0, 1100);
  assert.strictEqual(drop[0].args[0], 0);
  assert.ok(drop.every((e, i) => i === 0 || e.args[0] >= drop[i - 1].args[0]), 'mirror drops down');
  near(drop[drop.length - 1].t, 1000, 20);

  const throws = calls('throwAll', 1000, 3800);
  assert.strictEqual(throws.length, 7, `throws ${throws.length}`);
  throws.forEach((e, k) => near(e.t, 1000 + 267 * k, 20));

  const counts = calls('number', 1700, 3600).map(e => e.args[0]);
  assert.deepStrictEqual(counts, ['2', '3', '5', '6', '8', '9', '10'], 'number counts up to the true number');

  const roll = calls('giantBall', 4000, 4600);
  assert.ok(roll.length > 10 && roll[roll.length - 1].args[0] > 0.9, 'giant ball rolls up the lane');
  assert.strictEqual(calls('giantBall', 5000, 5100).slice(-1)[0].args[0], null, 'ball gone after 5.0 s');

  const scale = calls('numScale', 4600, 6700);
  assert.strictEqual(scale[0].args[0], 0, 'number hidden in STRIKE');
  assert.ok(scale[1].t >= 6400 && [1.5, 1.15].includes(scale[1].args[0]), 'number returns at 1.5x or 1.15x');
  assert.ok(Math.abs(scale[scale.length - 1].args[0] - 1) <= 0.01, 'number lands at 1x');

  assert.deepStrictEqual(calls('sign', 4880, 4920).map(e => e.args[0]), ['STRIKE'], 'STRIKE at 4.9 s');
  assert.strictEqual(calls('shake', 4600, 5100)[0].args[0], 1);
  near(calls('shake', 4600, 5100)[0].t, 5000, 20);

  const rainbow = calls('rainbow', 0, 10000);
  assert.deepStrictEqual(rainbow.map(e => e.args[0]), [true, false], 'rainbow lanes in the party');
  assert.ok(calls('shell', 4600, 8000).length >= 10, 'fireworks in the party');
  assert.ok(calls('shower', 4600, 8000).length >= 1, 'rain of pins in the party');

  const signs = calls('sign', 8000, 8800);
  assert.deepStrictEqual(signs.map(e => e.args[0]), ['STRIKE', null], 'cycle 0 shows STRIKE then clears');
  near(signs[0].t, 8000, 20);
  near(calls('burst', 10400, 11400)[0].t, 10500, 20);
  assert.strictEqual(calls('burst', 10400, 11400).length, 3, 'cycle 1 firework at 10 s');
  assert.strictEqual(calls('shower', 12400, 13400).length, 1, 'cycle 2 rain of pins at 12.5 s');
  assert.strictEqual(calls('burst', 8100, 9900).length + calls('shower', 8100, 9900).length, 0, 'no firework or rain from 8.1 to 9.9 s');
  assert.strictEqual(calls('sign', 8100, 9900).filter(e => e.args[0] === 'STRIKE').length, 0, 'no STRIKE from 8.1 to 9.9 s');
  assert.deepStrictEqual(calls('sign', 22900, 23400).map(e => e.args[0]), ['STRIKE'], 'cycles go on without an end');

  [0, 1, 2].forEach(c => {
    const sweep = calls("numHue", 8000 + 2500 * c, 8000 + 2500 * c + 2450).filter(e => e.args[0] !== null);
    assert.deepStrictEqual(sweep.map(e => e.args[0]), [330, 270, 210, 180, 120, 60, 40], `cycle ${c} runs through neon colors`);
  });
  const hues = calls('numHue');
  hues.forEach(e => {
    const within = hues.filter(f => f.t >= e.t && f.t < e.t + 1000).length;
    assert.ok(within <= 3, `${within} number colour changes in 1 s at ${e.t}`);
  });
  assert.strictEqual(calls('numHue', 8000, 10400).slice(-1)[0].args[0], 40, 'number keeps the last hue until the next cycle');
  console.log('timeline ok');
}

function trueNumberAt(name, r) {
  const last = r.calls('number').slice(-1)[0];
  assert.strictEqual(last.args[0], String(TESTS), `${name}: number ${last.args[0]}`);
  console.log(`${name} ok`);
}

function error() {
  const r = run();
  const { s, ends, calls } = r;
  let thrown = false;
  const throwAll = s.Alley.throwAll;
  s.Alley.throwAll = (...a) => {
    if (!thrown && s.now() >= 2000) {
      thrown = true;
      throw new Error('boom');
    }
    return throwAll(...a);
  };
  s.advance(9000);
  assert.strictEqual(ends.length, 1, 'error ends the opening once');
  near(ends[0], 2080, 40);
  trueNumberAt('error', r);
  assert.ok(calls('sign', 2080, 2400).length >= 1, 'afterglow goes on after an error');
}

function hidden() {
  const r = run();
  const { s, ends } = r;
  s.document.hidden = true;
  s.advance(9000);
  assert.strictEqual(ends.length, 1, 'guard ends the opening once');
  assert.ok(ends[0] >= 8000 && ends[0] <= 8600, `guard ends at ${ends[0]}`);
  trueNumberAt('guard', r);
}

function skip() {
  const r = run();
  const { s, ends, calls } = r;
  s.advance(3000);
  s.emit('click', { isTrusted: true, timeStamp: s.now(), target: {} });
  s.advance(3000);
  assert.strictEqual(ends.length, 1, 'skip ends the opening once');
  near(ends[0], 3000, 20);
  trueNumberAt('skip', r);
  assert.ok(calls('sign', 3000, 3100).length >= 1, 'afterglow starts at once after a skip');
}

function hit() {
  const balls = [];
  const r = run(s => {
    const make = s.Scene3.make;
    s.Scene3.make = (...a) => {
      const sc = make(...a);
      const ball = sc.ball;
      sc.ball = (ctx, place, spin, st) => {
        balls.push({ t: s.now(), w: place.scale * W });
        return ball(ctx, place, spin, st);
      };
      return sc;
    };
  });
  r.s.advance(4700);
  const at = t => balls.reduce((best, b) => (Math.abs(b.t - t) < Math.abs(best.t - t) ? b : best));
  const mid = at(4550);
  near(mid.t, 4550, 20);
  assert.ok(mid.w >= 215 && mid.w <= 240, `ball ${mid.w} px wide at 4.55 s, want about 224`);
  console.log(`ball width at 4.55 s: ${mid.w.toFixed(1)} px`);
  near(at(4600).w, 200, 14);
  near(at(4000).w, W, 6);
  assert.strictEqual(r.calls('hit', 4200, 4550).length, 0, 'no hit before 4.55 s');
  assert.strictEqual(r.calls('pins', 4200, 4550).length, 0, 'no pin moves 4.2 to 4.55 s');
}

timeline();
error();
hit();
lightAt();
hidden();
skip();
burstDraws(390, 844);
burstDraws(1280, 800);
console.log('green_test ok');

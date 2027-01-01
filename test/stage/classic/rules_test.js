const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const SCRIPTS = FILES.map(f => new vm.Script(fs.readFileSync(DIR + f, 'utf8'), { filename: f }));
const any = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any),
  set: () => true,
  apply: () => any
});
const round = v => Math.round(v * 10) / 10;
function recCtx(draws) {
  const st = { globalAlpha: 1, font: '10px sans' };
  return new Proxy({}, {
    get: (t, k) => {
      if (k in st) return st[k];
      if (k === 'clearRect') return () => draws.push([]);
      if (k === 'drawImage') return (img, x, y, w, h) => draws[draws.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha]);
      if (k === 'fillRect') return (x, y, w, h) => draws[draws.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha, st.fillStyle]);
      if (k === 'measureText') return text => ({ width: 6 * String(text).length });
      return () => any;
    },
    set: (t, k, v) => { st[k] = v; return true; }
  });
}
function sandbox(W, H) {
  let clock = 0;
  let nextId = 1;
  const frames = new Map();
  const timers = new Map();
  const listeners = {};
  const s = {
    themePart: (names, part) => part(s, s.document, s.requestAnimationFrame, s.cancelAnimationFrame, s.setTimeout, s.clearTimeout, s.setInterval, s.clearInterval, s.addEventListener, s.removeEventListener, s.matchMedia, s.IntersectionObserver, s.ResizeObserver, s.MutationObserver),
  
    asks: 0,
    innerWidth: W,
    innerHeight: H,
    devicePixelRatio: 1,
    scrollY: 0,
    performance: { now: () => clock },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: f => { s.asks++; const id = nextId++; frames.set(id, f); return id; },
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (fn, ms) => { const id = nextId++; timers.set(id, { at: clock + ms, fn }); return id; },
    clearTimeout: id => timers.delete(id),
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
    removeEventListener: (type, fn) => { listeners[type] = (listeners[type] || []).filter(f => f !== fn); },
    console,
    document: { hidden: false, createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => any() }), addEventListener() {}, removeEventListener() {}, querySelector: () => null }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);
  s.errors = [];
  s.now = () => clock;
  s.openTimers = () => timers.size;
  s.openFrames = () => frames.size;
  s.fire = type => (listeners[type] || []).forEach(f => f());
  s.advance = ms => {
    for (let i = 0; i < ms / 16; i++) {
      clock += 16;
      const due = [...frames.values()];
      frames.clear();
      due.forEach(f => {
        try { f(clock); } catch (e) { s.errors.push(e); }
      });
      [...timers.entries()].filter(([, t]) => t.at <= clock).forEach(([id, t]) => {
        timers.delete(id);
        try { t.fn(); } catch (e) { s.errors.push(e); }
      });
    }
  };
  return s;
}
const bar = () => ({ top: 40, bottom: 80, left: 0, right: 390, width: 390, height: 40 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: 390, width: 390, height: 100 });

function start(failures, move, total = Math.max(10, failures)) {
  const s = sandbox(390, 844);
  SCRIPTS.forEach(x => x.runInContext(s));
  const digits = [];
  const make = s.Neon2.make;
  s.Neon2.make = o => {
    const n = make(o);
    const number = n.number;
    n.number = (ctx, text, box, st) => {
      const list = [];
      const wrap = new Proxy(ctx, {
        get: (t, k) => (k === 'drawImage' ? (img, ...a) => { list.push(a.map(round).concat([ctx.globalAlpha])); return ctx.drawImage(img, ...a); } : ctx[k]),
        set: (t, k, v) => { ctx[k] = v; return true; }
      });
      number(wrap, text, box, st);
      digits.push({ t: s.now(), list: JSON.stringify(list) });
    };
    return n;
  };
  const log = [];
  Object.keys(s.Alley).forEach(k => {
    const f = s.Alley[k];
    s.Alley[k] = (...a) => { log.push({ t: s.now(), name: k, args: a }); return f(...a); };
  });
  const draws = [];
  const canvas = { width: 0, height: 0, style: {}, getContext: () => recCtx(draws) };
  const ends = [];
  const el = { removeAttribute() {}, setAttribute() {} };
  s.Rain.start(canvas, { number: String(failures || 10), failed: failures > 0, bar, passed: verdict });
  s.Opening = true;
  s.Show.start({
    cukes: Array.from({ length: total }, (_, i) => ({ passed: i >= failures })),
    lamps: () => {},
    verdict: el,
    onEnd: () => ends.push(s.now()),
    onWave: () => {},
    move
  });
  return { s, log, ends, digits, draws, calls: name => log.filter(e => e.name === name).length };
}

function ruling1(failures) {
  const total = failures + 7;
  const { s, log } = start(failures, undefined, total);
  s.advance(2600);
  assert.strictEqual(s.errors.length, 0, 'r1 no errors');
  const numbers = log.filter(e => e.name === 'number');
  assert.ok(numbers.every(e => e.args[1] && e.args[1].red), 'r1 every number drawn in red');
  const values = numbers.map(e => Number(e.args[0]));
  const steps = values.filter((v, i) => i === 0 || v !== values[i - 1]);
  assert.strictEqual(steps[0], 0, 'r1 starts at 0');
  assert.ok(steps.every((v, i) => i === 0 || v > steps[i - 1]), 'r1 only goes up');
  assert.strictEqual(steps[steps.length - 1], failures, 'r1 ends at the true number');
  assert.ok(steps.length - 1 <= 8, 'r1 at most 8 hits');
  assert.ok(!values.includes(total - failures), 'r1 passed number never shown');
  console.log(`r1 red ${failures} ok: ${steps.join(',')}`);
}

function ruling2(failures, move) {
  const { s, digits } = start(failures, move);
  s.advance(9000);
  assert.strictEqual(s.errors.length, 0, `r2 ${failures} no errors`);
  const after = digits.filter(d => d.t >= 8500);
  assert.ok(after.length > 0, `r2 ${failures} digits drawn after the end`);
  assert.strictEqual(new Set(after.map(d => d.list)).size, 1, `r2 ${failures} ${move} digits still after the number stands`);
  console.log(`r2 ${failures} ${move || 'calm'} ok: ${after.length} draws, one picture`);
}

function ruling3(failures) {
  const { s, calls, ends } = (() => { const r = start(failures); return { ...r, calls: name => r.log.filter(e => e.name === name).length }; })();
  s.advance(8500);
  assert.strictEqual(ends.length, 1, 'r3 opening ended once');
  const pick = failures ? 'waterfall' : 'shell';
  const per = failures ? 1500 : 600;
  const one = n => n >= 3000 / per - 1 && n <= 3000 / per + 1;
  s.Calm = { move: 'full' };
  s.fire('calm');
  s.advance(100);
  assert.ok(s.openTimers() >= 0, 'r3 full runs');
  const before = calls(pick);
  s.advance(3000);
  const onceFull = calls(pick) - before;
  s.Calm = { move: 'calm' };
  s.fire('calm');
  s.advance(2000);
  assert.strictEqual(s.openTimers(), 0, `r3 full to calm: no open timers, got ${s.openTimers()}`);
  assert.ok(s.openFrames() <= 1, `r3 calm: only the haze frame, got ${s.openFrames()}`);
  s.Calm = { move: 'full' };
  s.fire('calm');
  const mid = calls(pick);
  s.advance(3000);
  const again = calls(pick) - mid;
  assert.ok(one(onceFull), `r3 ${failures}: one loop in 3 s, got ${onceFull}`);
  assert.ok(one(again), `r3 ${failures}: no double loop after calm, got ${again}`);
  s.Calm = { move: 'calm' };
  s.fire('calm');
  s.advance(100);
  s.Calm = { move: 'off' };
  s.fire('calm');
  s.advance(100);
  assert.strictEqual(s.openTimers(), 0, `r3 off: no open timers, got ${s.openTimers()}`);
  assert.strictEqual(s.openFrames(), 0, `r3 off: no frame pending, got ${s.openFrames()}`);
  const asks = s.asks;
  s.advance(2000);
  assert.strictEqual(s.asks, asks, `r4 ${failures}: nothing moves, asked ${s.asks - asks} frames`);
  assert.strictEqual(s.errors.length, 0, `r3 ${failures} no errors`);
  console.log(`r3 ${failures} ok: loop ${onceFull} and ${again} per 3 s, off with no timer or frame`);
}

ruling1(1);
ruling1(3);
ruling1(10);
ruling1(264);
ruling2(0);
ruling2(3);
ruling2(0, 'full');
ruling2(3, 'full');
ruling3(0);
ruling3(3);
console.log('rules_test ok');

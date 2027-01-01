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
const TILT = 8 * Math.PI / 180;
const EPS = 20;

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

function tiltCanvas(tilts, now) {
  return () => ({ width: 0, height: 0, style: {}, getContext: () => tiltCtx(tilts, now) });
}

function tiltCtx(tilts, now) {
  const base = makeCtx();
  let pending = null;
  return new Proxy(base, {
    get: (t, k) => {
      if (k === 'rotate') return a => { pending = { t: now(), deg: a * 180 / Math.PI }; };
      if (k === 'translate') return (x, y) => { if (pending && y === 0 && x < 0) tilts.push(pending); pending = null; };
      pending = null;
      return base[k];
    },
    set: (t, k, v) => { base[k] = v; return true; }
  });
}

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

const quietVerdict = () => ({ setAttribute() {}, removeAttribute() {} });

function start(failures, make = makeCanvas, vEl = quietVerdict(), wrap = () => {}) {
  const s = sandbox();
  s.document.createElement = make;
  SCRIPTS.forEach(x => x.runInContext(s));
  wrap(s);
  const rain = s.Rain.start(make(), { number: String(TESTS), failed: failures > 0, bar, passed: verdict });
  const log = [];
  Object.keys(s.Alley).forEach(k => {
    const f = s.Alley[k];
    s.Alley[k] = (...a) => {
      log.push({ t: s.now(), name: k, args: a });
      return f(...a);
    };
  });
  const ends = [];
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true;
  s.Show.start({
    cukes,
    lamps: () => {},
    verdict: vEl,
    onEnd: () => ends.push(s.now())
  });
  const calls = (name, from = 0, to = Infinity) => log.filter(e => e.name === name && e.t >= from && e.t < to);
  return { s, rain, ends, calls };
}

const near = (t, want, tol = EPS) => assert.ok(Math.abs(t - want) <= tol, `at ${t}, want ${want}`);
const isRed = e => Boolean(e.args[1] && e.args[1].red);
const lastOf = list => list[list.length - 1].args[0];
const changesOf = (entries, key) => entries
  .filter((e, i, all) => i === 0 || key(e) !== key(all[i - 1]))
  .map(e => e.t);

function timeline() {
  const r = start(40);
  r.s.advance(9000);
  assert.strictEqual(r.s.errors.length, 0, 'no frame errors');
  assert.strictEqual(r.ends.length, 1, 'opening ends once');
  near(r.ends[0], 7000);
  assert.ok(r.calls('number', 0, 3800).every(isRed), 'red tube from the first frame');
  const hits = r.calls('hit', 0, 2700);
  assert.strictEqual(hits.length, 8, `eight hits for 40 failures: ${hits.length}`);
  near(hits[0].t, 900, 20);
  near(hits[7].t, 2500, 20);
  assert.deepStrictEqual(r.calls('number', 900, 2700).map(e => e.args[0]), ['5', '10', '15', '20', '25', '30', '35', '40'], 'steps to the true number');
  assert.ok(r.calls('number', 2700, 7000).every(e => e.args[0] === '40'), 'the true number stands after 2.7 s');
  assert.ok(r.calls('giant', 3000, 3800).length > 0, 'giant rolls 3.0 to 3.8 s');
  const big = r.calls('hit', 3700, 3900);
  assert.strictEqual(big.length, 1, 'one hit at 3.8 s');
  near(big[0].t, 3800);
  const darks = r.calls('power', 3000, 7000);
  assert.deepStrictEqual(darks.map(e => e.args[0]), [0, 1], 'dark once');
  near(darks[0].t, 3800);
  near(darks[1].t, 3950);
  const alarm = r.calls('alarm', 0, 7000);
  assert.strictEqual(alarm.length, 1, 'alarm switched on once');
  near(alarm[0].t, 0);
  const shocks = r.calls('shock', 3700, 3900);
  assert.strictEqual(shocks.length, 1, 'sparks start at 3.8 s');
  near(shocks[0].t, 3800);

  const g = start(16);
  g.s.advance(1000);
  g.s.document.hidden = true;
  g.s.advance(8000);
  assert.strictEqual(g.ends.length, 1, 'guard ends once');
  near(g.ends[0], 7000);
}

function swing() {
  const tilts = [];
  let clock = () => 0;
  const r = start(3, tiltCanvas(tilts, () => clock()), quietVerdict(), s => { clock = s.now; });
  r.s.advance(9000);
  const sway = r.calls('hang', 3800, 5100).map(e => e.args[0]);
  assert.ok(Math.abs(Math.max(...sway) - 18) <= 0.5, `swing peaks at ${Math.max(...sway)}, want 18`);
  assert.ok(Math.abs(lastOf(r.calls('hang', 3800, 5100)) - 10) <= 0.5, 'rests at 10 for one digit');
  assert.ok(Math.abs(lastOf(r.calls('hang', 0, 7000)) - 10) <= 0.5, 'rests at 10 until 7 s');
  const still = tilts.filter(e => e.t >= 6800 && e.t < 9000).map(e => e.deg);
  assert.ok(still.length > 0 && still.every(d => Math.abs(d - 6) <= 0.01), `angle after 6.8 s is ${Math.min(...still)} to ${Math.max(...still)}, want 6`);
}

function lightChanges() {
  const r = start(16);
  r.s.advance(9000);
  const dark = changesOf(r.calls('power', 3000, 7000), e => e.args[0]);
  const alarm = r.calls('alarm', 3000, 7000).map(e => e.t);
  const first = r.calls('breakTube')[0].t;
  const last = r.calls('breakTube').pop().t;
  const flicker = [];
  for (let t = Math.ceil(first / 400) * 400; t < last; t += 400) flicker.push(t);
  const instants = [...new Set([...dark, ...alarm, ...flicker])].sort((a, b) => a - b);
  for (let w = 3000; w < 7000; w += 16) {
    const n = instants.filter(t => t >= w && t < w + 1000).length;
    assert.ok(n <= 3, `${n} light changes in 1 s at ${w}: ${instants.filter(t => t >= w && t < w + 1000)}`);
  }
}

function numberAboveVerdict() {
  const r = start(16);
  const sway = r.rain.numberRect().width / 2 * Math.sin(TILT);
  [4200, 6000, 9000].forEach(t => {
    r.s.advance(t - r.s.now());
    const n = r.rain.numberRect();
    assert.ok(n.bottom + sway < verdict().top, `number bottom ${n.bottom} at ${t}`);
  });
}

function rgbOf(c) {
  if (c.startsWith('#')) return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  return c.match(/[\d.]+/g).slice(0, 3).map(Number);
}

function hslOf(c) {
  const [r, g, b] = rgbOf(c).map(v => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : 60 * (((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 6) % 6);
  return { h, s, l };
}

const isRedish = c => {
  const { h, s, l } = hslOf(c);
  return (h >= 345 || h <= 20) && s > 0.4 && l > 0.2;
};

function recCanvas(draws, muted) {
  const c = { width: 0, height: 0, style: {} };
  c.getContext = () => recCtx(c, draws, muted);
  return c;
}

function recCtx(canvas, draws, muted) {
  const gradient = () => ({ addColorStop: (_, col) => { canvas.colour = canvas.colour || col; } });
  const rec = c => { if (!muted()) draws.push({ c }); };
  const state = { fillStyle: '#000', font: '10px sans', canvas: { width: 0 } };
  return new Proxy(state, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return gradient;
      if (k === 'measureText') return text => ({ width: 0.6 * pixels(t.font) * String(text).length });
      if (k === 'drawImage') return img => rec(img.colour);
      if (k === 'fill') return () => rec(t.fillStyle);
      return () => any;
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
}

function touchSpy(touches) {
  const vEl = {
    setAttribute: (...a) => touches.push(['set', ...a]),
    removeAttribute: (...a) => touches.push(['remove', ...a])
  };
  Object.defineProperty(vEl, 'textContent', { set: v => touches.push(['text', v]) });
  return vEl;
}

function redDraws(draws, label) {
  const colours = draws.map(d => d.c).filter(c => typeof c === 'string' && Math.max(...rgbOf(c)) >= 40);
  assert.ok(colours.length > 0, `${label}: nothing drawn`);
  colours.forEach(c => assert.ok(isRedish(c), `${label}: ${c} is not red`));
}

function lookRed() {
  const draws = [];
  const touches = [];
  const mute = { on: false };
  const quiet = f => (...a) => {
    mute.on = true;
    try { return f(...a); } finally { mute.on = false; }
  };
  const unrecorded = s => {
    const sceneMake = s.Scene3.make;
    s.Scene3.make = (...a) => {
      const sc = sceneMake(...a);
      return { ...sc, paint: quiet(sc.paint) };
    };
    const pinsMake = s.Pins.make;
    s.Pins.make = (...a) => {
      const p = pinsMake(...a);
      return { ...p, rack: quiet(p.rack), ball: quiet(p.ball), fly: quiet(p.fly) };
    };
  };
  const r = start(16, () => recCanvas(draws, () => mute.on), touchSpy(touches), unrecorded);
  draws.length = 0;
  r.s.advance(16);
  redDraws(draws.splice(0), 'first frame');
  r.s.advance(984);
  draws.length = 0;
  r.s.advance(16);
  redDraws(draws.splice(0), '1 s');
  assert.deepStrictEqual(touches, [], 'verdict untouched before the end');
  r.s.advance(3000);
  const alarms = r.calls('alarm');
  assert.ok(alarms.length > 0, 'alarm lights on');
  assert.strictEqual(alarms.length, 1, 'alarm switched on once');
  near(alarms[0].t, 0);
}

function threeHits() {
  const r = start(3);
  r.s.advance(9000);
  const hits = r.calls('hit', 0, 2700);
  assert.strictEqual(hits.length, 3, `three hits: ${hits.length}`);
  near(hits[0].t, 900, 20);
  near(hits[1].t, 1700, 20);
  near(hits[2].t, 2500, 20);
  assert.deepStrictEqual(r.calls('number', 900, 2700).map(e => e.args[0]), ['1', '2', '3'], 'steps to 3');
  assert.ok(r.calls('number', 2700, 7000).every(e => e.args[0] === '3'), '3 stands');
}

function afterOpening() {
  const r = start(16);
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

const cases = { timeline, threeHits, swing, lightChanges, numberAboveVerdict, lookRed };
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

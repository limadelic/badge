const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const RACKS = 5;
const FLY_MS = 1100;

function ctx(s) {
  const base = { canvas: { width: 0 } };
  return new Proxy(base, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'drawImage') return () => { s.draws++; };
      if (k === 'measureText') return text => ({ width: 6 * String(text).length });
      if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      return () => any;
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
}

const any = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any),
  set: () => true,
  apply: () => any
});

function sandbox(W, H) {
  let clock = 0;
  let frames = [];
  let nextId = 1;
  const s = {
    themePart: (names, part) => part(s, s.document, s.requestAnimationFrame, s.cancelAnimationFrame, s.setTimeout, s.clearTimeout, s.setInterval, s.clearInterval, s.addEventListener, s.removeEventListener, s.matchMedia, s.IntersectionObserver, s.ResizeObserver, s.MutationObserver),
  
    innerWidth: W,
    innerHeight: H,
    devicePixelRatio: 1,
    scrollY: 0,
    draws: 0,
    performance: { now: () => clock },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: f => { frames.push(f); return nextId++; },
    cancelAnimationFrame() {},
    setTimeout() { return 0; },
    clearTimeout() {},
    addEventListener() {},
    removeEventListener() {},
    console,
    document: {
      hidden: false,
      createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx(s) }),
      addEventListener() {},
      removeEventListener() {},
      querySelector: () => null
    }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);
  s.log = { racks: 0, ball: false, knocks: [] };
  s.now = () => clock;
  s.trace = [];
  s.advance = ms => {
    for (let i = 0; i < ms / 32; i++) {
      clock += 32;
      s.log.racks = 0;
      s.log.ball = false;
      s.log.placed = undefined;
      const due = frames;
      frames = [];
      due.forEach(f => f(clock));
      const flying = s.log.knocks
        .filter(k => clock - k.t < FLY_MS)
        .reduce((sum, k) => sum + k.n, 0);
      const moved = s.log.placed !== undefined && s.log.placed !== s.log.prevPlaced;
      s.log.prevPlaced = s.log.placed;
      s.trace.push({ t: clock, parts: s.log.racks * 10 + flying, moving: s.log.ball || flying > 0 || moved || clock < (s.log.burstUntil || 0) });
    }
  };
  return s;
}

function spy(s, p) {
  const out = {};
  Object.keys(p).forEach(k => {
    const f = p[k];
    out[k] = typeof f !== 'function' ? f : (...a) => {
      if (k === 'rack') s.log.racks++;
      if (k === 'ball' && a[1]) s.log.ball = true;
      if (k === 'knock') s.log.knocks.push({ kind: 'knock', t: s.now(), n: a[1].length, place: JSON.stringify(a[0]) });
      if (k === 'blast') s.log.knocks.push({ kind: 'blast', t: s.now(), n: a[1] + a[2], place: JSON.stringify(a[0]) });
      if (k === 'burst') s.log.knocks.push({ kind: 'burst', t: s.now(), n: a[1], place: 'burst' });
      return f(...a);
    };
  });
  return out;
}

const SCRIPTS = FILES.map(f => new vm.Script(fs.readFileSync(DIR + f, 'utf8'), { filename: f }));

function play(W, H, move, ms) {
  const s = sandbox(W, H);
  SCRIPTS.forEach(x => x.runInContext(s));
  const make = s.Pins.make;
  s.Pins.make = () => spy(s, make());
  const makeScene = s.Scene3.make;
  s.Scene3.make = (...a) => {
    const sc = makeScene(...a);
    const ball = sc.ball;
    sc.ball = (ctx, place, spin, state) => {
      s.log.placed = JSON.stringify(place);
      return ball(ctx, place, spin, state);
    };
    return sc;
  };
  const burst = s.Alley.burst;
  s.Alley.burst = (...a) => {
    s.log.burstUntil = s.now() + 1200;
    return burst(...a);
  };
  const band = () => ({ top: H * 0.25, bottom: H * 0.75, height: H * 0.5, left: 0, right: W, width: W });
  s.Rain.start({ getContext: () => ctx(s), width: 0, height: 0, style: {} }, { number: '264', failed: false, band });
  s.Opening = true;
  s.Show.start({ cukes: Array.from({ length: 10 }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: true })), lamps: () => {}, verdict: { setAttribute() {}, removeAttribute() {} }, onEnd: () => {}, move });
  s.advance(ms);
  return s;
}

function run(W, H) {
  const opening = play(W, H, undefined, 7000);
  const after = play(W, H, 'full', 60000);
  const busiest = Math.max(...opening.trace.map(e => e.parts), ...after.trace.filter(e => e.t < 12000).map(e => e.parts));
  const limit = W < 600 ? 160 : 400;
  assert.ok(busiest <= limit, `${W}: parts ${busiest} over ${limit}`);
  for (let w = 1000; w < 7000; w += 500) {
    const inWindow = opening.trace.filter(e => e.t >= w && e.t < w + 500);
    assert.ok(inWindow.some(e => e.moving), `${W}: nothing moves from ${w} to ${w + 500} ms`);
  }
  for (let w = 7000; w < 12000; w += 500) {
    const inWindow = after.trace.filter(e => e.t >= w && e.t < w + 500);
    assert.ok(inWindow.some(e => e.moving), `${W}: nothing moves from ${w} to ${w + 500} ms after the end`);
  }
  const lanes = new Set(after.log.knocks.filter(k => k.kind === 'knock' && k.n > 0).map(k => k.place));
  assert.strictEqual(lanes.size, 5, `${W}: balls hit ${lanes.size} lanes, want 5 with the game rack`);
  console.log(`${W}x${H} busiest parts ${busiest} (limit ${limit}), calm 1 to 7 s and full 7 to 12 s move, 5 lanes hit`);
}

run(390, 844);
run(1280, 800);

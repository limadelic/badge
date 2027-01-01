const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { hit, inside, union, rectBox, label, labelled, recorder, seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
if (N === '2') console.log('*2 files load: each FAIL below is a behaviour fault');
const SCENE = 'Scene3';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 20;
const GROUND = 'rgba(8,6,16,0.88)';
const VIEWS = [{ W: 390, H: 844 }, { W: 1280, H: 800 }];
const RED = process.env.SIDE === 'red';
const FAILURES = RED ? 16 : 0;
const SECONDS = 16;
const FRAME = 32;
const KEEP = [32, 1024, 5024];
const TEXT = ['number', 'sign'];
const BACKGROUND = 'scene';

const labels = { fly: 'fly', ball: 'ball', spots: 'spots', number: 'number', sign: 'sign', strike: 'sign' };

function makeCanvas(draws) {
  let made = 0;
  return () => {
    const isMain = made++ === 0;
    const ctx = recorder(isMain ? draws : null);
    return { width: 0, height: 0, style: {}, getContext: () => ctx };
  };
}

function sandbox(vp) {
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
  
    innerWidth: vp.W,
    innerHeight: vp.H,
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
    for (let i = 0; i < ms / FRAME; i++) {
      clock += FRAME;
      const due = frames;
      frames = [];
      due.forEach(f => f(clock));
      runTimers();
    }
  };
  return s;
}

const wide = vp => vp.W >= 600;
const barOf = vp => () => rectBox(0, 0, vp.W, 48);
const bandOf = vp => () => ({ top: 48, bottom: 328, left: 0, right: vp.W, width: vp.W, height: 280 });
const verdictOf = vp => () => (wide(vp)
  ? { top: 60, bottom: 160, left: Math.round(vp.W * 0.62), right: vp.W - 16, width: vp.W - 16 - Math.round(vp.W * 0.62), height: 100 }
  : { top: 600, bottom: 700, left: 0, right: vp.W, width: vp.W, height: 100 });
const quietVerdict = () => ({ setAttribute() {}, removeAttribute() {} });

const SCRIPTS = FILES.map(f => new vm.Script(fs.readFileSync(DIR + f, 'utf8'), { filename: f }));

function start(failures, draws, wrap = () => {}, vp = VIEWS[0]) {
  const s = sandbox(vp);
  const canvas = makeCanvas(draws);
  s.document.createElement = canvas;
  SCRIPTS.forEach(x => x.runInContext(s));
  const main = canvas();
  wrap(s);
  s.Rain.start(main, { number: String(TESTS), failed: failures > 0, bar: barOf(vp), band: bandOf(vp), passed: verdictOf(vp) });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true; s.Show.start({ cukes, lamps: () => {}, verdict: quietVerdict(), onEnd: () => {} });
  return s;
}


function labelWrap(s) {
  const sceneMake = s[SCENE].make;
  s[SCENE].make = (...a) => {
    const sc = sceneMake(...a);
    label(sc, 'paint', BACKGROUND);
    labelled(sc, { spots: 'spots', ball: 'ball', mirror: 'mirror' });
    return sc;
  };
  const makePins = s.Pins.make;
  s.Pins.make = (...a) => {
    const p = makePins(...a);
    labelled(p, { fly: 'fly', ball: 'ball' });
    return p;
  };
  const makeNeon = s.Neon2.make;
  s.Neon2.make = (...a) => {
    const n = makeNeon(...a);
    labelled(n, labels);
    return n;
  };
}

const ground = d => d.fill === GROUND;
const LOOSE = ['fly', 'ball', 'mirror', 'drawBursts'];
const isLoose = d => LOOSE.includes(d.where);
const isGround = d => (d.fill === GROUND || d.fill === 'rgb(5,7,18)') && d.alpha >= 0.85;
const sampled = (f, t) => t <= 9000 ? f % 6 === 0 : Math.floor(t / 500) > Math.floor((t - FRAME) / 500);

function lightGrey(c) {
  if (typeof c !== 'string') return false;
  let rgb;
  if (c[0] === '#') rgb = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  else if (c.startsWith('rgb')) rgb = c.match(/[\d.]+/g).slice(0, 3).map(Number);
  else return false;
  const hi = Math.max(...rgb);
  const lo = Math.min(...rgb);
  const L = (hi + lo) / 510;
  const S = hi === lo ? 0 : (hi - lo) / 255 / (1 - Math.abs(2 * L - 1));
  return S <= 0.25 && L >= 0.5;
}

const alphaOf = d => (d.fill.startsWith('rgba') ? Number(d.fill.match(/[\d.]+/g)[3]) : 1) * d.alpha;
const bigGrey = (d, failures) => lightGrey(d.fill) && d.box.right - d.box.left > 100 && d.box.bottom - d.box.top > 100 && !(!failures && alphaOf(d) < 0.15);

function watch(failures, vp) {
  const draws = [];
  const s = start(failures, draws, labelWrap, vp);
  const boxes = { bar: barOf(vp)(), verdict: verdictOf(vp)() };
  const watched = { loose: [], grey: [], numbers: {}, at: {} };
  for (let f = 0; f < SECONDS * 1000 / FRAME; f++) {
    const next = (f + 1) * FRAME;
    draws.off = !(sampled(f, next) || KEEP.includes(next));
    draws.length = 0;
    s.advance(FRAME);
    const t = s.now();
    const seen = draws.filter(d => d.visible);
    const nums = seen.filter(d => d.label === 'number');
    if (nums.length) watched.numbers[t] = Math.max(...nums.map(d => d.box.bottom - d.box.top));
    watched.at[t] = { any: draws.some(ground), onVerdict: draws.some(d => ground(d) && hit(d.box, boxes.verdict)) };
    if (!sampled(f, t)) continue;
    draws.filter(d => bigGrey(d, failures)).forEach(d => watched.grey.push({ t, fill: d.fill, box: d.box }));
    const texts = seen.filter(d => TEXT.includes(d.label));
    const words = { ...boxes, text: texts.length ? union(texts.map(d => d.box)) : null };
    if (!failures && t < 4500 + FRAME) delete words.verdict;
    Object.entries(words).forEach(([name, box]) => {
      if (!box) return;
      seen.forEach((d, i) => {
        if (!isLoose(d) || !hit(d.box, box)) return;
        if (seen.some((g, j) => j > i && isGround(g) && hit(g.box, box))) return;
        watched.loose.push({ t, name, part: d.where, box: d.box });
      });
    });
  }
  return watched;
}

const memo = {};
function watched(failures, vp) {
  const key = `${vp.W} ${failures}`;
  memo[key] = memo[key] || watch(failures, vp);
  return memo[key];
}

const pages = () => VIEWS.map(vp => ({ failures: FAILURES, vp, page: `${vp.W} ${RED ? 'red' : 'green'}`, w: watched(FAILURES, vp) }));

function greenHidesGroundAt1s() {
  assert.ok(!watched(0, VIEWS[0]).at[1024].onVerdict, 'no verdict ground on green at 1 s');
}

function greenShowsGroundAt5s() {
  assert.ok(watched(0, VIEWS[0]).at[5024].any, 'ground on green at 5 s');
}

function redShowsGroundAt0s() {
  assert.ok(watched(16, VIEWS[0]).at[FRAME].any, 'ground on red at 0 s');
}

function noBigGrey() {
  const all = [];
  pages().forEach(({ page, w }) => w.grey.forEach(e => all.push({ page, ...e })));
  const groups = {};
  all.forEach(e => {
    const key = `${e.page} ${e.fill}`;
    groups[key] = groups[key] || { count: 0, first: e.t, last: e.t, box: e.box };
    groups[key].last = e.t;
    groups[key].count++;
  });
  assert.deepStrictEqual(groups, {}, 'grey or white fill over 100x100 px');
}

function numberNotSmall(vp) {
  const h = watched(0, vp).numbers;
  const ref = Math.max(...Object.entries(h).filter(([t]) => Number(t) >= 8000).map(([, v]) => v));
  assert.ok(ref > 0, 'number drawn after 8 s');
  const small = Object.entries(h).filter(([t, v]) => Number(t) >= 6400 && v > 0 && v < ref - 0.5);
  assert.deepStrictEqual(small.slice(0, 3), [], `264 under full size after STRIKE in ${vp.W}`);
}

function drawOrder() {
  const order = [];
  const s = start(16, Object.assign([], { off: true }), s => {
    const makeScene = s[SCENE].make;
    s[SCENE].make = (...a) => ['spots', 'mirror', 'ball'].reduce((o, k) => {
      const f = o[k];
      o[k] = (...b) => { order.push(k); return f(...b); };
      return o;
    }, makeScene(...a));
    const makePins = s.Pins.make;
    s.Pins.make = (...a) => {
      const p = makePins(...a);
      const f = p.fly;
      p.fly = (...b) => { order.push('fly'); return f(...b); };
      return p;
    };
    const makeNeon = s.Neon2.make;
    s.Neon2.make = (...a) => {
      const n = makeNeon(...a);
      const f = n.number;
      n.number = (...b) => { order.push('number'); return f(...b); };
      return n;
    };
  });
  let numbers = 0;
  for (let f = 0; f < 600; f++) {
    order.length = 0;
    s.advance(FRAME);
    const at = order.indexOf('number');
    if (at < 0) continue;
    numbers++;
    assert.ok(order.slice(at + 1).every(x => x === 'number'), `frame ${f}: ${order.slice(at).join(',')} drawn after the number`);
  }
  assert.ok(numbers > 0, 'number drawn');
}

function looseParts() {
  const all = [];
  pages().forEach(({ page, w }) => w.loose.forEach(e => all.push({ page, ...e })));
  pages().forEach(({ page }) => {
    const hits = all.filter(e => e.page === page);
    const times = hits.map(e => e.t).filter((t, i, l) => l.indexOf(t) === i);
    console.log(`parts over words ${page}: ${hits.length} faults, ms ${times.join(' ')}`);
  });
  const groups = {};
  all.forEach(e => {
    const key = `${e.page} ${e.name} ${e.part}`;
    groups[key] = groups[key] || { count: 0, first: e.t, box: e.box };
    groups[key].count++;
  });
  assert.deepStrictEqual(groups, {}, 'loose part meets a word with no ground under it');
}

const shared = { noBigGrey, looseParts };
const green = { drawOrder, greenHidesGroundAt1s, greenShowsGroundAt5s };
VIEWS.forEach(vp => {
  green[`numberNotSmall${vp.W}`] = () => numberNotSmall(vp);
});
const cases = Object.assign({}, shared, RED ? { redShowsGroundAt0s } : green);
let bad = false;
Object.entries(cases).forEach(([name, run]) => {
  if (process.env.CASE && name !== process.env.CASE) return;
  try {
    run();
    console.log(name + ' ok');
  } catch (e) {
    bad = true;
    console.log(name + ' FAIL ' + e.message);
  }
});
process.exitCode = bad ? 1 : 0;

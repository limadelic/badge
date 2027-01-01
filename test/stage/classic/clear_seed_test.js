const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { hit, union, rectBox, label, labelled, recorder } = require('./draw_recorder.js');
const RECORDER = require.resolve('./draw_recorder.js');
function freshSeed(k) {
  process.env.SEED = String(k);
  delete require.cache[RECORDER];
  return require(RECORDER).seed;
}
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const TESTS = 20;
const GROUND = 'rgba(8,6,16,0.88)';
const FRAME = 32;
const SEEDS = (process.env.SEEDS || '2,3,5,7').split(',').map(Number);
const FROM = 5000;
const TO = 8000;
const VIEW = { W: 1280, H: 800 };
const FAILURES = 16;

function sandbox(vp, k) {
  let clock = 0;
  let frames = [];
  let timers = [];
  let nextId = 1;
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
    document: { hidden: false, createElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null }
  };
  freshSeed(k)(s);
  s.window = s;
  vm.createContext(s);
  s.now = () => clock;
  s.advance = ms => {
    for (let i = 0; i < ms / FRAME; i++) {
      clock += FRAME;
      const due = frames;
      frames = [];
      due.forEach(f => f(clock));
      timers.filter(t => t.at <= clock).forEach(t => {
        if (!timers.includes(t)) return;
        timers = timers.filter(x => x !== t);
        t.fn();
      });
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

function makeCanvas(draws) {
  let made = 0;
  return () => {
    const isMain = made++ === 0;
    const ctx = recorder(isMain ? draws : null);
    return { width: 0, height: 0, style: {}, getContext: () => ctx };
  };
}

function start(failures, draws, k, vp) {
  const s = sandbox(vp, k);
  const canvas = makeCanvas(draws);
  s.document.createElement = canvas;
  SCRIPTS.forEach(x => x.runInContext(s));
  const sceneMake = s.Scene3.make;
  s.Scene3.make = (...a) => {
    const sc = sceneMake(...a);
    label(sc, 'paint', 'scene');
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
    labelled(n, { number: 'number', sign: 'sign', strike: 'sign' });
    return n;
  };
  s.Rain.start(canvas(), { number: String(TESTS), failed: failures > 0, bar: barOf(vp), band: bandOf(vp), passed: verdictOf(vp) });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: i >= failures }));
  s.Opening = true; s.Show.start({ cukes, lamps: () => {}, verdict: quietVerdict(), onEnd: () => {} });
  return s;
}

const ground = d => d.fill === GROUND;
const LOOSE = ['fly', 'ball', 'mirror', 'drawBursts'];
const isLoose = d => LOOSE.includes(d.where);
const isGround = d => (d.fill === GROUND || d.fill === 'rgb(5,7,18)') && d.alpha >= 0.85;

function faults(failures, vp, k) {
  const draws = [];
  const s = start(failures, draws, k, vp);
  const boxes = { bar: barOf(vp)(), verdict: verdictOf(vp)() };
  const found = [];
  for (let f = 0; f * FRAME <= TO; f++) {
    const t = (f + 1) * FRAME;
    const check = t >= FROM && t <= TO && f % 6 === 0;
    draws.off = !check;
    draws.length = 0;
    s.advance(FRAME);
    if (!check) continue;
    const seen = draws.filter(d => d.visible);
    const texts = seen.filter(d => ['number', 'sign'].includes(d.label));
    const words = { ...boxes, text: texts.length ? union(texts.map(d => d.box)) : null };
    if (!failures && t < 4500 + FRAME) delete words.verdict;
    Object.entries(words).forEach(([name, box]) => {
      if (!box) return;
      seen.forEach((d, i) => {
        if (!isLoose(d) || !(d.alpha > 0) || !hit(d.box, box)) return;
        if (seen.some((g, j) => j > i && isGround(g) && hit(g.box, box))) return;
        found.push({ t, name, part: d.where, label: d.label, box: d.box });
      });
    });
  }
  return found;
}

let failed = false;
const bad = SEEDS.filter(k => {
  const found = faults(FAILURES, VIEW, k);
  if (found.length) console.log('seed ' + k + ' ' + JSON.stringify(found.slice(0, 2)));
  return found.length > 0;
});
console.log(bad.length ? 'red 1280 FAIL seeds ' + bad.join(' ') : 'red 1280 ok seeds ' + SEEDS.join(' '));
process.exitCode = bad.length ? 1 : 0;

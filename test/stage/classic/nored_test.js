const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
if (N === '2') console.log('*2 files load: each FAIL below is a behaviour fault');
const PINS = `pins.js`;
const NEON = `neon.js`;
const FILES = [`scene.js`, NEON, PINS, `alley.js`, `game.js`];
const TESTS = 20;
const W = 390;
const H = 844;
const COLOUR_KEYS = ['fillStyle', 'strokeStyle', 'shadowColor'];

const any = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()),
  set: () => true,
  apply: () => any()
});

const pixels = font => Number(/([\d.]+)px/.exec(String(font))[1]);

let recording = false;
const seen = [];

function gradient() {
  return new Proxy({}, {
    get: (t, k) => (k === 'addColorStop' ? (_, c) => { if (recording) seen.push(c); } : () => any()),
    set: () => true
  });
}

function makeCtx() {
  const state = { fillStyle: '#000', font: '10px sans', canvas: { width: 0 } };
  return new Proxy(state, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 0.6 * pixels(t.font) * String(text).length });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => gradient();
      return () => any();
    },
    set: (t, k, v) => {
      if (recording && COLOUR_KEYS.includes(k)) seen.push(v);
      t[k] = v;
      return true;
    }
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

function start() {
  const s = sandbox();
  s.document.createElement = makeCanvas;
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  s.Rain.start(makeCanvas(), { number: String(TESTS), failed: false, bar, passed: verdict });
  const cukes = Array.from({ length: TESTS }, (_, i) => ({ name: `t${i}`, seconds: 1, passed: true }));
  s.Opening = true;
  s.Show.start({ cukes, lamps: () => {}, verdict: quietVerdict(), onEnd: () => {} });
  return s;
}

function parse(c) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, d => d + d) : hex[1];
    return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255);
  }
  const rgb = /^rgba?\(([^)]+)\)$/.exec(c);
  if (rgb) {
    const [r, g, b] = rgb[1].split(',').map(Number);
    return [r / 255, g / 255, b / 255];
  }
  return null;
}

function hsl(rgb) {
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

const inRed = ({ h, s, l }) => (h >= 345 || h <= 20) && s > 0.4 && l > 0.2;

const isRed = c => {
  const named = /^hsla?\(([\d.]+),\s*([\d.]+)%,\s*([\d.]+)%/.exec(c);
  if (named) return inRed({ h: Number(named[1]), s: named[2] / 100, l: named[3] / 100 });
  const rgb = parse(c);
  if (rgb === null) throw new Error(`cannot read colour ${c}`);
  return inRed(hsl(rgb));
};

function greenHasNoRed() {
  const s = start();
  recording = true;
  for (let sec = 0; sec < 30; sec++) s.advance(1000);
  recording = false;
  assert.ok(seen.length > 0, 'colours were drawn');
  const reds = seen.filter(c => typeof c === 'string' && isRed(c));
  assert.deepStrictEqual(reds, [], 'no red colour drawn on green from 0 to 30 s');
}

const cases = { greenHasNoRed };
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

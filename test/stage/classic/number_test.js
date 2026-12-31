const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`];
const EPS = 0.01;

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

function sandbox(W, H) {
  const s = {
    themePart: (names, part) => part(s, s.document, s.requestAnimationFrame, s.cancelAnimationFrame, s.setTimeout, s.clearTimeout, s.setInterval, s.clearInterval, s.addEventListener, s.removeEventListener, s.matchMedia, s.IntersectionObserver, s.ResizeObserver, s.MutationObserver),
  
    innerWidth: W,
    innerHeight: H,
    devicePixelRatio: 1,
    scrollY: 0,
    performance: { now: () => 0 },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout: fn => { fn(); return 1; },
    clearTimeout() {},
    addEventListener() {},
    removeEventListener() {},
    console,
    document: {
      hidden: false,
      createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => makeCtx() }),
      addEventListener() {},
      removeEventListener() {},
      querySelector: () => null
    }
  };
  s.window = s;
  vm.createContext(s);
  seed(s);
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  return s;
}

function layout(W, H) {
  const phone = W < 600;
  const wide = W >= 900;
  const bar = { left: 0, right: W, top: 0, bottom: wide ? 48 : 88 };
  const verdictTop = phone ? 225 : 260;
  const verdict = wide
    ? { left: W * 0.64, right: W - 16, top: 100, bottom: 132 }
    : { left: 16, right: W - 16, top: verdictTop, bottom: verdictTop + 32 };
  const band = wide ? { top: 48, bottom: H === 800 ? 328 : 448 } : null;
  const card = { left: wide ? W * 0.64 : 16, right: W - 16, top: verdict.bottom + 16, bottom: H };
  return { bar, verdict, card, band };
}

const numberTop = L => L.bar.bottom + (L.band ? 12 : 8);
const numberBottom = L => (L.band ? L.band.bottom - 12 : L.verdict.top - 8);

function scene(W, H, text, failed) {
  const L = layout(W, H);
  const s = sandbox(W, H);
  const rain = s.Rain.start({ getContext: () => makeCtx(), width: 0, height: 0, style: {} },
    { number: text, failed, bar: () => L.bar, passed: () => L.verdict, band: () => L.band });
  return { L, r: rain.numberRect(), m: rain.mirrorRect() };
}

const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function checkNoOverlap(W, H, text, failed) {
  const { L, r, m } = scene(W, H, text, failed);
  const tag = `${W}x${H} ${text} ${failed ? 'red' : 'green'}`;
  assert.ok(r.top >= numberTop(L) - EPS, `${tag}: top ${r.top} under bar`);
  assert.ok(r.bottom <= numberBottom(L) + EPS, `${tag}: bottom ${r.bottom} over band`);
  assert.ok(!overlap(r, L.verdict), `${tag}: number overlaps verdict`);
  assert.ok(!overlap(r, L.card), `${tag}: number overlaps first card`);
  if (W < 600) {
    assert.ok(r.left >= 16 - EPS && r.right <= W - 16 + EPS, `${tag}: left ${r.left} right ${r.right} outside 16 px`);
  }
  return { r, m };
}

function checkMirror(W, H, text) {
  const { L, r, m } = scene(W, H, text, false);
  const tag = `${W}x${H} ${text} mirror`;
  assert.ok(m.left >= r.right - EPS, `${tag}: mirror ${m.left} inside number ${r.right}`);
  assert.ok(m.top >= numberTop(L) - EPS && m.bottom <= numberBottom(L) + EPS, `${tag}: mirror out of band`);
}

const SIZES = [[390, 844], [360, 780], [1280, 800], [1440, 900]];
const TEXTS = ['3', '16', '264', '2421'];

SIZES.forEach(([W, H]) => {
  TEXTS.forEach(text => {
    [false, true].forEach(failed => checkNoOverlap(W, H, text, failed));
  });
  ['3', '16'].forEach(text => checkMirror(W, H, text));
});

[[390, 844], [1280, 800], [1440, 900]].forEach(([W, H]) => {
  ['264', '2421', '3'].forEach(text => {
    const { r } = checkNoOverlap(W, H, text, false);
    console.log(`${W}x${H} ${text} width ${r.width.toFixed(1)} height ${r.height.toFixed(1)} sx ${r.sx.toFixed(2)}`);
  });
});

[[1280, 800], [1440, 900]].forEach(([W, H]) => {
  const { r } = checkNoOverlap(W, H, '12345', false);
  assert.ok(r.height >= 200 - EPS || r.right >= W * 0.58 + 32 - EPS, `${W}x${H} 12345 height ${r.height} short and not full width`);
});

function fixedRect(W, H) {
  const L = layout(W, H);
  const s = sandbox(W, H);
  const rain = s.Rain.start({ getContext: () => makeCtx(), width: 0, height: 0, style: {} }, { number: '0', failed: false, bar: () => L.bar, passed: () => L.verdict, band: () => L.band });
  const first = rain.numberRect();
  const key = r => [r.left, r.top, r.width, r.height].join(' ');
  s.Alley.number('264', {});
  assert.strictEqual(key(rain.numberRect()), key(first), `${W}x${H} rect moves at 264`);
  s.Alley.number('STRIKE', {});
  assert.strictEqual(key(rain.numberRect()), key(first), `${W}x${H} rect moves at STRIKE`);
  if (W >= 900) {
    assert.ok(first.right <= W - 220 + EPS, `${W}x${H} right ${first.right} over window minus 220`);
    assert.ok(first.left + first.width * 1.15 <= W - 220 + EPS, `${W}x${H} entry 1.15 goes over`);
  }
}

[[390, 844], [900, 800], [1280, 800], [1440, 900]].forEach(([W, H]) => fixedRect(W, H));

console.log('number_test ok');

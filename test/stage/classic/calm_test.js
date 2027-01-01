const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const { seed } = require('./draw_recorder.js');
const DIR = process.argv[2];
const N = '4';
const FILES = [`scene.js`, `neon.js`, `pins.js`, `alley.js`, `game.js`];
const any = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()),
  set: () => true,
  apply: () => any()
});
const round = v => Math.round(v * 10) / 10;
const spotDraw = d => d.length === 5 && Math.abs(d[2] - 2 * d[3]) < 0.2 && Math.abs(d[0] + d[2] / 2) < 0.2 && Math.abs(d[1] + d[3] / 2) < 0.2;
const pale = c => c === '#fff' || c === 'white' || (String(c).startsWith('rgb') && String(c).match(/\d+(\.\d+)?/g).slice(0, 3).every(v => Number(v) >= 200));
const washes = (frames, W, H) => frames.flatMap((f, i) => f.filter(d => d.length === 6 && d[2] * d[3] > W * H / 3 && d[4] > 0.15 && pale(d[5])).map(d => [i, d]));
const spotClips = [];
const isSpot = (x, y, w, h) => Math.abs(w - 2 * h) < 0.01 && Math.abs(x + w / 2) < 0.01 && Math.abs(y + h / 2) < 0.01;
function recCtx(frames) {
  const st = { globalAlpha: 1, font: '10px sans' };
  let path = [];
  let clip = [];
  const saved = [];
  return new Proxy({}, {
    get: (t, k) => {
      if (k in st) return st[k];
      if (k === 'clearRect') return () => frames.push([]);
      if (k === 'drawImage') return (img, x, y, w, h) => {
        if (isSpot(x, y, w, h)) spotClips.push(clip);
        frames[frames.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha]);
      };
      if (k === 'fillRect') return (x, y, w, h) => frames[frames.length - 1].push([round(x), round(y), round(w), round(h), st.globalAlpha, st.fillStyle]);
      if (k === 'beginPath') return () => { path = []; };
      if (k === 'rect') return (x, y, w, h) => path.push({ left: x, top: y, right: x + w, bottom: y + h });
      if (k === 'clip') return () => { clip = path.slice(); };
      if (k === 'save') return () => saved.push(clip);
      if (k === 'restore') return () => { if (saved.length) clip = saved.pop(); };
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
  const listeners = [];
  const docListeners = {};
  const cancelled = new Set();
  const s = {
    themePart: (names, part) => part(s, s.document, s.requestAnimationFrame, s.cancelAnimationFrame, s.setTimeout, s.clearTimeout, s.setInterval, s.clearInterval, s.addEventListener, s.removeEventListener),
    innerWidth: W,
    innerHeight: H,
    devicePixelRatio: 1,
    scrollY: 0,
    performance: { now: () => clock },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: f => { frames.push(f); return nextId++; },
    cancelAnimationFrame() {},
    setTimeout: (fn, ms) => { const id = nextId++; timers.push({ at: clock + ms, fn, id }); return id; },
    setInterval: (fn, ms) => {
      const id = nextId++;
      const tick = () => {
        fn();
        timers.push({ at: clock + ms, fn: tick, id });
      };
      timers.push({ at: clock + ms, fn: tick, id });
      return id;
    },
    clearInterval: id => { cancelled.add(id); },
    clearTimeout: id => { cancelled.add(id); },
    addEventListener: (type, fn) => listeners.push({ type, fn }),
    removeEventListener: (type, fn) => { const i = listeners.findIndex(l => l.type === type && l.fn === fn); if (i >= 0) listeners.splice(i, 1); },
    dispatchEvent: e => { listeners.filter(l => l.type === e.type).forEach(l => l.fn(e)); return true; },
    Event: class { constructor(type) { this.type = type; } },
    console,
    document: { hidden: false, createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => any() }), addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); }, removeEventListener(type, fn) { docListeners[type] = (docListeners[type] || []).filter(f => f !== fn); }, querySelector: () => null }
  };
  s.window = s;
  s.docListeners = docListeners;
  s.setCalm = ({ move }) => { s.Calm = { size: 1, move }; s.dispatchEvent(new s.Event('calm')); };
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
      ready.forEach(t => { if (!cancelled.has(t.id)) t.fn(); });
    }
  };
  return s;
}
const bar = () => ({ top: 40, bottom: 80, left: 0, right: 390, width: 390, height: 40 });
const verdict = () => ({ top: 600, bottom: 700, left: 0, right: 390, width: 390, height: 100 });

const TAP = { target: { tagName: 'CANVAS', closest: () => null } };

let reduceMotion = false;
function start(W, failures, move, noBall, opening) {
  spotClips.length = 0;
  const s = sandbox(W, 844);
  if (reduceMotion) s.matchMedia = () => ({ matches: true });
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  s.sparks = 0;
  const shell = s.Alley.shell;
  s.Alley.shell = (...a) => { s.sparks++; return shell(...a); };
  s.balls = 0;
  let prev = null;
  const ball = s.Alley.ball;
  s.Alley.ball = b => { if (b !== null && prev === null) s.balls++; prev = b; return ball(b); };
  if (noBall) {
    const make = s.Scene3.make;
    s.Scene3.make = (...a) => Object.assign(make(...a), { mirror() {} });
  }
  const frames = [];
  const canvas = { width: 0, height: 0, style: {}, getContext: () => recCtx(frames) };
  const el = { removeAttribute() {}, setAttribute() {} };
  let ended = 0;
  s.Rain.start(canvas, { number: String(failures || 10), failed: failures > 0, bar, passed: verdict });
  s.Opening = opening === true;
  s.Show.start({ cukes: Array.from({ length: Math.max(10, failures) }, (_, i) => ({ passed: i >= failures })), lamps: () => {}, verdict: el, onEnd: () => { ended++; }, onWave: () => {}, move });
  s.advance(8000);
  return { s, ended, frames };
}

function offCase(W, failures) {
  const { s, ended, frames } = start(W, failures, 'off');
  const name = `${W} off ${failures}`;
  const from = frames.length;
  s.advance(5000);
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  assert.strictEqual(ended, 1, `${name}: onEnd once, got ${ended}`);
  assert.strictEqual(frames.length - from, 0, `${name}: frames in 5 s`);
  console.log(`${name} ok`);
}

function calmCase(W, failures) {
  const { s, ended, frames } = start(W, failures, 'calm', true);
  const name = `${W} calm ${failures}`;
  const from = frames.length;
  s.advance(5000);
  const window = frames.slice(from);
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  assert.strictEqual(ended, 1, `${name}: onEnd once, got ${ended}`);
  assert.strictEqual(s.sparks, 0, `${name}: no spark in calm`);
  assert.ok(window.length >= 50 && window.length <= 110, `${name}: frames in 5 s, got ${window.length}`);
  const hz = window.map(f => f.filter(d => d.length === 5 && d[2] === round(0.6 * W) && d[1] === round(0.2 * 844)));
  hz.forEach((h, i) => assert.strictEqual(h.length, 1, `${name}: one haze at frame ${i}`));
  hz.forEach((h, i) => assert.ok(h[0][4] <= 0.06, `${name}: haze alpha at frame ${i}`));
  hz.slice(1).forEach((h, i) => assert.ok(Math.abs(h[0][0] - hz[i][0][0]) <= 0.25 * W * 0.05 + 1, `${name}: haze step at frame ${i + 1} within 0.25 W px/s`));
  assert.ok(spotClips.length > 0, `${name}: spots are drawn`);
  assert.ok(spotClips.every(c => c.some(r => r.left === 0 && r.top === 0 && r.right === W && r.bottom === bar().bottom) && c.some(r => r.top === 600 && r.bottom === 700) && c.length >= 4), `${name}: every spot is clipped off the bar, the number and the card`);
  const rest = window.map(f => JSON.stringify(f.filter(d => !spotDraw(d) && d[4] !== 0.06)));
  assert.strictEqual(new Set(rest).size, 1, `${name}: everything but spots and the sweeping haze stands still`);
  console.log(`${name} ok, frames ${window.length}`);
}

function cycleCase(W) {
  const { s, frames } = start(W, 0, 'off');
  const name = `${W} cycle`;
  let from = frames.length;
  s.advance(2000);
  assert.strictEqual(frames.length - from, 0, `${name}: off stays still`);
  s.setCalm({ move: 'calm' });
  from = frames.length;
  s.advance(3000);
  assert.ok(frames.length - from >= 30, `${name}: calm starts, got ${frames.length - from}`);
  s.setCalm({ move: 'off' });
  from = frames.length;
  s.advance(3000);
  assert.strictEqual(frames.length - from, 0, `${name}: off stops`);
  console.log(`${name} ok`);
}

function tapCase(W, failures) {
  const { s, frames } = start(W, failures, 'calm');
  s.Live.start({ failed: failures > 0 });
  const name = `${W} tap calm ${failures}`;
  const rolls = failures === 0 ? 1 : 0;
  s.docListeners.click.forEach(f => f(TAP));
  s.advance(1000);
  assert.strictEqual(s.balls, rolls, `${name}: one tap starts ${rolls ? 'one' : 'no'} ball`);
  s.advance(6000);
  const from = frames.length;
  s.advance(3000);
  const window = frames.slice(from).map(f => f.filter(d => d.length === 5 && d[4] <= 0.05));
  assert.ok(window.length >= 30, `${name}: drift goes on, got ${window.length}`);
  window.forEach((p, i) => {
    if (i === 0) return;
    const q = window[i - 1];
    assert.strictEqual(p.length, q.length, `${name}: same spots in each frame`);
    p.forEach((d, j) => assert.ok(Math.abs(d[0] - q[j][0]) <= 1 && Math.abs(d[1] - q[j][1]) <= 1, `${name}: no jump over 1 px`));
  });
  assert.strictEqual(s.sparks, 0, `${name}: no spark in calm`);
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  console.log(`${name} ok`);
}

function offAfterTapCase(W) {
  const still = start(W, 0, 'off');
  const snap = picture => JSON.stringify(picture, function (k, v) { return typeof v === 'number' && k !== '4' ? Math.floor(v) : v; });
  const stillPicture = snap(still.frames[still.frames.length - 1]);
  const { s, frames } = start(W, 0, 'calm');
  const name = `${W} tap calm, off after 0.5 s green`;
  s.Live.start({ failed: false });
  s.docListeners.click.forEach(f => f(TAP));
  s.advance(500);
  assert.strictEqual(s.balls, 1, `${name}: the ball rolls at the change`);
  s.setCalm({ move: 'off' });
  const from = frames.length;
  s.advance(5000);
  assert.ok(frames.length - from <= 1, `${name}: at most one more picture, got ${frames.length - from}`);
  const quiet = frames.length;
  s.advance(5000);
  assert.strictEqual(frames.length - quiet, 0, `${name}: 0 frames in the next 5 s`);
  assert.strictEqual(snap(frames[frames.length - 1]), stillPicture, `${name}: the last picture is the still picture`);
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  console.log(`${name} ok`);
}

function mountCase(W, failures, move) {
  const s = sandbox(W, 844);
  FILES.forEach(f => vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), s, { filename: f }));
  const frames = [];
  const canvas = { width: 0, height: 0, style: {}, getContext: () => recCtx(frames) };
  const el = { removeAttribute() {}, setAttribute() {} };
  const name = `${W} ${failures ? 'red' : 'green'} mount ${move}`;
  s.Calm = { size: 1, move };
  s.Rain.start(canvas, { number: String(failures || 10), failed: failures > 0, bar, passed: verdict });
  const cukes = Array.from({ length: 10 }, (_, i) => ({ passed: i >= failures }));
  s.Show.start({ cukes, lamps: () => {}, verdict: el, onEnd: () => s.Live.start({ failed: failures > 0 }), onWave: () => {} });
  s.Show.finish();
  s.advance(5000);
  const first = frames.length;
  s.advance(13000);
  const total = frames.length;
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  if (move === 'off') {
    assert.strictEqual(total, 1, `${name}: 1 picture in 18 s, got ${total}`);
  } else {
    assert.ok(first >= 50 && first <= 110, `${name}: pictures in 5 s, got ${first}`);
    assert.ok(total - first >= 50, `${name}: still moving in the last 13 s, got ${total - first}`);
  }
  console.log(`${name} ok: pictures in 5 s ${first}, in 18 s ${total}`);
}

function fullSpotCase(W) {
  const { s, frames } = start(W, 0, 'full', true, true);
  const name = `${W} full spots`;
  assert.ok(new Set(frames.slice(-50).map(f => JSON.stringify(f))).size > 1, `${name}: still moves`);
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  assert.ok(frames.length > 0, `${name}: pictures drawn`);
  assert.ok(spotClips.length > 0, `${name}: spots are drawn`);
  assert.ok(spotClips.every(c => c.some(r => r.left === 0 && r.top === 0 && r.right === W && r.bottom === bar().bottom) && c.some(r => r.top === 600 && r.bottom === 700)), `${name}: every spot is clipped off the bar and the card`);
  console.log(`${name} ok`);
}

function reducedCase(W) {
  reduceMotion = true;
  const { s, frames } = start(W, 0, 'calm', true);
  reduceMotion = false;
  const name = `${W} reduced motion`;
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  const from = frames.length;
  s.advance(5000);
  assert.strictEqual(frames.length - from, 0, `${name}: no frame loop after the picture`);
  console.log(`${name} ok`);
}

[0, 3].forEach(n => assert.deepStrictEqual(washes(start(390, n, 'calm', true).frames, 390, 844), [], `red or green ${n}: no pale wash`));

function offRollCase(W, wait) {
  const still = start(W, 0, 'off');
  const snap = picture => JSON.stringify(picture, function (k, v) { return typeof v === 'number' && k !== '4' ? Math.floor(v) : v; });
  const stillPicture = snap(still.frames[still.frames.length - 1]);
  const { s, frames } = start(W, 0, 'calm');
  const name = `${W} tap, off after ${wait} ms`;
  s.Live.start({ failed: false });
  s.docListeners.click.forEach(f => f(TAP));
  s.advance(wait);
  s.setCalm({ move: 'off' });
  const from = frames.length;
  s.advance(10000);
  assert.ok(frames.length - from <= 1, `${name}: at most the end picture in 10 s, got ${frames.length - from}`);
  assert.strictEqual(snap(frames[frames.length - 1]), stillPicture, `${name}: the last picture is the still picture`);
  assert.strictEqual(s.errors.length, 0, `${name}: no frame errors`);
  s.setCalm({ move: 'calm' });
  const balls = s.balls;
  s.docListeners.click.forEach(f => f(TAP));
  s.advance(100);
  assert.strictEqual(s.balls - balls, 1, `${name}: back to calm, a tap rolls again`);
  console.log(`${name} ok`);
}

[390, 1280].forEach(W => {
  reducedCase(W);
  offRollCase(W, 0);
  offRollCase(W, 2000);
  offCase(W, 0);
  fullSpotCase(W);
  offAfterTapCase(W);
  mountCase(W, 0, 'calm');
  mountCase(W, 3, 'calm');
  mountCase(W, 0, 'off');
  mountCase(W, 3, 'off');
  calmCase(W, 0);
  calmCase(W, 3);
  tapCase(W, 0);
  tapCase(W, 3);
  cycleCase(W);
});
console.log('calm_test ok');

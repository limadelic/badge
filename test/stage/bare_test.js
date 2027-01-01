const fs = require('fs');
const path = require('path');
const { stand, element, clock } = require('./stand');
const { seed } = require('./classic/draw_recorder');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const green = JSON.parse(fs.readFileSync(path.join(__dirname, 'storm', 'run.json'), 'utf8'));
const red = JSON.parse(fs.readFileSync(path.join(__dirname, 'storm', 'red.json'), 'utf8'));
const FRAME = 33;
const HEIGHT = 800;
const failures = [];
const check = (name, fn) => {
  try { fn(); console.log(`ok ${name}`); } catch (e) { failures.push(name); console.log(`red ${name}: ${e.message}`); }
};

const box = (left, top, right, height) => ({ left, top, right, bottom: top + height, width: right - left, height });

const classSet = () => {
  const set = new Set();
  return {
    add: c => set.add(c),
    remove: c => set.delete(c),
    toggle: (c, on) => {
      const v = on ?? !set.has(c);
      if (v) set.add(c); else set.delete(c);
      return v;
    },
    contains: c => set.has(c)
  };
};

const laid = (e, width) => {
  const page = 48 + 0.2143 * width + 16;
  if (e.tag === 'header') return box(0, 0, width, 48);
  if (e.className === 'verdict') return box(32, page - 17 - 31, 411, 31);
  if (e.className === 'page') return box(0, page, width, 2000);
  return null;
};

const FIX = {
  'matrix/cukes.js': text => text
    .replace('const rain = window.Rain?.start(canvas, {', 'const rain = globalThis.__rainApi = window.Rain?.start(globalThis.__rainCanvas = canvas, globalThis.__rainOpts = {'),
  'matrix/storm.js': text => text
    .replace('const start = o => {', 'const start = o => { globalThis.__stormOpts = o;')
    .replace('window.Storm = {start, open, stop, probe};', m => `${m} globalThis.__storm = window.Storm;`)
    .replace('st.error = e;', 'st.error = e; globalThis.__stormErr = e;'),
};

const ctxOf = owner => new Proxy({ globalAlpha: 1 }, {
  get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'measureText') return text => ({ width: 8 * String(text).length });
    if (k === 'drawImage') return (src, ...a) => owner.draws.push({ n: a.length, x: a.length === 4 ? a[0] : a[4], y: a.length === 4 ? a[1] : a[5] });
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
    return () => {};
  },
  set: (t, k, v) => { t[k] = v; return true; }
});

function world(width, { run = green, number = false, calm = 'calm', bar = 0 } = {}) {
  const { window, load } = stand();
  seed(window);
  const clk = clock(window);
  const full = () => ({ left: 0, top: 0, right: width, bottom: HEIGHT, width, height: HEIGHT });
  Object.assign(window.document.documentElement, { clientWidth: width - bar, clientHeight: HEIGHT });
  Object.assign(window, {
    innerWidth: width,
    innerHeight: HEIGHT,
    localStorage: { getItem: () => null, setItem() {} },
    DOMRect: class {
      constructor(x = 0, y = 0, w = 0, h = 0) {
        Object.assign(this, { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h });
      }
    }
  });
  window.document.body.classList = classSet();
  window.document.createElement = tag => {
    const e = element(tag);
    e.classList = classSet();
    e.matches = () => false;
    e.getBoundingClientRect = () => laid(e, width) || full();
    if (tag === 'canvas') {
      e.draws = [];
      e.getContext = () => (e.ctx = e.ctx || ctxOf(e));
    }
    return e;
  };
  parts.scripts
    .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
    .forEach(s => {
      const text = fs.readFileSync(path.join(stage, s.file), 'utf8');
      load(path.join(stage, s.file), (FIX[s.file] || (t => t))(text));
    });
  window.Calm = { move: calm, size: 1 };
  if (number) window.WALLS.matrix.number = true;
  const header = element('header');
  header.getBoundingClientRect = () => laid(header, width);
  window.THEMES.matrix.mount(element('div'), run, { bar: header, search: element('input'), kind: 'cukes' });
  return { window, clk };
}

function sweep(w, seconds) {
  const box = w.window.__rainApi.numberRect();
  const draws = [];
  for (let t = 0; t < seconds * 1000; t += FRAME) {
    w.clk.step(FRAME);
    draws.push(...w.window.__rainCanvas.draws.splice(0));
  }
  return {
    numbers: draws.filter(d => d.n === 4).length,
    inBox: draws.filter(d => d.n === 8 && d.x >= box.left && d.x <= box.right && d.y >= box.top && d.y <= box.bottom).length
  };
}

const at900 = sweep(world(900), 3);
const at899 = sweep(world(899), 3);
const big = sweep(world(1280, { number: true }), 3);

check('no number is drawn at 900', () => {
  if (at900.numbers !== 0) throw new Error(`${at900.numbers} number draws`);
});
check('the number is drawn at 899', () => {
  if (at899.numbers === 0) throw new Error('no number draw');
});
check('the number is drawn at 1280 when the wall has number true', () => {
  if (big.numbers === 0) throw new Error('no number draw');
});
check('a drop may be drawn where the number was at 900', () => {
  if (at900.inBox === 0) throw new Error('no drop in the number box');
});
check('erase gets the four screens and the verdict at 1280', () => {
  const n = world(1280).window.__rainOpts.keepOut().length;
  if (n !== 5) throw new Error(`${n} polygons`);
});
check('erase gets nothing at 899', () => {
  const n = world(899).window.__rainOpts.keepOut().length;
  if (n !== 0) throw new Error(`${n} polygons`);
});
check('erase draws the screens on the page, not the window, with a bar', () => {
  const w = world(1280, { bar: 15 });
  const got = w.window.__rainOpts.keepOut()[3][1][0];
  const want = w.window.WALLS.matrix.screens[3][1][0] / 100 * 1265;
  if (Math.abs(got - want) > 0.5) throw new Error(`${got} vs ${want}`);
});
check('storm zones take the screens at 1280', () => {
  const n = world(1280, { calm: 'full' }).window.__stormOpts.zones().length;
  if (n !== 5) throw new Error(`${n} zones`);
});
check('storm zones take only the verdict at 899', () => {
  const n = world(899, { calm: 'full' }).window.__stormOpts.zones().length;
  if (n !== 1) throw new Error(`${n} zones`);
});
for (const [name, run] of [['green', green], ['red', red]]) {
  check(`storm with no box runs 100 frames at 900 ${name}`, () => {
    const w = world(900, { run, calm: 'full' });
    if (w.window.__stormOpts.box() !== null) throw new Error('box is not null');
    w.window.__storm.open();
    for (let i = 0; i < 100; i++) w.clk.step(FRAME);
    if (w.window.__stormErr) throw w.window.__stormErr;
  });
}

if (failures.length) process.exitCode = 1;

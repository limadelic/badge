const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const green = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const red = JSON.parse(fs.readFileSync(path.join(shared, '../../../../test/stage/storm/red.json'), 'utf8'));
const redWith = n => ({ ...red, total: n, passed: 0, failed: n, tree: [{ type: 'folder', name: 'cli', count: n, seconds: 1, status: 'failed', children: [{ type: 'file', name: 'Login', count: n, seconds: 1, status: 'failed', children: Array.from({ length: n }, (_, i) => ({ type: 'scenario', name: `s ${i}`, status: 'failed', seconds: 0.1, steps: [{ keyword: 'Then', text: 'x', status: 'failed' }], keyword: 'Scenario', line: i + 1, error: 'boom' })) }] }] });
const failures = [];
const check = (name, fn) => {
  try { fn(); console.log(`ok ${name}`); } catch (e) { failures.push(name); console.log(`red ${name}: ${e.message}`); }
};

const hooks = {
  'matrix/show.js': text => text.replace('p.live = true;', 'p.live = true; if (globalThis.__sparks) globalThis.__sparks.push(globalThis.__now || 0);'),
  'matrix/rain.js': text => text.replace('    value: (text, now) => {', '    value: (text, now) => { (globalThis.__vals = globalThis.__vals || []).push(String(text));').replace('    const drawNumber = b => {', 'const drawNumber = b => { (globalThis.__shown = globalThis.__shown || []).push([globalThis.__now, shownText]);').replace('    mood: name => S.mood?.(name),', '    mood: name => { (globalThis.__moods = globalThis.__moods || []).push(name ?? \'default\'); return S.mood?.(name); },'),
};

function hook(file) {
  const key = path.relative(stage, file);
  if (!hooks[key]) return file;
  const dir = path.join(os.tmpdir(), 'calm-hooked');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, key.replace('/', '-'));
  fs.writeFileSync(out, hooks[key](fs.readFileSync(file, 'utf8')));
  return out;
}

const maxOf = a => a.reduce((m, v) => Math.max(m, v), 0);
const px = font => parseFloat((/(\d+(?:\.\d+)?)px/.exec(font || '') || [0, 0])[1]);
const near = c => {
  const m = /#([0-9a-f]{6})|rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(c || '');
  if (!m) return false;
  const v = m[1] ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [m[2], m[3], m[4]].map(Number);
  return Math.min(...v) >= 200 && Math.max(...v) - Math.min(...v) < 40;
};

function world(width, calm, number = false) {
  const fs2 = require('./stand').stand();
  const { window, load } = fs2;
  let now = 0;
  let seq = 0;
  const frames = new Map();
  const timers = new Map();
  const canvases = [];
  const doc = window.document;
  const listeners = [];
  const draws = [];
  const inner = [];
  const values = [];
  const moods = [];
  const later = (cb, ms, every) => {
    seq++;
    timers.set(seq, { at: now + ms, cb, every });
    return seq;
  };
  const ctxOf = owner => new Proxy({ globalAlpha: 1, font: '', fillStyle: '' }, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 6 * String(text).length });
      if (k === 'setTransform') return (a = 1) => { t.scale = a; };
      if (k === 'fillText') return text => { owner.eff = Math.max(owner.eff || 0, px(t.font) * (t.scale || 1)); owner.fill = t.fillStyle; owner.fills = (owner.fills || []).concat([t.fillStyle]); owner.glyph = t.textAlign === 'center'; };
      if (k === 'drawImage') return (src, ...a) => {
        if (owner.id !== 'rain' && a.length >= 8) inner.push(now);
        if (owner.id !== 'rain' || !src || !src.tag) return;
        const sw = src.width, sh = src.height;
        if (a.length >= 8) {
          const [sx, sy, cw, ch, dx, dy, dw, dh] = a;
          draws.push({ now, src, cw, ch, dx, dy, dw, dh, alpha: t.globalAlpha, fill: src.fill, eff: src.eff, mixed: src.fills || [] });
        } else {
          draws.push({ now, src, dx: a[0], dy: a[1], dw: a[2], dh: a[3], alpha: t.globalAlpha, fill: src.fill, eff: src.eff, number: true });
        }
      };
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
  window.innerWidth = width;
  window.innerHeight = 800;
  window.Calm = calm;
  window.Opening = true;
  window.Event =class { constructor(type) { this.type = type; } };
  window.DOMRect = class {
    constructor(x = 0, y = 0, w = 0, h = 0) {
      Object.assign(this, { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h });
    }
  };
  window.IntersectionObserver = class {
    constructor() { this.targets = new Set(); }
    observe(t) { this.targets.add(t); }
    unobserve(t) { this.targets.delete(t); }
    disconnect() { this.targets.clear(); }
  };
  window.addEventListener = (type, fn) => listeners.push({ type, fn });
  window.removeEventListener = (type, fn) => {
    const i = listeners.findIndex(l => l.type === type && l.fn === fn);
    if (i >= 0) listeners.splice(i, 1);
  };
  window.dispatchEvent = e => listeners.filter(l => l.type === e.type).forEach(l => l.fn(e));
  window.performance = { now: () => now };
  let rafs = 0;
  window.requestAnimationFrame = cb => { seq++; rafs++; frames.set(seq, cb); return seq; };
  window.cancelAnimationFrame = id => { frames.delete(id); };
  window.setTimeout = (cb, ms = 0) => later(cb, ms, null);
  window.setInterval = (cb, ms = 0) => later(cb, ms, ms);
  window.clearTimeout = id => { timers.delete(id); };
  window.clearInterval = id => { timers.delete(id); };
  doc.createElement = tag => {
    const e = element(tag);
    if (tag === 'section') e.getBoundingClientRect = () => new window.DOMRect(0, 0, width, 400);
    e.remove = () => { e.removed = true; };
    e.after = n => { n.afterOf = e; };
    e.matches = () => false;
    if (tag === 'canvas') {
      canvases.push(e);
      e.getContext = () => ctxOf(e);
    }
    return e;
  };
  doc.querySelector = sel => (sel === '#rain' ? canvases.find(c => c.id === 'rain') || null : element('div'));
  let rain = null;
  Object.defineProperty(window, 'Rain', {
    configurable: true,
    get: () => rain,
    set: v => {
      rain = v;
      const value = v.value, mood = v.mood;
      v.value = (x, now2) => { values.push(String(x)); return value(x, now2); };
      v.mood = name => { moods.push(name ?? 'default'); return mood(name); };
    }
  });
  parts.scripts
    .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(hook(path.join(stage, s.file))));
  if (number) window.WALLS.matrix.number = true;
  const fire = () => {
    for (const [id, t] of timers) {
      if (t.at > now) continue;
      if (t.every) t.at = now + t.every;
      else timers.delete(id);
      t.cb();
    }
  };
  const run = to => {
    while (now < to) {
      now += 16;
      window.__now = now;
      fire();
      const due = [...frames.values()];
      frames.clear();
      due.forEach(cb => cb(now));
    }
  };
  const storm = () => canvases.find(c => !c.removed && /z-index/.test(c.style.cssText || ''));
  return {
    run,
    storm,
    draws,
    inner,
    get values() { return window.__vals || []; },
    get moods() { return window.__moods || []; },
    listeners,
    mount: report => window.THEMES.matrix.mount(element('div'), report, { bar: element('header'), search: element('input'), kind: 'cukes' }),
    unmount: () => window.THEMES.matrix.unmount(),
    dispatch: (type, next) => { window.Calm = next; window.dispatchEvent(new window.Event(type)); },
    now: () => now,
    rafCount: () => rafs,
    window,
  };
}

const letters = (ds, from, to) => ds.filter(d => d.now >= from && d.now < to && !d.number && d.dw > 0);
const lettersPx = ds => ds.map(d => (d.eff || 0) * (d.dh / (d.ch || 1)));
const sparksIn = (list, from, to) => list.filter(t => t >= from && t < to).length;

for (const width of [1280, 390]) {
  const tag = `${width}`;
  const w = world(width, { size: 1, move: 'calm' });
  w.mount(green);
  w.run(25000);
  const after = letters(w.draws, 7200, 25000);
  const px1 = lettersPx(after);
  check(`${tag} calm: largest letter ${width === 1280 ? 14 : 12} px after opening`, () => assert.ok(maxOf(px1) <= (width === 1280 ? 14 : 12), `max ${maxOf(px1)}`));
  console.log(`${tag} calm: letters after 6 s = ${after.length}, largest px = ${maxOf(px1).toFixed(2)}`);
  const col20 = new Set(letters(w.draws, 20000, 21000).map(d => d.dx));
  console.log(`${tag} calm: distinct columns in second 20 = ${col20.size}`);
  const maxAlpha = maxOf(after.map(d => d.alpha));
  check(`${tag} calm: highest letter alpha 0.35`, () => assert.ok(maxAlpha <= 0.35, `alpha ${maxAlpha}`));
  console.log(`${tag} calm: highest letter alpha = ${maxAlpha}`);
  check(`${tag} calm: no white letter`, () => assert.ok(!after.some(d => near(d.fill)), 'white letter'));
  check(`${tag} calm: no rain inside the digits`, () => assert.equal(w.inner.length, 0, `${w.inner.length} glyph draws`));
  const edge = letters(w.draws, 7200, 25000);
  const lefts = edge.map(d => d.dx), rights = edge.map(d => d.dx + d.dw);
  console.log(`${tag} edges: min left ${lefts.reduce((m, v) => Math.min(m, v), Infinity).toFixed(2)} max right ${maxOf(rights).toFixed(2)} width ${width}`);
  check(`${tag} calm: letters lie whole inside the page`, () => assert.ok(lefts.reduce((m, v) => Math.min(m, v), Infinity) >= 0 && maxOf(rights) <= width, `left ${lefts.reduce((m, v) => Math.min(m, v), Infinity)} right ${maxOf(rights)}`));
  w.unmount();
  const wn = world(width, { size: 1, move: 'calm' }, width === 1280);
  wn.mount(green);
  wn.run(25000);
  const big = wn.draws.filter(d => d.number);
  console.log(`${tag} calm: number draws = ${big.length}, last at ${big.length ? big[big.length - 1].now : 'none'} ms, px ${big.length ? big[big.length - 1].dh.toFixed(0) : 0}`);
  check(`${tag} calm: two frames of the number after its last digit are equal`, () => {
    const last = wn.draws.filter(d => d.number).slice(-2);
    assert.equal(last.length, 2, 'fewer than two number frames');
    assert.deepEqual([last[0].dx, last[0].dy, last[0].dw, last[0].dh], [last[1].dx, last[1].dy, last[1].dw, last[1].dh]);
  });
  wn.unmount();
  check(`${tag} calm: no calm listener after unmount`, () => assert.equal(w.listeners.filter(l => l.type === 'calm').length, 0, 'listener left'));

  const d = world(width, undefined);
  d.mount(green);
  d.run(25000);
  const defPx = lettersPx(letters(d.draws, 6000, 25000));
  check(`${tag} no window.Calm: default letters ${width === 1280 ? 14 : 12} px and no storm`, () => {
    assert.ok(maxOf(defPx) <= (width === 1280 ? 14 : 12), `max ${maxOf(defPx)}`);
    assert.equal(d.storm(), undefined, 'storm');
  });
  d.unmount();

  const r = world(width, { size: 1, move: 'calm' }, width === 1280);
  r.mount(red);
  r.run(12000);
  check(`${tag} red opening: number is the failed count from the first frame`, () => {
    const want = Array.from({ length: red.failed + 1 }, (_, i) => String(i));
    assert.deepEqual(r.values.slice(0, want.length), want, `values ${r.values}`);
    assert.deepEqual([...new Set(r.values)].sort(), [...want].sort(), `values ${[...new Set(r.values)]}`);
    assert.equal(r.moods[0], 'red', `first mood ${r.moods[0]}`);
  });
  check(`${tag} red: the picture steps 1, 2, 3 by 1000 ms, 150 ms apart, then stands`, () => {
    const steps = [];
    for (const [t, v] of r.window.__shown || []) if (!steps.length || steps[steps.length - 1][1] !== v) steps.push([t, v]);
    assert.deepEqual(steps.map(x => x[1]), Array.from({ length: red.failed + 1 }, (_, i) => String(i)), `steps ${steps.map(x => x[1])}`);
    for (let i = 2; i < steps.length; i++) assert.ok(steps[i][0] - steps[i - 1][0] >= 150, `gap ${steps[i][0] - steps[i - 1][0]}`);
    assert.ok(steps[steps.length - 1][0] - steps[0][0] <= 1020, `last at ${steps[steps.length - 1][0] - steps[0][0]} after the first value`);
    console.log(`${tag} picture steps: ${steps.map(x => x[1] + '@' + x[0]).join(' ')}`);
  });
for (const n of [1, 2, 3, 400]) {
  check(`${tag} red with ${n} failure(s): the picture steps 0 then 1 to n, each 120 ms or more, last by 1020 ms after the first value`, () => {
    const x = world(width, { size: 1, move: 'calm' }, width === 1280);
    x.mount(redWith(n));
    x.run(3000);
    const steps = [];
    for (const [t, v] of x.window.__shown || []) if (!steps.length || steps[steps.length - 1][1] !== v) steps.push([t, v]);
    const K = Math.min(n, 5);
    const want = [0, ...Array.from({ length: K }, (_, k) => Math.round((n * (k + 1)) / K))].map(String);
    assert.deepEqual(steps.map(x => x[1]), want, `steps ${steps.map(x => x[1])}`);
    console.log(`${tag} red ${n} steps: ${steps.map(x => x[1] + "@" + x[0]).join(" ")}`);
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i][0] - steps[i - 1][0] >= 120, `gap ${steps[i][0] - steps[i - 1][0]}`);
    assert.ok(steps[steps.length - 1][0] - steps[1][0] <= 1020, `last at ${steps[steps.length - 1][0] - steps[1][0]}`);
    console.log(`${tag} red ${n}: ${steps.map(x => x[1] + '@' + x[0]).join(' ')}`);
    x.unmount();
  });
}
  r.unmount();

  for (const [kind, report, want] of [['green', green, green.passed], ['red', red, red.failed]]) {
    const n = world(width, { size: 1, move: 'calm' });
    n.window.Opening = false;
    n.window.__sparks = [];
    n.mount(report);
    n.run(6000);
    check(`${tag} normal mount ${kind}: no opening sparks`, () => assert.equal(n.window.__sparks.length, 0, `${n.window.__sparks.length} sparks`));
    n.dispatch('calm', { size: 1, move: 'full' });
    n.run(n.now() + 3000);
    check(`${tag} normal mount ${kind}, then full: number ${want}`, () => assert.equal(n.values.at(-1), String(want), `values ${n.values}`));
    n.window.__sparks = null;
    n.unmount();
  }

  const e = world(width, { size: 1, move: 'calm' });
  e.mount(green);
  e.run(3000);
  e.dispatch('calm', { size: 2, move: 'calm' });
  const at = e.now();
  e.run(at + 1000);
  const ev = lettersPx(letters(e.draws, at + 100, at + 1000));
  const want = width === 1280 ? 28 : 24;
  check(`${tag} event size 2: letters ${want} px`, () => assert.ok(maxOf(ev) <= want && maxOf(ev) > want - 1, `max ${maxOf(ev)}`));
  console.log(`${tag} event size 2: largest letter px = ${maxOf(ev).toFixed(2)}`);
  const r0 = e.rafCount();
  e.run(e.now() + 1000);
  const base = e.rafCount() - r0;
  e.dispatch('calm', { size: 1, move: 'off' });
  const offAt = e.now();
  e.run(offAt + 1000);
  const offDraws = letters(e.draws, offAt + 100, offAt + 1000).length;
  check(`${tag} off: no letter draws after the switch`, () => assert.equal(offDraws, 0, `${offDraws} draws`));
  e.dispatch('calm', { size: 1, move: 'calm' });
  const backAt = e.now();
  const rafBefore = e.rafCount();
  e.run(backAt + 1000);
  const moved = letters(e.draws, backAt + 100, backAt + 1000);
  check(`${tag} back to calm: rain moves with one loop`, () => {
    assert.ok(moved.length > 0, 'no letter draws');
    assert.ok(new Set(moved.map(d => d.dy)).size > 1, 'no movement');
    const n = e.rafCount() - rafBefore;
    assert.ok(Math.abs(n - base) <= 4, `${n} frames requested, ${base} before off`);
  });
  e.dispatch('calm', { size: 1, move: 'full' });
  e.run(e.now() + 1000);
  check(`${tag} full: storm starts`, () => assert.ok(e.storm(), 'no storm'));
  e.dispatch('calm', { size: 1, move: 'calm' });
  check(`${tag} calm after full: storm gone`, () => assert.equal(e.storm(), undefined, 'storm left'));
  e.unmount();
  check(`${tag} no calm listener after unmount (event)`, () => assert.equal(e.listeners.filter(l => l.type === 'calm').length, 0, 'listener left'));

  const s = world(width, { size: 1, move: 'calm' });
  s.window.__sparks = [];
  s.mount(green);
  s.run(6000);
  const opening = s.window.__sparks.filter(t => t < 6000).length;
  check(`${tag} sparks in opening at most 60`, () => assert.ok(opening <= 60, `${opening} sparks`));
  console.log(`${tag} sparks in opening = ${opening}`);
  s.window.__sparks = null;
  s.unmount();
}

if (failures.length) {
  console.log(`failures: ${failures.length}`);
  process.exitCode = 1;
} else console.log('calm ok');

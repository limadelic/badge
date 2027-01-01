const assert = require('assert');
const { boot } = require('../shared/sandbox');

const STILL = 8000, WINDOW = 5000, W = 1280;

const spy = (box, frames) => {
  const make = box.s.document.createElement;
  box.s.document.createElement = (tag, options) => {
    const e = make(tag, options);
    if (tag === 'canvas') {
      const ctx = e.getContext('2d');
      let style = '', cur = null;
      const spied = new Proxy(ctx, {
        get: (t, k) => {
          if (k === 'clearRect') return () => frames.push(cur = { t: box.s.performance.now(), stars: [], light: null });
          if (k === 'fillRect') return (x, y, w) => {
            if (w === 2) cur.stars.push({ x, y });
            if (w === 3) cur.light = parseFloat(style.split(',')[3]);
          };
          return t[k];
        },
        set: (t, k, v) => {
          if (k === 'fillStyle') style = v;
          t[k] = v;
          return true;
        }
      });
      e.getContext = () => spied;
    }
    return e;
  };
};

const run = move => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.Opening = true;
  box.s.Calm = { move };
  const frames = [];
  spy(box, frames);
  box.mount('pro', box.green());
  box.advance(STILL);
  frames.length = 0;
  box.advance(WINDOW);
  const seen = frames.slice();
  box.unmount('pro');
  box.leftovers('pro');
  return seen;
};

const near = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
const edge = p => p.x <= 2;

const steps = (name, frames) => frames.slice(1).forEach((b, i) => {
  const a = frames[i];
  b.stars.forEach(s => {
    assert.ok(edge(s) || a.stars.some(p => near(p, s)), `${name}: star at ${s.x},${s.y} jumped more than 1 px`);
  });
});

const same = (name, a, b) => {
  assert.strictEqual(a.stars.length, b.stars.length, `${name}: ${a.stars.length} stars against ${b.stars.length}`);
  a.stars.forEach((s, i) => {
    const d = Math.max(Math.abs(s.x - b.stars[i].x), Math.abs(s.y - b.stars[i].y));
    assert.ok(d <= 1, `${name}: star ${i} moved ${d} px at the switch`);
  });
};

const fullTrace = () => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.Opening = true;
  box.s.Calm = { move: 'full' };
  const frames = [];
  spy(box, frames);
  box.mount('pro', box.green());
  box.advance(STILL + 1000);
  box.unmount('pro');
  box.leftovers('pro');
  return frames;
};

const glide = (from, to) => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.Opening = true;
  box.s.Calm = { move: from };
  const frames = [];
  spy(box, frames);
  box.mount('pro', box.green());
  box.advance(STILL);
  const at = frames.length;
  box.s.Calm.move = to;
  box.fire('calm', { type: 'calm' });
  box.advance(2000);
  box.unmount('pro');
  box.leftovers('pro');
  return { picks: frames.slice(at - 1), after: frames.length - at };
};

const off = run('off');
assert.strictEqual(off.length, 0, `off: ${off.length} draws after the mount frame`);

const calm = run('calm');
assert.ok(calm.length > 1, `calm draws more than one picture in 5 s, got ${calm.length}`);
assert.ok(calm.length <= 100, `calm at most 20 fps, got ${calm.length} in 5 s`);

const full = run('full');
assert.ok(full.length > calm.length, `full draws more than calm: ${full.length} vs ${calm.length}`);

const first = calm[0];
const later = calm.find(d => d.t >= first.t + 1000);
assert.ok(later, 'calm runs for 1 s');
first.stars.forEach((s, i) => {
  const d = Math.abs(later.stars[i].x - s.x);
  assert.ok(Math.min(d, W - d) <= 6, `calm star ${i} moved ${d} px in 1 s`);
});

calm.slice(1).forEach((d, i) => {
  const step = Math.abs(d.light - calm[i].light);
  assert.ok(step < 0.05, `calm light step ${step} between frames`);
});

const trace = fullTrace();
const toCalm = glide('full', 'calm');
const at = trace.find(f => f.t === toCalm.picks[1].t);
assert.ok(at, 'full trace has the first calm frame time');
same('full to calm', toCalm.picks[1], at);
steps('calm after full', toCalm.picks.slice(1));

const fromOff = glide('off', 'calm');
same('off to calm', fromOff.picks[1], fromOff.picks[0]);
steps('calm after off', fromOff.picks.slice(1));

const toOff = glide('calm', 'off');
assert.ok(toOff.after <= 1, `calm to off: ${toOff.after} draws after the switch`);
same('calm to off', toOff.picks[1], toOff.picks[0]);

const keys = (box, frames) => {
  const make = box.s.document.createElement;
  box.s.document.createElement = (tag, options) => {
    const e = make(tag, options);
    if (tag === 'canvas') {
      const ctx = e.getContext('2d');
      let cur = null;
      e.getContext = () => new Proxy(ctx, {
        get: (t, k) => {
          if (k === 'clearRect') return () => frames.push(cur = { key: '' });
          if (k === 'fillRect') return (x, y, w, h) => { if (cur) cur.key += `${x},${y},${w},${h};`; };
          if (k === 'fillText') return (text, x, y) => { if (cur) cur.key += `${text}@${x},${y};`; };
          return t[k];
        },
        set: (t, k, v) => { t[k] = v; return true; }
      });
    }
    return e;
  };
};
const live = (width, colour, move, ms, reduced) => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.innerWidth = width;
  box.s.innerHeight = width < 900 ? 844 : 800;
  box.s.Calm = { move };
  box.s.reduced = reduced === true;
  const frames = [];
  keys(box, frames);
  box.mount('pro', box[colour]());
  box.advance(ms);
  box.unmount('pro');
  box.leftovers('pro');
  return new Set(frames.map(f => f.key)).size;
};

for (const width of [390, 1280]) for (const colour of ['green', 'red']) {
  const name = `${width} ${colour}`;
  assert.ok(live(width, colour, 'calm', 5000) >= 50, `${name} calm mounted with no event: fewer than 50 pictures in 5 s`);
  assert.ok(live(width, colour, 'calm', 18000) >= 200, `${name} calm mounted with no event stops before 18 s`);
  assert.strictEqual(live(width, colour, 'off', 18000), 1, `${name} off mounted with no event moves`);
  assert.strictEqual(live(width, colour, 'calm', 18000, true), 1, `${name} reduced motion moves`);
}

console.log('calm motion ok');

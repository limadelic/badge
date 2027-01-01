const assert = require('assert');
const { boot } = require('../shared/sandbox');
const rate = require('../number_rate.js');

const digits = glyphs => glyphs.filter(g => /^\d$/.test(g)).join('');
const click = { isTrusted: true, target: { closest: () => null } };
const limit = changes => changes <= 1;

const recorder = box => {
  const events = [];
  let t = 0, seen = 0, draws = 0, drawn = 0;
  const make = box.s.document.createElement;
  box.s.document.createElement = (tag, options) => {
    const e = make(tag, options);
    if (tag === 'canvas') {
      const ctx = e.getContext('2d');
      e.getContext = () => new Proxy(ctx, {
        get: (c, k) => (k === 'clearRect' ? (...args) => { draws++; return c.clearRect(...args); } : c[k]),
        set: (c, k, v) => { c[k] = v; return true; }
      });
    }
    return e;
  };
  const sample = () => {
    const fresh = box.glyphs().slice(seen);
    seen += fresh.length;
    if (draws === drawn) return;
    drawn = draws;
    events.push({ t, v: digits(fresh) });
  };
  const mount = data => {
    box.mount('pro', data);
    seen = 0;
    sample();
  };
  const run = ms => {
    for (let i = 0; i < ms / 16; i++) {
      t += 16;
      box.advance(16, 16);
      sample();
    }
  };
  const unmount = () => {
    box.unmount('pro');
    box.leftovers('pro');
  };
  return { events, sample, mount, run, unmount };
};

const rateOf = (kind, count) => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.Opening = true;
  const data = kind === 'red' ? box.red() : box.green();
  if (kind === 'red') data.failed = count;
  else data.passed = count;
  const rec = recorder(box);
  rec.mount(data);
  rec.run(8000);
  rec.unmount();
  rec.mount(data);
  rec.run(7000);
  box.fire('click', click);
  rec.sample();
  rec.run(1000);
  rec.unmount();
  rec.mount(data);
  rec.run(8000);
  rec.unmount();
  return rate(rec.events);
};

const fastRate = () => {
  const box = boot(process.argv[2], process.argv[3]);
  const rec = recorder(box);
  for (const count of [1, 2, 3, 4, 5]) {
    const data = box.red();
    data.failed = count;
    rec.mount(data);
    rec.run(200);
    rec.unmount();
  }
  return rate(rec.events);
};

for (const [kind, count] of [['green', 266], ['green', 5], ['red', 3], ['red', 40]]) {
  const changes = rateOf(kind, count);
  console.log(`number_rate ${kind} ${count} rate ${changes}`);
  assert.ok(limit(changes), `${kind} ${count}: ${changes} changes in one second`);
}

const fast = fastRate();
assert.ok(!limit(fast), `fast number rate ${fast} was not caught`);
console.log(`self proof fast number rate ${fast} fails`);

for (const [kind, count] of [['green', 266], ['red', 3]]) {
  const steady = rateOf(kind, count);
  assert.ok(limit(steady), `${kind} ${count}: ${steady} changes in one second`);
  console.log(`self proof steady number rate ${steady} passes`);
}
console.log('number_rate_test ok');

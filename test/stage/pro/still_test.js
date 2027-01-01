const assert = require('assert');
const { boot } = require('../shared/sandbox');

const picture = box => box.glyphs().join('');
const shape = box => [...new Set(box.glyphs())].join('|');
const drawn = (box, want) => box.glyphs().join('').includes(want);
const OPENING = /^T-|LIFTOFF|HOLD/;

const mount = (width, kind, move, opening) => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.innerWidth = width;
  box.s.innerHeight = width < 900 ? 844 : 800;
  if (move !== undefined) box.s.Calm = { move };
  if (opening) box.s.Opening = true;
  return box;
};

const still = (width, kind) => {
  const box = mount(width, kind, 'off');
  const data = kind === 'red' ? box.red() : box.green();
  const want = String(kind === 'red' ? data.failed : data.passed);
  const name = `${kind} ${width} off`;
  box.mount('pro', data);
  const first = picture(box);
  assert.ok(drawn(box, want), `${name}: number ${want} not drawn`);
  box.advance(12000, 32);
  assert.strictEqual(picture(box), first, `${name}: picture changes after frame 1`);
  assert.strictEqual(box.frames.size, 0, `${name}: frame loop scheduled`);
  box.unmount('pro');
  box.leftovers('pro');
  box.mount('pro', data);
  box.advance(3000, 32);
  assert.strictEqual(picture(box), first, `${name}: remount changes picture`);
  assert.strictEqual(box.frames.size, 0, `${name}: remount frame loop`);
  box.unmount('pro');
  box.leftovers('pro');
  console.log(`still ${name} ok`);
};

const calm = (width, kind) => {
  const name = `${kind} ${width} normal`;
  const data = kind === 'red' ? mount(width, kind, 'off').red() : mount(width, kind, 'off').green();
  const end = mount(width, kind, 'off');
  end.mount('pro', kind === 'red' ? end.red() : end.green());
  const box = mount(width, kind);
  const want = String(kind === 'red' ? data.failed : data.passed);
  box.mount('pro', kind === 'red' ? box.red() : box.green());
  const first = box.glyphs().slice();
  assert.ok(drawn(box, want), `${name}: number ${want} not drawn at mount`);
  assert.ok(!first.some(g => OPENING.test(g)), `${name}: opening part drawn at mount`);
  assert.strictEqual(shape(box), shape(end), `${name}: first picture is not the end picture`);
  box.advance(5000, 32);
  const seen = new Set(first);
  assert.ok(box.glyphs().every(g => seen.has(g)), `${name}: number or words changed in 5 s`);
  assert.ok(box.frames.size > 0, `${name}: calm loop not running`);
  box.unmount('pro');
  box.leftovers('pro');
  console.log(`still ${name} ok`);
};

const reduced = (width, kind) => {
  const box = mount(width, kind);
  box.s.reduced = true;
  const data = kind === 'red' ? box.red() : box.green();
  const want = String(kind === 'red' ? data.failed : data.passed);
  const name = `${kind} ${width} reduced`;
  box.mount('pro', data);
  const first = picture(box);
  assert.ok(drawn(box, want), `${name}: number ${want} not drawn`);
  box.advance(12000, 32);
  assert.strictEqual(picture(box), first, `${name}: picture changes after frame 1`);
  assert.strictEqual(box.frames.size, 0, `${name}: frame loop scheduled`);
  box.unmount('pro');
  box.leftovers('pro');
  console.log(`still ${name} ok`);
};

const full = (width, kind) => {
  const box = mount(width, kind, 'full');
  const data = kind === 'red' ? box.red() : box.green();
  const want = String(kind === 'red' ? data.failed : data.passed);
  const name = `${kind} ${width} full`;
  box.mount('pro', data);
  const first = picture(box);
  assert.ok(drawn(box, want), `${name}: number ${want} not drawn`);
  box.advance(12000, 32);
  assert.strictEqual(picture(box), first, `${name}: picture changes after frame 1`);
  assert.strictEqual(box.frames.size, 0, `${name}: frame loop scheduled`);
  box.unmount('pro');
  box.leftovers('pro');
  console.log(`still ${name} ok`);
};

for (const width of [390, 1280])
  for (const kind of ['green', 'red']) {
    still(width, kind);
    calm(width, kind);
    full(width, kind);
    reduced(width, kind);
  }
console.log('still_test ok');

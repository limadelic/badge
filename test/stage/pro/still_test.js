const assert = require('assert');
const { boot } = require('./sandbox');

const picture = box => box.glyphs().join('');

const still = (width, kind, move) => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.innerWidth = width;
  if (move !== undefined) box.s.Calm = { move };
  const data = kind === 'red' ? box.red() : box.green();
  const want = String(kind === 'red' ? data.failed : data.passed);
  const name = `${kind} ${width} ${move ?? 'normal'}`;
  box.mount('pro', data);
  const first = picture(box);
  assert.ok(first.includes(want), `${name}: number ${want} drawn, got ${first}`);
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

for (const width of [390, 1280])
  for (const kind of ['green', 'red'])
    for (const move of [undefined, 'calm', 'full', 'off']) still(width, kind, move);
console.log('still_test ok');

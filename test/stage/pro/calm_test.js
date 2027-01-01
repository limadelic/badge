const assert = require('assert');
const { boot } = require('./sandbox');

const OPENING = 12000;

const calm = (move) => {
  const box = boot(process.argv[2], process.argv[3]);
  box.s.Opening = true;
  if (move !== undefined) box.s.Calm = { move };
  return box;
};

let box = calm();
box.mount('pro', box.green());
box.advance(3000);
assert.ok(box.frames.size > 0, 'opening moves');
box.advance(OPENING - 3000);
assert.ok(box.frames.size === 0, 'calm default: pro stands, only the card sweep runs');
const cards = box.cards();
box.advance(3000);
assert.strictEqual(box.cards(), cards, 'calm default: cards stand after opening');
box.unmount('pro');
box.leftovers('pro');
console.log('calm default ok');

box = calm('full');
box.mount('pro', box.green());
box.advance(OPENING);
assert.ok(box.frames.size > 0, 'full keeps the loop');
box.unmount('pro');
box.leftovers('pro');
console.log('full ok');

box = calm('off');
box.mount('pro', box.green());
box.advance(1000);
assert.ok(box.frames.size === 0, 'off: pro stands, only the card sweep runs');
assert.ok(box.glyphs().includes('2') && box.glyphs().includes('6'), 'off paints the end number');
box.unmount('pro');
box.leftovers('pro');
console.log('off ok');

box = calm();
box.s.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
box.mount('pro', box.green());
box.advance(1000);
assert.strictEqual(box.frames.size, 0, 'reduced motion stands still');
box.unmount('pro');
box.leftovers('pro');
console.log('reduced ok');

box = calm();
box.mount('pro', box.green());
box.advance(OPENING);
box.s.Calm = { move: 'full' };
box.fire('calm', { type: 'calm' });
assert.ok(box.frames.size > 0, 'calm event starts the loop at once');
box.s.Calm = { move: 'off' };
box.fire('calm', { type: 'calm' });
box.advance(16);
assert.ok(box.frames.size === 0, 'calm event off: pro stops at once, only the card sweep runs');
box.unmount('pro');
box.leftovers('pro');
console.log('event ok');

box = calm();
box.mount('pro', box.green());
box.advance(1000);
box.s.Calm = { move: 'off' };
box.fire('calm', { type: 'calm' });
box.advance(16);
assert.ok(box.frames.size === 0, 'calm off mid-run ends the count');
box.unmount('pro');
box.leftovers('pro');
console.log('mid-run off ok');

box = calm();
box.mount('pro', box.green());
box.advance(1000);
box.s.setCalm({ move: 'full' });
box.advance(16);
assert.ok(box.frames.size > 0, 'real calm full starts the loop');
box.s.setCalm({ move: 'off' });
box.advance(16);
assert.ok(box.frames.size === 0, 'real calm off stops the loop');
box.s.setCalm({ move: 'calm' });
box.advance(OPENING);
box.unmount('pro');
box.leftovers('pro');
console.log('real calm ok');

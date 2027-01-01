const assert = require('assert');
const { boot } = require('../shared/sandbox');
const { seed } = require('./rig');

const box = boot(process.argv[2], process.argv[3]);
box.s.Opening = true;
seed(box.s);
const OPENING = 12000;

for (const [name, data, digits] of [['green', box.green(), ['2', '6']], ['red', box.red(), ['3']]]) {
  box.mount('pro', data);
  box.advance(OPENING, 32);
  assert.deepStrictEqual(box.errors, [], `${name}: the page starts with no error`);
  assert.ok(digits.every(d => box.glyphs().includes(d)), `${name}: number drawn`);
  box.unmount('pro');
  box.leftovers('pro');
  console.log(`page ${name} ok`);
}
console.log('page_test ok');

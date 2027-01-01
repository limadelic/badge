const assert = require('assert');
const { boot } = require('../shared/sandbox');

const box = boot(process.argv[2], process.argv[3]);
box.s.Opening = true;
const OPENING = 12000;

box.mount('pro', box.green());
box.advance(OPENING, 32);
assert.strictEqual(box.verdict(), 'passed', 'green verdict');
assert.strictEqual(box.cards(), 266, 'green cards');
assert.ok(box.glyphs().includes('2') && box.glyphs().includes('6'), `green number glyphs ${box.glyphs().join('')}`);
box.unmount('pro');
box.leftovers('pro');
console.log('pro green ok');

box.mount('pro', box.red());
box.advance(OPENING, 32);
assert.strictEqual(box.verdict(), 'failed', 'red verdict');
assert.ok(box.glyphs().includes('3'), `red number glyphs ${box.glyphs().join('')}`);
box.unmount('pro');
box.leftovers('pro');
console.log('pro red ok');

for (const theme of ['matrix', 'pro', 'classic', 'matrix']) {
  box.mount(theme, box.green());
  box.advance(OPENING, 32);
  assert.ok(box.cards() > 0, `${theme}: opens anew`);
  assert.strictEqual(box.s.document.documentElement.dataset.theme, theme, `${theme}: is shown`);
  box.unmount(theme);
  box.leftovers(theme);
}
console.log('switch ok');

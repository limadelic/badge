const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = process.argv[2];
const runFile = process.argv[3];
const OPENING = 12000;
const THEMES = ['matrix', 'classic', 'pro'];

const show = (box, theme) => {
  box.mount(theme, box.green());
  box.advance(OPENING, 32);
  assert.strictEqual(box.s.document.documentElement.dataset.theme, theme, `${theme}: is shown`);
  assert.ok(box.cards() > 0, `${theme}: cards built`);
  assert.deepStrictEqual(box.errors, [], `${theme}: no error`);
};

for (const first of THEMES) {
  const box = boot(stage, runFile);
  show(box, first);
  box.unmount(first);
  box.leftovers(first);
  console.log(`${first} first ok`);
}

for (const from of THEMES) {
  for (const to of THEMES.filter(theme => theme !== from)) {
    const box = boot(stage, runFile);
    show(box, from);
    box.unmount(from);
    show(box, to);
    box.unmount(to);
    box.leftovers(to);
    console.log(`${from} then ${to} ok`);
  }
}

console.log(path.basename(__filename), 'ok');

const assert = require('assert');
const path = require('path');
const css = require('./css');

const STAGE = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const looks = {
  vice: ['vice/look.css', 'vice/wall.css', 'shared/monitors.css'],
  classic: ['classic/classic.css', 'shared/monitors.css'],
  matrix: ['matrix/cukes.css', 'matrix/wall.css', 'shared/monitors.css']
};
const sep = [{ tag: 'body', classes: ['walled'] }, { tag: 'div', classes: ['verdict'] }, { tag: 'span', classes: ['sep', 'kept'] }];

for (const [look, files] of Object.entries(looks)) {
  const rules = css.loadRules(files.map(f => path.join(STAGE, f)), 1288);
  const space = css.cascade(rules, sep, 'white-space');
  assert.strictEqual(space && space.value, 'pre', `${look} the dot keeps the spaces at each side`);
}
console.log('dots ok');

const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const THEMES = ['matrix', 'classic', 'vice'];

const b = boot(stage, runFile, 'cukes');
const fixture = b.green();
const green = () => JSON.parse(JSON.stringify(fixture));

const mount = (theme, data) => {
  b.mount(theme, data);
  b.unmount(theme);
  return b;
};

for (const theme of THEMES) {
  const page = mount(theme, { ...green(), pending: 2 });
  assert.strictEqual(page.made().filter(e => e.textContent === '2 waiting').length, 1, `${theme}: the line under the signs counts 2 waiting once`);
  const quiet = mount(theme, { ...green(), pending: 0 });
  assert.ok(!quiet.made().some(e => /\d+ waiting/.test(String(e.textContent))), `${theme}: no waiting count at 0`);
}

console.log('cukes waiting ok');

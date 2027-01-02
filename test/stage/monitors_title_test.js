const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const css = require('./css');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const PARTS = JSON.parse(fs.readFileSync(path.join(stage, 'shared', 'parts.json'), 'utf8'));
const VERDICT = { left: 32, right: 411, top: 296, bottom: 332 };
const FIGURES = [[300, 'passed', 'pass'], [0, 'failed', 'fail'], [0, 'waiting', 'wait'], ['14:32', 'today', 'today', undefined, 'Tue 14:32']];

const ctx = { window: {}, Math };
ctx.document = { documentElement: { style: { setProperty() {} } }, createElement: () => ({ children: [], style: {}, append(...c) { this.children.push(...c); }, setAttribute() {} }) };
vm.createContext(ctx);
for (const f of ['vice/wall.js', 'shared/monitors.js']) vm.runInContext(fs.readFileSync(path.join(stage, f), 'utf8'), ctx);
const wall = ctx.window.WALLS.vice;

const sheets = theme => PARTS.styles.filter(p => p.themes.includes(theme) && [null, 'cukes'].includes(p.kind)).map(p => path.join(stage, p.file));
const pointer = (rules, chain) => {
  for (let i = chain.length; i > 0; i--) {
    const hit = css.cascade(rules, chain.slice(0, i), 'pointer-events');
    if (hit) return hit.value;
  }
  return 'auto';
};

const monitors = { tag: 'div', classes: ['monitors'] };
const sign = { tag: 'div', classes: ['screen', 'today'] };
const plain = { tag: 'div', classes: ['screen', 'fail'] };

for (const theme of ['classic', 'matrix', 'vice']) {
  const rules = css.loadRules(sheets(theme), 1288);
  const layer = ctx.window.Monitors.layer(wall, FIGURES);
  layer.update({ width: 1288, height: 700 }, 48, VERDICT, { top: 0 }, false, false);
  const [, , , time] = layer.el.children.slice(1);
  const [num, word] = time.children;

  assert.strictEqual(time.title, undefined, `${theme}: sign itself has no title`);
  assert.strictEqual(num.title, 'Tue 14:32', `${theme}: number carries the title`);
  assert.strictEqual(word.title, 'Tue 14:32', `${theme}: word carries the title`);
  assert.strictEqual(num.className, 'titled', `${theme}: number has the titled class`);
  assert.strictEqual(word.className, 'titled', `${theme}: word has the titled class`);

  assert.strictEqual(pointer(rules, [monitors, sign, { tag: 'b', classes: ['titled'] }]), 'auto', `${theme}: titled number takes the mouse`);
  assert.strictEqual(pointer(rules, [monitors, sign, { tag: 'small', classes: ['titled'] }]), 'auto', `${theme}: titled word takes the mouse`);
  assert.strictEqual(pointer(rules, [monitors, sign]), 'none', `${theme}: sign around the title stays none`);
  assert.strictEqual(pointer(rules, [monitors, plain]), 'none', `${theme}: sign with no title and no link stays none`);
  assert.notStrictEqual(pointer(rules, [{ tag: 'body', classes: [] }, { tag: 'div', classes: ['verdict'] }, { tag: 'span', classes: ['time'] }]), 'none', `${theme}: duration in the line takes the mouse`);

  assert.strictEqual(time.style.visibility, 'hidden', `${theme}: hidden sign is hidden`);
  assert.strictEqual(num.style.visibility, undefined, `${theme}: text inherits the hidden sign`);
}

const seen = ctx.window.Monitors.layer(wall, FIGURES).update({ width: 600, height: 400 }, 48, VERDICT, { top: 0 }, false, true);
assert.strictEqual(seen[3], false, 'a sign that is not shown is not seen, so its text goes in the line');

console.log('monitors title ok');

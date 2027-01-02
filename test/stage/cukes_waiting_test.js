const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const THEMES = ['matrix', 'classic', 'vice'];

const b = boot(stage, runFile, 'cukes');
const fixture = b.green();
const green = () => JSON.parse(JSON.stringify(fixture));

const scenarios = run => {
  const out = [];
  const walk = nodes => (nodes || []).forEach(n => n.type === 'scenario' ? out.push(n) : walk(n.children));
  walk(run.tree);
  return out;
};

const notRun = (run, kinds) => {
  scenarios(run).slice(0, kinds.length).forEach((sc, i) => {
    sc.status = 'pending';
    sc.steps.forEach((st, j) => { st.status = kinds[i] === 'pending' && j === 0 ? 'pending' : 'skipped'; });
  });
  return run;
};

const mount = (theme, data) => {
  b.mount(theme, data);
  b.unmount(theme);
  return b;
};

const tallies = page => page.made().filter(e => e.tag === 'span' && /^\d+ (skipped|pending)$/.test(e.textContent)).map(e => e.textContent);

for (const theme of THEMES) {
  const two = mount(theme, notRun(green(), ['skipped', 'skipped', 'pending']));
  assert.deepStrictEqual(tallies(two), ['2 skipped', '1 pending'], `${theme}: 2 skipped then 1 pending, each shown`);

  const only = mount(theme, notRun(green(), ['skipped', 'skipped']));
  assert.deepStrictEqual(tallies(only), ['2 skipped'], `${theme}: only skipped shows the skipped count`);

  const none = mount(theme, green());
  assert.deepStrictEqual(tallies(none).filter(t => /skipped|pending/.test(t)), [], `${theme}: no count at 0`);

  const mounted = mount(theme, notRun(green(), ['skipped', 'skipped', 'pending']));
  const texts = mounted.made().flatMap(e => [e.textContent, e.attrs?.title, e.attrs?.['aria-label'], e.attrs?.placeholder]);
  assert.ok(!texts.some(t => /waiting/i.test(String(t ?? ''))), `${theme}: the word waiting is nowhere on the page`);
}

console.log('cukes waiting ok');

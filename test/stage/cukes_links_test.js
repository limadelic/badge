const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');

{
  const b = boot(stage, runFile, 'cukes');
  b.s.Monitors.layer({}, [[1, 'passed', 'pass'], [2, 'slowest', 'wait', '#x']]);
  const block = b.made().find(e => e.className === 'monitors');
  assert.strictEqual(block.getAttribute('aria-hidden'), null, 'a block with a link is not hidden from a screen reader');
}

{
  const b = boot(stage, runFile, 'cukes');
  b.s.Monitors.layer({}, [[1, 'passed', 'pass'], [2, 'failed', 'fail']]);
  const block = b.made().find(e => e.className === 'monitors');
  assert.strictEqual(block.getAttribute('aria-hidden'), 'true', 'a block with no link is hidden as now');
}

{
  const b = boot(stage, runFile, 'cukes');
  const run = b.green();
  const scenarios = [];
  const walk = (nodes, parent) => (nodes || []).forEach(n => n.type === 'scenario' ? scenarios.push({ sc: n, parent }) : walk(n.children, n));
  walk(run.tree);
  scenarios.forEach(({ sc }) => { sc.seconds = 0.5; });
  scenarios[0].sc.seconds = 95.5;
  scenarios[0].sc.name = '';
  scenarios[0].parent.name = '';
  const layer = b.s.Monitors.layer;
  const figures = [];
  b.s.Monitors.layer = (wall, figs) => {
    figures.push(figs);
    return layer(wall, figs);
  };
  b.mount('matrix', JSON.parse(JSON.stringify(run)));
  assert.strictEqual(figures[0][2][3], null, 'a slowest scenario with no name has no link to #');
}

console.log('cukes links ok');

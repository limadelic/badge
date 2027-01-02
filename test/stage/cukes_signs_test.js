const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const THEMES = ['matrix', 'classic', 'vice'];

const b = boot(stage, runFile, 'cukes');
const fixture = b.green();
const green = () => JSON.parse(JSON.stringify(fixture));

const layer = b.s.Monitors.layer;
const figures = [];
b.s.Monitors.layer = (wall, figs) => {
  figures.push(figs);
  return layer(wall, figs);
};

const mount = (theme, data) => {
  figures.length = 0;
  b.mount(theme, data);
  b.unmount(theme);
  return { b, figs: figures[0] };
};

const texts = figs => JSON.parse(JSON.stringify(figs.map(([num, word]) => `${num} ${word}`)));

for (const theme of THEMES) {
  const { figs } = mount(theme, green());
  assert.deepStrictEqual(texts(figs), ['266 passed', '0 failed', '16s slowest', '74 seconds'], `${theme}: passed, failed, slowest, duration`);
}

const durations = [[68, '68 seconds'], [119.6, '2:00 minutes'], [120, '2:00 minutes'], [134, '2:14 minutes'], [0.4, '0.4 seconds'], [3840, '1:04 hours']];
for (const theme of THEMES) {
  for (const [seconds, text] of durations) {
    const { figs } = mount(theme, { ...green(), seconds });
    assert.strictEqual(texts(figs).at(-1), text, `${theme}: ${seconds} s shows ${text}`);
  }
}

for (const theme of THEMES) {
  const data = green();
  const { figs } = mount(theme, data);
  assert.strictEqual(figs.at(-1)[4], new Date(data.date).toLocaleString(), `${theme}: the exact time is the hover text of duration`);
}

for (const theme of THEMES) {
  const { seconds, ...noSeconds } = green();
  const { figs } = mount(theme, noSeconds);
  assert.deepStrictEqual(texts(figs), ['266 passed', '0 failed', '16s slowest'], `${theme}: no duration sign without seconds`);
}

for (const theme of THEMES) {
  const { b } = mount(theme, green());
  const chrome = b.made().filter(e => /verdict|tally|time|also|repo|sep|screen|date|strong/.test(String(e.className)));
  const text = chrome.map(e => e.textContent || '').join(' ');
  assert.ok(!/today|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d/.test(text), `${theme}: no date in the run line or the signs`);
  assert.ok(!chrome.some(e => e.className === 'date'), `${theme}: no date element`);
}

for (const theme of THEMES) {
  const { b, figs } = mount(theme, green());
  const slow = figs[2];
  assert.ok(slow[3].startsWith('#'), `${theme}: the slowest sign links to its scenario`);
  assert.ok(b.made().some(e => e.tag === 'a' && e.href === slow[3]), `${theme}: the slowest sign is a link`);
  assert.ok(b.made().some(e => e.id === slow[3].slice(1)), `${theme}: the link target exists`);
}

{
  const run = green();
  const scenarios = [];
  const walk = nodes => (nodes || []).forEach(n => n.type === 'scenario' ? scenarios.push(n) : walk(n.children));
  walk(run.tree);
  scenarios.forEach(sc => { sc.seconds = 0.5; });
  scenarios[0].seconds = 95.5;
  const { figs } = mount('matrix', run);
  assert.strictEqual(texts(figs)[2], '96s slowest', 'the largest scenario time is the slowest one');
}

{
  const { b } = mount('vice', { ...green(), pending: 2 });
  assert.ok(b.made().some(e => e.className === 'tally' && e.textContent === '2 waiting'), 'vice: the run line counts the waiting');
  const { b: quiet } = mount('vice', { ...green(), pending: 0 });
  assert.ok(!quiet.made().some(e => e.className === 'tally' && /waiting/.test(e.textContent)), 'vice: no waiting count at 0');
}


console.log('cukes signs ok');

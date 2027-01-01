const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(process.argv[3]);
const quiet = { ...run, passed: null };

const { window, load } = stand();
parts.scripts
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

function tracked(tag) {
  const el = element(tag);
  const classes = new Set();
  const attrs = {};
  const style = {};
  const listeners = [];
  let writes = 0;
  el.classList = {
    add: (...c) => { writes++; c.forEach(x => classes.add(x)); },
    remove: (...c) => { writes++; c.forEach(x => classes.delete(x)); },
    toggle: (c, on) => {
      writes++;
      const v = on === undefined ? !classes.has(c) : !!on;
      if (v) classes.add(c); else classes.delete(c);
      return v;
    },
    contains: c => classes.has(c)
  };
  el.style = {
    setProperty: (k, v) => { writes++; style[k] = String(v); },
    removeProperty: k => { writes++; delete style[k]; }
  };
  el.setAttribute = (k, v) => { writes++; attrs[k] = String(v); };
  el.removeAttribute = k => { writes++; delete attrs[k]; };
  el.addEventListener = (type, fn, capture) => listeners.push({ type, fn, capture: !!capture });
  el.removeEventListener = (type, fn, capture) => {
    const i = listeners.findIndex(l => l.type === type && l.fn === fn && l.capture === !!capture);
    if (i >= 0) listeners.splice(i, 1);
  };
  el.snapshot = () => JSON.stringify({ classes: [...classes].sort(), attrs, style, dataset: el.dataset, listeners: listeners.map(l => l.type).sort() });
  el.writes = () => writes;
  el.listeners = listeners;
  return el;
}

const red = [];
function check(name, fn) {
  try { fn(); } catch (e) { red.push(`${name}: ${e.message}`); }
}

async function main() {
  let fontsReady;
  window.document.fonts = { ready: new Promise(r => { fontsReady = r; }) };
  const root = tracked('div');
  const html = tracked('html');
  window.document.documentElement = html;
  root.classList.add('page');
  root.style.setProperty('--page-var', '1');
  html.classList.add('page');
  html.style.setProperty('--page-var', '1');

  const before = [root.snapshot(), html.snapshot()];
  window.THEMES.matrix.mount(root, quiet, { bar: element('header'), search: element('input'), kind: 'cukes' });
  window.THEMES.matrix.unmount();

  check('report', () => assert.equal(root.snapshot(), before[0], '#report is as before the mount'));
  check('html', () => assert.equal(html.snapshot(), before[1], 'html is as before the mount'));
  check('html listeners', () => assert.deepEqual(html.listeners, [], 'html keeps no listener after the unmount'));

  const writes = [root.writes(), html.writes()];
  fontsReady();
  await new Promise(r => setImmediate(r));
  check('fonts writes', () => assert.deepEqual([root.writes(), html.writes()], writes, 'fonts.ready writes nothing after the unmount'));
  check('report after fonts', () => assert.equal(root.snapshot(), before[0], '#report stays as before after fonts.ready'));
  check('html after fonts', () => assert.equal(html.snapshot(), before[1], 'html stays as before after fonts.ready'));

  if (red.length) {
    red.forEach(r => console.log(`red ${r}`));
    process.exitCode = 1;
  } else console.log('unmount ok');
}

main();

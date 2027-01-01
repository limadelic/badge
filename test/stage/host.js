const assert = require('assert');
const path = require('path');
const { stand, element } = require('./stand');

const { window, load } = stand();
load(path.join(process.argv[2], 'host.js'));

const log = [];
const seen = {};
const root = element('div');
const run = {};
const bar = element('header');
const search = element('input');

function part(name) {
  return win => {
    seen[name] = win.PAGE;
    log.push(`${name} start`);
    win.onUnmount(() => log.push(`${name} stop`));
  };
}

window.themePart(['a'], part('a'));
window.themePart(['b'], part('b'));

const THEMES = window.THEMES;

THEMES.a.mount(root, run, { bar, search });
assert.deepEqual(log, ['a start']);
assert.equal(seen.a.root, root);
assert.equal(seen.a.run, run);
assert.equal(seen.a.bar, bar);
assert.equal(seen.a.search, search);

THEMES.b.mount(root, run, { bar, search });
assert.deepEqual(log, ['a start', 'a stop', 'b start']);
assert.equal(seen.b.bar, bar);

THEMES.a.unmount();
assert.deepEqual(log, ['a start', 'a stop', 'b start']);

THEMES.b.unmount();
assert.deepEqual(log, ['a start', 'a stop', 'b start', 'b stop']);

console.log('host ok');

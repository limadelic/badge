const assert = require('assert');
const path = require('path');
const { stand, element } = require('./stand');

const { window, load } = stand();
load(path.join(process.argv[2], 'host.js'));
load(path.join(process.argv[2], 'nest.js'));

let Nest = null;
window.themePart(['matrix'], win => {
  Nest = win.Nest;
}, 'specs');
window.THEMES.matrix.mount(element('div'), {}, { kind: 'specs' });

const file = {
  groups: { g: { parent: null, line: 1, open: 'describe', setup: [] } },
  children: [{ name: 'a', group: 'g' }, { name: 'b' }]
};

assert.deepEqual(Nest.looseSpecs(file).map(c => c.name), ['b']);
assert.deepEqual(Nest.groupsOf(file, null)[0].specs.map(c => c.name), ['a']);

console.log('nest ok');

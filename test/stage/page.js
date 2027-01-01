const assert = require('assert');
const path = require('path');
const { stand, element } = require('./stand');

const { window, load } = stand();
window.Rain = { start: () => ({ numberRect: () => ({ right: 0 }) }) };
['host.js', 'nest.js', 'page.js'].forEach(file => load(path.join(process.argv[2], file)));

const text = node => typeof node === 'string' ? node : [node.textContent, ...node.kids.map(text)].join(' ');

const root = element('div');
const bar = element('header');
const search = element('input');
const run = {
  passed: 2,
  tree: [{
    type: 'file',
    name: 'adder_spec.rb',
    groups: {},
    children: [{ type: 'example', name: 'adds two numbers', status: 'passed', seconds: 0.01 }]
  }]
};

window.THEMES.matrix.mount(root, run, { bar, search, kind: 'specs' });

assert.ok(text(root).includes('adds two numbers'), 'spec name is rendered');
assert.ok(text(root).includes('2 passed'), 'pass count is rendered');
assert.ok(text(bar).includes('2 passed'), 'bar shows the result');

console.log('page ok');

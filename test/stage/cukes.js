const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));

const { window, load } = stand();
parts.scripts
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

const text = node => typeof node === 'string' ? node : [node.textContent, ...node.kids.map(text)].join('');

const root = element('div');
const bar = element('header');
const search = element('input');
const run = {
  repo: 'eli',
  passed: 1,
  failed: 0,
  total: 1,
  tree: [{
    type: 'file',
    name: 'login.feature',
    feature: { keyword: 'Feature', tags: [] },
    background: [],
    children: [{
      type: 'scenario',
      name: 'user logs in',
      status: 'passed',
      seconds: 0.1,
      steps: [
        { keyword: 'Given ', text: 'a registered user', status: 'passed' },
        { keyword: 'Then ', text: 'the home page is shown', status: 'passed' }
      ]
    }]
  }]
};

window.THEMES.matrix.mount(root, run, { bar, search, kind: 'cukes' });

assert.ok(text(root).includes('login.feature'), 'feature name is rendered');
assert.ok(text(root).includes('user logs in'), 'scenario name is rendered');
assert.ok(text(root).includes('a registered user'), 'step text is rendered');
assert.ok(text(root).includes('the home page is shown'), 'step text is rendered');

console.log('cukes ok');

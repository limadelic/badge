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

const run = {
  repo: 'eli',
  passed: 1,
  failed: 0,
  tree: [{
    type: 'file',
    name: 'login.feature',
    keyword: 'Feature',
    count: 1,
    seconds: 0.1,
    children: [{
      type: 'scenario',
      name: 'logs in',
      status: 'passed',
      seconds: 0.1,
      steps: [
        { keyword: 'Given ', text: 'a file', status: 'passed', output: '<b>attached</b> output' },
        { keyword: 'Then ', text: 'a picture', status: 'passed', attached: ['image/png'] }
      ]
    }]
  }]
};

const root = element('div');
window.THEMES.matrix.mount(root, run, { bar: element('header'), search: element('input'), kind: 'cukes' });

const page = text(root);
assert.ok(page.includes('<b>attached</b> output'), 'page has the step output as text');
assert.ok(page.includes('image/png'), 'page has the attachment media type');

console.log('output ok');

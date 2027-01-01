const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(process.argv[3]);

const { window, load } = stand();
parts.scripts
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

const text = node => typeof node === 'string' ? node : [node.textContent, ...node.kids.map(text)].join('');

const root = element('div');
window.THEMES.matrix.mount(root, run, { bar: element('header'), search: element('input'), kind: 'cukes' });

const page = text(root);
const found = [
  'Login',
  '@cli',
  'users log in',
  'a stored user',
  'a registered user',
  'user logs in',
  'a file',
  'foo: 1',
  'the home page is shown',
  'boom',
  'uses <tool>',
  'Edit',
  '@repo'
];
found.forEach(s => assert.ok(page.includes(s), `page has ${s}`));

console.log('cukes ok');

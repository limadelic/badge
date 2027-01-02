const assert = require('assert');
const path = require('path');
const { stand, element } = require('./stand');

const file = process.env.APP || path.join(__dirname, '..', '..', 'lib', 'themes', 'matrix', 'app.js');
const { window, load } = stand();
window.linkOther = () => {};
load(file);

const texts = node => typeof node === 'string' ? [] : [node.textContent || '', ...node.kids.flatMap(texts)];

const root = element('div');
window.THEMES.matrix.mount(root, { repo: 'limadelic/dude', kind: 'cukes', passed: 1, failed: 0, pending: 0, total: 1, seconds: 1, tree: [] }, {});

assert.ok(texts(root).some(t => t.startsWith('dude cukes')), texts(root).join(' | '));

console.log('matrix label ok');

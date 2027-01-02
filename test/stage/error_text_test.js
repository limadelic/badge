const assert = require('assert');
const { boot } = require('./shared/sandbox');

const box = boot(process.argv[2], process.argv[3]);
const run = box.red();
const failed = [];
const find = node => node.type === 'scenario' ? (node.status === 'failed' && failed.push(node)) : (node.children || []).forEach(find);
run.tree.forEach(find);
failed[0].error = 'expected: 2';
box.mount('matrix', run);
const texts = node => typeof node === 'string' ? [node] : [node.textContent || '', ...(node.children || []).flatMap(texts)];
const pres = box.made().filter(e => e.tag === 'pre' && /(^|\s)error(\s|$)/.test(String(e.className)));
const text = pres.flatMap(texts).join('');
assert.ok(text.includes('expected: 2'), `error text: ${text}`);
console.log('error text ok');

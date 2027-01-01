const assert = require('assert');
const { boot } = require('./shared/sandbox');

const box = boot(process.argv[2], process.argv[3]);
const created = [];
const create = box.s.document.createElement;
box.s.document.createElement = tag => {
  const e = create(tag);
  created.push(e);
  return e;
};
const result = () => created.filter(e => /(^|\s)result(\s|$)/.test(String(e.className))).pop();

created.length = 0;
box.mount('matrix', box.green());
assert.strictEqual(String(result().dataset.count), '266', 'green count');
box.unmount('matrix');

created.length = 0;
box.mount('matrix', box.red());
assert.strictEqual(String(result().dataset.count), '3', 'red count');
box.unmount('matrix');
console.log('count ok');

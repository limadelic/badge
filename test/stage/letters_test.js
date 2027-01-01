const assert = require('assert');
const { boot } = require('./shared/sandbox');

const box = boot(process.argv[2], process.argv[3]);
const store = new Map();
box.s.localStorage = { getItem: key => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, value) };
const saved = () => JSON.parse(store.get('cukes.calm')).size;

box.s.setCalm({ size: 2.5 });

let shown = null;
for (const theme of ['matrix', 'classic', 'pro', 'matrix']) {
  if (shown) box.unmount(shown);
  box.mount(theme, box.green());
  shown = theme;
  assert.strictEqual(box.s.Calm.size, 2.5, `${theme}: window.Calm.size`);
  assert.strictEqual(saved(), 2.5, `${theme}: saved size`);
}
console.log('letters size kept ok');

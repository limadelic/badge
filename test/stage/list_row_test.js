const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const [shared, runFile] = process.argv.slice(2);
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
const base = run.tree[0].children[0];

const classes = e => (e.className || '').split(' ').filter(Boolean);
const all = (e, pred) => (e.kids || []).flatMap(k => [...(pred(k) ? [k] : []), ...all(k, pred)]);
const has = cls => e => classes(e).includes(cls);
const text = e => e.textContent ?? e.kids.map(text).join('');

function dom(tag) {
  const e = element(tag);
  const attrs = {};
  e.append = (...items) => { e.kids.push(...items); };
  e.prepend = (...items) => { e.kids.unshift(...items); };
  e.setAttribute = (k, v) => { attrs[k] = String(v); };
  e.getAttribute = k => (k in attrs ? attrs[k] : null);
  e.addEventListener = () => {};
  e.classList = {
    add: (...c) => { e.className = [...new Set([...classes(e), ...c])].join(' '); },
    remove: (...c) => { e.className = classes(e).filter(x => !c.includes(x)).join(' '); },
    toggle: (c, on) => { const want = on ?? !classes(e).includes(c); if (want) e.classList.add(c); else e.classList.remove(c); return want; },
    contains: c => classes(e).includes(c)
  };
  e.querySelector = () => element('div');
  e.querySelectorAll = () => [];
  return e;
}

const folder = (name, children) => ({ type: 'folder', name, children });
const feature = (name, count, failed) => {
  const f = JSON.parse(JSON.stringify(base));
  f.name = name;
  f.count = count;
  f.children.forEach(sc => { sc.name = `${name} works`; });
  if (failed) f.children[0].status = 'failed';
  return { ...f, type: 'file' };
};
const tree = () => [
  folder('cli', [feature('Login_form.v2', 3), folder('admin', [feature('Trail', 4, true)])]),
  folder('web', [feature('Home', 1)])
];

function page(theme, data = { ...run, tree: tree() }) {
  const { window, load } = stand();
  window.addEventListener = () => {};
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  window.requestAnimationFrame = () => 1;
  window.document.createElement = dom;
  parts.scripts
    .filter(s => s.themes.includes(theme) && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(path.join(stage, s.file)));
  const root = dom('div');
  window.THEMES[theme].mount(root, data, { bar: dom('header'), search: dom('input'), kind: 'cukes' });
  return root;
}

const link = row => row.kids[0];
const part = (e, cls) => all(e, has(cls))[0];

function checkRows(theme) {
  const root = page(theme);
  assert.strictEqual(all(root, has('cells')).length + all(root, has('cell')).length, 0, `${theme}: no bars`);

  const [login, trail] = all(root, has('item'));
  assert.strictEqual(login.kids.length, 1, `${theme}: a row is one link`);
  assert.strictEqual(link(login).tag, 'a', `${theme}: row is a link`);
  assert.strictEqual(link(login).href, '#file-login-form-v2', `${theme}: row goes to the feature`);

  const name = part(link(login), 'name');
  assert.strictEqual(text(name), 'Login_form.v2', `${theme}: whole name in the row`);
  assert.strictEqual(all(name, e => e.tag === 'wbr').length, 2, `${theme}: wbr after _ and .`);
  assert.strictEqual(text(part(link(login), 'count')), '3', `${theme}: plain count`);
  assert.strictEqual(part(link(login), 'mark'), undefined, `${theme}: no failed line on a passing row`);

  assert.strictEqual(link(trail).href, '#file-trail', `${theme}: failed row goes to the feature`);
  assert.strictEqual(text(part(link(trail), 'mark')), '1 failed', `${theme}: failed line`);
  assert.strictEqual(all(part(link(trail), 'name'), has('mark')).length, 1, `${theme}: failed line under the name`);
  assert.strictEqual(text(part(link(trail), 'count')), '4', `${theme}: failed row keeps its plain count`);

  const cli = all(root, has('head'))[0];
  assert.strictEqual(text(part(cli, 'mark')), '1 failed', `${theme}: folder keeps its chip`);
}

const mixed = ordered => ({ ...run, ordered, tree: [feature('Alpha', 1), folder('cli', [feature('Login', 2)]), feature('Zeta', 1)] });
const names = ['Alpha', 'Login', 'Zeta'];

function checkOrder(theme, ordered, expected) {
  const root = page(theme, mixed(ordered));
  const side = all(root, e => e.tag === 'aside')[0];
  const rows = all(side, has('item')).map(item => text(part(item, 'name')));
  const cards = all(root, has('terminal')).map(card => names.find(n => text(card).includes(n)));
  assert.deepStrictEqual(rows, expected, `${theme}: side list order`);
  assert.deepStrictEqual(cards, expected, `${theme}: cards follow the side list`);
}

for (const theme of ['matrix', 'classic', 'vice']) checkRows(theme);
for (const theme of ['matrix', 'classic', 'vice']) {
  checkOrder(theme, true, ['Alpha', 'Login', 'Zeta']);
  checkOrder(theme, false, ['Alpha', 'Zeta', 'Login']);
}

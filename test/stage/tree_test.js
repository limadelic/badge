const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const [shared, runFile] = process.argv.slice(2);
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
const base = run.tree[0].children[0];

const ZERO = { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
const BOX = { top: 0, bottom: 20, left: 0, right: 0, width: 0, height: 20 };
const classes = e => (e.className || '').split(' ').filter(Boolean);
const shown = e => { for (let p = e; p; p = p.parent) if (p.hidden) return false; return true; };
const matches = (e, sel) => {
  const [tag, cls] = sel.replace(':not([hidden])', '').split('.');
  return e.tag === tag && (!cls || classes(e).includes(cls)) && !(sel.includes(':not([hidden])') && e.hidden);
};
const all = (e, sel) => (e.kids || []).flatMap(k => [...(k.tag && matches(k, sel) ? [k] : []), ...all(k, sel)]);
const every = (e, fn) => { fn(e); (e.kids || []).forEach(k => every(k, fn)); };

function dom(tag) {
  const e = element(tag);
  const attrs = {};
  e.parent = null;
  e.listeners = {};
  e.append = (...items) => { items.forEach(i => { i.parent = e; }); e.kids.push(...items); };
  e.prepend = (...items) => { items.forEach(i => { i.parent = e; }); e.kids.unshift(...items); };
  e.setAttribute = (k, v) => { attrs[k] = String(v); };
  e.getAttribute = k => (k in attrs ? attrs[k] : null);
  e.addEventListener = (type, fn) => { (e.listeners[type] ||= []).push(fn); };
  e.click = () => (e.listeners.click || []).forEach(fn => fn({ target: e, preventDefault() {} }));
  e.classList = {
    add: (...c) => { e.className = [...new Set([...classes(e), ...c])].join(' '); },
    remove: (...c) => { e.className = classes(e).filter(x => !c.includes(x)).join(' '); },
    toggle: (c, on) => { const want = on ?? !classes(e).includes(c); if (want) e.classList.add(c); else e.classList.remove(c); return want; },
    contains: c => classes(e).includes(c)
  };
  e.querySelector = sel => all(e, sel)[0] || element('div');
  e.querySelectorAll = sel => all(e, sel);
  e.getBoundingClientRect = () => (shown(e) ? e.rect || BOX : ZERO);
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
const small = () => [
  folder('cli', [feature('Login', 3), folder('admin', [feature('Roles', 2), folder('audit', [feature('Trail', 4, true)])])]),
  folder('web', [feature('Home', 1)])
];
const big = () => [...small(), folder('bulk', Array.from({ length: 40 }, (_, i) => feature(`Bulk ${i + 1}`, 1)))];

const foldersOf = e => { const out = []; every(e, n => { if (classes(n).includes('folder') && n.tag === 'div') out.push(n); }); return out; };
const head = f => all(f, 'button.head')[0];
const part = (e, cls) => e.kids.find(k => classes(k).includes(cls));
const text = e => e.textContent ?? e.kids.map(text).join('');
const named = (e, name) => foldersOf(e).find(f => text(part(head(f), 'name')) === name);
const idOf = name => 'file-' + name.toLowerCase().replace(/ /g, '-');
const expanded = f => head(f).getAttribute('aria-expanded');
const click = f => head(f).click();

function page(theme, data) {
  const { window, load } = stand();
  const handlers = {};
  window.addEventListener = (type, fn) => { (handlers[type] ||= []).push(fn); };
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  const frames = [];
  window.requestAnimationFrame = cb => frames.push(cb);
  const flush = () => frames.splice(0).forEach(cb => cb());
  window.document.createElement = dom;
  parts.scripts
    .filter(s => s.themes.some(t => ['matrix', 'classic'].includes(t)) && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(path.join(stage, s.file)));
  const search = dom('input');
  const bar = dom('header');
  const root = dom('div');
  window.THEMES[theme].mount(root, data, { bar, search, kind: 'cukes' });
  const list = all(root, 'aside.list')[0];
  list.rect = { top: 0, bottom: 100, height: 100 };
  list.scrollTop = 0;
  all(root, 'div.item').forEach(i => { i.rect = { top: 400, bottom: 420, height: 20 }; });
  const scroll = () => { handlers.scroll.forEach(fn => fn()); flush(); };
  const show = name => {
    const arts = all(root, 'article.terminal');
    arts.forEach(a => { a.rect = a.id === idOf(name) ? { top: -100, bottom: 500, height: 600 } : { top: 600, bottom: 900, height: 300 }; });
    scroll();
  };
  const type = text => { search.value = text; search.listeners.input.forEach(fn => fn()); };
  return { root, list, show, scroll, type };
}

function checkStructure(theme) {
  const p = page(theme, { ...run, tree: small() });
  const cli = named(p.root, 'cli');
  const admin = named(part(cli, 'kids'), 'admin');
  const audit = named(part(admin, 'kids'), 'audit');
  assert.ok(admin && audit, `${theme}: folders nest in kids boxes`);
  assert.strictEqual(foldersOf(p.root).length, 4, `${theme}: four folders`);
  const sum = f => part(head(f), 'count').textContent;
  assert.deepStrictEqual([sum(cli), sum(admin), sum(audit), sum(named(p.root, 'web'))], ['9', '6', '4', '1'], `${theme}: counts are sums below`);
  assert.strictEqual(text(part(head(audit), 'name')), 'audit', `${theme}: own name only`);
  [cli, admin, audit].forEach(f => {
    assert.ok(f.classList.contains('failed'), `${theme}: failed on the way`);
    assert.strictEqual(part(head(f), 'mark').textContent, '1 failed', `${theme}: failed count text`);
  });
  const web = named(p.root, 'web');
  assert.ok(!web.classList.contains('failed') && !part(head(web), 'mark'), `${theme}: no fail on web`);
  assert.strictEqual(head(cli).getAttribute('aria-controls'), part(cli, 'kids').id, `${theme}: aria-controls is the kids id`);
  assert.strictEqual(part(head(cli), 'sign').getAttribute('aria-hidden'), 'true', `${theme}: sign is hidden from readers`);
  assert.strictEqual(head(cli).getAttribute('type'), 'button', `${theme}: button type`);
  assert.strictEqual(all(p.root, 'a').find(a => !/(^|\s)screen(\s|$)/.test(String(a.className))).title, 'Login', `${theme}: feature link title`);
  [cli, admin, audit, web].forEach(f => assert.strictEqual(expanded(f), 'true', `${theme}: open at start when small`));
  assert.strictEqual(part(head(cli), 'sign').textContent, '−', `${theme}: open sign`);
}

function checkSmallClick(theme) {
  const p = page(theme, { ...run, tree: small() });
  const web = named(p.root, 'web');
  click(web);
  assert.strictEqual(expanded(web), 'false', `${theme}: click closes`);
  assert.strictEqual(part(web, 'kids').hidden, true, `${theme}: closed kids hidden`);
  assert.strictEqual(part(head(web), 'sign').textContent, '+', `${theme}: closed sign`);
  click(web);
  assert.strictEqual(expanded(web), 'true', `${theme}: click opens`);
  assert.strictEqual(part(web, 'kids').hidden, false, `${theme}: open kids shown`);
}

function checkNorun(theme) {
  const p = page(theme, { ...run, passed: null, tree: small() });
  assert.ok(named(p.root, 'cli').classList.contains('norun'), `${theme}: norun when nothing ran`);
}

function checkBig(theme) {
  const p = page(theme, { ...run, tree: big() });
  const cli = named(p.root, 'cli');
  const web = named(p.root, 'web');
  const bulk = named(p.root, 'bulk');
  assert.strictEqual(expanded(cli), 'true', `${theme}: failed folder open when big`);
  assert.strictEqual(expanded(web), 'false', `${theme}: folder without fail closed when big`);
  assert.strictEqual(expanded(bulk), 'false', `${theme}: bulk closed when big`);
  assert.strictEqual(part(bulk, 'kids').hidden, true, `${theme}: closed box hidden`);

  p.show('Home');
  assert.strictEqual(expanded(web), 'true', `${theme}: way to Home opens`);
  assert.ok(!head(web).classList.contains('here'), `${theme}: open folder has no here`);
  click(web);
  assert.strictEqual(expanded(web), 'false', `${theme}: reader closes web`);
  assert.ok(head(web).classList.contains('here'), `${theme}: closed folder with shown feature is here`);
  p.scroll();
  assert.strictEqual(expanded(web), 'false', `${theme}: closed stays closed while same feature`);
  click(web);
  assert.ok(!head(web).classList.contains('here'), `${theme}: here goes when folder opens`);

  p.show('Bulk 1');
  assert.strictEqual(expanded(bulk), 'true', `${theme}: way to Bulk 1 opens`);
  assert.ok(p.list.scrollTop > 0, `${theme}: list scrolls to the item after the way opens`);
  click(bulk);
  p.scroll();
  assert.strictEqual(expanded(bulk), 'false', `${theme}: reader closes bulk and it stays closed`);

  p.show('Trail');
  const audit = named(p.root, 'audit');
  click(named(p.root, 'cli'));
  assert.ok(head(named(p.root, 'cli')).classList.contains('here'), `${theme}: outermost closed folder is here`);
  assert.ok(!head(audit).classList.contains('here'), `${theme}: inner folder not here`);
  click(named(p.root, 'cli'));

  const before = foldersOf(p.root).map(expanded);
  p.type('bulk 1 works');
  assert.ok(foldersOf(p.root).every(f => expanded(f) === 'true'), `${theme}: search opens all`);
  p.type('');
  assert.deepStrictEqual(foldersOf(p.root).map(expanded), before, `${theme}: search sets back`);
}

function checkSearchReopens(theme) {
  const p = page(theme, { ...run, tree: big() });
  const before = foldersOf(p.root).map(expanded);
  p.type('bulk');
  click(named(p.root, 'web'));
  assert.strictEqual(expanded(named(p.root, 'web')), 'false', `${theme}: reader closes during search`);
  p.type('bulk 1');
  assert.ok(foldersOf(p.root).every(f => expanded(f) === 'true'), `${theme}: search text opens all again`);
  p.type('');
  assert.deepStrictEqual(foldersOf(p.root).map(expanded), before, `${theme}: clear sets back after reopen`);
}

for (const theme of ['matrix', 'classic']) {
  checkStructure(theme);
  checkSmallClick(theme);
  checkNorun(theme);
  checkBig(theme);
  checkSearchReopens(theme);
}

console.log('tree ok');

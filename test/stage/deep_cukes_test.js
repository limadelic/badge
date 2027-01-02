const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const [shared, reportFile] = process.argv.slice(2);
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));

const classes = e => (e.className || '').split(/\s+/).filter(Boolean);
const text = n => (typeof n === 'string' ? n : n.tag === '#text' ? n.textContent : [n.textContent || '', ...n.kids.map(text)].join(''));

const parse = sel => sel.trim().split(/\s+/).map(c => {
  const m = c.match(/^([a-z0-9]*)((?:\.[\w-]+)*)(:not\(\[hidden\]\))?$/);
  assert.ok(m, `selector ${sel}`);
  return { tag: m[1], cls: m[2].split('.').filter(Boolean), open: !!m[3] };
});
const fits = (e, c) => (!c.tag || e.tag === c.tag) && c.cls.every(x => classes(e).includes(x)) && (!c.open || !e.hidden);
const matchAt = (stack, chain) => {
  if (!fits(stack[stack.length - 1], chain[chain.length - 1])) return false;
  let k = chain.length - 2;
  for (let j = stack.length - 2; j >= 0 && k >= 0; j--) if (fits(stack[j], chain[k])) k--;
  return k < 0;
};
const all = (root, sel) => {
  const chain = parse(sel);
  const out = [];
  const walk = (node, stack) => node.kids.forEach(kid => {
    const here = [...stack, kid];
    if (matchAt(here, chain)) out.push(kid);
    walk(kid, here);
  });
  walk(root, [root]);
  return out;
};

function dom(tag) {
  const e = element(tag);
  const attrs = {};
  const listeners = {};
  e.parent = null;
  e.hidden = false;
  e.textContent = '';
  e.id = '';
  e.href = '';
  e.value = '';
  e.append = (...items) => { items.forEach(i => { i.parent = e; }); e.kids.push(...items); };
  e.prepend = (...items) => { items.forEach(i => { i.parent = e; }); e.kids.unshift(...items); };
  e.setAttribute = (k, v) => { attrs[k] = String(v); };
  e.getAttribute = k => (k in attrs ? attrs[k] : null);
  e.addEventListener = (type, fn) => { (listeners[type] ||= []).push(fn); };
  e.fire = (type, event = {}) => (listeners[type] || []).forEach(fn => fn(event));
  e.click = () => e.fire('click', { target: e, preventDefault() {} });
  e.classList = {
    add: (...c) => { e.className = [...new Set([...classes(e), ...c])].join(' '); },
    remove: (...c) => { e.className = classes(e).filter(x => !c.includes(x)).join(' '); },
    toggle: (c, on) => { const want = on ?? !classes(e).includes(c); if (want) e.classList.add(c); else e.classList.remove(c); return want; },
    contains: c => classes(e).includes(c)
  };
  e.contains = n => n === e || e.kids.some(k => k.contains(n));
  e.querySelectorAll = sel => all(e, sel);
  e.querySelector = sel => all(e, sel)[0] || null;
  e.remove = () => { if (e.parent) e.parent.kids.splice(e.parent.kids.indexOf(e), 1); };
  return e;
}

const { window, load } = stand();
window.document.createElement = dom;
window.document.createTextNode = t => { const n = dom('#text'); n.textContent = t; return n; };
parts.scripts
  .filter(s => s.themes.some(t => ['matrix', 'classic', 'vice'].includes(t)) && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

const search = dom('input');
const bar = dom('header');
const lead = dom('div');
const root = dom('div');
window.THEMES.matrix.mount(root, report, { bar, lead, search, kind: 'cukes' });

const CASES = [
  { uri: 'features/start.feature', name: 'Start', dir: null },
  { uri: 'features/zoo/end.feature', name: 'End', dir: 'features/zoo' },
  { uri: 'features/lint/rules.feature', name: 'Rules', dir: 'features/lint' },
  { uri: 'features/lint/md/rules.feature', name: 'Rules', dir: 'features/lint/md' },
  { uri: 'features/lint/md/skill/rules.feature', name: 'Rules', dir: 'features/lint/md/skill' },
  { uri: 'features/lint/md/skill/names.feature', name: 'Names', dir: 'features/lint/md/skill' }
];
const EXPECT = [
  { type: 'file', name: 'Start' },
  { type: 'folder', name: 'zoo', children: [{ type: 'file', name: 'End' }] },
  { type: 'folder', name: 'lint', children: [
    { type: 'folder', name: 'md', children: [
      { type: 'folder', name: 'skill', children: [{ type: 'file', name: 'Rules' }, { type: 'file', name: 'Names' }] },
      { type: 'file', name: 'Rules' }
    ] },
    { type: 'file', name: 'Rules' }
  ] }
];

const blob = p => `${report.source}/blob/${report.sha}/${p}`;
const tree = p => `${report.source}/tree/${report.sha}/${p}`;
const linkOf = (node, sel) => { const a = all(node, sel)[0]; return a ? a.href : null; };

const list = all(root, 'aside.list')[0];
const main = all(root, 'main.terminals')[0];
const arts = all(main, 'article.terminal');
const named = node => text(all(node, 'span.name')[0]);

const rows = box => box.kids.filter(k => classes(k).includes('folder') || classes(k).includes('item')).map(k => {
  if (classes(k).includes('folder')) return { type: 'folder', name: named(k.kids[0]), children: rows(k.kids[1]), box: k.kids[1], head: k.kids[0], node: k };
  return { type: 'file', name: named(k.kids[0]), href: k.kids[0].href, node: k };
});
const sideTree = rows(list);
const strip = nodes => nodes.map(n => (n.type === 'folder' ? { type: 'folder', name: n.name, children: strip(n.children) } : { type: 'file', name: n.name }));
const sorted = nodes => nodes.map(n => (n.children ? { ...n, children: sorted(n.children) } : n))
  .sort((a, b) => `${a.type} ${a.name}`.localeCompare(`${b.type} ${b.name}`));

const articleFor = uri => arts.find(a => linkOf(a, 'h2 a.src') === blob(uri));
const itemFor = uri => all(list, 'div.item').find(i => i.kids[0].href === '#' + articleFor(uri).id);
const folderNamed = name => all(list, 'div.folder').find(f => named(f.kids[0]) === name);
const visibleArts = () => arts.filter(a => !a.hidden);
const visibleItems = () => all(list, 'div.item').filter(i => !i.hidden);
const type = t => { search.value = t; search.fire('input'); };

const results = [];
const check = (letter, label, fn) => {
  try {
    fn();
    results.push([letter, 'PASS', label, '']);
  } catch (e) {
    results.push([letter, 'FAIL', label, e.message.split('\n')[0]]);
  }
};

check('A', 'side list: each level its own folder, name is last part', () => {
  assert.deepStrictEqual(sorted(strip(sideTree)), sorted(EXPECT), JSON.stringify(strip(sideTree)));
  sideTree.forEach(function walk(n) {
    if (n.type === 'folder') { assert.ok(!n.name.includes('/'), n.name); n.children.forEach(walk); }
  });
});
check('B', 'side list: order at each level as order file says', () => {
  assert.deepStrictEqual(strip(sideTree), EXPECT, JSON.stringify(strip(sideTree)));
});
check('C', 'article h2 link to own file path at commit; folder link to own folder', () => {
  CASES.forEach(c => {
    const art = articleFor(c.uri);
    assert.ok(art, `no article links ${blob(c.uri)}`);
    const dir = linkOf(art, 'span.folder a.src');
    assert.strictEqual(dir, c.dir ? tree(c.dir) : null, `${c.uri} folder link`);
  });
});
check('D', 'three rules features: own id, own side link, own card', () => {
  const rules = CASES.filter(c => c.name === 'Rules');
  const ids = rules.map(c => articleFor(c.uri).id);
  assert.strictEqual(new Set(ids).size, 3, `ids ${ids}`);
  rules.forEach(c => {
    const item = itemFor(c.uri);
    assert.ok(item, `no side link to ${c.uri}`);
    assert.strictEqual(named(item), 'Rules');
  });
});
check('D', 'fold one folder, the other folders stay open', () => {
  const skill = folderNamed('skill');
  const md = folderNamed('md');
  const lint = folderNamed('lint');
  skill.kids[0].click();
  assert.strictEqual(skill.kids[1].hidden, true, 'skill shut');
  assert.strictEqual(md.kids[1].hidden, false, 'md open');
  assert.strictEqual(lint.kids[1].hidden, false, 'lint open');
  assert.strictEqual(itemFor('features/lint/md/rules.feature').hidden, false, 'md rules visible');
  skill.kids[0].click();
  assert.strictEqual(skill.kids[1].hidden, false, 'skill open again');
});
check('D', 'search finds only its own feature; counts right', () => {
  type('beta');
  assert.deepStrictEqual(visibleArts().map(a => a.id), [articleFor('features/lint/md/rules.feature').id]);
  assert.deepStrictEqual(visibleItems().map(i => i.kids[0].href), ['#' + articleFor('features/lint/md/rules.feature').id]);
  type('checks');
  assert.strictEqual(visibleArts().length, 6, 'all six hit on shared scenario name');
  type('gamma');
  assert.deepStrictEqual(visibleArts().map(a => a.id), [articleFor('features/lint/md/skill/rules.feature').id]);
  type('');
  assert.strictEqual(visibleArts().length, 6, 'cleared');
});

check('E', 'same title features: no fold on the feature itself, only folder folds', () => {
  arts.filter(a => CASES.some(c => c.name === 'Rules' && articleFor(c.uri) === a)).forEach(a => {
    assert.deepStrictEqual(all(a, 'button').filter(b => b.getAttribute('aria-expanded') !== null), []);
  });
});

results.forEach(([letter, status, label, message]) => {
  console.log(`${letter} ${status} ${label}${message ? ' :: ' + message : ''}`);
});
if (results.some(r => r[1] === 'FAIL')) process.exitCode = 1;
else console.log('deep cukes ok');

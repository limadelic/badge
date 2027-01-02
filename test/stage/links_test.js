const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const [shared, runFile] = process.argv.slice(2);
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
const base = run.tree[0].children[0];

const SOURCE = 'https://github.com/O/R';
const SHA = 'abc123';
const blob = p => `${SOURCE}/blob/${SHA}/${p}`;
const classes = e => (e.className || '').split(' ').filter(Boolean);
const matches = (e, sel) => {
  const [tag, cls] = sel.split('.');
  return e.tag === tag && (!cls || classes(e).includes(cls));
};
const all = (e, sel) => (e.kids || []).flatMap(k => [...(k.tag && matches(k, sel) ? [k] : []), ...all(k, sel)]);
const text = node => typeof node === 'string' ? node : [node.textContent, ...(node.kids || []).map(text)].join('');

const dispatch = node => {
  for (let n = node; n; n = n.parent) (n.listeners.click || []).forEach(fn => fn({ target: node, preventDefault() {} }));
};

function dom(tag) {
  const e = element(tag);
  const attrs = {};
  e.parent = null;
  e.listeners = {};
  e.append = (...items) => { items.forEach(i => { i.parent = e; }); e.kids.push(...items); };
  e.prepend = (...items) => { items.forEach(i => { i.parent = e; }); e.kids.unshift(...items); };
  Object.defineProperty(e, 'firstChild', { get: () => e.kids[0] });
  e.setAttribute = (k, v) => { attrs[k] = String(v); };
  e.getAttribute = k => (k in attrs ? attrs[k] : null);
  e.addEventListener = (type, fn) => { (e.listeners[type] ||= []).push(fn); };
  e.click = () => dispatch(e);
  e.classList = {
    add: (...c) => { e.className = [...new Set([...classes(e), ...c])].join(' '); },
    remove: (...c) => { e.className = classes(e).filter(x => !c.includes(x)).join(' '); },
    toggle: (c, on) => { const want = on ?? !classes(e).includes(c); if (want) e.classList.add(c); else e.classList.remove(c); return want; },
    contains: c => classes(e).includes(c)
  };
  e.querySelectorAll = sel => all(e, sel);
  e.querySelector = sel => all(e, sel)[0] || element('div');
  e.getBoundingClientRect = () => ({ top: 0, bottom: 20, left: 0, right: 0, width: 0, height: 20 });
  return e;
}

const feature = (name, file, over = {}) => {
  const f = JSON.parse(JSON.stringify(base));
  f.name = name;
  f.path = file;
  f.line = 1;
  f.children.forEach((sc, i) => { sc.name = `${name} ${i}`; sc.line = 5 + i; sc.steps = []; });
  return { ...f, type: 'file', ...over };
};
const folder = (name, children) => ({ type: 'folder', name, path: name, children });
const step = (text, line, def) => ({ keyword: 'Given', text, line, status: 'passed', def });

function page(theme, data) {
  const { window, load } = stand();
  const handlers = {};
  window.addEventListener = (type, fn) => { (handlers[type] ||= []).push(fn); };
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  const frames = [];
  window.requestAnimationFrame = cb => frames.push(cb);
  window.document.createElement = dom;
  parts.scripts
    .filter(s => s.themes.some(t => ['matrix', 'classic', 'vice'].includes(t)) && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(path.join(stage, s.file)));
  const search = dom('input');
  const bar = dom('header');
  const root = dom('div');
  window.THEMES[theme].mount(root, data, { bar, search, kind: 'cukes' });
  return { root, html: window.document.documentElement, frames };
}

const linked = (root, title) => all(root, 'a.src').find(a => a.title === title);
const withSource = extra => ({ ...run, source: SOURCE, sha: SHA, tree: [folder('features', [feature('Login', 'features/login.feature', { tags: ['@cli'] }), feature('Odd', 'features/a b#c.feature')])], ...extra });

function checkLinks(theme) {
  const p = page(theme, withSource({ files: {} }));
  const title = linked(p.root, 'features/login.feature:1');
  assert.strictEqual(title.href, blob('features/login.feature#L1'), `${theme}: feature title href`);
  assert.strictEqual(title.target, undefined, `${theme}: no target`);
  assert.ok(title.parent.tag === 'h2' || title.parent.parent?.tag === 'h2', `${theme}: title inside h2`);
  assert.strictEqual(linked(p.root, 'features/login.feature:5').href, blob('features/login.feature#L5'), `${theme}: scenario href`);
  assert.strictEqual(linked(p.root, 'features/login.feature:6').href, blob('features/login.feature#L6'), `${theme}: second scenario href`);
  assert.strictEqual(linked(p.root, 'features').href, `${SOURCE}/tree/${SHA}/features`, `${theme}: folder href`);
  assert.strictEqual(linked(p.root, 'features/a b#c.feature:1').href, `${SOURCE}/blob/${SHA}/features/a%20b%23c.feature#L1`, `${theme}: space and hash encoded`);
}

function checkStepLinks(theme) {
  const sc = { keyword: 'Scenario', name: 'Steps', line: 9, steps: [step('a user', 10, 'features/support/x.rb#L3')] };
  const f = feature('Steps', 'features/steps.feature', { children: [sc] });
  const p = page(theme, { ...run, source: SOURCE, sha: SHA, tree: [folder('features', [f])] });
  const line = all(p.root, 'a.src').find(a => text(a) === ':10');
  assert.strictEqual(line.href, blob('features/steps.feature#L10'), `${theme}: step line link`);
  assert.ok(line.classList.contains('quiet'), `${theme}: step line is quiet`);
  const def = all(p.root, 'a.src').find(a => text(a) === 'def');
  assert.strictEqual(def.href, blob('features/support/x.rb#L3'), `${theme}: step def link`);
}

function checkNoSource(theme) {
  const tagged = feature('Plain', 'features/plain.feature', { tags: ['@local:badyml'], fixtures: { '@local:badyml': 'features/fixtures/badyml' } });
  const p = page(theme, { ...run, tree: [folder('features', [tagged])] });
  assert.strictEqual(all(p.root, 'a.src').length, 0, `${theme}: no source no links`);
  assert.strictEqual(all(p.root, 'button.x-tag').length, 0, `${theme}: no source no fixture button`);
}

function checkErrorPlaces(theme) {
  const sc = { keyword: 'Scenario', name: 'Boom', line: 20, steps: [], error: 'boom at features/x.rb:12 here', places: { 'features/x.rb:12': 'features/x.rb#L12' } };
  const p = page(theme, withSource({ tree: [folder('features', [feature('Err', 'features/err.feature', { children: [sc] })])] }));
  const link = all(p.root, 'a.src').find(a => text(a) === 'features/x.rb:12');
  assert.strictEqual(link.href, blob('features/x.rb#L12'), `${theme}: error place href`);
  assert.ok(text(p.root).includes('boom at features/x.rb:12 here'), `${theme}: error text whole`);
}

function checkFixture(theme) {
  const files = {
    'features/fixtures/badyml/a.yml': { text: 'a: <b>1</b>' },
    'features/fixtures/badyml/sub/b.yml': { note: 'too big' },
    'features/other.yml': { text: 'x' }
  };
  const tagged = feature('Fix', 'features/fix.feature', { tags: ['@local:badyml'], fixtures: { '@local:badyml': 'features/fixtures/badyml' } });
  const p = page(theme, withSource({ files, tree: [folder('features', [tagged])] }));
  const button = all(p.root, 'button.x-tag')[0];
  assert.ok(button, `${theme}: fixture tag is a button`);
  assert.strictEqual(button.getAttribute('type'), 'button', `${theme}: button type`);
  const box = all(p.root, 'div.fixture')[0];
  assert.strictEqual(button.getAttribute('aria-controls'), box.id, `${theme}: aria-controls is box`);
  assert.strictEqual(box.hidden, true, `${theme}: box hidden at start`);
  assert.strictEqual(button.getAttribute('aria-expanded'), 'false', `${theme}: collapsed`);
  button.click();
  assert.strictEqual(box.hidden, false, `${theme}: box opens`);
  assert.strictEqual(button.getAttribute('aria-expanded'), 'true', `${theme}: expanded`);
  const names = all(box, 'p.filename').map(p => text(p));
  assert.deepStrictEqual(names, ['badyml/a.yml', 'badyml/sub/b.yml'], `${theme}: two files under fixture`);
  assert.strictEqual(all(box, 'a.src')[0].href, blob('features/fixtures/badyml/a.yml'), `${theme}: file link`);
  assert.strictEqual(all(box, 'pre').length, 1, `${theme}: note has no pre`);
  assert.ok(text(box).includes('a: <b>1</b>'), `${theme}: content text`);
  assert.strictEqual(all(box, 'b').length, 0, `${theme}: b stays text`);
  assert.ok(text(box).includes('too big'), `${theme}: note text`);
  button.click();
  assert.strictEqual(box.hidden, true, `${theme}: second click closes`);
  assert.strictEqual(button.getAttribute('aria-expanded'), 'false', `${theme}: collapsed again`);
}

function checkUntracked(theme) {
  const sc = { keyword: 'Scenario', name: 'Loose', line: 3, steps: [step('a user', 4, 'features/support/x.rb#L3')], error: 'boom at features/x.rb:12 here', places: { 'features/x.rb:12': 'features/x.rb#L12' } };
  const f = feature('Loose', undefined, { children: [sc] });
  const p = page(theme, withSource({ tree: [folder('features', [f])] }));
  assert.ok(all(p.root, 'a').every(a => !String(a.href || '').includes('undefined')), `${theme}: no undefined href`);
  assert.deepStrictEqual(all(p.root, 'a.src').map(a => text(a)), ['features', 'def', 'features/x.rb:12'], `${theme}: untracked has only def and error links`);
}

function checkBackground(theme) {
  const sc = { keyword: 'Scenario', name: 'Bg', line: 5, steps: [{ ...step('a user', 3, 'features/support/y.rb#L1'), background: true }] };
  const f = feature('Bg', 'features/bg.feature', { background: { keyword: 'Background', name: 'Setup', line: 2 }, children: [sc] });
  const p = page(theme, withSource({ tree: [folder('features', [f])] }));
  const bg = all(p.root, 'div.background')[0];
  assert.ok(text(bg).includes('Setup'), `${theme}: background title text`);
  assert.deepStrictEqual(all(bg, 'a.src').map(a => text(a)), [':3', 'def'], `${theme}: background title has no link, steps keep theirs`);
}

function checkFixturePaths(theme) {
  const files = { 'features/a/x.yml': { text: 'x' }, 'features/b/y.yml': { text: 'y' } };
  const tagged = feature('Pair', 'features/pair.feature', { tags: ['@local:pair'], fixtures: { '@local:pair': ['features/b/y.yml', 'features/a/x.yml'] } });
  const p = page(theme, withSource({ files, tree: [folder('features', [tagged])] }));
  all(p.root, 'button.x-tag')[0].click();
  const box = all(p.root, 'div.fixture')[0];
  assert.deepStrictEqual(all(box, 'p.filename').map(x => text(x)), ['features/a/x.yml', 'features/b/y.yml'], `${theme}: whole path per file, sorted`);
}

function checkSameNameFiles(theme) {
  const files = { 'one/team/x.yml': { text: 'x' }, 'two/team/x.yml': { text: 'y' }, 'solo/z.yml': { text: 'z' } };
  const both = feature('Same', 'features/same.feature', { tags: ['@local:same'], fixtures: { '@local:same': ['one/team/x.yml', 'two/team/x.yml'] } });
  const one = feature('Single', 'features/single.feature', { tags: ['@local:one'], fixtures: { '@local:one': 'solo/z.yml' } });
  const p = page(theme, withSource({ files, tree: [folder('features', [both, one])] }));
  const [same, single] = all(p.root, 'button.x-tag');
  same.click();
  assert.deepStrictEqual(all(all(p.root, 'div.fixture')[0], 'p.filename').map(x => text(x)), ['one/team/x.yml', 'two/team/x.yml'], `${theme}: same name files whole paths`);
  single.click();
  assert.deepStrictEqual(all(all(p.root, 'div.fixture')[1], 'p.filename').map(x => text(x)), ['z.yml'], `${theme}: single path label as today`);
}

function checkEmptyFile(theme) {
  const files = { 'features/fixtures/priv/a.yml': {} };
  const tagged = feature('Priv', 'features/priv.feature', { tags: ['@local:priv'], fixtures: { '@local:priv': 'features/fixtures/priv' } });
  const p = page(theme, withSource({ files, tree: [folder('features', [tagged])] }));
  all(p.root, 'button.x-tag')[0].click();
  const box = all(p.root, 'div.fixture')[0];
  assert.deepStrictEqual(all(box, 'p').map(x => text(x)), ['priv/a.yml'], `${theme}: empty file is only its name`);
  assert.strictEqual(all(box, 'a.src')[0].href, blob('features/fixtures/priv/a.yml'), `${theme}: empty file link`);
  assert.strictEqual(all(box, 'pre').length, 0, `${theme}: empty file has no pre`);
}

function checkScenarioFixtures(theme) {
  const files = { 'features/a/x.yml': { text: 'x' }, 'features/b/y.yml': { text: 'y' } };
  const a = { keyword: 'Scenario', name: 'A', line: 5, steps: [], tags: ['@local:sp'], fixtures: { '@local:sp': 'features/a/x.yml' } };
  const b = { keyword: 'Scenario', name: 'B', line: 9, steps: [], tags: ['@local:sp'], fixtures: { '@local:sp': 'features/b/y.yml' } };
  const c = { keyword: 'Scenario', name: 'C', line: 13, steps: [], tags: ['@local:sp'] };
  const f = feature('Two', 'features/two.feature', { children: [a, b, c], fixtures: { '@local:sp': 'features/a/x.yml' } });
  const p = page(theme, withSource({ files, tree: [folder('features', [f])] }));
  const buttons = all(p.root, 'button.x-tag');
  const boxes = all(p.root, 'div.fixture');
  buttons.forEach(b => b.click());
  assert.strictEqual(all(boxes[0], 'a.src')[0].href, blob('features/a/x.yml'), `${theme}: scenario A its own file`);
  assert.strictEqual(all(boxes[1], 'a.src')[0].href, blob('features/b/y.yml'), `${theme}: scenario B its own file`);
  assert.strictEqual(all(boxes[2], 'a.src')[0].href, blob('features/a/x.yml'), `${theme}: scenario without fixtures takes the feature map`);
}

function checkScenarioEmptyFixture(theme) {
  const a = { keyword: 'Scenario', name: 'A', line: 5, steps: [], tags: ['@local:sp'], fixtures: { '@local:sp': [] } };
  const f = feature('Empty', 'features/empty.feature', { children: [a], tags: ['@local:fe'], fixtures: { '@local:sp': 'features/a/x.yml', '@local:fe': [] } });
  const p = page(theme, withSource({ tree: [folder('features', [f])] }));
  assert.strictEqual(all(p.root, 'button.x-tag').length, 0, `${theme}: empty lists are no button`);
  assert.strictEqual(all(p.root, 'div.fixture').length, 0, `${theme}: empty lists are no box`);
  assert.ok(text(p.root).includes('@local:sp'), `${theme}: empty scenario tag stays text`);
}

function checkScenarioWholePaths(theme) {
  const files = { 'features/a/x.yml': { text: 'x' }, 'features/b/y.yml': { text: 'y' } };
  const a = { keyword: 'Scenario', name: 'A', line: 5, steps: [], tags: ['@local:two'], fixtures: { '@local:two': ['features/b/y.yml', 'features/a/x.yml'] } };
  const f = feature('Pair', 'features/pair.feature', { children: [a] });
  const p = page(theme, withSource({ files, tree: [folder('features', [f])] }));
  all(p.root, 'button.x-tag')[0].click();
  const box = all(p.root, 'div.fixture')[0];
  assert.deepStrictEqual(all(box, 'p.filename').map(x => text(x)), ['features/a/x.yml', 'features/b/y.yml'], `${theme}: scenario two paths whole`);
}

function checkOutlineRowFiles(theme) {
  const files = { 'features/a/x.yml': { text: 'x' }, 'features/b/y.yml': { text: 'y' } };
  const row = (rowline, file) => ({ keyword: 'Scenario Outline', name: 'Rows', line: 20, rowline, outline: 'Rows', table: 0, steps: [], tags: ['@local:rows'], fixtures: { '@local:rows': file }, examples: [{ keyword: 'Examples', rows: [['n'], ['0'], ['1']] }] });
  const f = feature('Rows', 'features/rows.feature', { children: [row(22, 'features/a/x.yml'), row(23, 'features/b/y.yml')] });
  const p = page(theme, withSource({ files, tree: [folder('features', [f])] }));
  all(p.root, 'button.x-tag')[0].click();
  const box = all(p.root, 'div.fixture')[0];
  assert.deepStrictEqual(all(box, 'p.filename').map(x => text(x)), ['features/a/x.yml', 'features/b/y.yml'], `${theme}: outline rows both files open`);
}

const shape = n => n.tag ? [n.tag, n.className || '', ...(n.kids || []).map(shape)] : [n.textContent];

function checkFixtureColours(theme) {
  const body = 'a: <b>1</b>\n\n  key: "x"';
  const files = { 'features/fixtures/col/a.yml': { text: body } };
  const tagged = feature('Col', 'features/col.feature', { tags: ['@local:col'], fixtures: { '@local:col': 'features/fixtures/col' } });
  const sc = { keyword: 'Scenario', name: 'Docs', line: 9, steps: [{ keyword: 'Given', text: 'a file', status: 'passed', line: 10, doc: body }] };
  const docs = feature('Docs', 'features/docs.feature', { children: [sc] });
  const p = page(theme, withSource({ files, tree: [folder('features', [tagged, docs])] }));
  all(p.root, 'button.x-tag')[0].click();
  const pre = all(all(p.root, 'div.fixture')[0], 'pre')[0];
  const doc = all(p.root, 'pre.x-doc')[0];
  assert.strictEqual(pre.kids.length, 1, `${theme}: pre holds one row block`);
  const unbreak = s => [...s.slice(0, -1), s[s.length - 1].slice(0, -1)];
  assert.deepStrictEqual(shape(pre.kids[0]), unbreak(shape(doc.kids[2])), `${theme}: pre rows as a doc string`);
  assert.strictEqual(text(pre), body, `${theme}: pre text is the file`);
  assert.strictEqual(all(pre, 'b').length, 0, `${theme}: b stays text`);
}

function checkFailedTitle(theme) {
  const sc = { keyword: 'Scenario', name: 'Broke', line: 7, status: 'failed', error: 'boom' };
  const top = all(page(theme, withSource({ tree: [folder('features', [feature('Broke', 'features/broke.feature', { children: [sc] })])] })).root, 'article.failures')[0];
  const link = all(top, 'a.src')[0];
  assert.ok(link, `${theme}: failed title is a link`);
  assert.strictEqual(link.href, blob('features/broke.feature#L7'), `${theme}: failed title href`);
  assert.strictEqual(link.title, 'features/broke.feature:7', `${theme}: failed title tooltip`);
  assert.strictEqual(link.target, undefined, `${theme}: failed title no target`);
  assert.strictEqual(text(link), text(all(top, 'h4')[0]), `${theme}: failed title whole`);
  const plain = page(theme, { ...run, tree: [folder('features', [feature('Broke', 'features/broke.feature', { children: [sc] })])] }).root;
  assert.strictEqual(all(all(plain, 'article.failures')[0], 'a.src').length, 0, `${theme}: failed title plain without source`);
  checkJumpTitle(theme, plain, 'plain');
  const noPath = page(theme, withSource({ tree: [folder('features', [feature('Broke', undefined, { children: [sc] })])] })).root;
  checkJumpTitle(theme, noPath, 'no path');
}

function checkJumpTitle(theme, root, label) {
  const top = all(root, 'article.failures')[0];
  const link = all(top, 'h4')[0].kids[0];
  assert.strictEqual(link.href, all(top, 'p.where')[0].kids[0].href, `${theme}: ${label} failed title jumps`);
  assert.ok(link.href.startsWith('#'), `${theme}: ${label} failed title is a jump link`);
  assert.strictEqual(text(link), text(all(top, 'h4')[0]), `${theme}: ${label} failed title whole`);
}

function checkOutlineRows(theme) {
  const row = rowline => ({ keyword: 'Scenario Outline', name: 'Rows', line: 20, rowline, outline: 'Rows', table: 0, steps: [], examples: [{ keyword: 'Examples', rows: [['n'], ['0'], ['1']] }] });
  const f = feature('Rows', 'features/rows.feature', { children: [row(22), row(23)] });
  const p = page(theme, withSource({ tree: [folder('features', [f])] }));
  assert.strictEqual(linked(p.root, 'features/rows.feature:20').href, blob('features/rows.feature#L20'), `${theme}: outline line href`);
  assert.strictEqual(linked(p.root, 'features/rows.feature:22').href, blob('features/rows.feature#L22'), `${theme}: first row href`);
  assert.strictEqual(linked(p.root, 'features/rows.feature:23').href, blob('features/rows.feature#L23'), `${theme}: second row href`);
  const plain = page(theme, { ...run, tree: [folder('features', [f])] }).root;
  assert.strictEqual(all(plain, 'a.src').length, 0, `${theme}: outline rows no source no links`);
}

function checkTagSpan(theme) {
  const files = { 'features/fixtures/tg/a.yml': { text: 'a: 1' } };
  const tagged = feature('Tag', 'features/tag.feature', { tags: ['@local:tg', '@plain'], fixtures: { '@local:tg': 'features/fixtures/tg' } });
  const p = page(theme, withSource({ files, tree: [folder('features', [tagged])] }));
  const buttons = all(p.root, 'button.x-tag');
  assert.strictEqual(buttons.length, 1, `${theme}: one fixture tag is a button`);
  const plain = all(p.root, 'span.x-tag').filter(s => text(s) === '@plain');
  assert.strictEqual(plain.length, 1, `${theme}: tag without fixture is a span`);
  assert.strictEqual(all(p.root, 'button.x-tag').some(b => text(b) === '@plain'), false, `${theme}: no button for plain tag`);
  all(buttons[0], 'span')[0].click();
  const box = all(p.root, 'div.fixture')[0];
  assert.strictEqual(box.id, buttons[0].getAttribute('aria-controls'), `${theme}: span click names the fixture box`);
  assert.strictEqual(box.hidden, false, `${theme}: span click opens the fixture`);
}

function checkAnchor(theme) {
  const files = { 'features/fixtures/anc/a.yml': { text: 'a: 1' } };
  const tagged = feature('Anc', 'features/anc.feature', { tags: ['@local:anc'], fixtures: { '@local:anc': 'features/fixtures/anc' } });
  const p = page(theme, withSource({ files, tree: [folder('features', [tagged])] }));
  const frame = () => p.frames.splice(0).forEach(cb => cb());
  const anchor = () => p.html.style.overflowAnchor;
  const button = all(p.root, 'button.x-tag')[0];
  const box = all(p.root, 'div.fixture')[0];
  const head = all(p.root, 'button.head')[0];
  p.html.style.overflowAnchor = 'auto';
  button.click();
  assert.strictEqual(box.hidden, false, `${theme}: anchor box opens`);
  assert.strictEqual(anchor(), 'none', `${theme}: anchor off when box opens`);
  frame();
  assert.strictEqual(anchor(), 'none', `${theme}: anchor off after one frame`);
  frame();
  assert.strictEqual(anchor(), 'auto', `${theme}: anchor back after two frames`);
  button.click();
  assert.strictEqual(box.hidden, true, `${theme}: anchor box folds`);
  assert.strictEqual(anchor(), 'none', `${theme}: anchor off when box folds`);
  frame();
  frame();
  assert.strictEqual(anchor(), 'auto', `${theme}: anchor back after fold`);
  button.click();
  button.click();
  frame();
  assert.strictEqual(anchor(), 'none', `${theme}: quick clicks keep anchor off after one frame`);
  frame();
  assert.strictEqual(anchor(), 'auto', `${theme}: quick clicks give back the old value`);
  head.click();
  assert.strictEqual(anchor(), 'auto', `${theme}: folder fold leaves anchor alone`);
}

for (const theme of ['matrix', 'classic', 'vice']) {
  checkAnchor(theme);
  checkTagSpan(theme);
  checkOutlineRows(theme);
  checkFailedTitle(theme);
  checkFixtureColours(theme);
  checkLinks(theme);
  checkStepLinks(theme);
  checkNoSource(theme);
  checkErrorPlaces(theme);
  checkFixture(theme);
  checkUntracked(theme);
  checkBackground(theme);
  checkEmptyFile(theme);
  checkFixturePaths(theme);
  checkSameNameFiles(theme);
  checkScenarioFixtures(theme);
  checkScenarioEmptyFixture(theme);
  checkScenarioWholePaths(theme);
  checkOutlineRowFiles(theme);
}

console.log('links ok');

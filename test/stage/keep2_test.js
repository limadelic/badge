const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const W = 1288, H = 700, BAR = 48, GAP = 100;

const tagged = data => {
  let n = 0;
  const walk = node => {
    if (node.type === 'scenario') {
      node.own = [n % 2 ? 'beta' : 'alpha'];
      node.fixtures = { alpha: ['notes.txt'], beta: ['notes.txt'] };
      n++;
    }
    (node.children || []).forEach(walk);
  };
  data.tree.forEach(walk);
  Object.assign(data, { source: 'repo', sha: 'abc', files: { 'notes.txt': { text: 'hello' } } });
  return data;
};

const outlined = data => {
  const file = data.tree[0].children.find(c => c.type === 'file');
  file.children = [outlineRow(22, 'passed'), outlineRow(23, 'failed')];
  data.tree = [{ ...data.tree[0], children: [file] }];
  return data;
};

const outlineRow = (rowline, status) => ({
  type: 'scenario', name: 'row ' + rowline, keyword: 'Scenario Outline', outline: 'Rows', line: 20, rowline, table: 0,
  status, seconds: 0.1, tags: [], steps: [{ keyword: 'Given ', text: 'a user', status, line: rowline }],
  examples: [{ keyword: 'Examples', rows: [['n'], ['0'], ['1']] }]
});

const descendants = e => (e.children || []).flatMap(c => [c, ...descendants(c)]);

const collide = data => {
  const file = data.tree[0].children.find(c => c.type === 'file');
  const row = outlineRow(22, 'passed');
  row.name = 'b';
  const outline = { ...file, name: 'A', children: [row] };
  const cuke = { ...file, name: 'Outline', children: [{ type: 'scenario', name: 'A b', keyword: 'Scenario', line: 30, tags: [], status: 'passed', seconds: 0.1, steps: [{ keyword: 'Given ', text: 'a user', status: 'passed', line: 31 }] }] };
  data.tree = [{ ...data.tree[0], children: [outline, cuke] }];
  return data;
};

const scene = geom => {
  let b;
  const scrolled = [];
  const clicks = [];
  const cards = () => b.made().filter(e => e.id && e.classList.contains('scenario'));
  const docTop = k => 400 + k * (geom.height + GAP);
  const isRow = e => /(^|\s)exrow(\s|$)/.test(String(e.className)) && !/head/.test(String(e.className));
  const rowsOf = () => b.made().filter(isRow);
  const outlineTop = () => 400 - b.s.scrollY;
  const rect = e => {
    if (e.tag === 'header') return { left: 0, top: 0, right: W, bottom: BAR, width: W, height: BAR };
    if (e.className === 'monitors') return { left: 0, top: 0, right: W, bottom: H, width: W, height: H };
    if (e.className === 'verdict') return { left: 16, top: 200, right: 420, bottom: geom.verdictBottom, width: 404, height: geom.verdictBottom - 200 };
    if (e.className === 'page') return { left: 0, top: 320, right: W, bottom: H, width: W, height: H - 320 };
    if (e.tag === 'article' && /^terminal/.test(e.className)) return { left: 0, top: 0, right: W, bottom: 100000, width: W, height: 100000 };
    if (typeof e.id === 'string' && e.id.startsWith('outline:')) {
      const top = outlineTop();
      return { left: 0, top, right: W, bottom: top + 800, width: W, height: 800 };
    }
    if (e.id && e.classList.contains('scenario')) {
      const top = docTop(cards().findIndex(c => c.id === e.id)) - b.s.scrollY;
      return { left: 0, top, right: W, bottom: top + geom.height, width: W, height: geom.height };
    }
    if (isRow(e)) {
      const top = outlineTop() + 60 + rowsOf().findIndex(r => r.id === e.id) * 140;
      return { left: 0, top, right: W, bottom: top + 40, width: W, height: 40 };
    }
    return e.rect || null;
  };
  b = boot(stage, runFile, 'cukes', { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect, media: () => false });
  b.s.innerWidth = W;
  b.s.innerHeight = H;
  b.s.THEME = 'vice';
  b.s.scrollTo = ({ top }) => { b.s.scrollY = Math.max(0, top); };
  b.s.document.getElementById = id => b.made().find(e => e.id === id) || null;
  b.s.document.addEventListener = (type, fn) => { if (type === 'click') clicks.push(fn); };
  const titleBox = { getBoundingClientRect: () => ({ left: 0, top: 60, right: W, bottom: 80, width: W, height: 20 }) };
  const terminal = { querySelector: () => titleBox };
  const make = b.s.document.createElement;
  b.s.document.createElement = tag => {
    const e = make(tag);
    let name = '';
    e.scrollIntoView = () => scrolled.push(e);
    if (tag === 'article' && geom.shown) e.hidden = false;
    e.click = () => e.dispatch('click', {});
    e.closest = sel => (sel === 'article.terminal' ? terminal : null);
    e.querySelector = sel => (sel === 'header.title' ? titleBox : null);
    e.querySelectorAll = sel => {
      const want = sel.split(', ').map(p => p.replace('[id]', '').slice(1));
      return descendants(e).filter(c => c.id && want.some(k => c.classList.contains(k)));
    };
    Object.defineProperty(e, 'className', {
      get: () => name,
      set: v => { name = v; String(v).split(' ').forEach(c => c && e.classList.add(c)); }
    });
    return e;
  };
  const mount = () => {
    const data = JSON.parse(JSON.stringify(b.green()));
    b.mount('vice', geom.collide ? collide(data) : geom.outlined ? outlined(data) : geom.tagged ? tagged(data) : data);
    b.advance(700);
    Object.defineProperty(b.root(), 'innerHTML', { configurable: true, set: () => { b.s.scrollY = 0; }, get: () => '' });
  };
  const clickOn = id => {
    clicks.forEach(fn => fn({ target: { closest: sel => (sel.startsWith('a[href') ? { hash: '#' + id } : null) }, preventDefault() {} }));
    b.advance(700);
  };
  const vars = {};
  b.s.document.documentElement.style = { setProperty: (k, v) => { vars[k] = v; }, removeProperty: () => {} };
  const edge = () => parseFloat(vars['--stop']) || BAR;
  return { b, rowsOf, cards, docTop, mount, clickOn, scrolled, edge, over: () => b.root().classList.contains('over'), unmount: () => b.unmount('vice') };
};

const look1 = { height: 384, verdictBottom: 450 };
const look2 = { height: 500, verdictBottom: 240 };

const across = (before, after, act) => {
  const geom = { ...before };
  const one = scene(geom);
  one.mount();
  act(one);
  one.unmount();
  Object.assign(geom, after);
  one.mount();
  return one;
};

const move = (k, dist) => {
  const one = across(look1, look2, s => {
    s.b.s.scrollY = s.docTop(k) - (BAR + dist);
    s.b.fire('scroll', {});
    s.b.advance(700);
  });
  const saved = one.b.root().keep;
  const sec = one.cards().find(c => c.id === saved.card);
  return { saved, sec, two: one };
};

{
  const { saved, sec, two } = move(5, 120);
  assert.ok(saved.card, 'the reader has a card under the signs');
  assert.ok(two.b.s.scrollY > 0, 'the middle of the list is found after the change');
  assert.ok(Math.abs(sec.getBoundingClientRect().top - two.edge() - saved.dist) < 1, 'the card keeps its distance to the signs');
}

{
  const { saved, sec, two } = move(5, -120);
  assert.ok(saved.card, 'a card partly under the signs is saved');
  assert.ok(Math.abs(sec.getBoundingClientRect().top - two.edge() - Math.max(saved.dist, 16 - look2.height)) < 1, 'a partly hidden card keeps its distance');
}

{
  const one = across(look1, look2, () => {});
  assert.strictEqual(one.b.s.scrollY, 0, 'the head of the page stays at the head');
}

const inFront = (before, after) => across(before, after, s => s.clickOn(s.cards()[5].id));

{
  const before = { height: 500, verdictBottom: 240 };
  const after = { height: 600, verdictBottom: 240 };
  const two = inFront(before, after);
  const ref = scene(after);
  ref.mount();
  ref.clickOn(two.cards()[5].id);
  assert.ok(two.over(), 'a card in front stays in front when it is high');
  assert.strictEqual(two.b.s.scrollY, ref.b.s.scrollY, 'it lands where a click lands it');
}

{
  const two = inFront({ height: 500, verdictBottom: 240 }, { height: 150, verdictBottom: 240 });
  assert.ok(!two.over(), 'a card that is not high is not put in front');
  const sec = two.cards()[5];
  assert.ok(sec.getBoundingClientRect().bottom > two.edge(), 'the card is under the signs');
  const ref = scene({ height: 150, verdictBottom: 240 });
  ref.mount();
  ref.clickOn(ref.cards()[5].id);
  assert.strictEqual(two.b.s.scrollY, ref.b.s.scrollY, 'it stands where a click puts it');
}

{
  const geom = { height: 500, verdictBottom: 240, shown: true };
  const one = scene(geom);
  one.mount();
  one.b.made().find(e => e.className === 'head').dispatch('click', {});
  one.b.s.scrollY = one.docTop(5) - (BAR + 120);
  one.b.fire('scroll', {});
  one.b.advance(700);
  one.unmount();
  one.scrolled.length = 0;
  one.b.s.document.getElementById = () => null;
  one.mount();
  assert.ok(one.scrolled.length > 0, 'no card found: the page goes to the file');
}

{
  const geom = { ...look1 };
  const one = scene(geom);
  one.mount();
  const last = one.cards().length - 1;
  const lastId = one.cards()[last].id;
  one.b.s.scrollY = one.docTop(last) + geom.height - one.edge() - 10;
  one.b.fire('scroll', {});
  one.b.advance(700);
  one.unmount();
  assert.strictEqual(one.b.root().keep.card, lastId, 'the last card of the page is saved');
}

{
  const one = scene({ height: 500, verdictBottom: 240, tagged: true });
  one.mount();
  one.b.made().find(e => e.className === 'head').dispatch('click', {});
  const tag = id => one.b.made().find(e => e.attrs['aria-controls'] === id);
  tag('fixture-alpha').dispatch('click', {});
  one.unmount();
  one.mount();
  assert.strictEqual(one.b.made().find(e => e.className === 'head').attrs['aria-expanded'], 'true', 'an open folder is open after the change');
  assert.strictEqual(tag('fixture-alpha').attrs['aria-expanded'], 'true', 'an open tag is open after the change');
  assert.strictEqual(tag('fixture-beta').attrs['aria-expanded'], 'false', 'a shut tag stays shut');
}

const outlineScene = scrollY => {
  const one = scene({ height: 500, verdictBottom: 240, outlined: true, shown: true });
  one.mount();
  one.b.s.scrollY = scrollY;
  one.b.fire('scroll', {});
  one.b.advance(700);
  return one;
};

{
  const one = outlineScene(50);
  const outline = one.b.made().find(e => String(e.className).includes(' outline'));
  one.unmount();
  assert.strictEqual(one.b.root().keep.card, outline.id, 'an outline that begins under the signs is saved');
  assert.ok(Math.abs(one.b.root().keep.dist - (350 - one.edge())) < 1, 'the outline keeps its distance to the signs');
}

{
  const one = outlineScene(140);
  const first = one.rowsOf()[0];
  one.unmount();
  assert.strictEqual(one.b.root().keep.card, first.id, 'an outline begun above the signs keeps its first row under them');
}

{
  const one = outlineScene(250);
  const failed = one.rowsOf().find(e => String(e.className).includes('failed'));
  one.unmount();
  assert.strictEqual(one.b.root().keep.card, failed.id, 'a failed example row under the signs is saved');
}

{
  const one = scene({ height: 500, verdictBottom: 240, outlined: true, shown: true });
  one.mount();
  const outline = one.b.made().find(e => String(e.className).includes(' outline'));
  one.clickOn(outline.id);
  assert.ok(one.over(), 'a click puts the outline in front');
  one.unmount();
  one.mount();
  assert.ok(one.over(), 'the outline in front stays in front');
  assert.strictEqual(one.b.root().keep.card, outline.id, 'the outline in front is the one saved');
}

{
  const one = scene({ height: 500, verdictBottom: 240, collide: true, shown: true });
  one.mount();
  const ids = one.b.made().filter(e => typeof e.id === 'string' && e.id).map(e => e.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'each id is in the page one time');
  assert.ok(!one.b.s.document.getElementById('outline-a-b').classList.contains('outline'), 'the link of the scenario finds the scenario, not the outline');
  one.unmount();
}

console.log('keep2 ok');

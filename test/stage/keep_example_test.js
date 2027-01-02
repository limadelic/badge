const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const W = 1288, H = 700, BAR = 48, STEP = 900;
const CARDS = '.scenario[id], .exrow[id]';

const outlineRow = (rowline, status) => ({
  type: 'scenario', name: 'row ' + rowline, keyword: 'Scenario Outline', outline: 'Rows', line: 20, rowline, table: 0,
  status, seconds: 0.1, tags: [], steps: [{ keyword: 'Given ', text: 'a user', status, line: rowline }],
  examples: [{ keyword: 'Examples', rows: [['n'], ['0'], ['1'], ['2']] }]
});

const outlined = data => {
  const file = data.tree[0].children.find(c => c.type === 'file');
  file.children = [outlineRow(22, 'passed'), outlineRow(23, 'failed'), outlineRow(24, 'failed')];
  data.tree = [{ ...data.tree[0], children: [file] }];
  return data;
};

const scene = geom => {
  let b;
  const outlineTop = () => 400 - b.s.scrollY;
  const failed = e => /(^|\s)failed(\s|$)/.test(String(e.className));
  const failRows = () => b.made().filter(e => /(^|\s)exrow(\s|$)/.test(String(e.className)) && failed(e));
  const failSteps = () => b.made().filter(e => /(^|\s)step(\s|$)/.test(String(e.className)) && failed(e));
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
    if (/(^|\s)exrow(\s|$)/.test(String(e.className)) && failed(e)) {
      const top = outlineTop() + 120 + 200 * failRows().indexOf(e);
      return { left: 0, top, right: W, bottom: top + 40, width: W, height: 40 };
    }
    if (/(^|\s)step(\s|$)/.test(String(e.className)) && failed(e)) {
      const top = outlineTop() + 180 + 200 * failSteps().indexOf(e);
      return { left: 0, top, right: W, bottom: top + STEP, width: W, height: STEP };
    }
    return e.rect || null;
  };
  b = boot(stage, runFile, 'cukes', { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect, media: () => false });
  b.s.innerWidth = W;
  b.s.innerHeight = H;
  b.s.THEME = 'vice';
  b.s.scrollTo = ({ top }) => { b.s.scrollY = Math.max(0, top); };
  b.s.document.getElementById = id => (id && b.made().find(e => e.id === id)) || null;
  const titleBox = { getBoundingClientRect: () => ({ left: 0, top: 60, right: W, bottom: 80, width: W, height: 20 }) };
  const terminal = { querySelector: () => titleBox };
  const head = { closest: () => null, offsetParent: {}, getBoundingClientRect: () => ({ left: 0, top: outlineTop() - 30, right: W, bottom: outlineTop() - 6, width: W, height: 24 }) };
  const rule = { querySelector: s => (s === ':scope > .rulehead h3' ? head : null) };
  const up = n => (!n ? null : typeof n.id === 'string' && n.id ? n : up(n.parentNode));
  const link = (node, parent) => {
    node.parentNode = parent;
    (node.children || []).forEach(c => link(c, node));
  };
  const make = b.s.document.createElement;
  b.s.document.createElement = tag => {
    const e = make(tag);
    let name = '';
    e.scrollIntoView = () => {};
    e.hidden = false;
    e.id = '';
    e.parentNode = null;
    e.closest = sel => (sel === 'article.terminal' ? terminal : sel === 'section.rule' && geom.rule ? rule : sel === CARDS ? up(e) : null);
    e.querySelector = sel => (sel === 'header.title' ? titleBox : null);
    Object.defineProperty(e, 'className', {
      get: () => name,
      set: v => { name = v; String(v).split(' ').forEach(c => c && e.classList.add(c)); }
    });
    return e;
  };
  const mount = () => {
    b.mount('vice', outlined(JSON.parse(JSON.stringify(b.green()))));
    b.advance(700);
    link(b.root(), null);
    Object.defineProperty(b.root(), 'innerHTML', { configurable: true, set: () => { b.s.scrollY = 0; }, get: () => '' });
  };
  const step = (n = 0) => failSteps()[n];
  const press = key => {
    b.fire('keydown', { key, target: { tagName: 'BODY' }, preventDefault() {} });
    b.advance(700);
  };
  const vars = {};
  b.s.document.documentElement.style = { setProperty: (k, v) => { vars[k] = v; }, removeProperty: () => {} };
  const edge = () => parseFloat(vars['--stop']) || BAR;
  return {
    b, mount, press, step, edge,
    over: () => b.root().classList.contains('over'),
    unmount: () => b.unmount('vice')
  };
};

const check = rule => {
  const geom = { verdictBottom: 240, rule };
  const one = scene(geom);
  one.mount();
  one.press('n');
  one.press('n');
  assert.ok(one.over(), `${rule ? 'rule' : 'flat'}: the second tall failed step in front is over`);
  assert.strictEqual(one.step(1).id, '', `${rule ? 'rule' : 'flat'}: the step in front has no id`);
  const before = one.step(1).getBoundingClientRect().top - one.edge();
  one.unmount();

  geom.verdictBottom = 450;
  one.mount();
  const after = one.step(1).getBoundingClientRect().top - one.edge();
  assert.ok(Math.abs(after - before) <= 1, `${rule ? 'rule' : 'flat'}: the step keeps its top: before ${before}, after ${after}`);
};

check(true);
check(false);
console.log('keep example ok');

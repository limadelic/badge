const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const GAP = 100;
const LOOKS = { 390: { w: 390, wh: 844, bar: 56 }, 1288: { w: 1288, wh: 700, bar: 48 } };
const [width, part] = process.argv.slice(2);
const { w, wh, bar } = LOOKS[width];

const descendants = e => (e.children || []).flatMap(c => [c, ...descendants(c)]);

const scene = geom => {
  let b;
  const clicks = [];
  const cards = () => b.made().filter(e => e.id && e.classList.contains('scenario'));
  const docTop = k => 400 + k * (geom.height + GAP);
  const rect = e => {
    if (e.tag === 'header') return { left: 0, top: 0, right: w, bottom: bar, width: w, height: bar };
    if (e.className === 'monitors') return { left: 0, top: 0, right: w, bottom: wh, width: w, height: wh };
    if (e.className === 'verdict') return { left: 16, top: 200, right: 420, bottom: geom.verdictBottom, width: 404, height: geom.verdictBottom - 200 };
    if (e.className === 'page') return { left: 0, top: 320, right: w, bottom: wh, width: w, height: wh - 320 };
    if (e.tag === 'article' && /^terminal/.test(e.className)) return { left: 0, top: 0, right: w, bottom: 100000, width: w, height: 100000 };
    if (e.id && e.classList.contains('scenario')) {
      const top = docTop(cards().findIndex(c => c.id === e.id)) - b.s.scrollY;
      return { left: 0, top, right: w, bottom: top + geom.height, width: w, height: geom.height };
    }
    return e.rect || null;
  };
  b = boot(stage, runFile, 'cukes', { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect, media: () => false });
  b.s.innerWidth = w;
  b.s.innerHeight = wh;
  b.s.scrollTo = ({ top }) => { b.s.scrollY = Math.max(0, top); };
  b.s.document.getElementById = id => b.made().find(e => e.id === id) || null;
  b.s.document.addEventListener = (type, fn) => { if (type === 'click') clicks.push(fn); };
  const titleBox = { getBoundingClientRect: () => ({ left: 0, top: 60, right: w, bottom: 80, width: w, height: 20 }) };
  const terminal = { querySelector: () => titleBox };
  const make = b.s.document.createElement;
  b.s.document.createElement = tag => {
    const e = make(tag);
    let name = '';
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
    b.s.THEME = geom.theme;
    b.mount(geom.theme, data);
    b.advance(700);
    Object.defineProperty(b.root(), 'innerHTML', { configurable: true, set: () => { b.s.scrollY = 0; }, get: () => '' });
  };
  const clickOn = id => {
    clicks.forEach(fn => fn({ target: { closest: sel => (sel.startsWith('a[href') ? { hash: '#' + id } : null) }, preventDefault() {} }));
    b.advance(700);
  };
  const vars = {};
  b.s.document.documentElement.style = { setProperty: (k, v) => { vars[k] = v; }, removeProperty: k => { delete vars[k]; } };
  const edge = () => parseFloat(vars['--stop']) || bar;
  return { b, cards, docTop, mount, clickOn, edge, over: () => b.root().classList.contains('over'), unmount: () => b.unmount(geom.theme) };
};

const placeAt = (one, geom, k, rest) => {
  one.b.s.scrollY = one.docTop(k) - (one.edge() + rest - geom.height);
  one.b.fire('scroll', {});
  one.b.advance(700);
};

const chain = () => {
  const geom = { theme: 'matrix', height: 86, verdictBottom: 240 };
  const one = scene(geom);
  one.mount();
  ['classic', 'vice', 'matrix', 'vice', 'classic', 'matrix'].forEach((to, i) => {
    const id = one.cards()[3].id;
    placeAt(one, geom, 2, 2);
    const was = one.cards().find(e => e.id === id).getBoundingClientRect().top - one.edge();
    one.unmount();
    Object.assign(geom, { theme: to, height: i % 2 ? 86 : 85 });
    one.mount();
    const top = one.cards().find(e => e.id === id).getBoundingClientRect().top - one.edge();
    assert.ok(Math.abs(top - was) <= 1, `${width} to ${to}: the next card moved ${top - was} px from the edge`);
  });
  one.unmount();
};

const rows = [
  { k: 2, rest: 2, h1: 86, h2: 85, anchor: 1 },
  { k: 2, rest: 5, h1: 86, h2: 85, anchor: 1 },
  { k: 2, rest: 15, h1: 86, h2: 85, anchor: 1 },
  { k: 2, rest: 16, h1: 86, h2: 85, anchor: 0 },
  { k: 2, rest: 120, h1: 86, h2: 85, anchor: 0 },
  { k: 'last', rest: 12, h1: 86, h2: 85, anchor: 0 },
  { k: 2, rest: 460, h1: 860, h2: 400, anchor: 0, shown: true },
  { k: 2, rest: 460, h1: 860, h2: 860, anchor: 0, open: true }
];

const row = (one, geom, c) => {
  Object.assign(geom, { theme: 'matrix', height: c.h1 });
  one.mount();
  const k = c.k === 'last' ? one.cards().length - 1 : c.k;
  const id = one.cards()[k + c.anchor].id;
  if (c.open) one.clickOn(one.cards()[k].id);
  else placeAt(one, geom, k, c.rest);
  const was = one.cards().find(e => e.id === id).getBoundingClientRect().top - one.edge();
  const front = one.over();
  one.unmount();
  const saved = one.b.root().keep;
  Object.assign(geom, { theme: 'classic', height: c.h2 });
  one.mount();
  const at = one.cards().find(e => e.id === id);
  const tag = `${width} ${JSON.stringify(c)}`;
  if (c.open) {
    assert.strictEqual(one.over(), front, tag + ': the card in front stays in front');
    assert.strictEqual(saved.card, id, tag + ': the card in front is saved');
  } else if (c.shown) {
    assert.ok(at.getBoundingClientRect().bottom - one.edge() >= 15, tag + ': 16 px of the card show');
  } else {
    assert.ok(Math.abs(at.getBoundingClientRect().top - one.edge() - was) <= 1, tag + ': the next card moved');
  }
  one.unmount();
};

const rowsOf = list => {
  const geom = { theme: 'matrix', height: 86, verdictBottom: 240 };
  const one = scene(geom);
  list.forEach(c => row(one, geom, c));
};

const parts = { looks: chain, rows1: () => rowsOf(rows.slice(0, 4)), rows2: () => rowsOf(rows.slice(4)) };

parts[part]();
console.log(`keep_rest ${width} ${part} ok`);

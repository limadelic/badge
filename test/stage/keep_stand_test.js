const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const LOOKS = { 390: { w: 390, wh: 844, bar: 56 }, 1288: { w: 1288, wh: 700, bar: 48 } };
const [width, theme, rest = 2] = process.argv.slice(2);
const { w, wh, bar } = LOOKS[width];
const GAP = 100;

const descendants = e => (e.children || []).flatMap(c => [c, ...descendants(c)]);
const text = e => (typeof e === 'string' ? e : [e.textContent, ...(e.children || []).map(text)].join(''));

const scene = geom => {
  let b;
  const vars = {};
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
  b.s.document.addEventListener = () => {};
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
  b.s.document.documentElement.style = { setProperty: (k, v) => { vars[k] = v; }, removeProperty: k => { delete vars[k]; } };
  const mount = () => {
    const data = JSON.parse(JSON.stringify(b.green()));
    delete data.seconds;
    b.s.THEME = geom.theme;
    b.mount(geom.theme, data);
  };
  const settle = () => {
    b.advance(700);
    Object.defineProperty(b.root(), 'innerHTML', { configurable: true, set: () => { b.s.scrollY = 0; }, get: () => '' });
  };
  const edge = () => parseFloat(vars['--stop']) || bar;
  const verdict = () => {
    const v = b.made().find(e => e.className === 'verdict');
    return v ? text(v) : '';
  };
  return { b, cards, docTop, mount, settle, edge, verdict, unmount: () => b.unmount(geom.theme) };
};

const placeAt = (one, geom, k, rest) => {
  one.b.s.scrollY = one.docTop(k) - (one.edge() + rest - geom.height);
  one.b.fire('scroll', {});
  one.b.advance(700);
};

const stand = () => {
  const geom = { theme: 'matrix', height: 86, verdictBottom: 240 };
  const one = scene(geom);
  one.mount();
  one.settle();
  placeAt(one, geom, 2, Number(rest));
  one.unmount();
  Object.assign(geom, { theme, height: 85 });
  let atScroll = null;
  const scrollTo = one.b.s.scrollTo;
  one.b.s.scrollTo = o => {
    if (atScroll === null) atScroll = one.verdict();
    scrollTo(o);
  };
  one.mount();
  const before = one.verdict();
  one.settle();
  const after = one.verdict();
  const tag = `${width} ${theme}`;
  assert.ok(atScroll !== null, `${tag}: keepLand did not scroll`);
  assert.strictEqual(atScroll, after, `${tag}: the verdict at the scroll is not the verdict after the frames`);
  assert.strictEqual(before, after, `${tag}: the verdict changed in the first frame`);
  if (width === '390') assert.ok(after.includes('slowest'), `${tag}: no slowest figure in the verdict`);
  one.unmount();
};

stand();

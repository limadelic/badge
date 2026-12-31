const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { stand, element } = require('./stand');
const css = require('./css');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const firstScenario = (n) => { if (!n || typeof n !== "object") return null; if (n.type === "scenario" && n.steps && n.steps.length) return n; for (const k of Object.values(n)) { const f = Array.isArray(k) ? k.map(firstScenario).find(Boolean) : firstScenario(k); if (f) return f; } return null; };
firstScenario(report).steps[0].table = [["a", "bb"], ["c", "dd"]];
const LONG = 40;
const failures = [];
const check = (name, fn) => { try { fn(); } catch (e) { failures.push(`${name}: ${e.message}`); } };

const { window, load } = stand();
window.innerWidth = 390;
window.matchMedia = q => ({ matches: /599/.test(q), addEventListener() {}, removeEventListener() {} });
const doc = window.document;
const decorate = e => {
  e.nodeType = 1;
  e.textContent = '';
  e.style = { props: {}, setProperty(k, v) { this.props[k] = v; }, removeProperty() {} };
  const names = () => String(e.className || '').split(' ').filter(Boolean);
  e.classList = {
    add: (...c) => { e.className = [...new Set([...names(), ...c])].join(' '); },
    remove: (...c) => { e.className = names().filter(x => !c.includes(x)).join(' '); },
    toggle: (c, on) => { const has = names().includes(c); const want = on ?? !has; if (want) e.classList.add(c); else e.classList.remove(c); return want; },
    contains: c => names().includes(c),
  };
  return e;
};
doc.createElement = tag => decorate(element(tag));
doc.createTextNode = t => ({ textContent: t, kids: [], nodeType: 3 });
parts.scripts.filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind)).forEach(s => load(path.join(stage, s.file)));
const root = decorate(element('div'));
window.THEMES.matrix.mount(root, report, { bar: decorate(element('header')), search: decorate(element('input')), kind: 'cukes' });

const sheets = parts.styles.filter(s => s.themes.includes('matrix')).map(s => path.join(stage, s.file));
const rules = css.loadRules(sheets);
const cache = new Map();
const cascade = (chain, prop) => {
  const key = prop + '|' + chain.map(e => `${e.tag}.${e.classes.join('.')}`).join('>');
  if (!cache.has(key)) cache.set(key, css.cascade(rules, chain, prop));
  return cache.get(key);
};
const classesOf = n => String(n.className || '').split(' ').filter(Boolean);
const full = n => n.nodeType === 3 ? (n.textContent || '') : ((n.kids || []).length ? n.kids.map(full).join('') : (typeof n.textContent === 'string' ? n.textContent : ''));
const PRE = ['x-doc', 'error', 'x-lines'];
const found = [];
const kindOf = cls => cls.includes('x-doc') ? 'doc' : cls.includes('error') ? 'error' : 'x-lines';
const descend = (n, chain, out) => {
  for (const k of n.kids || []) {
    if (k.nodeType === 3 || !k.tag) continue;
    const here = { tag: k.tag, classes: classesOf(k) };
    if (here.classes.includes('line') || here.classes.includes('row')) out.push({ node: k, chain: [...chain, here] });
    descend(k, [...chain, here], out);
  }
  return out;
};
const walk = (n, ancestors) => {
  if (n.nodeType === 3 || !n.tag) return (n.kids || []).forEach(k => walk(k, ancestors));
  const here = { tag: n.tag, classes: classesOf(n) };
  const chain = [...ancestors, here];
  if (n.tag === 'pre' && here.classes.some(c => PRE.includes(c))) {
    const kind = kindOf(here.classes);
    const els = descend(n, chain, []);
    const texts = els.length ? els : full(n).split('\n').map(t => ({ node: null, text: t, chain }));
    for (const e of texts) {
      const text = e.node ? full(e.node) : e.text;
      if (text.length > LONG) found.push({ kind, text, node: e.node, chain: e.chain || e.chain });
    }
    found.pre = (found.pre || []).concat([n]);
  }
  for (const k of n.kids || []) walk(k, chain);
};
walk(root, []);
const names = [];
const tables = [];
const cellsEls = [];
const collect = (n, ancestors) => {
  if (n.nodeType === 3 || !n.tag) return (n.kids || []).forEach(k => collect(k, ancestors));
  const here = { tag: n.tag, classes: classesOf(n) };
  const chain = [...ancestors, here];
  if (here.classes.includes('name') && n.tag === 'span') names.push(chain);
  if (here.classes.includes('cells')) cellsEls.push(chain);
  if (n.tag === 'pre' && here.classes.includes('x-table')) tables.push(chain);
  for (const k of n.kids || []) collect(k, chain);
};
collect(root, []);
const want = (chains, prop, value) => {
  const bad = chains.filter(c => { const v = cascade(c, prop); return !v || v.value !== value; });
  return bad.length;
};
const notValue = (chains, prop, value) => chains.filter(c => { const v = cascade(c, prop); return v && v.value === value; }).length;
console.log(`name spans ${names.length}, cells ${cellsEls.length}, x-table ${tables.length}`);
const nameBad = { white: want(names, 'white-space', 'normal'), wrap: want(names, 'overflow-wrap', 'break-word'), ellipsis: notValue(names, 'text-overflow', 'ellipsis') };
const cellBad = { wrap: want(cellsEls, 'flex-wrap', 'wrap'), hidden: notValue(cellsEls, 'overflow', 'hidden') };
const tableBad = { hidden: notValue(tables, 'overflow-x', 'hidden'), auto: want(tables, 'overflow-x', 'auto') };
console.log(`name white-space not normal ${nameBad.white}, overflow-wrap not break-word ${nameBad.wrap}, ellipsis ${nameBad.ellipsis}`);
console.log(`cells flex-wrap not wrap ${cellBad.wrap}, cells overflow hidden ${cellBad.hidden}`);
console.log(`x-table overflow-x hidden ${tableBad.hidden}, not auto ${tableBad.auto}`);
check('names wrap', () => assert.equal(nameBad.white + nameBad.wrap + nameBad.ellipsis, 0, JSON.stringify(nameBad)));
check('cells wrap', () => assert.equal(cellBad.wrap + cellBad.hidden, 0, JSON.stringify(cellBad)));
check('table slides', () => assert.equal(tableBad.hidden + tableBad.auto, 0, JSON.stringify(tableBad)));
check('table present', () => assert.ok(tables.length > 0, 'no table element'));
if (failures.length) { failures.forEach(f => console.log(`red ${f}`)); process.exitCode = 1; } else console.log('names ok');

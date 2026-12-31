const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { stand, element } = require('./stand');
const css = require('./css');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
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

const digest = crypto.createHash('sha256');
const texts = [];
const collect = n => { if (n.tag === 'pre') digest.update(full(n) + '\u0001'); for (const k of n.kids || []) collect(k); };
collect(root);
const bad = { doc: [], error: [], 'x-lines': [] };
const clip = chain => {
  for (let i = chain.length - 1; i >= 0; i--) {
    const v = cascade(chain.slice(0, i + 1), 'overflow-x');
    if (v && v.value !== 'visible') return v.value;
  }
  return null;
};
const preChain = f => f.chain.filter(e => e.tag === 'pre' || e.tag !== 'span' || true).slice(0, f.chain.findIndex(e => e.tag === 'pre') + 1 || f.chain.length);
for (const f of found) {
  const pc = preChain(f);
  const ws = cascade(pc, 'white-space');
  const c = clip(pc);
  if (!ws || ws.value !== 'pre-wrap' || c === 'hidden') bad[f.kind].push({ why: `ws ${ws && ws.value} clip ${c}`, f });
}
const example = f => f && `${f.chain.map(e => e.tag + (e.classes.length ? '.' + e.classes.join('.') : '')).join(' > ')} "${f.text.slice(0, 50)}"`;
for (const k of Object.keys(bad)) {
  const n = found.filter(f => f.kind === k).length;
  console.log(`${k}: ${bad[k].length} of ${n} long lines fail wrap`);
  if (bad[k].length) console.log('  e.g. ' + example(bad[k][0].f) + ' ' + bad[k][0].why);
  check(`${k} wrap`, () => assert.equal(bad[k].length, 0, `${bad[k].length} lines`));
}

const lineEls = found.filter(f => f.node && f.node.className && classesOf(f.node).includes('line'));
const plain = found.filter(f => f.kind !== 'x-lines');
console.log(`long doc/error lines: ${plain.length}, span.line elements: ${lineEls.length}, span.row x-lines: ${found.filter(f => f.kind === 'x-lines').length}`);
check('each long line is span.line', () => assert.equal(lineEls.length, plain.length, `${plain.length - lineEls.length} long lines are not span.line`));
let inBad = 0, hangBad = 0, ex = null;
for (const f of lineEls) {
  const lead = (f.text.match(/^ */) || [''])[0].length;
  const inv = f.node.style.props['--in'];
  if (String(inv) !== String(lead)) { inBad++; ex = ex || `--in ${inv} want ${lead}`; }
  const pl = cascade(f.chain, 'padding-left');
  const ti = cascade(f.chain, 'text-indent');
  if (!pl || pl.value !== 'calc((var(--in, 0) + 2) * 1ch)' || !ti || ti.value !== 'calc((var(--in, 0) + 2) * -1ch)') hangBad++;
}
console.log(`--in wrong: ${inBad}, hang rule not winning: ${hangBad}${ex ? ' e.g. ' + ex : ''}`);
check('--in per line', () => assert.equal(inBad, 0, `${inBad} lines`));
check('hang rule wins', () => assert.equal(hangBad, 0, `${hangBad} lines`));
console.log('textContent sha256 ' + digest.digest('hex'));
const allEls = [];
const gather = n => { if (n.tag) allEls.push(n); for (const k of n.kids || []) gather(k); };
gather(root);
const masked = allEls.filter(n => classesOf(n).includes('cuke-mask'));
const maskVars = allEls.filter(n => n.style && n.style.props && Object.keys(n.style.props).some(k => ['--x', '--y', '--h'].includes(k)));
const maskCss = rules.filter(r => /cuke-mask/.test(r.sel) && r.decls.some(d => /^(mask|mask-image|clip-path|-webkit-mask)/.test(d.prop) && d.value !== 'none'));
console.log(`cuke-mask elements: ${masked.length}, mask vars set: ${maskVars.length}, mask css rules: ${maskCss.length}`);
check('no mask class', () => assert.equal(masked.length, 0, `${masked.length} elements`));
check('no mask vars', () => assert.equal(maskVars.length, 0, `${maskVars.length} elements`));
check('no mask css', () => assert.equal(maskCss.length, 0, `${maskCss.length} rules`));
if (failures.length) { failures.forEach(f => console.log(`red ${f}`)); process.exitCode = 1; } else console.log('wrap ok');

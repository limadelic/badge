const assert = require('assert');
const fs = require('fs');
const path = require('path');

const file = process.argv[2] || path.join(__dirname, '..', '..', 'lib', 'themes', 'stage', 'matrix', 'cukes.js');
const src = fs.readFileSync(file, 'utf8');

const grab = marker => {
  assert.ok(src.includes(marker), `missing ${marker}`);
  let i = src.indexOf('{', src.indexOf(marker));
  let depth = 0;
  for (; ; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) break;
  }
  return src.slice(src.indexOf(marker), i + 1);
};

const parts = ['const headOf', 'function targetOf', 'function offOf'].map(grab).join('\n');
const gapSrc = src.match(/const gap = [^;]*;/)[0];
const sunkSrc = src.match(/const sunk = \(\) =>[^;]*;/)[0];
const lineSrc = src.match(/const line = \(\) => Math\.max\([^;]*;/)[0];

const box = (top, h = 20) => ({ top, bottom: top + h, height: h, getBoundingClientRect() { return this; } });

const bar = box(0, 60);
const title = box(70);
const h3 = box(400);
const h4 = box(300);
const term = { querySelector: s => (s === 'header.title' ? title : null) };

const scene = (top, { first = false, row = false } = {}) => {
  const sec = box(top);
  const other = box(100);
  const rule = { closest: () => null, querySelector: s => ({ ':scope > .rulehead h3': h3, 'article.card': first ? sec : other })[s] || null };
  sec.closest = s => ({ 'article.terminal': term, 'section.rule': rule, 'article.card': row ? null : sec })[s] || null;
  sec.querySelector = s => (s === 'h4' ? h4 : null);
  return sec;
};

const root = { classList: { contains: () => false } };
const make = stopY => new Function('stopY', 'bar', 'root', `${gapSrc}\n${sunkSrc}\n${lineSrc}\n${parts}\nreturn {targetOf, offOf};`)(stopY, bar, root).offOf;

const under = make(278);
assert.strictEqual(under(scene(500), 'x'), 206, 'card with search');
assert.strictEqual(under(scene(500), ''), 206, 'card without search');
assert.strictEqual(under(scene(500, { first: true }), 'x'), 90, 'first card with search goes by h3');
assert.strictEqual(under(scene(500, { first: true }), ''), 90, 'first card goes by h3');
assert.strictEqual(under(scene(500, { row: true }), 'x'), 206, 'example row with search');
assert.strictEqual(under(scene(500, { row: true }), ''), 206, 'example row');

const open = make(0);
assert.strictEqual(open(scene(500), 'x'), 228, 'no monitors with search goes by h4 and 12');
assert.strictEqual(open(scene(500), ''), 308, 'no monitors without search goes by h3 and 32');

console.log('pick ok');

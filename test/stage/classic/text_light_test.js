const assert = require('assert');
const fs = require('fs');
const DIR = process.argv[2];
const LIMIT = 0.55;
const CONTRAST = 4.5;
const TEXT = ['x-rule', 'x-scenario', 'x-rule-title', 'x-title', 'x-tag', 'x-words', 'x-step', 'x-prompt', 'x-program', 'x-sub', 'x-arg', 'x-path', 'x-flag', 'x-quote', 'x-num', 'x-op', 'x-hole', 'x-note', 'x-bar', 'x-fence', 'x-head', 'x-cell', 'x-out', 'x-seen-text', 'x-dline', 'x-dcheck', 'x-dquote', 'x-dkey', 'x-dhead', 'x-dlist', 'x-derr', 'x-good', 'x-state', 'x-verb', 'x-dnote', 'x-dsh', 'x-want', 'x-got', 'card-time', 'card-where', 'card-description'];
const SHADE = ['x-program', 'x-sub', 'x-dsh'];
const TODAY = '#FF6FB5';
const GROUND = { 'x-want': 'x-want-ground', 'x-got': 'x-got-ground' };

function vars(file, into) {
  const text = fs.readFileSync(DIR + file, 'utf8');
  const plain = text.replace(/[^{}]*:not\([^{}]*\{[^{}]*\}/g, '');
  for (const m of plain.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) into.set(m[1], m[2].trim());
  return into;
}
function value(map, name) {
  const v = map.get(name);
  const ref = v && v.match(/^var\(--([a-z0-9-]+)\)$/);
  return ref ? value(map, ref[1]) : v;
}
function rgb(v) {
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map(i => parseInt(hex[1].substr(i, 2), 16));
  const fn = v.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (fn) return fn.slice(1, 4).map(Number);
  throw new Error(`not a colour: ${v}`);
}
function lum(c) {
  const [r, g, b] = rgb(c).map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const classic = vars('classic.css', new Map());
const themes = { classic, red: vars('red.css', new Map(classic)) };

const errors = [];
for (const [name, map] of Object.entries(themes)) {
  const ground = n => value(map, GROUND[n] || 'card-ground');
  const failing = [];
  const lums = TEXT.map(n => [n, lum(value(map, n))]);
  for (const [n, l] of lums) {
    const c = contrast(value(map, n), ground(n));
    const ok = c >= CONTRAST && l <= LIMIT;
    if (!ok) failing.push(n);
    console.log(`${name} ${n} luminance ${l.toFixed(3)} contrast ${c.toFixed(2)} ${ok ? 'ok' : 'FAIL'}`);
  }
  const shade = lums.filter(([n, l]) => name === 'classic' && SHADE.includes(n) && l > 0.75 * lum(TODAY)).map(([n]) => n);
  if (shade.length) errors.push(`${name}: command colour too light against today: ${shade.join(', ')}`);
  if (failing.length) errors.push(`${name}: too bright or too close to the card ground: ${failing.join(', ')}`);
  const title = lums.find(([n]) => n === 'x-title')[1];
  const words = lums.find(([n]) => n === 'x-words')[1];
  if (words >= title) errors.push(`${name}: x-words is not darker than the title`);
  const brighter = lums.filter(([n, l]) => n !== 'x-title' && l > title).map(([n]) => n);
  if (brighter.length) errors.push(`${name}: title is not the brightest text, brighter: ${brighter.join(', ')}`);
}
assert.deepStrictEqual(errors, [], errors.join('\n'));

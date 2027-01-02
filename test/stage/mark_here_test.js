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

const lineSrc = src.match(/const line = \(\) => Math\.max\([^;]*;/)[0];
const body = grab('function markHere');

const rect = (top, bottom) => ({ top, bottom, height: bottom - top });
const article = (top, bottom) => ({
  getBoundingClientRect: () => rect(top, bottom),
  querySelector: s => (s === 'header.title' ? { getBoundingClientRect: () => ({ height: 20 }) } : null),
});

const here = (stopY, barBottom, spans) => {
  const bar = { getBoundingClientRect: () => rect(0, barBottom) };
  const list = { scrollTop: 0, getBoundingClientRect: () => rect(0, 600) };
  const files = spans.map(([top, bottom]) => ({ article: article(top, bottom) }));
  const items = files.map(file => {
    const it = { file, here: false, el: { classList: { toggle: (c, on) => { if (c === 'here') it.here = on; } }, getBoundingClientRect: () => rect(0, 0) } };
    return it;
  });
  const { markHere } = new Function('stopY', 'bar', 'visibleFiles', 'items', 'list', 'openWay', 'placeHere', `let hereFile = null;\n${lineSrc}\n${body}\nreturn {markHere};`)(stopY, bar, files, items, list, () => {}, () => {});
  markHere();
  return items.filter(it => it.here).map(it => files.indexOf(it.file));
};

assert.deepStrictEqual(here(278, 48, [[-400, 230], [294, 900]]), [1], 'slide on, click lands 16 below the line');
assert.deepStrictEqual(here(0, 48, [[-600, 0], [64, 900]]), [1], 'slide off, click lands 16 below the bar');
assert.deepStrictEqual(here(278, 48, [[100, 900], [342, 1200]]), [0], 'the next file 64 below the line is not reached');

assert.deepStrictEqual(here(278, 48, [[-400, 230], [340, 900]]), [], 'a file whose top is 62 below the line is not marked');
assert.deepStrictEqual(here(278, 48, [[-400, 230], [-100, 900]]), [1], 'a feature row that holds a later rule stays marked');

console.log('mark here ok');

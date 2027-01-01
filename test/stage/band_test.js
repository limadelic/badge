const fs = require('fs');
const path = require('path');
const mediaOk = (q, width) => {
  if (/print|prefers/.test(q)) return false;
  const min = q.match(/min-width:\s*(\d+)px/), max = q.match(/max-width:\s*(\d+)px/);
  if (min && width < Number(min[1])) return false;
  if (max && width > Number(max[1])) return false;
  return true;
};

const rules = (css, width, out = []) => {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('{', i);
    if (open < 0) break;
    const pre = text.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (depth && j < text.length) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}') depth--;
      j++;
    }
    const body = text.slice(open + 1, j - 1);
    if (pre.startsWith('@media')) {
      if (mediaOk(pre.slice(6), width)) rules(body, width, out);
    } else if (!pre.startsWith('@')) {
      out.push({sel: pre.split(',').map(s => s.trim()), body});
    }
    i = j;
  }
  return out;
};

const cascade = (list, sel) => {
  const decl = {};
  for (const r of list) {
    if (!r.sel.includes(sel)) continue;
    for (const m of r.body.matchAll(/([\w-]+)\s*:\s*([^;]+);?/g)) decl[m[1]] = m[2].trim();
  }
  return decl;
};

const css = fs.readFileSync(process.argv[2], 'utf8');
const resolve = (v, root) => {
  let s = v;
  while (/var\(/.test(s)) s = s.replace(/var\((--[\w-]+)(?:,\s*(var\(--[\w-]+\)|[^()\s]+))?\)/, (_, n, fb) => root[n] ?? fb);
  return s;
};
const split = (s, op) => {
  const out = [];
  let d = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') d++;
    if (ch === ')') d--;
    if (ch === op && d === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
};
const num = s => {
  const t = s.trim();
  if (/^calc\(.*\)$/.test(t)) return num(t.slice(5, -1));
  const sum = split(t, '+');
  if (sum.length > 1) return sum.reduce((a, x) => a + num(x), 0);
  const prod = split(t, '*');
  if (prod.length > 1) return prod.reduce((a, x) => a * num(x), 1);
  return parseFloat(t);
};
let fails = 0;
for (const w of [1280, 390]) {
  const list = rules(css, w);
  const root = cascade(list, ':root');
  const card = cascade(list, '.card');
  const band = cascade(list, '.step.failed::before');
  const t = resolve(card.padding, root).match(/calc\([^()]*\)|\S+/g);
  const padR = num(t.length === 1 ? t[0] : t[1]);
  const padL = num(t.length === 1 ? t[0] : t.length === 2 ? t[1] : t[3]);
  const left = -num(resolve(band.left, root));
  const right = -num(resolve(band.right, root));
  const ok = left === padL && right === padR;
  if (!ok) fails++;
  console.log(`${w}: card padding ${padL} left ${padR} right, band reaches ${left} left ${right} right: ${ok ? 'ok' : 'FAIL'}`);
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exitCode = fails ? 1 : 0;

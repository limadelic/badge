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


const [shared, runFile] = process.argv.slice(2);
const css = fs.readFileSync(path.join(shared, '..', 'matrix', 'cukes.css'), 'utf8');
const run = runFile && fs.existsSync(runFile) ? JSON.parse(fs.readFileSync(runFile, 'utf8')) : {};
const tags = run.tags || ['@' + 'a'.repeat(18), '@' + 'b'.repeat(40)];
const FONT = 13;
const width = name => Math.ceil(name.length * 0.6 * FONT + 2 * 0.4 * FONT + 2);
const px = v => parseFloat(v || '0');

let fails = 0;
for (const w of [1280, 390]) {
  const list = rules(css, w);
  const tagsD = {...cascade(list, '.tags'), ...cascade(list, '.what > .tags')};
  const lnShown = (cascade(list, '.ln').display || 'none') !== 'none';
  const stacked = /100%/.test(tagsD.flex || '') || tagsD['flex-basis'] === '100%';
  const own = cascade(list, '.what > .tags');
  const bottom = px(own['margin-bottom'] ?? (own.margin ? own.margin.split(/\s+/)[2] || own.margin : tagsD['margin-bottom']));
  const wraps = /anywhere|break-all/.test(tagsD['overflow-wrap'] || '') || /break-all/.test(tagsD['word-break'] || '');
  const touch = lnShown && !stacked;
  const ok = !touch && (!stacked || (bottom >= 12 && wraps));
  if (!ok) fails++;
  const widths = tags.map(t => width(t)).join(' and ');
  console.log(`${w}: number ${lnShown ? 'shown' : 'hidden'}, tags ${stacked ? 'own line above' : 'same line as head'}, free space ${bottom} px, wrap ${wraps}, tag widths ${widths} px: ${ok ? 'ok' : 'FAIL'}`);
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exitCode = fails ? 1 : 0;

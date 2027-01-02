const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { boot } = require('./shared/sandbox');
const css = require('./css');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const PARTS = JSON.parse(fs.readFileSync(path.join(stage, 'shared', 'parts.json'), 'utf8'));
const THEME = process.argv[2];
const WIDTHS = [390, 900, 1288];
const CASES = {
  green: { kinds: [] },
  failed: { kinds: ['failed'] },
  counts: { kinds: ['skipped', 'skipped', 'pending'] },
  notime: { kinds: [], run: r => Object.assign(r, { seconds: undefined }) },
  pending: { kinds: ['pending'] },
  noname: { kinds: [], run: r => Object.assign(r, { repo: undefined }) }
};
const TEXT = {
  green: '266 passed · 0 failed · 74 seconds · 16s slowest',
  failed: '266 passed · 1 failed · 74 seconds · 16s slowest',
  counts: '266 passed · 0 failed · 2 skipped · 1 pending · 74 seconds · 16s slowest',
  pending: '266 passed · 0 failed · 1 pending · 74 seconds · 16s slowest',
  notime: '266 passed · 0 failed · 16s slowest',
  noname: '266 passed · 0 failed · 74 seconds · 16s slowest'
};
const ROWS = {
  green: ['266 passed', '0 failed', '74 seconds · 16s slowest', 'plum'],
  failed: ['266 passed', '1 failed', '74 seconds · 16s slowest', 'plum'],
  counts: ['266 passed', '0 failed', '2 skipped · 1 pending', '74 seconds · 16s slowest', 'plum'],
  pending: ['266 passed', '0 failed', '1 pending', '74 seconds · 16s slowest', 'plum'],
  notime: ['266 passed', '0 failed', '16s slowest', 'plum'],
  noname: ['266 passed', '0 failed', '74 seconds · 16s slowest']
};

const scenarios = run => {
  const out = [];
  const walk = nodes => (nodes || []).forEach(n => n.type === 'scenario' ? out.push(n) : walk(n.children));
  walk(run.tree);
  return out;
};

const setStatus = (run, kinds) => {
  scenarios(run).slice(0, kinds.length).forEach((sc, i) => {
    const kind = kinds[i];
    sc.status = kind === 'failed' ? 'failed' : 'pending';
    sc.steps.forEach((st, j) => {
      st.status = kind === 'failed' && j === 0 ? 'failed' : kind === 'pending' && j === 0 ? 'pending' : 'skipped';
    });
  });
  return run;
};

const memo = new Map();
const sheets = (theme, width) => {
  const key = theme + width;
  if (!memo.has(key)) memo.set(key, load(theme, width));
  return memo.get(key);
};

const load = (theme, width) => {
  const files = PARTS.styles.filter(p => p.themes.includes(theme) && [null, 'cukes'].includes(p.kind)).map(p => path.join(stage, p.file));
  return css.loadRules(files, width);
};

const seenRows = (theme, width, spec) => {
  const b = boot(stage, runFile, 'cukes');
  const run = Object.assign(JSON.parse(JSON.stringify(b.green())), { repo: 'plum' });
  b.mount(theme, setStatus(spec.run ? spec.run(run) : run, spec.kinds));
  b.unmount(theme);
  const rules = sheets(theme, width);
  const chainOf = el => [{ tag: 'div', classes: width < 900 ? ['verdict', 'rows'] : ['verdict'] },{ tag: el.tag, classes: String(el.className).split(' ').filter(Boolean) }];
  const value = (chain, prop) => {
    const c = css.cascade(rules, chain, prop);
    return c ? c.value : null;
  };
  const kids = b.made().filter(e => e.className === 'verdict').pop().children;
  const rows = [];
  let cur = null;
  kids.forEach(el => {
    const chain = chainOf(el);
    assert.ok(!value(chain, 'order'), `${theme} ${width}: ${el.textContent} is moved by css order`);
    if (value(chain, 'display') === 'none' || /inset\(50%\)/.test(value(chain, 'clip-path') || '')) return;
    const block = value(chain, 'display') === 'block';
    const dot = el.className.includes('sep');
    if (block && dot) {
      if (cur !== null) rows.push(cur);
      cur = '';
      return;
    }
    if (block && cur) {
      rows.push(cur);
      cur = '';
    }
    cur = (cur || '') + el.textContent;
  });
  if (cur !== null) rows.push(cur);
  return rows.map(row => row.replace(/\u00a0/g, ' '));
};

for (const width of WIDTHS)
  for (const [name, spec] of Object.entries(CASES)) {
    const expected = width < 900 ? ROWS[name] : [TEXT[name]];
    assert.deepStrictEqual(seenRows(THEME, width, spec), expected, `${THEME} ${width} ${name}`);
  }

console.log('cukes line ok');

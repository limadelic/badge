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
  i: ['failed'],
  ii: ['failed', 'skipped', 'skipped', 'pending']
};
const EXPECT = {
  cukes: {
    390: {
      i: ['failed', '266 passed', 'plum · 74 seconds'],
      ii: ['failed', '266 passed', ' · 2 skipped · 1 pending · plum · 74 seconds']
    },
    900: {
      i: ['failed', '266 passed', 'plum · 74 seconds'],
      ii: ['failed', '266 passed', ' · 2 skipped · 1 pending · plum · 74 seconds']
    },
    1288: {
      i: ['failed · 74 seconds · plum'],
      ii: ['failed · 2 skipped · 1 pending · 74 seconds · plum']
    }
  },
  vice: {
    390: {
      i: ['1 failed', '266 passed · plum · 74 seconds'],
      ii: ['1 failed', '266 passed · 2 skipped · 1 pending · plum · 74 seconds']
    },
    900: {
      i: ['1 failed · 266 passed · plum · 74 seconds'],
      ii: ['1 failed · 266 passed · 2 skipped · 1 pending · plum · 74 seconds']
    },
    1288: {
      i: ['1 failed · 266 passed · plum · 74 seconds'],
      ii: ['1 failed · 266 passed · 2 skipped · 1 pending · plum · 74 seconds']
    }
  }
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

const walledAt = (theme, width) => theme === 'vice' ? width >= 900 : width === 1288;

const seenLines = (theme, width, kinds) => {
  const walled = walledAt(theme, width);
  const b = boot(stage, runFile, 'cukes');
  b.mount(theme, setStatus(Object.assign(JSON.parse(JSON.stringify(b.green())), { repo: 'plum' }), kinds));
  b.unmount(theme);
  const rules = sheets(theme, width);
  const box = [{ tag: 'body', classes: walled ? ['walled'] : [] }, { tag: 'div', classes: ['verdict'] }];
  const chainOf = el => [...box, { tag: el.tag, classes: String(el.className).split(' ').filter(Boolean) }];
  const value = (chain, prop) => {
    const c = css.cascade(rules, chain, prop);
    return c ? c.value : null;
  };
  const kids = b.made().filter(e => e.className === 'verdict').pop().children;
  const flex = value(box, 'display') === 'flex';
  const ordered = flex
    ? kids.map(el => ({ el, order: Number(value(chainOf(el), 'order') || 0) })).sort((x, y) => x.order - y.order).map(x => x.el)
    : kids;
  const pseudo = el => {
    const r = rules.filter(x => x.sel === `.walled .verdict .${el.className}::before`).pop();
    return walled && r && !r.decls.some(d => d.value === 'none') ? '\u00a0· ' : '';
  };
  const lines = [''];
  const adjacent = el => {
    const prev = kids[kids.indexOf(el) - 1];
    if (!prev || !String(el.className).split(' ').includes('sep')) return false;
    const sel = prev.tag === 'strong' ? '.verdict strong + .sep' : String(prev.className).includes('also') ? '.verdict .also + .sep' : null;
    return rules.some(r => r.sel === sel && r.decls.some(d => d.prop === 'display' && d.value === 'none'));
  };
  for (const el of ordered) {
    const chain = chainOf(el);
    const hidden = adjacent(el) || value(chain, 'display') === 'none' || /inset\(50%\)/.test(value(chain, 'clip-path') || '');
    if (hidden) continue;
    lines[lines.length - 1] += pseudo(el) + el.textContent;
    if (!flex && value(chain, 'display') === 'block') lines.push('');
  }
  return lines.filter(Boolean).map(l => l.replace(/\u00a0/g, ' '));
};

const looks = THEME === 'vice' ? 'vice' : 'cukes';
for (const width of WIDTHS)
  for (const [name, kinds] of Object.entries(CASES))
    assert.deepStrictEqual(seenLines(THEME, width, kinds), EXPECT[looks][width][name], `${THEME} ${width} ${name}`);

console.log('cukes line ok');

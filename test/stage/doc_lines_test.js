const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const STAGE = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const THEME = process.argv[3];
const PARTS = JSON.parse(fs.readFileSync(path.join(STAGE, 'shared', 'parts.json'), 'utf8'));
const part = PARTS.scripts.find(p => p.file === 'matrix/syntax.js');
assert.ok(part.themes.includes(THEME), `${THEME} has the syntax part`);

const { boot } = require('./shared/sandbox');
const { document } = boot(STAGE, path.join(__dirname, 'shared', 'run.json'), 'cukes').s;
const create = document.createElement;
document.createElement = tag => {
  const e = create(tag);
  Object.defineProperty(e, 'lastChild', { get() { return this.children[this.children.length - 1]; } });
  return e;
};
const win = {};
vm.runInNewContext(fs.readFileSync(path.join(STAGE, part.file), 'utf8'), { themePart: (names, fn) => fn(win, document) });
const S = win.Syntax;

const textOf = e => (e.children.length ? e.children.map(textOf).join('') : e.textContent);
const leaves = e => {
  if (e.className === 'line') return [{ block: textOf(e) }];
  if (e.children.length) return e.children.flatMap(leaves);
  return [{ inline: e.textContent }];
};
const drawn = pre => {
  let n = 0;
  let run = '';
  const flush = () => {
    const parts = run.split('\n');
    n += parts.length - 1 + (parts[parts.length - 1] ? 1 : 0);
    run = '';
  };
  leaves(pre).forEach(l => {
    if (l.block === undefined) {
      run += l.inline;
      return;
    }
    flush();
    n += Math.max(1, l.block.replace(/\n$/, '').split('\n').length);
  });
  flush();
  return n;
};

const cases = [
  ['one line', 'a'],
  ['three lines', 'a\nb\nc'],
  ['empty line inside', 'a\n\nc'],
  ['empty line at end', 'a\n\n'],
  ['ends with newline', 'a\n'],
  ['many lines', 'a\nb\nc\nd\ne\nf\ng\nh'],
  ['empty body', '']
];

cases.forEach(([name, body]) => {
  const pre = S.doc(body);
  assert.strictEqual(textOf(pre), `"""\n${body}\n"""`, `${THEME} ${name}: text`);
  assert.strictEqual(drawn(pre), body.split('\n').length + 2, `${THEME} ${name}: drawn lines`);
  const kids = pre.children;
  assert.notStrictEqual(kids[kids.length - 2].tag, '#text', `${THEME} ${name}: no line end before the closing quotes`);
  assert.strictEqual(textOf(S.rows(body)), body, `${THEME} ${name}: output text`);
});

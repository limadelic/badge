const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { boot } = require('./shared/sandbox');
const { loadRules } = require('./css');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const PARTS = JSON.parse(fs.readFileSync(path.join(STAGE, 'shared', 'parts.json'), 'utf8'));
const THEMES = ['matrix', 'classic', 'pro'];
const NOT_YET = { classic: ['alley.js', 'game.js'] };
const NAMED = { 'cuke-turn': 'band over a card', 'cuke-blink': 'typing cursor' };
const FIVE = 5000;
const OFF = /^html\[data-motion="off"\] \*(::before|::after)?$/;

const watch = (box, theme) => {
  const w = { on: false, moved: 0, exempt: 0 };
  const note = where => {
    if (!w.on) return;
    if ((NOT_YET[theme] || []).some(f => where.includes(f))) w.exempt++;
    else w.moved++;
  };
  ['requestAnimationFrame', 'setTimeout', 'setInterval'].forEach(name => {
    const real = box.s[name];
    box.s[name] = (f, ...rest) => {
      const where = new Error().stack;
      return real((...args) => {
        note(where);
        return f(...args);
      }, ...rest);
    };
  });
  return w;
};

const SETTLE = 100;
const STAND_STALLS = ['classic'];

const span = (box, w, ms) => {
  box.advance(SETTLE);
  w.moved = 0;
  w.exempt = 0;
  const before = box.glyphs().length;
  w.on = true;
  box.advance(ms);
  w.on = false;
  return { moved: w.moved, exempt: w.exempt, drawn: box.glyphs().length - before };
};

const cssRules = theme => {
  const files = PARTS.styles.filter(p => [null, 'cukes'].includes(p.kind) && p.themes.includes(theme)).map(p => path.join(STAGE, p.file));
  const names = files.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]));
  return { rules: loadRules(files), names };
};

const themeCss = theme => {
  const { rules, names } = cssRules(theme);
  const covered = new Set(rules.filter(r => OFF.test(r.sel) && r.decls.some(d => d.prop === 'animation' && d.value === 'none' && d.important)).map(r => (r.sel.match(/::(before|after)$/) || [''])[0]));
  const users = rules.filter(r => !OFF.test(r.sel) && r.decls.some(d => ['animation', 'animation-name'].includes(d.prop) && names.some(n => d.value.split(/[\s,]+/).includes(n))));
  const misses = users.filter(r => !covered.has((r.sel.match(/::(before|after)$/) || [''])[0])).map(r => `${r.sel} (${r.file}${Object.keys(NAMED).some(n => r.decls.some(d => d.value.includes(n))) ? ', ' + Object.entries(NAMED).filter(([n]) => r.decls.some(d => d.value.includes(n))).map(([, v]) => v).join(', ') : ''})`);
  const ring = rules.some(r => r.sel === 'html[data-motion="off"] .cuke::before' && r.decls.some(d => d.prop === 'opacity' && d.value === '0'));
  return { misses, ring };
};

const failures = [];

for (const theme of THEMES) {
  const box = boot(STAGE, RUN);
  const w = watch(box, theme);
  box.s.Opening = true;
  box.mount(theme, box.green());
  span(box, w, 3000);
  box.s.setCalm({ move: 'calm' });
  const calm = span(box, w, 3000);
  if (!STAND_STALLS.includes(theme)) assert.ok(calm.moved + calm.exempt > 0, `${theme}: calm does not move`);
  box.s.setCalm({ move: 'off' });
  const off = span(box, w, FIVE);
  if (off.moved || off.drawn) failures.push(`${theme}: off moves by itself (${off.moved} callbacks, ${off.drawn} canvas writes in 5s)`);
  box.s.setCalm({ move: 'calm' });
  const back = span(box, w, 1000);
  if (!STAND_STALLS.includes(theme) && back.moved + back.exempt === 0) failures.push(`${theme}: calm does not come back after off`);
  box.s.setCalm({ move: 'off' });
  const again = span(box, w, FIVE);
  if (again.moved || again.drawn) failures.push(`${theme}: off again moves by itself (${again.moved} callbacks, ${again.drawn} canvas writes)`);
  assert.deepStrictEqual(box.errors, [], `${theme}: errors`);

  const fresh = boot(STAGE, RUN);
  const fw = watch(fresh, theme);
  fresh.s.setCalm({ move: 'off' });
  fresh.s.Opening = true;
  fresh.mount(theme, fresh.green());
  const start = span(fresh, fw, FIVE);
  if (start.moved || start.drawn) failures.push(`${theme}: mount with off moves by itself (${start.moved} callbacks, ${start.drawn} canvas writes)`);

  const css = themeCss(theme);
  css.misses.forEach(m => failures.push(`${theme}: css keyframes user kept at off: ${m}`));
  if (!css.ring) failures.push(`${theme}: flash ring ::before not hidden at off`);
}

assert.deepStrictEqual(failures, [], failures.join('\n'));
console.log('off ok');

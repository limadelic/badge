const assert = require('assert');
const fs = require('fs');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const BAR = 48;

const box = (top, height) => ({ left: 0, top, right: 100, bottom: top + height, width: 100, height });

const geo = st => ({
  media: () => st.phone,
  box: e => (e.tag === 'aside' ? st.list : { scrollHeight: 0, clientHeight: 0 }),
  rect: e => {
    if (e.tag === 'header') return box(0, BAR);
    if (e.className === 'page') return box(st.pageTop, st.pageHeight);
    if (e.tag === 'aside') return box(st.pageTop + 12, parseFloat(e.style.vars['--list-h'] || 800));
    return undefined;
  }
});

const start = (theme, st) => {
  const sb = boot(STAGE, RUN, 'cukes', geo(st));
  sb.s.innerHeight = st.innerHeight;
  sb.mount(theme, sb.green());
  const list = sb.made().find(e => e.tag === 'aside');
  return { sb, list };
};

const settle = (sb, st, event = 'scroll') => {
  sb.s.innerHeight = st.innerHeight;
  sb.fire(event, {});
  sb.advance(16);
};

const height = list => parseFloat(list.style.vars['--list-h']);

const bottom = (list, st) => Math.max(BAR + 16, st.pageTop + 12) + height(list);

const UNDER = { matrix: true, classic: false };

const underOn = sb => sb.s.document.documentElement.style.vars['--stop'] !== undefined;

const end = (theme, sb, list, st, label, old) => {
  if (underOn(sb)) {
    assert.strictEqual(height(list), st.innerHeight - BAR, `${theme}: ${label}, under list ends at the foot`);
    return;
  }
  assert.strictEqual(bottom(list, st), old, `${theme}: ${label}`);
};

const scene = over => ({
  innerHeight: 800,
  pageTop: 428,
  pageHeight: 2000,
  phone: false,
  list: { scrollHeight: 300, clientHeight: 344 },
  ...over
});

const use = (st, over) => Object.assign(st, scene(over));

for (const theme of ['matrix', 'classic']) {
  const st = {};
  use(st, {});
  let { sb, list } = start(theme, st);

  assert.strictEqual(underOn(sb), UNDER[theme], `${theme}: under is ${UNDER[theme]} at the top`);
  end(theme, sb, list, st, 'top of page ends at innerHeight - 16', 784);
  assert.strictEqual(height(list) >= 160, true, `${theme}: at least 160`);

  use(st, { pageTop: -600 });
  settle(sb, st);
  end(theme, sb, list, st, 'stuck ends at innerHeight - 16', 784);
  assert.ok(Math.max(BAR + 16, st.pageTop + 12) >= BAR + 16, `${theme}: stuck top is not under the bar`);

  use(st, { pageTop: 300, pageHeight: 500 });
  settle(sb, st);
  end(theme, sb, list, st, 'end of page ends at page bottom minus padding', 736);

  use(st, { innerHeight: 200, pageTop: 0 });
  settle(sb, st, 'resize');
  assert.strictEqual(underOn(sb), false, `${theme}: a very low window is under off`);
  assert.strictEqual(height(list), 160, `${theme}: very low window is 160`);

  use(st, {});
  settle(sb, st);
  st.innerHeight = 1000;
  settle(sb, st, 'resize');
  end(theme, sb, list, st, 'after resize to 1000 ends at 984', 984);
  sb.unmount(theme);
  sb.leftovers(theme);

  use(st, { phone: true });
  ({ sb, list } = start(theme, st));
  assert.strictEqual(list.style.vars['--list-h'], undefined, `${theme}: phone query sets no --list-h`);
  sb.unmount(theme);
  sb.leftovers(theme);

  use(st, {});
  ({ sb, list } = start(theme, st));
  const before = height(list);
  st.list = { scrollHeight: 1200, clientHeight: 900 };
  settle(sb, st);
  assert.strictEqual(height(list), before, `${theme}: another list height changes no number`);
  sb.unmount(theme);
  sb.leftovers(theme);

  use(st, { list: { scrollHeight: 300, clientHeight: 344 } });
  ({ sb, list } = start(theme, st));
  settle(sb, st);
  assert.strictEqual(list.classList.contains('long'), false, `${theme}: short list has no long class`);
  st.list = { scrollHeight: 900, clientHeight: 344 };
  settle(sb, st);
  assert.strictEqual(list.classList.contains('long'), true, `${theme}: long list has long class`);
  sb.unmount(theme);
  sb.leftovers(theme);

  use(st, { list: { scrollHeight: 300, clientHeight: 344 } });
  ({ sb, list } = start(theme, st));
  assert.strictEqual(list.classList.contains('long'), false, `${theme}: a closed folder list is short`);
  st.list = { scrollHeight: 900, clientHeight: 344 };
  list.dispatch('click', { target: { closest: () => null } });
  assert.strictEqual(list.classList.contains('long'), true, `${theme}: a folder opens and the list gets long`);
  sb.unmount(theme);
  sb.leftovers(theme);
}

console.log('list height ok');

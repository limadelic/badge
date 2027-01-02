const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const W = 1288, H = 700, BAR = 48;

const scene = ({ hash = '', id = null, high = true, reload = false, loading = false }) => {
  const at = { id, top: high ? 900 : 400, height: high ? 500 : 150 };
  let b;
  const rect = e => {
    if (e.tag === 'header') return { left: 0, top: 0, right: W, bottom: BAR, width: W, height: BAR };
    if (e.className === 'monitors') return { left: 0, top: 0, right: W, bottom: H, width: W, height: H };
    if (e.className === 'verdict') return { left: 16, top: 200, right: 420, bottom: 240, width: 404, height: 40 };
    if (e.className === 'page') return { left: 0, top: 320, right: W, bottom: H, width: W, height: H - 320 };
    if (e.id && e.id === at.id) {
      const top = at.top - b.s.scrollY;
      return { left: 0, top, right: W, bottom: top + at.height, width: W, height: at.height };
    }
    return e.rect || null;
  };
  const geo = { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect, media: () => false };
  b = boot(stage, runFile, 'cukes', geo);
  const clicks = [];
  b.s.document.addEventListener = (type, fn) => { if (type === 'click') clicks.push(fn); };
  b.s.document.getElementById = id => b.made().find(e => e.id === id) || null;
  b.s.innerWidth = W;
  b.s.innerHeight = H;
  b.s.THEME = 'vice';
  b.s.scrollTo = ({ top }) => { b.s.scrollY = Math.max(0, top); };
  b.s.location.hash = hash;
  if (reload) b.s.performance.getEntriesByType = () => [{ type: 'reload' }];
  b.s.document.readyState = loading ? 'loading' : 'complete';
  const titleBox = { getBoundingClientRect: () => ({ left: 0, top: 60, right: W, bottom: 80, width: W, height: 20 }) };
  const terminal = { querySelector: () => titleBox };
  const make = b.s.document.createElement;
  b.s.document.createElement = tag => {
    const e = make(tag);
    e.closest = sel => (sel === 'article.terminal' ? terminal : null);
    e.querySelector = () => null;
    let name = '';
    Object.defineProperty(e, 'className', {
      get: () => name,
      set: v => { name = v; String(v).split(' ').forEach(c => c && e.classList.add(c)); }
    });
    return e;
  };
  const mount = () => {
    b.mount('vice', JSON.parse(JSON.stringify(b.green())));
    b.advance(700);
  };
  const clickOn = id => clicks.forEach(fn => fn({ target: { closest: sel => (sel.startsWith('a[href') ? { hash: '#' + id } : null) }, preventDefault() {} }));
  return { b, clicks, mount, clickOn, over: () => b.root().classList.contains('over') };
};

const landed = ({ id, high }) => {
  const s = scene({ id, high });
  s.mount();
  s.clickOn(id);
  s.b.advance(700);
  return { y: s.b.s.scrollY, over: s.over() };
};

const found = () => {
  const s = scene({});
  s.mount();
  return s.b.made().filter(e => e.id && e.classList.contains('scenario')).map(e => e.id);
};

const [first, second] = found();

for (const high of [true, false]) {
  const id = high ? first : second;
  const click = landed({ id, high });
  const s = scene({ hash: '#' + id, id, high });
  s.mount();
  assert.ok(click.y > 0, `${high ? 'high' : 'low'} card: a click moves the page`);
  assert.strictEqual(s.b.s.scrollY, click.y, `${high ? 'high' : 'low'} card: load with #id lands as a click`);
  assert.strictEqual(s.over(), click.over, `${high ? 'high' : 'low'} card: load with #id sets over as a click`);
}

{
  const id = first;
  const click = landed({ id, high: true });
  const s = scene({ id, high: true });
  s.mount();
  s.b.s.location.hash = '#' + id;
  s.b.fire('hashchange', {});
  s.b.advance(700);
  assert.ok(click.y > 0, 'a click on the first card moves the page');
  assert.strictEqual(s.b.s.scrollY, click.y, 'hashchange lands as a click');
  assert.strictEqual(s.over(), click.over, 'hashchange sets over as a click');
}

{
  const s = scene({ hash: '#nobody-has-this-id' });
  s.mount();
  assert.strictEqual(s.b.s.scrollY, 0, 'an unknown id does not move the page');
}

{
  const s = scene({ hash: '' });
  s.mount();
  assert.strictEqual(s.b.s.scrollY, 0, 'an empty hash does not move the page');
}

{
  const id = first;
  const s = scene({ hash: '#' + id, id, high: true, reload: true });
  s.mount();
  assert.strictEqual(s.b.s.scrollY, 0, 'a reload does not jump to the hash');
  assert.strictEqual(s.over(), false, 'a reload does not set over');
}

{
  const id = first;
  const s = scene({ hash: '#' + id, id, high: true, loading: true });
  s.mount();
  assert.strictEqual(s.b.s.scrollY, 0, 'before the load event nothing moves');
  s.b.s.document.readyState = 'complete';
  s.b.fire('load', {});
  s.b.advance(700);
  assert.ok(s.b.s.scrollY > 0, 'the load event lands the hash');
}

{
  const id = first;
  const s = scene({ hash: '#' + id, id, high: true });
  s.mount();
  const y = s.b.s.scrollY;
  s.b.unmount('vice');
  s.b.s.scrollY = 0;
  s.mount();
  assert.strictEqual(s.b.s.scrollY, 0, 'a remount with a hash does not jump');
  assert.ok(y > 0, 'the first mount did jump');
}

{
  const bad = '%E0%A4%A';
  const s = scene({ hash: '#' + bad, id: first, high: true });
  assert.doesNotThrow(() => s.mount(), 'a bad hash does not stop the mount');
  assert.strictEqual(s.b.s.scrollY, 0, 'a bad hash on mount does not move the page');
  assert.doesNotThrow(() => s.b.unmount('vice'), 'the mount registers its unmount');
  s.b.s.location.hash = '#' + first;
  s.b.fire('hashchange', {});
  s.b.advance(700);
  assert.strictEqual(s.b.s.scrollY, 0, 'the unmount removes the hash listener');
}

{
  const s = scene({ hash: '#%E0%A4%A', loading: true });
  s.mount();
  s.b.s.document.readyState = 'complete';
  assert.doesNotThrow(() => s.b.fire('load', {}), 'a bad hash on load does not throw');
  assert.strictEqual(s.b.s.scrollY, 0, 'a bad hash on load does not move the page');
}

{
  const s = scene({ hash: '#%E0%A4%A' });
  s.mount();
  s.b.s.location.hash = '#%E0%A4%A';
  assert.doesNotThrow(() => s.b.fire('hashchange', {}), 'a bad hash on hashchange does not throw');
  s.b.advance(700);
  assert.strictEqual(s.b.s.scrollY, 0, 'a bad hash on hashchange does not move the page');
}

{
  const s = scene({});
  s.mount();
  assert.doesNotThrow(() => s.clickOn('%E0%A4%A'), 'a bad hash on a click does not throw');
  s.b.advance(700);
  assert.strictEqual(s.b.s.scrollY, 0, 'a bad hash on a click does not move the page');
}

console.log('hash ok');

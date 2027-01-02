const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const STAGE = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const RUN = path.join(__dirname, 'shared', 'run.json');
const AT = 900;
const box = (top, height) => ({ left: 0, top, right: 100, bottom: top + height, width: 100, height });

const SYNC = { ready: { then: f => f() } };

const make = (navigation, hash, id, fonts) => {
  const geo = {
    top: AT,
    media: () => false,
    box: () => ({ scrollHeight: 0, clientHeight: 0 }),
    rect: e => {
      const y = sb.s.scrollY;
      if (e.tag === 'header') return box(0, 48);
      if (e.className === 'monitors') return { left: 0, top: 0, right: 1273, bottom: 700, width: 1273, height: 700 };
      if (e.className === 'page') return box(340 - y, 2000);
      if (e.className === 'verdict') return { left: 32, right: 411, top: 301 - y, bottom: 332 - y, width: 379, height: 31 };
      if (e.id === id) return box(geo.top - y, 200);
      return undefined;
    }
  };
  const sb = boot(STAGE, RUN, 'cukes', geo);
  Object.assign(sb.s, { innerWidth: 1288, innerHeight: 700, scrollBar: 15, navigation });
  sb.s.location.hash = hash;
  if (fonts !== undefined) sb.s.document.fonts = fonts;
  sb.mount('classic', sb.green());
  sb.geo = geo;
  return sb;
};

const cardIds = sb => sb.made().filter(e => e.tag === 'article' && /(^|\s)scenario(\s|$)/.test(e.className)).map(e => e.id);
const stopOf = sb => parseFloat(sb.s.document.documentElement.style.vars['--stop']);

const id = cardIds(make('navigate', '', null))[1];

const fresh = make('navigate', '#' + id, id);
fresh.advance(16);
assert.ok(stopOf(fresh) > 0, 'the page is under');
assert.ok(Math.abs(AT - fresh.s.scrollY - (stopOf(fresh) + 16)) < 1, 'fresh load with a hash places the card 16 px under the stop');
assert.deepStrictEqual(fresh.errors, [], 'fresh load has no error');

for (const navigation of ['reload', 'back_forward']) {
  const sb = make(navigation, '#' + id, id);
  sb.advance(16);
  assert.strictEqual(sb.s.scrollY, 0, `${navigation} places nothing`);
}

const none = make('navigate', '', id);
none.advance(16);
assert.strictEqual(none.s.scrollY, 0, 'no hash places nothing');

const wheel = make('navigate', '#' + id, id);
wheel.fire('wheel', {});
wheel.advance(16);
assert.strictEqual(wheel.s.scrollY, 0, 'a wheel releases the placing');

const late = make('navigate', '#' + id, id, SYNC);
late.advance(3000);
const held = late.s.scrollY;
assert.ok(held > 0, 'the card is placed before the load');
late.fire('load', {});
late.geo.top += 40;
late.advance(16);
assert.strictEqual(late.s.scrollY - held, 40, 'a load 3 s late still holds the place');

const settled = make('navigate', '#' + id, id, SYNC);
settled.fire('load', {});
settled.advance(640);
const rest = settled.s.scrollY;
settled.geo.top += 40;
settled.advance(16);
assert.strictEqual(settled.s.scrollY, rest, 'after 600 ms past load and fonts the hold is over');

const bare = make('navigate', '#' + id, id, null);
bare.advance(3000);
bare.fire('load', {});
bare.advance(700);
const ended = bare.s.scrollY;
bare.geo.top += 40;
bare.advance(16);
assert.strictEqual(bare.s.scrollY, ended, 'without document.fonts the hold ends after load');

console.log(path.basename(__filename), 'ok');

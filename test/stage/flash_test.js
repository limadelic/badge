const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');
const { recorder } = require('./classic/draw_recorder');
const { measure, LIMIT, FIELD, WHITE } = require('./flash');
const { hold } = require('./capture');

const STAGE = process.argv[2];
const THEME = process.argv[3];
const OFFERED = (process.argv[4] || '').split(',');
const WIDTHS = [1280, 390];
const MOVES = ['calm', 'full'];
const REPORTS = {
  green: JSON.parse(fs.readFileSync(path.join(__dirname, 'storm', 'run.json'), 'utf8')),
  red: JSON.parse(fs.readFileSync(path.join(__dirname, 'storm', 'red.json'), 'utf8'))
};
const FRAME = 16;
const PERSON = { scroll: [12000, 14000], card: 14496, taps: [16000, 16384, 16768] };
const CASES = [
  { name: 'start', seconds: 12, moves: ['calm'], person: false },
  { name: 'person', seconds: 18, moves: MOVES, person: true }
];
const card = { tagName: 'ARTICLE', closest: sel => (/article|\.card/.test(sel) ? card : null) };
const canvasTap = { tagName: 'CANVAS', closest: () => null };

const bar = width => ({ left: 0, top: 0, right: width, bottom: width === 1280 ? 48 : 56 });
const height = width => (width === 1280 ? 800 : 844);

function drop(list, type, fn) {
  const i = list.findIndex(l => l.type === type && l.fn === fn);
  if (i >= 0) list.splice(i, 1);
}

function world(width, move, report, opening) {
  const { window, load } = stand();
  const canvases = [];
  const listeners = [];
  const frames = new Map();
  const timers = new Map();
  let now = 0;
  let seq = 0;
  window.localStorage = { getItem: () => null, setItem() {} };
  window.innerWidth = width;
  window.innerHeight = width === 1280 ? 800 : 844;
  window.Event = class {
    constructor(type) { this.type = type; }
  };
  window.Calm = { size: 1, move };
  window.dispatchEvent = () => true;
  window.DOMRect = class {
    constructor(x = 0, y = 0, w = 0, h = 0) {
      Object.assign(this, { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h });
    }
  };
  window.performance = { now: () => now };
  window.requestAnimationFrame = cb => { seq++; frames.set(seq, cb); return seq; };
  window.cancelAnimationFrame = id => frames.delete(id);
  window.setTimeout = (cb, ms = 0) => { seq++; timers.set(seq, { at: now + ms, cb }); return seq; };
  window.clearTimeout = id => timers.delete(id);
  window.setInterval = (cb, ms = 0) => { seq++; timers.set(seq, { at: now + ms, cb, every: ms }); return seq; };
  window.clearInterval = id => timers.delete(id);
  window.addEventListener = (type, fn) => listeners.push({ type, fn });
  window.removeEventListener = (type, fn) => drop(listeners, type, fn);
  window.document.addEventListener = window.addEventListener;
  window.document.removeEventListener = window.removeEventListener;
  window.document.createElement = tag => {
    const e = element(tag);
    e.matches = () => false;
    if (tag === 'canvas') {
      e.draws = [];
      canvases.push(e);
      e.getContext = () => (e.ctx = e.ctx || recorder(e.draws));
    }
    return e;
  };
  window.document.querySelector = sel => (sel === '#rain' ? canvases.find(c => c.id === 'rain') || null : element('div'));
  if (opening) window.Opening = true;
  const parts = JSON.parse(fs.readFileSync(path.join(STAGE, 'shared', 'parts.json'), 'utf8'));
  parts.scripts
    .filter(s => s.themes.includes(THEME) && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(path.join(STAGE, s.file)));
  window.THEMES[THEME].mount(element('div'), report, { bar: element('header'), search: element('input'), kind: 'cukes' });
  const step = () => {
    now += FRAME;
    for (const [id, t] of timers) {
      if (t.at > now) continue;
      if (t.every) t.at = now + t.every;
      else timers.delete(id);
      t.cb();
    }
    const due = [...frames.values()];
    frames.clear();
    due.forEach(cb => cb(now));
  };
  const screen = () => canvases.reduce((a, c) => (c.width * c.height > a.width * a.height ? c : a), { width: 0, height: 0, draws: [] });
  const scrollBy = dy => {
    window.scrollY += dy;
    listeners.filter(l => l.type === 'scroll').forEach(l => l.fn({}));
  };
  const tap = target => ['pointerdown', 'touchstart', 'click'].forEach(type => {
    const e = { type, isTrusted: true, target, clientX: 200, clientY: 300, timeStamp: now, preventDefault() {} };
    listeners.filter(l => l.type === type).forEach(l => l.fn(e));
  });
  const clear = () => canvases.forEach(c => { c.draws.length = 0; });
  return { screen, clear, step, scrollBy, tap };
}

function act(w, t) {
  if (t > PERSON.scroll[0] && t <= PERSON.scroll[1]) w.scrollBy(30);
  if (t === PERSON.card) w.tap(card);
  if (PERSON.taps.includes(t)) w.tap(canvasTap);
}

function capture(width, move, report, opening, c) {
  const w = world(width, move, report, opening);
  const steps = [];
  for (let t = FRAME; t <= c.seconds * 1000; t += FRAME) {
    if (c.person) act(w, t);
    w.step();
    steps.push({ t, draws: [...w.screen().draws] });
    w.clear();
  }
  return hold(steps, { W: width, H: height(width) });
}

const LIMITS = [
  ['light', x => x.pct, LIMIT],
  ['field', x => x.field, FIELD.limit],
  ['red', x => x.redPct, LIMIT],
  ['red field', x => x.redField, FIELD.limit],
  ['white', x => x.white, WHITE.limit]
];
const breaches = x => LIMITS.filter(([, get, limit]) => get(x) > limit);
const offered = OFFERED.includes(THEME);

const fails = [];
const tables = { flash: [], openings: [] };
const openings = process.env.FLASH_OPENINGS === '1' ? [false, true] : [false];
for (const opening of openings) {
  for (const c of CASES) {
    for (const move of c.moves) {
      for (const width of WIDTHS) {
        for (const colour of Object.keys(REPORTS)) {
          const r = measure(capture(width, move, REPORTS[colour], opening, c), { W: width, H: height(width), spriteLight: 0.5, exclude: [bar(width)], name: d => d.label || 'other' });
          const table = tables[opening ? 'openings' : 'flash'];
          r.seconds.forEach(x => {
            const line = `${THEME} ${c.name} ${colour} ${width} ${move} ${x.s} s: light pct ${x.pct.toFixed(1)} field ${x.field.toFixed(1)} white ${x.white.toFixed(1)} | red pct ${x.redPct.toFixed(1)} field ${x.redField.toFixed(1)} white ${x.redWhite.toFixed(1)} | top ${x.top.join(', ') || 'none'}`;
            table.push(line);
            if (!opening && (c.name === 'start' || offered)) breaches(x).forEach(([name, get, limit]) => fails.push(`FAIL ${THEME} ${c.name} ${colour} ${width} ${move} second ${x.s} ${name} ${get(x).toFixed(1)} limit ${limit}`));
          });
        }
      }
    }
  }
}

console.log('flash');
tables.flash.forEach(l => console.log(l));
if (tables.openings.length) {
  console.log('openings');
  tables.openings.forEach(l => console.log(l));
}
fails.forEach(l => console.log(l));
if (fails.length) process.exitCode = 1;
else console.log(`flash ${THEME} ok`);

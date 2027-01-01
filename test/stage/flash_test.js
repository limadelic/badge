process.env.SEED = process.env.SEED || '2';
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');
const { recorder, seed, SEED } = require('./classic/draw_recorder');
const { judge, look, LIMIT, FIELD, WHITE } = require('./flash');
const { picture } = require('./picture');

const STAGE = process.argv[2];
const THEME = process.argv[3];
const OFFERED = (process.argv[4] || '').split(',');
const WIDTHS = process.env.W ? [Number(process.env.W)] : [1280, 390];
const REPORTS = {
  green: JSON.parse(fs.readFileSync(path.join(__dirname, 'storm', 'run.json'), 'utf8')),
  red: JSON.parse(fs.readFileSync(path.join(__dirname, 'storm', 'red.json'), 'utf8'))
};
const FRAME = 16;
const SETTLE = 1000;
const PERSON = { scroll: [12000, 14000], card: 14496, taps: [2000, 14000, 16384, 16768, 17800, 21800], bursts: [2016, 3520, 5024], full: 6000, calm: 17024, off: 18000, full2: 21000, off2: 22000, full3: 24000, calm2: 26000, search: [4000, 4200, 5000] };
const CASES = [
  { name: 'start', seconds: 12, person: false },
  { name: 'person', seconds: 31, person: true }
];
const card = { tagName: 'ARTICLE', closest: sel => (/article|\.card/.test(sel) ? card : null) };
const canvasTap = { tagName: 'CANVAS', closest: () => null };

const bar = width => ({ left: 0, top: 0, right: width, bottom: width === 1280 ? 48 : 56 });
const height = width => (width === 1280 ? 800 : 844);

function drop(list, type, fn) {
  const i = list.findIndex(l => l.type === type && l.fn === fn);
  if (i >= 0) list.splice(i, 1);
}

function button(move) {
  const node = element('button');
  node.dataset.move = move;
  node.listeners = [];
  node.addEventListener = (type, fn) => node.listeners.push({ type, fn });
  return node;
}

function reach(roots) {
  const seen = new Set();
  const walk = n => {
    if (!n || typeof n !== 'object' || seen.has(n)) return;
    seen.add(n);
    (n.kids || []).forEach(walk);
    (n.afters || []).forEach(walk);
  };
  roots.forEach(walk);
  return seen;
}

function world(width, report) {
  const { window, load } = stand();
  seed(window);
  const root = element('div');
  const canvases = [];
  const made = [];
  const rows = [];
  const hiding = { before: 0, typed: 0, closed: null };
  const clicks = [];
  const taps = [];
  let prev = null;
  let waves = 0;
  const bursts = [];
  let focuses = 0;
  let stage = null;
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
  window.dispatchEvent = e => {
    listeners.filter(l => l.type === e.type).forEach(l => l.fn(e));
    return true;
  };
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
    rows.push(e);
    if (tag === 'button') {
      e.listeners = [];
      e.addEventListener = (type, fn) => e.listeners.push({ type, fn });
      made.push(e);
    }
    if (tag === 'canvas') {
      e.draws = [];
      canvases.push(e);
      e.getContext = () => (e.ctx = e.ctx || recorder(e.draws, false));
    }
    return e;
  };
  const buttons = [button('off'), button('calm')];
  const calm = element('div');
  calm.querySelector = sel => (sel === 'input[type=range]' ? element('input') : element('div'));
  calm.querySelectorAll = () => buttons;
  const header = element('div');
  header.querySelector = sel => (sel === '.calm' ? calm : element('div'));
  window.document.querySelector = sel => {
    if (sel === '#rain') return canvases.find(c => c.id === 'rain') || null;
    if (sel === '.bar') return header;
    return element('div');
  };
  const parts = JSON.parse(fs.readFileSync(path.join(STAGE, 'shared', 'parts.json'), 'utf8'));
  parts.scripts
    .filter(s => s.themes.includes(THEME) && [null, 'cukes'].includes(s.kind))
    .forEach(s => load(path.join(STAGE, s.file)));
  const mark = () => {
    const last = taps[taps.length - 1];
    if (last && !last.took && now - last.at <= 100) last.took = true;
  };
  window.themePart([THEME], win => {
    stage = win;
    if (win.Alley) {
      const wave = win.Alley.wave;
      win.Alley.wave = (...a) => {
        waves++;
        return wave(...a);
      };
      const ball = win.Alley.ball;
      win.Alley.ball = state => {
        if (state !== null && prev === null) mark();
        prev = state;
        return ball(state);
      };
    }
    if (win.Rain && win.Rain.push) {
      const push = win.Rain.push;
      win.Rain.push = (...a) => {
        mark();
        return push(...a);
      };
    }
  });
  const search = element('input');
  search.listeners = [];
  search.addEventListener = (type, fn) => search.listeners.push({ type, fn });
  search.focus = () => { focuses++; };
  window.THEMES[THEME].mount(root, report, { bar: element('header'), search, kind: 'cukes' });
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
  const seen = () => {
    const page = reach([root, window.document.body]);
    const found = canvases.filter(c => page.has(c) && c.width > 0 && c.height > 0 && c.style.display !== 'none');
    if (!found.length && offered) throw new Error(`FAIL ${THEME} ${width}: no canvas in the page; created ${canvases.length}, none in the page`);
    return found;
  };
  const name = c => c.id || c.className || (c.anchor ? `after ${c.anchor.id || c.anchor.className}` : 'canvas');
  const scrollBy = dy => {
    window.scrollY += dy;
    listeners.filter(l => l.type === 'scroll').forEach(l => l.fn({}));
  };
  const tap = (target, key) => {
    if (key) taps.push({ key, at: now, move: window.Calm.move, took: false });
    ['pointerdown', 'touchstart', 'click'].forEach(type => {
      const e = { type, isTrusted: true, target, clientX: 200, clientY: 300, timeStamp: now, preventDefault() {} };
      listeners.filter(l => l.type === type).forEach(l => l.fn(e));
    });
  };
  const press = (move, label = move) => {
    [...buttons, ...made].filter(b => b.dataset.move === move).flatMap(b => b.listeners)
      .filter(l => l.type === 'click')
      .forEach(l => l.fn({}));
    clicks.push({ label, move, got: window.Calm.move });
  };
  const misses = [];
  const full = label => {
    window.Calm.move = 'full';
    window.dispatchEvent(new window.Event('calm'));
    if (window.Calm.move !== 'full') misses.push({ label, got: window.Calm.move });
  };
  const slash = () => window.dispatchEvent({ type: 'keydown', key: '/', target: { tagName: 'BODY' }, preventDefault() {} });
  const shown = () => rows.filter(r => /\bscenario\b/.test(r.className || '') && r.hidden).length;
  const typeIn = text => {
    hiding.before = shown();
    search.value = text;
    search.listeners.filter(l => l.type === 'input').forEach(l => l.fn({ type: 'input', target: search }));
    hiding.typed = shown();
  };
  const escape = () => {
    search.listeners.filter(l => l.type === 'keydown').forEach(l => l.fn({ type: 'keydown', key: 'Escape', target: search, preventDefault() {} }));
    hiding.closed = shown();
  };
  const burst = () => {
    const before = waves;
    stage.Live?.burst(width / 2, 300);
    bursts.push(waves - before);
  };
  const clear = () => canvases.forEach(c => { c.draws.length = 0; });
  const moves = () => window.Calm.moves;
  const move = () => window.Calm.move;
  return { seen, name, clear, step, scrollBy, tap, press, full, moves, move, clicks: () => clicks, misses: () => misses, taps: () => taps, burst, bursts: () => bursts, slash, typeIn, escape, focuses: () => focuses, hiding: () => hiding };
}

function schedule(w) {
  return [
    { key: 'card', at: PERSON.card, run: () => w.tap(card) },
    ...PERSON.taps.map((at, i) => ({ key: `tap ${i}`, at, run: () => w.tap(canvasTap, `tap ${i}`) })),
    ...PERSON.bursts.map((at, i) => ({ key: `burst ${i}`, at, run: () => w.burst() })),
    { key: 'full', at: PERSON.full, run: () => w.full('full') },
    { key: 'calm', at: PERSON.calm, run: () => w.press('calm', 'calm after full') },
    { key: 'off', at: PERSON.off, run: () => w.press('off') },
    { key: 'full2', at: PERSON.full2, run: () => w.full('full again') },
    { key: 'off2', at: PERSON.off2, run: () => w.press('off', 'off after full') },
    { key: 'full3', at: PERSON.full3, run: () => w.full('full again') },
    { key: 'calm2', at: PERSON.calm2, run: () => w.press('calm', 'calm after full') },
    { key: 'slash', at: PERSON.search[0], run: () => w.slash() },
    { key: 'type', at: PERSON.search[1], run: () => w.typeIn('z') },
    { key: 'escape', at: PERSON.search[2], run: () => w.escape() }
  ];
}

function act(w, t, events, when) {
  if (t > PERSON.scroll[0] && t <= PERSON.scroll[1]) w.scrollBy(30);
  events.forEach(e => {
    if (when[e.key] === undefined && t >= e.at) {
      when[e.key] = t;
      e.run();
    }
  });
}

function capture(width, report, c) {
  const w = world(width, report);
  const tracks = new Map();
  const events = c.person ? schedule(w) : [];
  const when = {};
  const moveAt = {};
  for (let t = FRAME; t <= c.seconds * 1000; t += FRAME) {
    act(w, t, events, when);
    w.step();
    moveAt[t] = w.move();
    for (const cv of w.seen()) {
      if (!tracks.has(cv)) {
        const size = { W: cv.width, H: cv.height };
        tracks.set(cv, { name: w.name(cv), looks: [], changed: [], held: [], prev: '', opts: { ...size, spriteLight: 0.5, exclude: [bar(width)], name: d => d.label || 'other' } });
      }
      const k = tracks.get(cv);
      const draws = [...cv.draws];
      const now = JSON.stringify(draws);
      if (now !== k.prev) k.changed.push(t);
      k.prev = now;
      k.held = picture(k.held, draws, { W: cv.width, H: cv.height });
      k.looks.push(look(t, k.held, k.opts));
    }
    w.clear();
  }
  const missed = events.filter(e => e.at < c.seconds * 1000 && when[e.key] === undefined).map(e => e.key);
  return { tracks: [...tracks.values()], moves: w.moves(), clicks: w.clicks(), misses: w.misses(), when, missed, moveAt, taps: w.taps(), bursts: w.bursts(), focuses: w.focuses(), hiding: w.hiding() };
}

const LIMITS = [
  ['light', x => x.pct, LIMIT],
  ['field', x => x.field, FIELD.limit],
  ['red', x => x.redPct, LIMIT],
  ['red field', x => x.redField, FIELD.limit],
  ['white', x => x.white, WHITE.limit]
];
const breaches = x => LIMITS.filter(([, get, limit]) => get(x) > limit);
const BASE = { calm: 'calm', 'full (set by hand)': 'full', 'calm after full': 'calm', off: 'off', 'off after full': 'off', 'change full (set by hand) to calm': 'full', 'change full (set by hand) to off': 'full' };
const SPAN = 1000;
const rowOf = (t, moveAt) => {
  const times = Object.keys(moveAt).map(Number).sort((a, b) => a - b);
  const before = times.filter(x => x <= t - SPAN).map(x => moveAt[x]);
  const win = times.filter(x => x > t - SPAN && x <= t).map(x => moveAt[x]);
  const set = new Set(win);
  if (set.has('full')) {
    if (win[0] !== 'full') return 'full (set by hand)';
    return set.size === 1 ? 'full (set by hand)' : `change full (set by hand) to ${win.find(m => m !== 'full')}`;
  }
  if (set.has('calm')) return set.has('off') ? 'off' : before.includes('full') ? 'calm after full' : 'calm';
  return before.filter(m => m !== 'off').pop() === 'full' ? 'off after full' : 'off';
};
const offered = OFFERED.includes(THEME);
const TAPPED = ['matrix', 'classic'];

function reached(group, colour, { taps, focuses, bursts, hiding }) {
  const calm = taps.find(t => t.key === 'tap 0') || { took: false };
  const out = [];
  if (!focuses) out.push(`FAIL ${group} the search did not open`);
  if (!(hiding.typed > hiding.before)) out.push(`FAIL ${group} the search did not filter`);
  if (hiding.closed !== hiding.before) out.push(`FAIL ${group} the search did not close`);
  if (TAPPED.includes(THEME)) {
    if (THEME === 'classic') bursts.forEach((n, i) => { if (n !== 1) out.push(`FAIL ${group} burst ${i + 1} ran ${n} waves, not one`); });
    if (THEME === 'classic' && colour === 'green' && !calm.took) out.push(`FAIL ${group} the calm tap starts no ball`);
    if (THEME === 'classic' && colour === 'red' && calm.took) out.push(`FAIL ${group} the calm tap starts a ball in red`);
    if (THEME === 'matrix' && calm.took) out.push(`FAIL ${group} the calm tap makes Rain push a drop`);
    if (colour === 'green' && !taps.some(t => t.move === 'full' && t.took)) out.push(`FAIL ${group} no tap arrives in full`);
  }
  if (!TAPPED.includes(THEME) && taps.some(t => t.move === 'calm' && t.took)) out.push(`FAIL ${group} a tap starts something in calm, add ${THEME} to TAPPED`);
  return out;
}

const fails = [];
const lines = [];
const worst = new Map();
for (const c of CASES) {
  for (const width of WIDTHS) {
    for (const colour of (process.env.COLOUR ? [process.env.COLOUR] : Object.keys(REPORTS))) {
      const { tracks, moves, clicks, misses, when, missed, moveAt, taps, bursts, focuses, hiding } = capture(width, REPORTS[colour], c);
      const group = `${THEME} seed ${SEED} ${c.name} ${colour} ${width}`;
      const inFullOf = k => k.changed.filter(t => t > when.full && t <= when.calm).length;
      const inOffOf = k => k.changed.filter(t => t > when.off + FRAME && t < when.full2).length;
      const inOffAfterFullOf = k => k.changed.filter(t => t > when.off2 + FRAME && t < (when.full3 || Infinity)).length;
      misses.forEach(({ label, got }) => fails.push(`FAIL ${group} ${label} does not set full: Calm.move ${got}`));
      missed.forEach(key => fails.push(`FAIL ${group} event ${key} never fired`));
      if (c.person) fails.push(...reached(group, colour, { taps, focuses, bursts, hiding }));
      const summary = tracks.map(k => `${k.name} changed ${k.changed.length} in full ${inFullOf(k)} in off ${inOffOf(k)} in off after full ${inOffAfterFullOf(k)}`).join(', ') || 'no canvas';
      tracks.forEach(k => lines.push(`${group} ${k.name} changed ${k.changed.length} in full ${inFullOf(k)} in off ${inOffOf(k)} in off after full ${inOffAfterFullOf(k)}`));
      clicks.forEach(({ label, move, got }) => {
        lines.push(`${group} click ${label} sets ${got}`);
        if (offered && got !== move) fails.push(`FAIL ${group} click on ${label} does nothing: got ${got}`);
      });
      if (offered && moves.includes('full') && c.person && !tracks.some(k => inFullOf(k) > 0)) fails.push(`FAIL ${group} picture never changes in full: ${summary}`);
      if (offered && moves.includes('calm') && !c.person && !tracks.some(k => k.changed.some(t => t > SETTLE))) fails.push(`FAIL ${group} picture never changes in calm: ${summary}`);
      if (offered && moves.includes('off') && c.person && tracks.some(k => inOffOf(k) > 0)) fails.push(`FAIL ${group} picture changes in off: ${summary}`);
      if (offered && moves.includes('off') && c.person && tracks.some(k => inOffAfterFullOf(k) > 0)) fails.push(`FAIL ${group} picture changes in off after full: ${summary}`);
      tracks.forEach(k => {
        const r = judge(k.looks, k.opts);
        r.seconds.forEach(x => {
          const frames = k.looks.map((l, f) => f).filter(f => Math.floor(k.looks[f].t / 1000) === x.s);
          const peak = frames.reduce((a, f) => (r.light.pct[f] > r.light.pct[a] ? f : a), frames[0]);
          const phase = c.person ? rowOf(k.looks[peak].t, moveAt) : 'calm';
          const status = moves.includes(BASE[phase]) ? phase : `${phase} not offered`;
          const key = `${group} ${phase}`;
          if (!worst.has(key) || x.pct > worst.get(key).pct) worst.set(key, { t: k.looks[peak].t, pct: x.pct, field: x.field });
          const over = breaches(x).map(([n]) => n).join(', ') || 'within limits';
          lines.push(`${group} ${x.s} s ${status}: light ${x.pct.toFixed(1)}/${LIMIT} field ${x.field.toFixed(1)}/${FIELD.limit} white ${x.white.toFixed(1)}/${WHITE.limit} | red pct ${x.redPct.toFixed(1)} field ${x.redField.toFixed(1)} white ${x.redWhite.toFixed(1)} | ${k.name} | ${over}`);
          if (c.name === 'start' || (offered && moves.includes(BASE[phase]))) breaches(x).forEach(([n, get, limit]) => fails.push(`FAIL ${group} second ${x.s} ${n} ${get(x).toFixed(1)} limit ${limit} ${k.name}`));
        });
      });
    }
  }
}

worst.forEach((v, k) => lines.push(`${k} worst at ${v.t} ms light ${v.pct.toFixed(1)}/${LIMIT} field ${v.field.toFixed(1)}/${FIELD.limit}`));
console.log('flash');
lines.forEach(l => console.log(l));
fails.forEach(l => console.log(l));
if (fails.length) process.exitCode = 1;
else console.log(`flash ${THEME} ok`);

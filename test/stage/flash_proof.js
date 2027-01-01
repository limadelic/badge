process.env.SEED = process.env.SEED || '2';
const fs = require('fs');
const path = require('path');
const { recorder, seed } = require('./classic/draw_recorder');
const { hold } = require('./capture');
const { measure, look, judge, parse, LIMIT, FIELD } = require('./flash');
const { stand, element } = require('./stand');
const { picture } = require('./picture');

const W = 1280;
const H = 800;
const SIZE = { W, H };
const FRAME = 16;

function shots(gap, n, paint) {
  return Array.from({ length: n }, (_, i) => {
    const draws = [];
    paint(i, recorder(draws));
    return { t: (i + 1) * gap, draws };
  });
}

const white = ctx => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); };
const clear = ctx => ctx.clearRect(0, 0, W, H);
const area = ctx => { ctx.fillStyle = '#fff'; ctx.fillRect(400, 200, 200, 200); };

function peaks(steps) {
  const r = measure(hold(steps, SIZE), { W, H, exclude: [], name: d => d.label || 'other' });
  const top = key => Math.max(...r.seconds.map(x => x[key]));
  return { light: top('pct'), field: top('field'), fail: r.fail };
}

function worst(steps, size = SIZE) {
  const r = measure(hold(steps, size), { ...size, exclude: [], name: d => d.label || 'other' });
  return Math.max(...r.seconds.map(x => Math.max(x.pct, x.redPct)));
}

const once = shots(FRAME, 125, (i, ctx) => { if (i === 0) white(ctx); });
const every = shots(FRAME, 125, (i, ctx) => { if (i % 2 === 0) white(ctx); });
const turns = shots(100, 10, (i, ctx) => (i % 2 === 0 ? white(ctx) : clear(ctx)));
const black = ctx => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); };
const gradient = (ctx, alpha, stops) => {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
};
const NEAR = [[0, '#02040C'], [1, '#0A1430']];
const WHITE_GRAD = [[0, '#fff'], [1, '#fff']];
const darkGrad = shots(100, 10, (i, ctx) => (i % 2 === 0 ? gradient(ctx, 1, NEAR) : black(ctx)));
const brightGrad = shots(100, 10, (i, ctx) => (i % 2 === 0 ? gradient(ctx, 1, WHITE_GRAD) : black(ctx)));
const faintGrad = shots(100, 10, (i, ctx) => (i % 2 === 0 ? gradient(ctx, 0.05, WHITE_GRAD) : black(ctx)));
const GLOW = [[0, '#fff'], [1, 'rgba(255,255,255,0)']];
const blinkUnder = shots(100, 10, (i, ctx) => {
  if (i % 2 === 0) white(ctx); else black(ctx);
  gradient(ctx, 1, GLOW);
});

const SHEET = 400;
const sheet = () => {
  const draws = [];
  return { width: SHEET, height: SHEET, draws, ctx: recorder(draws) };
};
const fillSheet = (sh, colour, x = 0, w = SHEET) => {
  sh.ctx.fillStyle = colour;
  sh.ctx.fillRect(x, 0, w, SHEET);
};
const blinkSheet = sheet();
const stillSheet = sheet();
const sheetWhite = sheet();
const sheetBlack = sheet();
const halfSheet = sheet();
const dimSheet = sheet();
fillSheet(stillSheet, '#fff');
fillSheet(sheetWhite, '#fff');
fillSheet(sheetBlack, '#000');
fillSheet(halfSheet, '#fff', 0, 200);
fillSheet(halfSheet, '#000', 200, 200);
const sheetBlink = shots(100, 10, (i, ctx) => {
  fillSheet(blinkSheet, i % 2 === 0 ? '#fff' : '#000');
  ctx.drawImage(blinkSheet, 0, 0);
});
const sheetStill = shots(FRAME, 125, (i, ctx) => ctx.drawImage(stillSheet, 0, 0));
const sheetSwap = shots(100, 10, (i, ctx) => ctx.drawImage(i % 2 === 0 ? sheetWhite : sheetBlack, 0, 0));
const sheetPart = shots(100, 10, (i, ctx) => ctx.drawImage(halfSheet, i % 2 === 0 ? 0 : 200, 0, 200, 400, 0, 0, 200, 400));
const sheetDim = shots(100, 10, (i, ctx) => {
  fillSheet(dimSheet, i % 2 === 0 ? '#fff' : '#000');
  ctx.globalAlpha = 0.02;
  ctx.drawImage(dimSheet, 0, 0);
});

const nestWhite = sheet();
fillSheet(nestWhite, '#fff');
const nestMid = sheet();
nestMid.ctx.drawImage(nestWhite, 0, 0);
const nestOut = sheet();
const nestBlink = shots(100, 10, (i, ctx) => {
  if (i % 2 === 0) nestOut.ctx.drawImage(nestMid, 0, 0);
  else fillSheet(nestOut, '#000');
  ctx.drawImage(nestOut, 0, 0);
});
const unknownThrows = (() => {
  try {
    recorder([]).drawImage(undefined, 0, 0);
    return false;
  } catch (e) {
    return /unknown drawImage source/.test(e.message);
  }
})();

const STAGE = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const RAIN = 'matrix/rain.js';
const RAIN_FAULTS = [
  ["const family = FAMILY[red ? 'red' : 'green'];", "const family = FAMILY[red ? 'red' : 'green'];\n      if (calm) return '#FFFFFF';"],
  ['for (let i = 0; i < c.trail.length; i++) {', 'for (let i = 0; i < c.trail.length; i++) {\n      if (L.def.calm && Math.floor(now / 100) % 2 === 1) return;'],
  ['ctx.globalAlpha = L.def.calm ? (i === 0 ? 0.35 : 0.2) : alphaOf(L.def, b, cy);', 'ctx.globalAlpha = L.def.calm ? 1 : alphaOf(L.def, b, cy);']
];
const blink = text => RAIN_FAULTS.reduce((t, [from, to]) => {
  if (!t.includes(from)) throw new Error(`fault not found: ${from}`);
  return t.replace(from, to);
}, text);
const text = file => fs.readFileSync(file, 'utf8');
const BAR = { left: 0, top: 0, right: 390, bottom: 56 };
const RAIN_SECONDS = 3;

const reach = roots => {
  const seen = new Set();
  const walk = n => {
    if (!n || typeof n !== 'object' || seen.has(n)) return;
    seen.add(n);
    (n.kids || []).forEach(walk);
    (n.afters || []).forEach(walk);
  };
  roots.forEach(walk);
  return seen;
};

const track = (tracks, cv, t) => {
  if (!tracks.has(cv)) {
    tracks.set(cv, { looks: [], held: [], opts: { W: cv.width, H: cv.height, exclude: [BAR], name: d => d.label || 'other' } });
  }
  const k = tracks.get(cv);
  k.held = picture(k.held, [...cv.draws], { W: cv.width, H: cv.height });
  k.looks.push(look(t, k.held, k.opts));
};

function rainTracks(fault) {
  const { window, load } = stand();
  seed(window);
  const root = element('div');
  const canvases = [];
  const frames = new Map();
  const timers = new Map();
  let now = 0;
  let seq = 0;
  const later = (cb, ms = 0, every) => {
    seq++;
    timers.set(seq, { at: now + ms, cb, every });
    return seq;
  };
  Object.assign(window, {
    innerWidth: 390,
    innerHeight: 844,
    localStorage: { getItem: () => null, setItem() {} },
    performance: { now: () => now },
    requestAnimationFrame: cb => { seq++; frames.set(seq, cb); return seq; },
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (cb, ms) => later(cb, ms),
    clearTimeout: id => timers.delete(id),
    setInterval: (cb, ms) => later(cb, ms, ms),
    clearInterval: id => timers.delete(id),
    DOMRect: class {
      constructor(x = 0, y = 0, w = 0, h = 0) {
        Object.assign(this, { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h });
      }
    }
  });
  window.document.createElement = tag => {
    const e = element(tag);
    e.matches = () => false;
    if (tag === 'canvas') {
      e.draws = [];
      canvases.push(e);
      e.getContext = () => (e.ctx = e.ctx || recorder(e.draws, false));
    }
    return e;
  };
  window.document.querySelector = sel => (sel === '#rain' ? canvases.find(c => c.id === 'rain') || null : element('div'));
  const parts = JSON.parse(fs.readFileSync(path.join(STAGE, 'shared', 'parts.json'), 'utf8'));
  parts.scripts
    .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
    .forEach(s => {
      const file = path.join(STAGE, s.file);
      load(file, s.file === RAIN && fault ? blink(text(file)) : text(file));
    });
  window.THEMES.matrix.mount(root, JSON.parse(fs.readFileSync(path.join(__dirname, 'storm', 'run.json'), 'utf8')), { bar: element('header'), search: element('input'), kind: 'cukes' });
  const step = () => {
    now += FRAME;
    for (const [id, job] of timers) {
      if (job.at > now) continue;
      if (job.every) job.at = now + job.every;
      else timers.delete(id);
      job.cb();
    }
    const due = [...frames.values()];
    frames.clear();
    due.forEach(cb => cb(now));
  };
  const tracks = new Map();
  for (let t = FRAME; t <= RAIN_SECONDS * 1000; t += FRAME) {
    step();
    const page = reach([root, window.document.body]);
    canvases.filter(c => page.has(c) && c.width > 0 && c.height > 0).forEach(cv => track(tracks, cv, t));
    canvases.forEach(c => { c.draws.length = 0; });
  }
  return [...tracks.values()];
}

function rainLight(fault) {
  const tracks = rainTracks(fault);
  if (!tracks.length) throw new Error('no rain canvas in the page');
  return Math.max(...tracks.flatMap(k => judge(k.looks, k.opts).seconds.map(x => x.pct)));
}

const rainBlink = rainLight(true);
const rainStill = rainLight(false);

const LINE = { W: 400, H: 400 };
const LINES = 10;
const strokes = ctx => {
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 20;
  for (let k = 0; k < LINES; k++) {
    ctx.beginPath();
    ctx.moveTo(0, 20 + 40 * k);
    ctx.lineTo(400, 20 + 40 * k);
    ctx.stroke();
  }
};
const lineBlink = shots(100, 10, (i, ctx) => (i % 2 === 0 ? strokes(ctx) : clear(ctx)));
const lineStill = shots(FRAME, 125, (_, ctx) => strokes(ctx));
const whiteBox = ctx => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 400, 400); };
const cutBox = ctx => { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 400, 400); };
const cutBlink = shots(100, 10, (i, ctx) => {
  whiteBox(ctx);
  if (i % 2 === 0) cutBox(ctx);
});
const cutStill = shots(FRAME, 125, (_, ctx) => whiteBox(ctx));
const lighterRect = (ctx, colour) => {
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, 400, 400);
};
const lighterBlink = shots(100, 10, (i, ctx) => {
  black(ctx);
  if (i % 2 === 0) lighterRect(ctx, '#808080');
});
const lighterStill = shots(FRAME, 125, (_, ctx) => {
  black(ctx);
  lighterRect(ctx, '#808080');
});
const lighterOver = shots(100, 10, (i, ctx) => {
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);
  if (i % 2 === 0) lighterRect(ctx, '#808080');
});

const block = ctx => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, SHEET, SHEET); };
const blockBlink = shots(100, 10, (i, ctx) => (i % 2 === 0 ? block(ctx) : black(ctx)));
const fullSheet = () => {
  const draws = [];
  return { width: W, height: H, draws, ctx: recorder(draws) };
};
const cornerSheet = fullSheet();
cornerSheet.ctx.fillStyle = '#000';
cornerSheet.ctx.fillRect(W - 20, H - 20, 20, 20);
const opaqueSheet = fullSheet();
opaqueSheet.ctx.fillStyle = '#000';
opaqueSheet.ctx.fillRect(0, 0, W, H);
const veilSheet = fullSheet();
veilSheet.ctx.globalAlpha = 0.5;
veilSheet.ctx.fillStyle = '#fff';
veilSheet.ctx.fillRect(0, 0, W, H);
const clearBlink = shots(100, 10, (i, ctx) => {
  if (i % 2 === 0) block(ctx); else black(ctx);
  ctx.drawImage(cornerSheet, 0, 0);
});
const opaqueBlink = shots(100, 10, (i, ctx) => {
  if (i % 2 === 0) block(ctx); else black(ctx);
  ctx.drawImage(opaqueSheet, 0, 0);
});
const lumAt = (steps, i = 0) => {
  const f = hold(steps, SIZE)[0];
  return look(f.t, f.draws, { W, H, exclude: [], name: () => 'x' }).lum[i];
};
const meanAt = steps => {
  const f = hold(steps, SIZE)[0];
  const lum = look(f.t, f.draws, { W, H, exclude: [], name: () => 'x' }).lum;
  return lum.reduce((a, b) => a + b, 0) / lum.length;
};
const halfDirect = shots(100, 1, (i, ctx) => {
  black(ctx);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
});
const halfVia = shots(100, 1, (i, ctx) => {
  black(ctx);
  ctx.drawImage(veilSheet, 0, 0);
});
const emptySheet = fullSheet();
const emptyBlink = shots(100, 10, (i, ctx) => {
  if (i % 2 === 0) block(ctx); else black(ctx);
  ctx.drawImage(emptySheet, 0, 0);
});
const emptyWhite = shots(100, 1, (i, ctx) => {
  block(ctx);
  ctx.drawImage(emptySheet, 0, 0);
});
const stripeSheet = fullSheet();
stripeSheet.ctx.fillStyle = '#000';
for (let x = 0; x < W; x += 20) stripeSheet.ctx.fillRect(x, 0, 10, H);
const stripeHalf = shots(100, 1, (i, ctx) => {
  white(ctx);
  ctx.drawImage(stripeSheet, 0, 0);
});
const opaqueHalf = shots(100, 1, (i, ctx) => {
  white(ctx);
  ctx.globalAlpha = 0.5;
  ctx.drawImage(opaqueSheet, 0, 0);
});
const nestLit = shots(100, 1, (i, ctx) => {
  black(ctx);
  ctx.drawImage(nestMid, 0, 0);
});
const plainBlink = worst(blockBlink);

const fillCut = fill => picture([{ kind: 'clear' }], [{ kind: 'rect', visible: true, alpha: 1, composite: 'source-over', fill, box: { left: 0, top: 0, right: W, bottom: H } }], SIZE).length;
const halfWhite = fullSheet();
halfWhite.ctx.fillStyle = '#fff';
halfWhite.ctx.fillRect(0, 0, W / 2, H);
halfWhite.ctx.globalCompositeOperation = 'source-in';
halfWhite.ctx.fillStyle = '#000';
halfWhite.ctx.fillRect(0, 0, W, H);
const halfBlack = fullSheet();
halfBlack.ctx.fillStyle = '#000';
halfBlack.ctx.fillRect(0, 0, W / 2, H);
halfBlack.ctx.globalCompositeOperation = 'source-in';
halfBlack.ctx.fillStyle = '#fff';
halfBlack.ctx.fillRect(0, 0, W, H);
const onWhite = shots(100, 1, (i, ctx) => { white(ctx); ctx.drawImage(halfWhite, 0, 0); });
const onBlack = shots(100, 1, (i, ctx) => { black(ctx); ctx.drawImage(halfBlack, 0, 0); });
const glowSquare = shots(100, 1, (i, ctx) => {
  black(ctx);
  ctx.shadowBlur = 20;
  ctx.shadowColor = '#fff';
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.rect(100, 100, 20, 20);
  ctx.fill();
});
const lineOnce = shots(FRAME, 1, (_, ctx) => { black(ctx); strokes(ctx); });
const halo = ctx => {
  ctx.shadowBlur = 15;
  ctx.shadowColor = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 10;
};
const lineGlow = shots(100, 1, (_, ctx) => {
  black(ctx);
  halo(ctx);
  ctx.beginPath();
  ctx.moveTo(0, 95);
  ctx.lineTo(400, 95);
  ctx.stroke();
});
const diagonalGlow = shots(100, 1, (_, ctx) => {
  black(ctx);
  halo(ctx);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(200, 200);
  ctx.stroke();
});
const lGlow = shots(100, 1, (_, ctx) => {
  black(ctx);
  halo(ctx);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(200, 0);
  ctx.lineTo(200, 200);
  ctx.stroke();
});
const whiteGlow = shots(100, 1, (_, ctx) => {
  white(ctx);
  ctx.shadowBlur = 20;
  ctx.shadowColor = 'rgb(5,7,18)';
  ctx.fillStyle = 'rgb(5,7,18)';
  ctx.fillRect(100, 100, 20, 20);
});
const bandLine = shots(100, 1, (_, ctx) => {
  black(ctx);
  ctx.shadowBlur = 20;
  ctx.shadowColor = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(0, 110);
  ctx.lineTo(400, 110);
  ctx.stroke();
});
const bandScaled = shots(100, 1, (_, ctx) => {
  black(ctx);
  ctx.scale(2, 2);
  ctx.shadowBlur = 20;
  ctx.shadowColor = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 55);
  ctx.lineTo(200, 55);
  ctx.stroke();
});
const coverShare = steps => {
  const f = hold(steps, LINE)[0];
  const lum = look(f.t, f.draws, { W: LINE.W, H: LINE.H, exclude: [], name: () => 'x' }).lum;
  return 100 * lum.reduce((a, b) => a + b, 0) / lum.length;
};

const checks = [
  ['once', worst(once), x => x === 0],
  ['every', worst(every), x => x === 0],
  ['turns', worst(turns), x => x > LIMIT],
  ['dark grad', worst(darkGrad), x => x < LIMIT],
  ['bright grad', worst(brightGrad), x => x > LIMIT],
  ['faint grad', worst(faintGrad), x => x < LIMIT],
  ['blink under glow', worst(blinkUnder), x => x > LIMIT],
  ['sheet blink', worst(sheetBlink), x => x > LIMIT],
  ['sheet still', worst(sheetStill), x => x === 0],
  ['sheet swap', worst(sheetSwap), x => x > LIMIT],
  ['sheet part', worst(sheetPart), x => x > LIMIT],
  ['sheet dim', worst(sheetDim), x => x < LIMIT],
  ['sheet nested blink', worst(nestBlink), x => x > LIMIT],
  ['line blink', worst(lineBlink, LINE), x => x > LIMIT],
  ['line still', worst(lineStill, LINE), x => x === 0],
  ['lighter blink', worst(lighterBlink), x => x > LIMIT],
  ['lighter still', worst(lighterStill), x => x === 0],
  ['lighter over grey', worst(lighterOver), x => x > LIMIT],
  ['destination-out blink', worst(cutBlink), x => x > LIMIT],
  ['destination-out still', worst(cutStill), x => x === 0],
  ['under a clear sheet', worst(clearBlink), x => x === plainBlink],
  ['under a full sheet', worst(opaqueBlink), x => x === 0],
  ['half sheet light gap', Math.abs(lumAt(halfVia) - lumAt(halfDirect)), x => x < 0.001],
  ['empty sheet blink', worst(emptyBlink), x => Math.abs(x - 15.625) < 0.001],
  ['empty sheet light', lumAt(emptyWhite), x => Math.abs(x - 1) < 0.001],
  ['stripe sheet light', lumAt(stripeHalf), x => Math.abs(x - 0.5) < 0.001],
  ['opaque sheet half light', lumAt(opaqueHalf), x => Math.abs(x - 0.5) < 0.001],
  ['sheet on sheet light', lumAt(nestLit), x => Math.abs(x - 1) < 0.001],
  ['rgb zero last opaque', fillCut('rgb(8,6,0)'), x => x === 1],
  ['gradient rgb zero last opaque', fillCut({ stops: [{ col: 'rgb(8,6,0)' }] }), x => x === 1],
  ['rgb 18 last opaque', fillCut('rgb(5,7,18)'), x => x === 1],
  ['rgba half not opaque', fillCut('rgba(5,7,18,0.5)'), x => x === 2],
  ['rgba one opaque', fillCut('rgba(5,7,18,1)'), x => x === 1],
  ['transparent not opaque', fillCut('transparent'), x => x === 2],
  ['hsla half not opaque', fillCut('hsla(0,0%,50%,0.5)'), x => x === 2],
  ['white half sheet source-in', meanAt(onWhite), x => Math.abs(x - 0.5) < 0.001],
  ['black half sheet source-in', meanAt(onBlack), x => Math.abs(x - 0.5) < 0.001],
  ['glow cell beside square', lumAt(glowSquare, 326), x => Math.abs(x - 1 / 9) < 0.001],
  ['line covered share', coverShare(lineOnce), x => Math.abs(x - 50) < 0.001],
  ['glow band beside white line', lumAt(lineGlow, 322), x => Math.abs(x - 0.1875) < 0.001],
  ['glow diagonal far cell', lumAt(diagonalGlow, 576), x => x === 0],
  ['glow L far cell', lumAt(lGlow, 576), x => x === 0],
  ['glow band 20 px line on border', lumAt(bandLine, 386), x => Math.abs(x - 1 / 3) < 0.001],
  ['glow band 10 px line scaled 2x', lumAt(bandScaled, 386), x => Math.abs(x - 1 / 3) < 0.001],
  ['rgb(5,7,18) beside square on white', lumAt(whiteGlow, 326), x => Math.abs(x - 0.889) < 0.001]
];

const spot = peaks(shots(100, 10, (i, ctx) => (i % 2 === 0 ? area(ctx) : clear(ctx))));
const spotOk = spot.light < LIMIT && spot.field > FIELD.limit && spot.fail;

let failed = false;
checks.forEach(([name, value, ok]) => {
  console.log(`proof ${name} ${value.toFixed(3)} ${ok(value) ? 'ok' : 'FAIL'}`);
  if (!ok(value)) failed = true;
});
const thrown = f => {
  try {
    f();
    return 'none';
  } catch (e) {
    return e.message;
  }
};
[
  ['mode', () => { recorder([]).globalCompositeOperation = 'bogus'; }, 'unknown draw mode bogus'],
  ['filter', () => { recorder([]).filter = 'sepia(1)'; }, 'unknown draw filter sepia(1)'],
  ['createPattern', () => recorder([]).createPattern(), 'unknown draw call createPattern'],
  ['putImageData', () => recorder([]).putImageData(), 'unknown draw call putImageData'],
  ['image', () => look(0, [{ visible: true, alpha: 1, box: { left: 0, top: 0, right: 20, bottom: 20 }, kind: 'image', src: [2, 2] }], { W: 20, H: 20, name: () => 'x' }), 'image source with no draws: 2,2']
].forEach(([name, f, want]) => {
  const got = thrown(f);
  console.log(`proof throw ${name} ${got} ${got === want ? 'ok' : 'FAIL'}`);
  if (got !== want) failed = true;
});
const cell = { left: 0, right: 20, top: 0, bottom: 20 };
const dot = (fill, composite, alpha) => ({ visible: true, alpha, box: cell, fill, composite });
const lit = (...draws) => look(0, draws, { W: 20, H: 20, name: () => 'x' }).lum[0];
const grey = parse('#808080').light;
const sumFull = lit(dot('#404040', 'source-over', 1), dot('#404040', 'lighter', 1));
const sumHalf = lit(dot('#404040', 'source-over', 1), dot('#808080', 'lighter', 0.5));
const lighterOk = Math.abs(sumFull - grey) < 0.01 && Math.abs(sumHalf - grey) < 0.01;
console.log(`proof lighter value #404040 + #404040 ${sumFull.toFixed(3)} half #808080 ${sumHalf.toFixed(3)} want ${grey.toFixed(3)} ${lighterOk ? 'ok' : 'FAIL'}`);
if (!lighterOk) failed = true;
console.log(`proof area light ${spot.light.toFixed(1)} field ${spot.field.toFixed(1)} ${spotOk ? 'ok' : 'FAIL'}`);
if (!spotOk) failed = true;
console.log(`proof unknown source ${unknownThrows ? 'ok' : 'FAIL'}`);
if (!unknownThrows) failed = true;
console.log(`proof rain letters blink ${rainBlink.toFixed(1)} ${rainBlink > LIMIT ? 'ok' : 'FAIL'}`);
console.log(`proof rain letters still ${rainStill.toFixed(1)} ${rainStill === 0 ? 'ok' : 'FAIL'}`);
if (!(rainBlink > LIMIT && rainStill === 0)) failed = true;
if (failed) process.exitCode = 1;

const { recorder } = require('./classic/draw_recorder');
const { hold } = require('./capture');
const { measure, LIMIT, FIELD } = require('./flash');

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
  const r = measure(hold(steps, SIZE), { W, H, spriteLight: 0.5, exclude: [], name: d => d.label || 'other' });
  const top = key => Math.max(...r.seconds.map(x => x[key]));
  return { light: top('pct'), field: top('field'), fail: r.fail };
}

function worst(steps) {
  const r = measure(hold(steps, SIZE), { W, H, spriteLight: 0.5, exclude: [], name: d => d.label || 'other' });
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

const checks = [
  ['once', worst(once), x => x === 0],
  ['every', worst(every), x => x === 0],
  ['turns', worst(turns), x => x > LIMIT],
  ['dark grad', worst(darkGrad), x => x < LIMIT],
  ['bright grad', worst(brightGrad), x => x > LIMIT],
  ['faint grad', worst(faintGrad), x => x < LIMIT],
  ['blink under glow', worst(blinkUnder), x => x > LIMIT]
];

const spot = peaks(shots(100, 10, (i, ctx) => (i % 2 === 0 ? area(ctx) : clear(ctx))));
const spotOk = spot.light < LIMIT && spot.field > FIELD.limit && spot.fail;

let failed = false;
checks.forEach(([name, value, ok]) => {
  console.log(`proof ${name} ${value.toFixed(1)} ${ok(value) ? 'ok' : 'FAIL'}`);
  if (!ok(value)) failed = true;
});
console.log(`proof area light ${spot.light.toFixed(1)} field ${spot.field.toFixed(1)} ${spotOk ? 'ok' : 'FAIL'}`);
if (!spotOk) failed = true;
if (failed) process.exitCode = 1;

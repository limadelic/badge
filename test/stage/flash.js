const CELL = 20;
const LIMIT = 4.5;
const FIELD = { cols: 17, rows: 13, limit: 25 };
const WHITE = { rise: 0.1, light: 0.8, limit: 25 };
const STEP = 0.1;
const DARK = 0.8;
const WINDOW = 1000;
const GROUND = [8, 6, 16];
const GRADIENT_LIGHT = 0.5;
const SHEET_DEPTH = 4;
const sheetLooks = new WeakMap();

function lin(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function lumOf(rgb) {
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

const BG = lumOf(GROUND);

const PAGE = { lum: BG, cover: 1 };
const SHEET = { lum: 0, cover: 0 };

const MODES = {
  lighter: (d, s, a) => Math.min(1, d + s * a),
  screen: (d, s, a) => 1 - (1 - d) * (1 - s * a)
};

function enc(y) {
  return y <= 0.03928 / 12.92 ? y * 12.92 : 1.055 * Math.pow(y, 1 / 2.4) - 0.055;
}

function layer(mode, P, C, s, a) {
  if (mode === 'destination-out') return [P * (1 - a), C * (1 - a)];
  if (mode === 'source-in') return [s * a * C, a * C];
  if (mode === 'lighter' || mode === 'screen') {
    const next = mode === 'lighter' ? Math.min(1, C + a) : C + a - C * a;
    const d = C ? P / C : 0;
    return [next * lin(255 * MODES[mode](enc(d), enc(s), a)), next];
  }
  return [P * (1 - a) + s * a, C * (1 - a) + a];
}

const colours = new Map();

function parse(fill) {
  if (typeof fill !== 'string') return null;
  if (!colours.has(fill)) colours.set(fill, readColour(fill));
  return colours.get(fill);
}

function readColour(fill) {
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(fill);
  if (m) return measured({ rgb: [+m[1], +m[2], +m[3]], fa: m[4] === undefined ? 1 : +m[4] });
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(fill);
  if (!h) return null;
  const hex = h[1].length === 3 ? h[1].replace(/./g, c => c + c) : h[1];
  return measured({ rgb: [0, 2, 4].map(i => parseInt(hex.substr(i, 2), 16)), fa: 1 });
}

function measured(c) {
  return { ...c, light: lumOf(c.rgb), red: strongRed(c.rgb) };
}

function strongRed(rgb) {
  const sum = rgb[0] + rgb[1] + rgb[2];
  return sum > 0 && rgb[0] / sum >= 0.8;
}

function paint(rgb, fa) {
  return { fa, light: lumOf(rgb), red: strongRed(rgb) };
}

function place(g, x, y) {
  const [a, b] = g.p;
  if (g.type === 'linear') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    return len2 ? ((x - a.x) * dx + (y - a.y) * dy) / len2 : null;
  }
  const [r0, r1] = g.r;
  return r1 !== r0 ? (Math.hypot(x - b.x, y - b.y) - r0) / (r1 - r0) : null;
}

function gradColour(g, x, y) {
  const stops = g.stops.map(s => {
    const c = parse(s.col);
    if (!c) throw new Error(`unreadable gradient stop colour ${s.col}`);
    return { o: +s.o, c };
  }).sort((p, q) => p.o - q.o);
  if (!stops.length) return { fa: 0, light: 0, red: false };
  const t = place(g, x, y);
  if (t === null) {
    const top = stops.reduce((m, s) => (lumOf(s.c.rgb) > lumOf(m.c.rgb) ? s : m)).c;
    return paint(top.rgb, top.fa);
  }
  const k = Math.max(0, Math.min(1, t));
  if (k <= stops[0].o) return paint(stops[0].c.rgb, stops[0].c.fa);
  const last = stops[stops.length - 1];
  if (k >= last.o) return paint(last.c.rgb, last.c.fa);
  const i = stops.findIndex(s => s.o >= k);
  const p = stops[i - 1].c;
  const q = stops[i].c;
  const f = stops[i].o === stops[i - 1].o ? 0 : (k - stops[i - 1].o) / (stops[i].o - stops[i - 1].o);
  return paint(p.rgb.map((v, j) => v + (q.rgb[j] - v) * f), p.fa + (q.fa - p.fa) * f);
}

function sheetPoint(s, x, y) {
  const [a, b, c, d, e, f] = s.m;
  const det = a * d - b * c;
  if (!det) return null;
  const X = x - e;
  const Y = y - f;
  const u = ((d * X - c * Y) / det - s.dest[0]) / s.dest[2];
  const v = ((a * Y - b * X) / det - s.dest[1]) / s.dest[3];
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
  return { x: s.rect[0] + u * s.rect[2], y: s.rect[1] + v * s.rect[3] };
}

function sheetLook(s, opts) {
  if (!sheetLooks.has(s.held)) {
    sheetLooks.set(s.held, lights(s.held, { cols: Math.ceil(s.w / CELL), rows: Math.ceil(s.h / CELL) }, opts, SHEET));
  }
  return sheetLooks.get(s.held);
}

function sheetColour(s, opts, x, y) {
  const depth = (opts.depth || 0) + 1;
  if (depth > SHEET_DEPTH) throw new Error(`sheet nested deeper than ${SHEET_DEPTH}`);
  const p = sheetPoint(s, x, y);
  if (!p) return { fa: 0, light: 0, redLight: 0 };
  const look = sheetLook(s, { ...opts, depth });
  const idx = Math.floor(p.y / CELL) * Math.ceil(s.w / CELL) + Math.floor(p.x / CELL);
  const cover = look.cover[idx];
  return { fa: cover, light: cover ? look.lum[idx] / cover : 0, redLight: cover ? look.red[idx] / cover : 0 };
}

function redOf(c) {
  return 'redLight' in c ? c.redLight : c.red ? c.light : 0;
}

function colourOf(d, opts, x, y) {
  if (d.sheet) return sheetColour(d.sheet, opts, x, y);
  if (d.kind === 'image') throw new Error(`image source with no draws: ${d.src}`);
  if (d.fill && typeof d.fill === 'object') return gradColour(d.fill, x, y);
  const c = parse(d.fill);
  if (!c) return { fa: 1, light: opts.gradientLight || GRADIENT_LIGHT, red: false };
  return { fa: c.fa, light: c.light, red: c.red };
}

function segDist(px, py, s) {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - s.a.x) * dx + (py - s.a.y) * dy) / len2)) : 0;
  return Math.hypot(px - (s.a.x + t * dx), py - (s.a.y + t * dy));
}

function reach(s) {
  const m = s.w / 2 + 1;
  return {
    s,
    left: Math.min(s.a.x, s.b.x) - m,
    right: Math.max(s.a.x, s.b.x) + m,
    top: Math.min(s.a.y, s.b.y) - m,
    bottom: Math.max(s.a.y, s.b.y) + m
  };
}

function coverage(d, reaches, x, y) {
  if (reaches) {
    const near = reaches.filter(r => r.left < x + CELL && r.right > x && r.top < y + CELL && r.bottom > y);
    let hits = 0;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const px = x + (i + 0.5) * CELL / 4;
        const py = y + (j + 0.5) * CELL / 4;
        if (near.some(r => segDist(px, py, r.s) <= r.s.w / 2)) hits++;
      }
    }
    return hits / 16;
  }
  const w = Math.min(d.box.right, x + CELL) - Math.max(d.box.left, x);
  const h = Math.min(d.box.bottom, y + CELL) - Math.max(d.box.top, y);
  return w > 0 && h > 0 ? w * h / (CELL * CELL) : 0;
}

function lights(draws, geo, opts, start) {
  const n = geo.cols * geo.rows;
  const lum = new Float64Array(n).fill(start.lum);
  const cover = new Float64Array(n).fill(start.cover);
  const red = new Float64Array(n);
  const by = new Map();
  draws.forEach(d => {
    if (!d.visible || !(d.alpha > 0)) return;
    const name = opts.name(d);
    const b = d.box;
    const c0 = Math.max(0, Math.floor(b.left / CELL));
    const c1 = Math.min(geo.cols - 1, Math.floor((b.right - 1) / CELL));
    const r0 = Math.max(0, Math.floor(b.top / CELL));
    const r1 = Math.min(geo.rows - 1, Math.floor((b.bottom - 1) / CELL));
    const reaches = d.segs && d.segs.map(reach);
    const over = !d.composite || d.composite === 'source-over';
    for (let r = r0; r <= r1; r++) {
      for (let k = c0; k <= c1; k++) {
        const cov = coverage(d, reaches, k * CELL, r * CELL);
        if (cov <= 0) continue;
        const c = colourOf(d, opts, (k + 0.5) * CELL, (r + 0.5) * CELL);
        const a = d.alpha * c.fa * cov;
        const idx = r * geo.cols + k;
        const before = lum[idx];
        if (over) {
          lum[idx] = before * (1 - a) + c.light * a;
          red[idx] = red[idx] * (1 - a) + redOf(c) * a;
          cover[idx] = cover[idx] * (1 - a) + a;
        } else {
          const [next, nextCover] = layer(d.composite, before, cover[idx], c.light, a);
          const [nextRed] = layer(d.composite, red[idx], cover[idx], redOf(c), a);
          lum[idx] = next;
          red[idx] = nextRed;
          cover[idx] = nextCover;
        }
        by.set(name, (by.get(name) || 0) + Math.abs(lum[idx] - before));
      }
    }
  });
  return { lum, red, cover, by };
}

function step(st, v) {
  if (st.dir === 0) {
    st.lo = Math.min(st.lo, v);
    st.hi = Math.max(st.hi, v);
    if (v - st.lo >= STEP) { st.dir = 1; st.pivot = st.lo; st.ext = v; }
    else if (st.hi - v >= STEP) { st.dir = -1; st.pivot = st.hi; st.ext = v; }
    return false;
  }
  const up = st.dir === 1;
  if (up ? v >= st.ext : v <= st.ext) { st.ext = v; return false; }
  if (Math.abs(v - st.ext) < STEP) return false;
  const dark = Math.min(st.pivot, st.ext);
  st.pivot = st.ext;
  st.ext = v;
  st.dir = -st.dir;
  return dark < DARK;
}

function flashes(series, times, excluded) {
  const n = series[0].length;
  const out = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    if (excluded[i]) continue;
    const v0 = series[0][i];
    const st = { lo: v0, hi: v0, pivot: v0, ext: v0, dir: 0 };
    for (let f = 1; f < series.length; f++) {
      if (step(st, series[f][i])) out[i].push(times[f]);
    }
  }
  return out;
}

function fieldPct(over, geo) {
  if (!over.some(v => v)) return 0;
  const fc = Math.min(FIELD.cols, geo.cols);
  const fr = Math.min(FIELD.rows, geo.rows);
  const w = geo.cols + 1;
  const sum = new Float64Array((geo.rows + 1) * w);
  for (let y = 0; y < geo.rows; y++) {
    for (let x = 0; x < geo.cols; x++) {
      sum[(y + 1) * w + x + 1] = over[y * geo.cols + x] + sum[y * w + x + 1] + sum[(y + 1) * w + x] - sum[y * w + x];
    }
  }
  let best = 0;
  for (let r = 0; r + fr <= geo.rows; r++) {
    for (let c = 0; c + fc <= geo.cols; c++) {
      const k = sum[(r + fr) * w + c + fc] - sum[r * w + c + fc] - sum[(r + fr) * w + c] + sum[r * w + c];
      best = Math.max(best, 100 * k / (fc * fr));
    }
  }
  return best;
}

function report(series, times, excluded, geo) {
  const n = geo.cols * geo.rows;
  const fl = flashes(series, times, excluded);
  const busy = [];
  for (let i = 0; i < n; i++) if (!excluded[i] && fl[i].length > 3) busy.push(i);
  const pct = [];
  const field = [];
  const white = [];
  series.forEach((v, f) => {
    const over = new Uint8Array(n);
    const t = times[f];
    for (const i of busy) {
      let k = 0;
      for (const x of fl[i]) if (x <= t && x > t - WINDOW) k++;
      over[i] = k > 3 ? 1 : 0;
    }
    pct.push(100 * over.reduce((a, b) => a + b, 0) / n);
    field.push(fieldPct(over, geo));
    let w = 0;
    if (f > 0) {
      for (let i = 0; i < n; i++) {
        if (!excluded[i] && v[i] - series[f - 1][i] >= WHITE.rise && v[i] >= WHITE.light) w++;
      }
    }
    white.push(100 * w / n);
  });
  return { pct, field, white };
}

function look(t, draws, opts) {
  const geo = { cols: Math.ceil(opts.W / CELL), rows: Math.ceil(opts.H / CELL) };
  const l = lights(draws, geo, opts, PAGE);
  return Object.assign({ t }, l, { lum: l.lum.map((p, i) => p + BG * (1 - l.cover[i])) });
}

function measure(frames, opts) {
  return judge(frames.map(f => look(f.t, f.draws, opts)), opts);
}

function judge(looks, opts) {
  const geo = { cols: Math.ceil(opts.W / CELL), rows: Math.ceil(opts.H / CELL) };
  const n = geo.cols * geo.rows;
  const excluded = new Uint8Array(n);
  for (let r = 0; r < geo.rows; r++) {
    for (let k = 0; k < geo.cols; k++) {
      const x = (k + 0.5) * CELL;
      const y = (r + 0.5) * CELL;
      if (opts.exclude.some(b => x >= b.left && x < b.right && y >= b.top && y < b.bottom)) excluded[r * geo.cols + k] = 1;
    }
  }
  const times = looks.map(l => l.t);
  const light = report(looks.map(l => l.lum), times, excluded, geo);
  const red = report(looks.map(l => l.red), times, excluded, geo);
  const maxOf = a => Math.max(...a);
  const seconds = [];
  for (let s = 0; s * 1000 <= times[times.length - 1]; s++) {
    const idx = times.map((t, f) => f).filter(f => Math.floor(times[f] / 1000) === s);
    if (!idx.length) continue;
    const by = new Map();
    idx.forEach(f => looks[f].by.forEach((v, k) => by.set(k, (by.get(k) || 0) + v)));
    const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    const pick = o => maxOf(idx.map(f => o[f]));
    seconds.push({
      s, top,
      pct: pick(light.pct), field: pick(light.field), white: pick(light.white),
      redPct: pick(red.pct), redField: pick(red.field), redWhite: pick(red.white)
    });
  }
  const fail = [light, red].some(r => maxOf(r.pct) > LIMIT || maxOf(r.field) > FIELD.limit || maxOf(r.white) > WHITE.limit);
  return { fail, seconds, light, red };
}

module.exports = { measure, look, judge, parse, LIMIT, FIELD, WHITE, CELL };

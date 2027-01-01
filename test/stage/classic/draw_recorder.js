const { picture } = require('../picture');
const { parse } = require('../flash');

const sheetOf = (img, rect, dest, m) => {
  const held = picture(img.held || [], img.draws.splice(0), { W: img.width, H: img.height });
  if (held !== img.held) img.version = (img.version || 0) + 1;
  img.held = held;
  return {
    held, version: img.version, rect, dest, m, w: img.width, h: img.height,
    toJSON: () => ({ version: img.version, rect, dest, m, w: img.width, h: img.height })
  };
};

const any = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any),
  set: () => true,
  apply: () => any
});

const pixels = font => Number(/([\d.]+)px/.exec(String(font))[1]);

const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const union = boxes => boxes.reduce((u, b) => ({
  left: Math.min(u.left, b.left), top: Math.min(u.top, b.top),
  right: Math.max(u.right, b.right), bottom: Math.max(u.bottom, b.bottom)
}));
const rectBox = (x, y, w, h) => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h });

let current = '';

function grad(type, c) {
  return { type, c, stops: [], addColorStop(o, col) { this.stops.push({ o, col }); } };
}

function label(obj, name, text) {
  const f = obj[name];
  obj[name] = (...a) => {
    const prev = current;
    current = text;
    try {
      return f(...a);
    } finally {
      current = prev;
    }
  };
}

function labelled(obj, names) {
  Object.keys(names).filter(k => k in obj).forEach(k => label(obj, k, names[k]));
}

const SOURCE = /^(alley|pins|scene|neon)\d?\.js$/;
const MODES = ['source-over', 'source-in', 'destination-out', 'lighter', 'screen'];

function calls() {
  const prepare = Error.prepareStackTrace;
  const limit = Error.stackTraceLimit;
  Error.prepareStackTrace = (_, frames) => frames;
  Error.stackTraceLimit = 6;
  const frames = new Error().stack;
  Error.stackTraceLimit = limit;
  Error.prepareStackTrace = prepare;
  return frames;
}

function site(frames) {
  for (const c of frames) {
    const name = (c.getFunctionName() || '').split('.').pop();
    const file = (c.getFileName() || '').split('/').pop();
    if (/^\w+$/.test(name) && SOURCE.test(file)) return name;
  }
  return '';
}

function recorder(draws, stacks = true) {
  const st = { fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', font: '10px sans', textAlign: 'start', textBaseline: 'alphabetic', canvas: { width: 0 } };
  let m = [1, 0, 0, 1, 0, 0];
  let clips = [];
  let path = [];
  let segs = [];
  let last = null;
  const stack = [];
  const lineBox = (pts, w) => {
    const xs = pts.map(p => p.x);
    const ys = pts.map(p => p.y);
    return boxOf(Math.min(...xs) - w / 2, Math.min(...ys) - w / 2, Math.max(...xs) - Math.min(...xs) + w, Math.max(...ys) - Math.min(...ys) + w);
  };
  const at = (x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
  const boxOf = (x, y, w, h) => {
    const p = [at(x, y), at(x + w, y), at(x, y + h), at(x + w, y + h)];
    return {
      left: Math.min(...p.map(q => q.x)), right: Math.max(...p.map(q => q.x)),
      top: Math.min(...p.map(q => q.y)), bottom: Math.max(...p.map(q => q.y))
    };
  };
  const resolve = g => {
    if (!g || typeof g !== 'object') return g;
    const c = g.c;
    return g.type === 'linear'
      ? { type: g.type, stops: g.stops, p: [at(c[0], c[1]), at(c[2], c[3])] }
      : { type: g.type, stops: g.stops, p: [at(c[0], c[1]), at(c[3], c[4])], r: [c[2], c[5]] };
  };
  const record = (box, kind, extra = {}) => {
    if (!draws || draws.off) return;
    const visible = clips.every(c => hit(box, c.box));
    const frames = stacks ? calls() : null;
    draws.push({ label: current, get where() { return frames ? site(frames) : ''; }, kind, fill: resolve(st.fillStyle), alpha: st.globalAlpha, composite: st.globalCompositeOperation, box, visible, holes: clips.flatMap(c => c.holes), ...extra });
  };
  const fa = own => parse(own)?.fa ?? 1;
  const clear = c => !c || /transparent/.test(String(c)) || parse(c)?.fa === 0;
  const area = b => (b.right - b.left) * (b.bottom - b.top);
  const spanBox = (s, w) => ({
    left: Math.min(s.a.x, s.b.x) - w / 2, right: Math.max(s.a.x, s.b.x) + w / 2,
    top: Math.min(s.a.y, s.b.y) - w / 2, bottom: Math.max(s.a.y, s.b.y) + w / 2
  });
  const shadowOn = () => (st.shadowBlur || st.shadowOffsetX || st.shadowOffsetY) && !clear(st.shadowColor);
  const glow = (box, own) => {
    if (!shadowOn()) return;
    const blur = st.shadowBlur || 0;
    const ox = st.shadowOffsetX || 0;
    const oy = st.shadowOffsetY || 0;
    const g = { left: box.left + ox - blur, right: box.right + ox + blur, top: box.top + oy - blur, bottom: box.bottom + oy + blur };
    record(g, "rect", { fill: st.shadowColor, alpha: st.globalAlpha * fa(own) * area(box) / area(g) });
  };
  const glowLine = (line, own) => {
    if (!shadowOn()) return;
    const ox = st.shadowOffsetX || 0;
    const oy = st.shadowOffsetY || 0;
    const lw = line[0].w;
    const w = lw + 2 * (st.shadowBlur || 0);
    const moved = line.map(s => ({ a: { x: s.a.x + ox, y: s.a.y + oy }, b: { x: s.b.x + ox, y: s.b.y + oy }, w }));
    record(union(moved.map(s => spanBox(s, w))), "path", { segs: moved, fill: st.shadowColor, alpha: st.globalAlpha * fa(own) * lw / w });
  };
  const ctx = new Proxy(st, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 0.6 * pixels(t.font) * String(text).length });
      if (k === 'createLinearGradient') return (x0, y0, x1, y1) => grad('linear', [x0, y0, x1, y1]);
      if (k === 'createRadialGradient') return (x0, y0, r0, x1, y1, r1) => grad('radial', [x0, y0, r0, x1, y1, r1]);
      if (k === 'save') return () => { stack.push({ m: m.slice(), clips, alpha: st.globalAlpha, comp: st.globalCompositeOperation, fill: st.fillStyle, shadow: st.shadowOffsetX }); };
      if (k === 'restore') return () => {
        const s = stack.pop();
        if (!s) return;
        m = s.m; clips = s.clips; st.globalAlpha = s.alpha; st.globalCompositeOperation = s.comp; st.fillStyle = s.fill; st.shadowOffsetX = s.shadow;
      };
      if (k === 'setTransform') return (a, b, c, d, e, f) => { m = [a, b, c, d, e, f]; };
      if (k === 'translate') return (x, y) => { m = [m[0], m[1], m[2], m[3], at(x, y).x, at(x, y).y]; };
      if (k === 'scale') return (x, y) => { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; };
      if (k === 'rotate') return a => {
        const c = Math.cos(a);
        const s = Math.sin(a);
        m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]];
      };
      if (k === 'beginPath') return () => { path = []; segs = []; last = null; };
      if (k === 'moveTo') return (x, y) => { last = { x, y }; };
      if (k === 'lineTo') return (x, y) => {
        if (last) {
          path.push(lineBox([last, { x, y }], t.lineWidth || 1));
          segs.push({ a: at(last.x, last.y), b: at(x, y), w: (t.lineWidth || 1) * Math.hypot(m[0], m[1]) });
        }
        last = { x, y };
      };
      if (k === 'quadraticCurveTo') return (cx, cy, x, y) => {
        if (last) path.push(lineBox([last, { x: cx, y: cy }, { x, y }], t.lineWidth || 1));
        last = { x, y };
      };
      if (k === 'bezierCurveTo') return (c1x, c1y, c2x, c2y, x, y) => {
        if (last) path.push(lineBox([last, { x: c1x, y: c1y }, { x: c2x, y: c2y }, { x, y }], t.lineWidth || 1));
        last = { x, y };
      };
      if (k === 'rect') return (x, y, w, h) => { path.push(boxOf(x, y, w, h)); };
      if (k === 'arc') return (x, y, r) => { path.push(boxOf(x - r, y - r, 2 * r, 2 * r)); };
      if (k === 'ellipse') return (x, y, rx, ry) => { path.push(boxOf(x - rx, y - ry, 2 * rx, 2 * ry)); };
      if (k === 'clip') return rule => {
        if (rule === 'evenodd' && path.length > 1) clips = clips.concat({ box: path[0], holes: path.slice(1) });
        else if (path.length) clips = clips.concat({ box: union(path), holes: [] });
      };
      if (k === 'fill') return () => { if (path.length) { const b = union(path); glow(b, st.fillStyle); record(b, "path"); } };
      if (k === 'stroke') return () => { if (path.length) { const b = union(path); if (segs.length) glowLine(segs, st.strokeStyle); else glow(b, st.strokeStyle); record(b, "path", { ...(segs.length ? { segs } : {}), fill: resolve(st.strokeStyle) }); } };
      if (k === 'createPattern' || k === 'putImageData') return () => { throw new Error(`unknown draw call ${k}`); };
      if (k === 'fillRect') return (x, y, w, h) => {
        const shift = t.shadowBlur ? t.shadowOffsetX || 0 : 0;
        const b = boxOf(x + shift, y, w, h);
        if (!shift) glow(b, t.fillStyle);
        record(b, "rect");
      };
      if (k === 'clearRect') return (x, y, w, h) => record(boxOf(x, y, w, h), "clear", { visible: false });
      if (k === 'drawImage') return (...a) => {
        if (!a[0]) throw new Error('unknown drawImage source');
        const [img, sx, sy, sw, sh, dx, dy, dw, dh] = a.length >= 9 ? a : [a[0], 0, 0, a[0].width, a[0].height, a[1], a[2], a[3] ?? a[0].width, a[4] ?? a[0].height];
        const sheet = Array.isArray(img.draws) ? sheetOf(img, [sx, sy, sw, sh], [dx, dy, dw, dh], m.slice()) : null;
        const b = boxOf(dx, dy, dw, dh);
        glow(b);
        record(b, "image", { src: [img.width, img.height], sheet });
      };
      if (k === 'fillText' || k === 'strokeText') return (text, x, y) => {
        const w = 0.6 * pixels(t.font) * String(text).length;
        const px = pixels(t.font);
        const left = t.textAlign === 'center' ? x - w / 2 : x;
        const top = t.textBaseline === 'middle' ? y - px / 2 : y - 0.8 * px;
        const b = boxOf(left, top, w, px);
        glow(b, k === 'strokeText' ? t.strokeStyle : t.fillStyle);
        record(b, "text", { fill: resolve(k === 'strokeText' ? t.strokeStyle : t.fillStyle) });
      };
      return () => any;
    },
    set: (t, k, v) => {
      if (k === 'globalCompositeOperation' && !MODES.includes(v)) throw new Error(`unknown draw mode ${v}`);
      if (k === 'filter' && v !== 'none' && v !== '' && !/^blur\(.*\)$/.test(v)) throw new Error(`unknown draw filter ${v}`);
      t[k] = v;
      return true;
    }
  });
  return ctx;
}

const SEED = Number(process.env.SEED || 1);
function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seed(s) {
  s.Math = Object.create(Math, { random: { value: mulberry32(SEED) } });
}
module.exports = { pixels, hit, inside, union, rectBox, label, labelled, recorder, seed, SEED };

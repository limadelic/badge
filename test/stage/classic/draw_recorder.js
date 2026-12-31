const any = () => new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()),
  set: () => true,
  apply: () => any()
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

function site() {
  for (const line of new Error().stack.split('\n')) {
    const m = /at (?:\S+\.)?(\w+) \((\w+\.js)/.exec(line);
    if (m && SOURCE.test(m[2])) return m[1];
  }
  return '';
}

function recorder(draws) {
  const st = { fillStyle: '#000', globalAlpha: 1, font: '10px sans', textAlign: 'start', textBaseline: 'alphabetic', canvas: { width: 0 } };
  let m = [1, 0, 0, 1, 0, 0];
  let clips = [];
  let path = [];
  const stack = [];
  const at = (x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
  const boxOf = (x, y, w, h) => {
    const p = [at(x, y), at(x + w, y), at(x, y + h), at(x + w, y + h)];
    return {
      left: Math.min(...p.map(q => q.x)), right: Math.max(...p.map(q => q.x)),
      top: Math.min(...p.map(q => q.y)), bottom: Math.max(...p.map(q => q.y))
    };
  };
  const record = box => {
    if (!draws || draws.off) return;
    const visible = clips.every(c => hit(box, c.box));
    draws.push({ label: current, where: site(), fill: st.fillStyle, alpha: st.globalAlpha, box, visible, holes: clips.flatMap(c => c.holes) });
  };
  const ctx = new Proxy(st, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return text => ({ width: 0.6 * pixels(t.font) * String(text).length });
      if (k === 'save') return () => { stack.push({ m: m.slice(), clips, alpha: st.globalAlpha, fill: st.fillStyle, shadow: st.shadowOffsetX }); };
      if (k === 'restore') return () => {
        const s = stack.pop();
        if (!s) return;
        m = s.m; clips = s.clips; st.globalAlpha = s.alpha; st.fillStyle = s.fill; st.shadowOffsetX = s.shadow;
      };
      if (k === 'setTransform') return (a, b, c, d, e, f) => { m = [a, b, c, d, e, f]; };
      if (k === 'translate') return (x, y) => { m = [m[0], m[1], m[2], m[3], at(x, y).x, at(x, y).y]; };
      if (k === 'scale') return (x, y) => { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; };
      if (k === 'rotate') return a => {
        const c = Math.cos(a);
        const s = Math.sin(a);
        m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]];
      };
      if (k === 'beginPath') return () => { path = []; };
      if (k === 'rect') return (x, y, w, h) => { path.push(boxOf(x, y, w, h)); };
      if (k === 'arc') return (x, y, r) => { path.push(boxOf(x - r, y - r, 2 * r, 2 * r)); };
      if (k === 'ellipse') return (x, y, rx, ry) => { path.push(boxOf(x - rx, y - ry, 2 * rx, 2 * ry)); };
      if (k === 'clip') return rule => {
        if (rule === 'evenodd' && path.length > 1) clips = clips.concat({ box: path[0], holes: path.slice(1) });
        else if (path.length) clips = clips.concat({ box: union(path), holes: [] });
      };
      if (k === 'fill' || k === 'stroke') return () => { if (path.length) record(union(path)); };
      if (k === 'fillRect') return (x, y, w, h) => record(boxOf(x + (t.shadowBlur ? t.shadowOffsetX || 0 : 0), y, w, h));
      if (k === 'drawImage') return (img, x, y, w = img.width, h = img.height) => record(boxOf(x, y, w, h));
      if (k === 'fillText' || k === 'strokeText') return (text, x, y) => {
        const w = 0.6 * pixels(t.font) * String(text).length;
        const px = pixels(t.font);
        const left = t.textAlign === 'center' ? x - w / 2 : x;
        const top = t.textBaseline === 'middle' ? y - px / 2 : y - 0.8 * px;
        record(boxOf(left, top, w, px));
      };
      return () => any();
    },
    set: (t, k, v) => { t[k] = v; return true; }
  });
  return ctx;
}

module.exports = { pixels, hit, inside, union, rectBox, label, labelled, recorder };

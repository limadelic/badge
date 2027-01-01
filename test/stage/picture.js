const { parse } = require('./flash');

const opaque = c => parse(c)?.fa === 1;
const solid = d => d.alpha === 1 && (d.fill && typeof d.fill === 'object' ? d.fill.stops.every(s => opaque(s.col)) : opaque(d.fill));

function full(d, size) {
  const b = d.box;
  const covers = b.left <= 0 && b.top <= 0 && b.right >= size.W && b.bottom >= size.H;
  if (!covers) return false;
  if (d.kind === 'clear') return true;
  return d.kind === 'rect' && d.visible && d.composite === 'source-over' && solid(d);
}

function picture(held, fresh, size) {
  if (!fresh.length) return held;
  const at = fresh.map(d => full(d, size)).lastIndexOf(true);
  return at < 0 ? held.concat(fresh) : fresh.slice(at);
}

module.exports = { picture };

const alphaOf = c => {
  const m = /,\s*([\d.]+)\s*\)$/.exec(String(c));
  return m ? +m[1] : 1;
};
const solid = d => d.alpha === 1 && (d.fill && typeof d.fill === 'object' ? d.fill.stops.every(s => alphaOf(s.col) === 1) : !/rgba\(.*,\s*0?\.\d+\s*\)/.test(String(d.fill)));

function full(d, size) {
  const b = d.box;
  const covers = b.left <= 0 && b.top <= 0 && b.right >= size.W && b.bottom >= size.H;
  if (!covers) return false;
  if (d.kind === 'clear') return true;
  return d.kind === 'rect' && d.visible && solid(d);
}

function picture(held, fresh, size) {
  if (!fresh.length) return held;
  const at = fresh.map(d => full(d, size)).lastIndexOf(true);
  return at < 0 ? held.concat(fresh) : fresh.slice(at);
}

module.exports = { picture };

const { picture } = require('./picture');
const { look } = require('./flash');

function hold(steps, size) {
  let held = [];
  return steps.map(s => {
    held = picture(held, s.draws, size);
    return { t: s.t, draws: held };
  });
}

function track(tracks, cv, t, exclude) {
  if (!tracks.has(cv)) {
    tracks.set(cv, { looks: [], held: [], changed: [], prev: '', opts: { W: cv.width, H: cv.height, exclude, name: d => d.label || 'other' } });
  }
  const k = tracks.get(cv);
  k.held = picture(k.held, [...cv.draws], { W: cv.width, H: cv.height });
  k.looks.push(look(t, k.held, k.opts));
  return k;
}

module.exports = { hold, track };

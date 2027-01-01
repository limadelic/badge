const { picture } = require('./picture');

function hold(steps, size) {
  let held = [];
  return steps.map(s => {
    held = picture(held, s.draws, size);
    return { t: s.t, draws: held };
  });
}

module.exports = { hold };

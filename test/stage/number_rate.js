const rate = events => {
  const changes = events.filter((e, i) => i > 0 && e.v !== events[i - 1].v).map(e => e.t);
  return changes.reduce((best, start) => {
    const inWindow = changes.filter(t => t >= start && t < start + 1000).length;
    return Math.max(best, inWindow);
  }, 0);
};

module.exports = rate;

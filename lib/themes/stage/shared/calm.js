(() => {
  const MOVES = ['off', 'calm'];
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.Calm = { move: reduced() ? 'off' : 'calm' };
  document.documentElement.dataset.motion = window.Calm.move;

  window.setCalm = change => {
    if (!reduced() && MOVES.includes(change.move)) window.Calm.move = change.move;
    document.documentElement.dataset.motion = window.Calm.move;
    window.dispatchEvent(new Event('calm'));
  };
})();

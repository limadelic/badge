(() => {
  const KEY = 'cukes.calm';
  const MOVES = ['off', 'calm'];
  const inRange = n => typeof n === 'number' && n >= 0.7 && n <= 2.5;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stored = { size: 1, move: 'calm' };

  try {
    const value = JSON.parse(localStorage.getItem(KEY)) || {};
    if (inRange(value.size)) stored.size = value.size;
    if (MOVES.includes(value.move)) stored.move = value.move;
  } catch {}

  window.Calm = { size: stored.size, move: reduced() ? 'off' : stored.move, moves: MOVES };
  document.documentElement.dataset.motion = window.Calm.move;

  window.setCalm = change => {
    if (inRange(change.size)) stored.size = change.size;
    if (!reduced() && MOVES.includes(change.move)) stored.move = change.move;
    window.Calm.size = stored.size;
    window.Calm.move = reduced() ? 'off' : stored.move;
    document.documentElement.dataset.motion = window.Calm.move;
    try { localStorage.setItem(KEY, JSON.stringify(stored)); } catch {}
    window.dispatchEvent(new Event('calm'));
  };
})();

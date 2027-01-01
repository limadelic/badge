(() => {
  const bar = document.querySelector('.bar');
  if (!bar) return;
  const calm = bar.querySelector('.calm');
  const range = calm.querySelector('input[type=range]');
  const group = calm.querySelector('[role=group]');
  const moves = window.Calm.moves.map(move => {
    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.dataset.move = move;
    button.textContent = move;
    group.append(button);
    return button;
  });
  const wide = window.matchMedia('(min-width: 1200px)');
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const paint = () => {
    range.value = String(window.Calm.size);
    for (const button of moves) {
      button.setAttribute('aria-pressed', String(button.dataset.move === window.Calm.move));
      button.disabled = still();
    }
  };

  const set = change => {
    window.setCalm(change);
    paint();
  };

  range.addEventListener('input', () => set({ size: Number(range.value) }));
  for (const button of moves) button.addEventListener('click', () => set({ move: button.dataset.move }));
  calm.open = wide.matches;
  wide.addEventListener('change', e => { calm.open = e.matches; });
  paint();
})();

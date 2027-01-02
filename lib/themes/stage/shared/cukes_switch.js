(() => {
  const bar = document.querySelector('.bar');
  const root = document.getElementById('report');
  const search = document.querySelector('input[type=search]');
  const lead = bar.querySelector('.lead');
  const kept = [...bar.children];
  const buttons = [...bar.querySelectorAll('nav.switch button')];
  let current = null;
  const show = (name) => {
    const before = current;
    if (before) window.THEMES[before].unmount();
    current = null;
    try {
      enter(name);
    } catch (e) {
      console.error(e);
      window.THEMES[name].unmount();
      if (before) enter(before);
    }
  };
  const enter = (name) => {
    for (const node of [...bar.children]) if (!kept.includes(node)) node.remove();
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.theme === name));
    window.THEMES[name].mount(root, window.REPORT, { bar, lead, search, kind: 'cukes' });
    current = name;
    try { localStorage.setItem('cukes.theme', name); } catch {}
  };
  let saved = null;
  try { saved = localStorage.getItem('cukes.theme'); } catch {}
  for (const button of buttons) button.addEventListener('click', () => show(button.dataset.theme));
  show(buttons.some(button => button.dataset.theme === saved) ? saved : root.dataset.first);
})();

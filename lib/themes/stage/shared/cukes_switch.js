(() => {
  const bar = document.querySelector('.bar');
  const root = document.getElementById('report');
  const search = document.querySelector('input[type=search]');
  const kept = [...bar.children];
  const buttons = [...bar.querySelectorAll('nav.switch button')];
  let current = null;
  const show = (name) => {
    if (current) window.THEMES[current].unmount();
    for (const node of [...bar.children]) if (!kept.includes(node)) node.remove();
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.theme === name));
    window.THEMES[name].mount(root, window.REPORT, { bar, search, kind: 'cukes' });
    current = name;
  };
  for (const button of buttons) button.addEventListener('click', () => show(button.dataset.theme));
  show(root.dataset.first);
})();

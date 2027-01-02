(() => {
  const bar = document.querySelector('.bar');
  const root = document.getElementById('report');
  const search = document.querySelector('input[type=search]');
  const lead = bar.querySelector('.lead');
  const kept = [...bar.children];
  const buttons = [...bar.querySelectorAll('nav.switch button')];
  const bars = [...document.querySelectorAll('style[data-part="bar"]')];
  let current = null, wanted = null, pending = false, page = null;
  const press = (name) => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.theme === name));
  };
  const paint = (name) => {
    for (const style of bars) style.media = style.dataset.theme.split(' ').includes(name) ? 'all' : 'not all';
  };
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
    press(name);
    paint(name);
    page = { bar, lead, search, kind: 'cukes' };
    window.THEMES[name].mount(root, window.REPORT, page);
    current = name;
    try { localStorage.setItem('cukes.theme', name); } catch {}
  };
  const build = () => {
    pending = false;
    if (wanted !== current) show(wanted);
  };
  const choose = (name) => {
    wanted = name;
    press(name);
    paint(name);
    if (name === current) {
      page.signs?.();
      return;
    }
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => setTimeout(build, 0));
  };
  let saved = null;
  try { saved = localStorage.getItem('cukes.theme'); } catch {}
  for (const button of buttons) button.addEventListener('click', () => choose(button.dataset.theme));
  show(buttons.some(button => button.dataset.theme === saved) ? saved : root.dataset.first);
})();

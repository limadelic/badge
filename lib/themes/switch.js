(() => {
  const names = ['matrix', 'classic', 'pro'];
  const root = document.getElementById('report');
  const links = {};
  const buttons = {};
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Theme');

  for (const name of names) {
    links[name] = document.querySelector(`style[data-theme="${name}"]`);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => set(name, true));
    buttons[name] = button;
    nav.append(button);
  }
  document.body.append(nav);

  const view = { open: new Set(), query: '', seen: new Set() };
  let current = null;

  const unmount = () => {
    if (current) {
      try { window.THEMES[current].unmount(); } catch (error) { console.error(error); }
    }
    current = null;
  };

  const set = (name, save) => {
    const y = window.scrollY;
    unmount();
    root.replaceChildren();
    for (const other of names) {
      links[other].media = other === name ? 'all' : 'not all';
    }
    document.documentElement.dataset.theme = name;
    for (const other of names) {
      buttons[other].setAttribute('aria-pressed', String(other === name));
    }
    try {
      window.THEMES[name].mount(root, window.REPORT, view);
      current = name;
    } catch (error) {
      console.error(error);
    }
    window.scrollTo(0, y);
    if (save) {
      try { localStorage.setItem('theme', name); } catch {}
    }
  };

  window.addEventListener('storage', (event) => {
    if (event.key === 'theme' && names.includes(event.newValue) && event.newValue !== document.documentElement.dataset.theme) {
      set(event.newValue, false);
    }
  });

  window.other = (kind) => {
    const next = new URLSearchParams({ theme: document.documentElement.dataset.theme });
    const state = new URLSearchParams(location.search).get('state');
    if (state !== null) next.set('state', state);
    return `../${kind}/index.html?${next}`;
  };

  window.here = () => {
    const next = new URLSearchParams(location.search);
    next.set('theme', document.documentElement.dataset.theme);
    return `${location.pathname}?${next}`;
  };

  const otherKind = window.REPORT.kind === 'specs' ? 'cukes' : 'specs';
  window.otherReady = fetch(`../${otherKind}/index.html`, { method: 'HEAD' }).then((res) => res.ok, () => false);

  window.linkOther = (link, kind) => {
    link.href = window.other(kind);
    link.style.visibility = 'hidden';
    window.otherReady.then((here) => {
      link.style.visibility = here ? '' : 'hidden';
    });
  };

  set(document.documentElement.dataset.theme, false);
})();

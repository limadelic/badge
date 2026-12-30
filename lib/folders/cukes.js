(() => {
  const STEP = 20;
  const data = window.FOLDERS || {};
  const dirsOf = uri => data[uri].dirs;

  const open = new Map();
  const searching = () => (document.querySelector('input[name="query"]')?.value ?? '').trim() !== '';
  const isOpen = path => searching() || open.get(path);
  const items = () => [...document.querySelectorAll('[slot="trigger"]')]
    .map(b => ({ uri: b.textContent.trim(), el: b.closest('h3').parentElement }))
    .filter(({ uri }) => Object.hasOwn(data, uri));
  const prefixes = dirs => dirs.map((_, i) => dirs.slice(0, i + 1).join('/'));

  const folders = list => {
    const info = new Map();
    list.forEach(({ uri }) => prefixes(dirsOf(uri)).forEach(path => {
      const f = info.get(path) ?? { path, n: 0, red: false };
      f.n++;
      f.red ||= data[uri].red;
      info.set(path, f);
    }));
    return info;
  };

  const row = (f, expanded) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `fo-row fo-${f.red ? 'red' : 'green'}`;
    b.dataset.path = f.path;
    b.setAttribute('aria-expanded', String(expanded));
    b.style.paddingLeft = `${f.path.split('/').length * STEP}px`;
    b.textContent = `${f.path.split('/').pop()}: ${f.red ? 'failed' : 'passed'}, ${f.n} ${f.n === 1 ? 'feature' : 'features'}`;
    return b;
  };

  const indent = (el, n) => {
    el.style.marginLeft = n ? `${n * STEP}px` : '';
    el.style.maxWidth = n ? `calc(100% - ${n * STEP}px)` : '';
  };

  const obs = new MutationObserver(() => paint());

  const paint = () => {
    obs.disconnect();
    document.querySelectorAll('.fo-row').forEach(r => r.remove());
    const list = items();
    const info = folders(list);
    info.forEach((f, path) => { if (!open.has(path)) open.set(path, f.red); });
    const placed = new Set();
    list.forEach(({ uri, el }) => {
      const ps = prefixes(dirsOf(uri));
      indent(el, ps.length);
      ps.forEach((path, i) => {
        if (placed.has(path)) return;
        placed.add(path);
        if (ps.slice(0, i).every(isOpen)) el.before(row(info.get(path), isOpen(path)));
      });
      el.classList.toggle('fo-hide', !ps.every(isOpen));
    });
    obs.observe(document.body, { childList: true, subtree: true });
  };

  document.addEventListener('click', e => {
    const r = e.target.closest?.('.fo-row');
    if (!r) return;
    open.set(r.dataset.path, !open.get(r.dataset.path));
    paint();
  });
  document.addEventListener('input', paint);
  paint();
})();

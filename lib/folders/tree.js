const folderTree = (items, words) => {
  const STEP = 20;
  const data = window.FOLDERS || {};
  const dirsOf = key => data[key].dirs;

  const open = new Map();
  const searching = () => (document.querySelector('input[name="query"]')?.value ?? '').trim() !== '';
  const isOpen = path => searching() || open.get(path);
  const prefixes = dirs => dirs.map((_, i) => dirs.slice(0, i + 1).join('/'));
  const shown = item => item.els.some(el => el.style.display !== 'none');

  const folders = list => {
    const info = new Map();
    list.forEach(item => prefixes(dirsOf(item.key)).forEach(path => {
      const f = info.get(path) ?? { path, n: 0, red: false, shown: false };
      f.n += item.count;
      f.red ||= data[item.key].red;
      f.shown ||= shown(item);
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
    b.textContent = `${f.path.split('/').pop()}: ${f.red ? 'failed' : 'passed'}, ${f.n} ${f.n === 1 ? words[0] : words[1]}`;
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
    list.forEach(item => {
      const ps = prefixes(dirsOf(item.key));
      const top = item.els[0];
      item.els.forEach(el => indent(el, ps.length));
      ps.forEach((path, i) => {
        if (placed.has(path)) return;
        placed.add(path);
        if (info.get(path).shown && ps.slice(0, i).every(isOpen)) top.before(row(info.get(path), isOpen(path)));
      });
      item.els.forEach(el => el.classList.toggle('fo-hide', !ps.every(isOpen)));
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
  document.addEventListener('change', paint);
  paint();
};

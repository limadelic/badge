const folderTree = (items, { make, update, indent }) => {
  const data = window.FOLDERS || {};
  const dirsOf = key => data[key].dirs;

  const open = new Map();
  const rows = new Map();
  const searching = () => (document.querySelector('input[name="query"]')?.value ?? '').trim() !== '';
  const isOpen = path => searching() || open.get(path);
  const prefixes = dirs => dirs.map((_, i) => dirs.slice(0, i + 1).join('/'));
  const shown = item => {
    const dds = item.els.flatMap(el => [...el.querySelectorAll('dd')]);
    return (dds.length ? dds : item.els).some(x => x.style.display !== 'none');
  };

  const folders = list => {
    const info = new Map();
    list.forEach(item => prefixes(dirsOf(item.key)).forEach(path => {
      const f = info.get(path) ?? { path, level: path.split('/').length - 1, n: 0, red: false, worst: null };
      f.red ||= data[item.key].red;
      if (shown(item)) {
        f.n += item.count;
        if (!f.worst || item.rank > f.worst.rank) f.worst = item;
      }
      info.set(path, f);
    }));
    return info;
  };

  const row = f => {
    if (!rows.has(f.path)) {
      const el = make(f);
      el.dataset.path = f.path;
      rows.set(f.path, el);
    }
    const el = rows.get(f.path);
    update(el, f, isOpen(f.path));
    return el;
  };

  const obs = new MutationObserver(() => paint());

  const paint = () => {
    obs.disconnect();
    const list = items();
    const info = folders(list);
    info.forEach((f, path) => { if (!open.has(path)) open.set(path, f.red); });
    const wanted = new Set();
    list.forEach(item => {
      const ps = prefixes(dirsOf(item.key));
      ps.forEach((path, i) => { if (info.get(path).worst && ps.slice(0, i).every(isOpen)) wanted.add(path); });
    });
    rows.forEach((el, path) => { if (!wanted.has(path)) el.remove(); });
    const placed = new Set();
    list.forEach(item => {
      const ps = prefixes(dirsOf(item.key));
      const top = item.els[0];
      item.els.forEach(el => indent(el, ps.length));
      const here = ps.filter(path => wanted.has(path) && !placed.has(path));
      here.forEach(path => placed.add(path));
      let next = top;
      here.reverse().forEach(path => {
        const el = row(info.get(path));
        if (el.nextElementSibling !== next) next.before(el);
        next = el;
      });
      item.els.forEach(el => el.classList.toggle('fo-hide', !ps.every(isOpen)));
    });
    obs.observe(document.body, { childList: true, subtree: true });
  };

  document.addEventListener('click', e => {
    const r = e.target.closest?.('[data-path]');
    if (!r) return;
    open.set(r.dataset.path, !open.get(r.dataset.path));
    paint();
  });
  document.addEventListener('input', paint);
  document.addEventListener('change', paint);
  paint();
};

(() => {
  const msgs = window.CUCUMBER_MESSAGES || [];
  const uriOf = {}, pickleOf = {}, caseOf = {};
  msgs.forEach(m => {
    if (m.pickle) uriOf[m.pickle.id] = m.pickle.uri;
    if (m.testCase) pickleOf[m.testCase.id] = m.testCase.pickleId;
    if (m.testCaseStarted) caseOf[m.testCaseStarted.id] = m.testCaseStarted.testCaseId;
  });
  const retried = new Set(msgs.filter(m => m.testCaseFinished?.willBeRetried).map(m => m.testCaseFinished.testCaseStartedId));
  const unpassedRuns = msgs
    .filter(m => m.testStepFinished && m.testStepFinished.testStepResult.status !== 'PASSED' && !retried.has(m.testStepFinished.testCaseStartedId))
    .map(m => m.testStepFinished.testCaseStartedId);
  const redUris = new Set(unpassedRuns.map(id => uriOf[pickleOf[caseOf[id]]]));

  const dirsOf = uri => uri.split('/').slice(0, -1);
  const shared = (a, b) => {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(0, i);
  };
  const dirLists = msgs.filter(m => m.gherkinDocument?.feature).map(m => dirsOf(m.gherkinDocument.uri));
  const common = dirLists.length ? dirLists.reduce(shared) : [];
  const at = common.indexOf('features');
  const start = at >= 0 ? common.slice(0, at + 1)
    : dirLists.every(d => d.length === common.length) ? common.slice(0, -1) : common;
  const folderDirs = uri => dirsOf(uri).slice(start.length);
  const prefixes = dirs => dirs.map((_, i) => dirs.slice(0, i + 1).join('/'));

  const open = new Map();
  const searching = () => (document.querySelector('input[name="query"]')?.value ?? '').trim() !== '';
  const isOpen = path => searching() || open.get(path);
  const items = () => [...document.querySelectorAll('[slot="trigger"]')]
    .map(b => ({ uri: b.textContent.trim(), el: b.closest('h3').parentElement }))
    .filter(({ uri }) => uri.endsWith('.feature'));

  const folders = list => {
    const info = new Map();
    list.forEach(({ uri }) => prefixes(folderDirs(uri)).forEach(path => {
      const f = info.get(path) ?? { path, n: 0, red: false };
      f.n++;
      f.red ||= redUris.has(uri);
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
    b.style.paddingLeft = `${f.path.split('/').length * 20}px`;
    b.textContent = `${f.path.split('/').pop()}: ${f.red ? 'failed' : 'passed'}, ${f.n} ${f.n === 1 ? 'feature' : 'features'}`;
    return b;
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
      const ps = prefixes(folderDirs(uri));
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

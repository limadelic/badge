(() => {
  const data = window.FOLDERS || {};
  const STATES = ['passed', 'not_implemented', 'failed'];
  const STEP = 15;
  const INDENT = 10;
  const results = document.querySelector('.results');
  const isTop = el => el.querySelector(':scope > dl').style.marginLeft === '0px';
  const compare = (a, b) => {
    const x = data[a.key].dirs;
    const y = data[b.key].dirs;
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if (x[i] === y[i]) continue;
      if (x[i] === undefined) return 1;
      if (y[i] === undefined) return -1;
      return x[i] < y[i] ? -1 : 1;
    }
    return 0;
  };
  const stateOf = el => STATES.find(s => el.querySelector(':scope > dl > dt').classList.contains(s)) ?? 'passed';
  const items = [];
  let group = null;
  [...results.children].filter(el => el.tagName === 'DIV').forEach(el => {
    if (isTop(el)) {
      const state = stateOf(el);
      group = data[el.id] ? { key: el.id, els: [el], count: data[el.id].count, state, rank: STATES.indexOf(state) } : null;
      if (group) items.push(group);
    } else if (group) group.els.push(el);
  });
  const sorted = items.sort(compare);
  const folders = sorted.some(item => data[item.key].dirs.length > 0);
  sorted.filter(item => !data[item.key].dirs.length).forEach(item => item.els[0].classList.toggle('fo-root', folders));
  sorted.forEach(item => item.els.forEach(el => results.append(el)));

  const left = n => `${INDENT + n * STEP}px`;

  const make = f => {
    const row = document.createElement('div');
    row.className = 'example_group';
    row.style.marginLeft = left(f.level);
    const dl = document.createElement('dl');
    const dt = document.createElement('dt');
    dt.tabIndex = 0;
    dt.setAttribute('role', 'button');
    dt.textContent = f.path.split('/').pop();
    dt.append(Object.assign(document.createElement('span'), { className: 'fo-count' }));
    dt.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      dt.click();
    });
    dl.append(dt);
    row.append(dl);
    return row;
  };

  const update = (row, f, expanded) => {
    const dt = row.querySelector('dt');
    dt.className = `fo-folder ${f.worst.state}`;
    dt.setAttribute('aria-expanded', String(expanded));
    dt.querySelector('.fo-count').textContent = String(f.n);
  };

  const indent = (el, n) => { el.style.marginLeft = n ? left(n) : ''; };

  folderTree(() => sorted, { make, update, indent });
})();

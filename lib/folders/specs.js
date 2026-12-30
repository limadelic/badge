(() => {
  const data = window.FOLDERS || {};
  const STEP = 20;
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
  const items = [];
  let group = null;
  [...results.children].filter(el => el.tagName === 'DIV').forEach(el => {
    if (isTop(el)) {
      group = data[el.id] ? { key: el.id, els: [el], count: data[el.id].count } : null;
      if (group) items.push(group);
    } else if (group) group.els.push(el);
  });
  const sorted = items.sort(compare);
  sorted.forEach(item => item.els.forEach(el => results.append(el)));

  const make = f => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `fo-row fo-${f.red ? 'red' : 'green'}`;
    b.style.paddingLeft = `${f.path.split('/').length * STEP}px`;
    return b;
  };

  const update = (b, f, expanded) => {
    b.setAttribute('aria-expanded', String(expanded));
    b.textContent = `${f.path.split('/').pop()}: ${f.red ? 'failed' : 'passed'}, ${f.n} ${f.n === 1 ? 'example' : 'examples'}`;
  };

  const indent = (el, n) => {
    el.style.marginLeft = n ? `${n * STEP}px` : '';
    el.style.maxWidth = n ? `calc(100% - ${n * STEP}px)` : '';
  };

  folderTree(() => sorted, { make, update, indent });
})();

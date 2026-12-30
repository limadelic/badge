(() => {
  const data = window.FOLDERS || {};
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
  folderTree(() => sorted, ['example', 'examples']);
})();

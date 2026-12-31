(() => {
  const data = window.FOLDERS || {};
  const RANK = ['UNKNOWN', 'PASSED', 'SKIPPED', 'PENDING', 'UNDEFINED', 'AMBIGUOUS', 'FAILED'];
  const cut = new WeakMap();
  const ATTRS = ['id', 'aria-controls', 'data-expanded', 'slot'];

  const uriOf = node => {
    const was = cut.get(node);
    const uri = was && node.nodeValue === was.short ? was.uri : node.nodeValue;
    const short = uri.split('/').pop();
    node.nodeValue = short;
    cut.set(node, { uri, short });
    return uri;
  };
  const icon = el => el.querySelector('svg[data-status]');
  const statusOf = el => icon(el)?.getAttribute('data-status') ?? 'UNKNOWN';

  const items = () => [...document.querySelectorAll('[slot="trigger"]')].flatMap(b => {
    const uri = uriOf(b.lastElementChild.firstChild);
    return Object.hasOwn(data, uri)
      ? [{ key: uri, els: [b.closest('h3').parentElement], count: data[uri].count, rank: RANK.indexOf(statusOf(b)) }]
      : [];
  });

  const make = f => {
    const row = f.worst.els[0].cloneNode(true);
    row.querySelector('.react-aria-DisclosurePanel')?.remove();
    [row, ...row.querySelectorAll('*')].forEach(el => ATTRS.forEach(a => el.removeAttribute(a)));
    row.classList.remove('fo-hide');
    row.style.setProperty('--fo-level', f.level);
    const button = row.querySelector('button');
    button.lastElementChild.textContent = f.path.split('/').pop();
    button.append(Object.assign(document.createElement('span'), { className: 'fo-count' }));
    return row;
  };

  const update = (row, f, expanded) => {
    const button = row.querySelector('button');
    button.setAttribute('aria-expanded', String(expanded));
    button.querySelector('.fo-count').textContent = String(f.n);
    const mine = icon(button);
    const worst = icon(f.worst.els[0]);
    if (mine.getAttribute('data-status') !== worst.getAttribute('data-status')) mine.replaceWith(worst.cloneNode(true));
  };

  const indent = (el, n) => el.style.setProperty('--fo-level', n);

  folderTree(items, { make, update, indent });
})();

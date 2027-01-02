window.Kind = ({R, el, where, clock}) => {
  const leaves = nodes => nodes.flatMap(n => n.type === 'folder' ? leaves(n.children) : [n]);
  const tree = leaves(R.tree);
  const ratio = n => n.lines.total ? n.lines.covered / n.lines.total : 1;
  const branchText = n => n.branches ? ` · ${n.branches.percent} of branches` : '';
  const range = (p, [a, b]) => {
    const link = el('a', 'src', a === b ? String(a) : `${a}-${b}`);
    if (R.source) link.href = where('blob', p, a === b ? `#L${a}` : `#L${a}-L${b}`);
    return link;
  };
  return {
    count: (folder, file) => (folder ? folder.node : file.feature).lines.percent,
    shown: false,
    searchEmpty: (files, q) => {
      for (const f of files) if (!f.recs.length) f.article.hidden = !!q && !f.path.toLowerCase().includes(q);
      return files.some(f => !f.recs.length && !f.article.hidden);
    },
    head: file => `${file.feature.lines.percent} of lines${branchText(file.feature)}`,
    body: file => {
      const missed = file.feature.missed;
      if (!missed.length) return [];
      const card = el('div', 'card cuke scenario');
      const ranges = el('div', 'ranges');
      ranges.append(...missed.flatMap((r, i) => i ? [el('span', 'sep', ', '), range(file.path, r)] : [range(file.path, r)]));
      card.append(el('p', 'sidehead', 'Lines not covered'), ranges);
      return [card];
    },
    order: files => [...files].sort((a, b) => ratio(a.feature) - ratio(b.feature) || a.path.localeCompare(b.path)),
    words: () => ({
      band: `${R.lines.percent} of lines covered`,
      also: R.branches ? `${R.branches.percent} of branches covered` : null,
      verdict: R.lines.covered === R.lines.total && (!R.branches || R.branches.covered === R.branches.total) ? 'full' : 'partial',
      result: R.lines.percent,
      count: R.lines.covered
    }),
    none: 'No file has that.',
    unit: 'files',
    figures: () => [
      [R.lines.percent, 'lines', 'pass'],
      R.branches ? [R.branches.percent, 'branches', 'pass'] : [R.lines.total - R.lines.covered, 'missed', 'fail'],
      [R.count, R.count === 1 ? 'file' : 'files', 'pass'],
      [...window.Monitors.when(clock(R.date)), 'wait']
    ],
    rain: () => ({number: String(parseInt(R.lines.percent, 10)), words: tree.map(n => n.name)})
  };
};

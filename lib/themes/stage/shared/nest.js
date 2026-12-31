themePart(["matrix", "classic", "pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const lineText = tokens => tokens.map(([, text]) => text).join('');
  const specsOf = nodes => (nodes || []).flatMap(c => c.children ? specsOf(c.children) : [c]);
  const groupsOf = (file, parent, specs = specsOf(file.children)) => {
    const pos = new Map(specs.map((s, i) => [s, i]));
    const at = x => 'items' in x ? Math.min(...x.items.map(at)) : pos.get(x);
    return Object.keys(file.groups)
      .filter(id => (file.groups[id].parent ?? null) === parent)
      .map(id => {
        const own = specs.filter(c => c.group === id);
        const inner = groupsOf(file, id, specs);
        return {id, group: file.groups[id], specs: own, inner, items: [...own, ...inner].sort((a, b) => at(a) - at(b))};
      });
  };
  const looseSpecs = file => specsOf(file.children).filter(c => !c.group);
  const lineCount = file => Object.values(file.groups).reduce((n, g) => n + 1 + g.setup.length, 0)
    + specsOf(file.children).reduce((n, c) => n + (c.lines || []).length, 0);
  const heightOf = file => 120 + lineCount(file) * 24 + Object.keys(file.groups).length * 32 + specsOf(file.children).length * 16;
  const titleOf = node => node.path ?? node.name;
  const fileOf = n => n.type === 'example' ? {type: 'file', name: n.name, path: n.name, count: 1, seconds: n.seconds, status: n.status, groups: {}, children: [n]} : n;
  const textOf = (file, spec) => [spec.name, file.name, titleOf(file), ...(spec.lines || []).map(lineText)].join(' ').toLowerCase();
  const key = sc => sc.lines ? `${sc.line}${JSON.stringify(sc.lines)}` : null;
  const sameRuns = specs => specs.reduce((runs, sc) => {
    const last = runs[runs.length - 1];
    if (last && sc.status !== 'failed' && last[0].status !== 'failed' && key(sc) && key(sc) === key(last[0])) last.push(sc);
    else runs.push([sc]);
    return runs;
  }, []);
  const chainTo = (groups, sc) => {
    for (const g of groups) {
      if (g.specs.includes(sc)) return [g];
      const inner = chainTo(g.inner, sc);
      if (inner) return [g, ...inner];
    }
    return null;
  };
  const groupRows = (file, sc) => (chainTo(groupsOf(file, null), sc) || []).flatMap(g => [[g.group.line, g.group.open], ...g.group.setup]);
  const compared = sc => sc.expected != null && sc.actual != null;
  const fmt = s => {
    const n = Number(s || 0);
    if (n < 1) return n * 1000 < 10 ? `${(n * 1000).toFixed(1)} ms` : `${Math.round(n * 1000)} ms`;
    return `${n < 10 ? n.toFixed(2) : n.toFixed(1)} s`;
  };
  const metaOf = (R, date) => [
    R.repo && ['repo', R.repo],
    R.seconds != null && ['time', fmt(R.seconds)],
    date && ['date', date]
  ].filter(Boolean);
  window.Nest = {specsOf, groupsOf, looseSpecs, lineCount, heightOf, titleOf, fileOf, textOf, lineText, sameRuns, groupRows, compared, fmt, metaOf};
})();
}, "specs");

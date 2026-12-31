(() => {
  const ROWS = 10;
  const CELL = 16;
  const HEIGHT = 160;
  const GAP = 16;
  const MIN_W = 8;
  const MAX_W = 16;
  const LIMIT = 2500;
  const TAIL = 120;
  const REST = Infinity;
  const KATA = 0xff66;
  const KATA_COUNT = 0xff9d - 0xff66 + 1;
  const BG = '#050805';
  const REST_DIM = '#008F11';
  const MID = '#00B32D';
  const BRIGHT = '#00FF41';
  const PALE = '#D8FFE4';
  const RED = '#FF4D4D';
  const YELLOW = '#E6C34A';
  const CROSS = '×';
  const FONT = '13px ui-monospace,"SF Mono",Menlo,Consolas,monospace';

  let live = null;

  const hash = key => {
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    return h >>> 0;
  };

  const leaves = node => node.children ? node.children.reduce((n, c) => n + leaves(c), 0) : 1;
  const tally = (node, status) => node.children
    ? node.children.reduce((n, c) => n + tally(c, status), 0)
    : Number(node.status === status);

  const fileChains = (nodes, chain = []) => nodes.flatMap(node => {
    const here = [...chain, node];
    if (node.type === 'file') return [here];
    return node.children ? fileChains(node.children, here) : [];
  });

  const lowestChains = (nodes, chain = []) => nodes.flatMap(node => {
    if (!node.children) return [];
    const here = [...chain, node];
    return node.children.some(child => child.children) ? lowestChains(node.children, here) : [here];
  });

  const columns = report => {
    const found = fileChains(report.tree);
    const chains = found.length ? found : lowestChains(report.tree);
    const raw = chains.map(chain => {
      const node = chain[chain.length - 1];
      return {
        path: chain.map(n => n.name).join('/'),
        top: chain[0],
        count: node.count ?? leaves(node),
        failed: node.failed ?? tally(node, 'failed'),
        pending: node.pending ?? tally(node, 'pending')
      };
    });
    const max = Math.max(1, ...raw.map(col => col.count));
    return raw.map(col => {
      const len = Math.max(1, Math.ceil(ROWS * col.count / max));
      const step = 40 + hash(`${col.path}|step`) % 41;
      const tail = col.failed ? TAIL : 0;
      const start = Math.min(hash(`${col.path}|start`) % 1601, LIMIT - (len - 1) * step - tail);
      return {
        ...col,
        len,
        step,
        start,
        fallEnd: start + (len - 1) * step,
        pale: hash(`${col.path}|head`) % 3 === 0
      };
    });
  };

  const glyphOf = (col, row, t) => {
    const switched = hash(`${col.path}|${row}|change`) % 6 === 0
      && row + 3 < col.len
      && t >= col.start + (row + 3) * col.step;
    const key = `${col.path}|${row}|${switched ? 'b' : 'a'}`;
    const d = hash(`${key}|glyph`);
    return hash(key) % 5 === 0
      ? String(d % 10)
      : String.fromCharCode(KATA + d % KATA_COUNT);
  };

  const cellAt = (col, row, t) => {
    const done = t >= col.fallEnd;
    const failed = col.failed > 0;
    const mark = Math.min(col.len, ROWS - 1);
    if (done && failed && row === mark) return { glyph: CROSS, color: RED, glow: '' };
    if (row >= col.len) return null;
    const glyph = glyphOf(col, row, t);
    if (done) {
      if (failed && t < col.fallEnd + TAIL && row >= col.len - 2) return null;
      const color = failed ? RED : col.pending ? YELLOW : row === col.len - 1 ? BRIGHT : REST_DIM;
      return { glyph, color, glow: '' };
    }
    if (t < col.start) return null;
    const head = Math.floor((t - col.start) / col.step);
    if (row > head) return null;
    const age = head - row;
    if (age === 0) return col.pale
      ? { glyph, color: PALE, glow: `0 0 6px ${BRIGHT}` }
      : { glyph, color: BRIGHT, glow: '' };
    return { glyph, color: age <= 3 ? BRIGHT : age <= 6 ? MID : REST_DIM, glow: '' };
  };

  const rowsOf = col => Math.min(ROWS, col.len + (col.failed ? 1 : 0));

  const layout = (report, width) => {
    const cols = columns(report);
    const units = cols.flatMap((col, i) => i && col.top !== cols[i - 1].top ? [-1, i] : [i]);
    const perStrip = Math.max(1, Math.floor(width / MIN_W));
    const shown = Math.min(units.length, perStrip);
    const w = Math.min(MAX_W, width / shown);
    const strips = Math.max(1, Math.ceil(units.length / perStrip));
    const cells = units.flatMap((u, k) => u < 0 ? [] : [{
      col: cols[u],
      x: (k % perStrip) * w,
      strip: Math.floor(k / perStrip)
    }]);
    const heights = Array.from({ length: strips }, (_, s) => s === 0
      ? HEIGHT
      : CELL * Math.max(0, ...cells.filter(c => c.strip === s).map(c => rowsOf(c.col))));
    const tops = heights.map((_, s) => heights.slice(0, s).reduce((sum, h) => sum + h + GAP, 0));
    return {
      w,
      cells: cells.map(({ col, x, strip }) => ({ col, x, y: tops[strip], h: heights[strip] })),
      cssW: shown * w,
      cssH: tops[strips - 1] + heights[strips - 1]
    };
  };

  const labelOf = col => `${col.path}, ${col.count} ${col.count === 1 ? 'test' : 'tests'}`
    + (col.failed ? `, ${col.failed} FAIL` : '')
    + (col.pending ? `, ${col.pending} wait` : '');

  const listen = (off, target, type, fn) => {
    target.addEventListener(type, fn);
    off.push([target, type, fn]);
  };

  const stop = () => {
    if (!live) return;
    cancelAnimationFrame(live.frame);
    live.off.forEach(([target, type, fn]) => target.removeEventListener(type, fn));
    live = null;
  };

  const build = state => {
    const { div, report, view, openPath } = state;
    const geo = layout(report, div.clientWidth);
    const dpr = window.devicePixelRatio || 1;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = geo.cssW * dpr;
    canvas.height = geo.cssH * dpr;
    canvas.style.cssText = `position:absolute;left:0;top:0;width:${geo.cssW}px;height:${geo.cssH}px`;
    const buttons = geo.cells.map(({ col, x, y, h }) => {
      const label = labelOf(col);
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', label);
      button.title = label;
      button.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${geo.w}px;height:${h}px;margin:0;padding:0;border:0;background:none;outline:none;cursor:pointer`;
      listen(state.off, button, 'click', () => openPath(col.path));
      listen(state.off, button, 'focus', () => { button.style.outline = '1px solid #00FF66'; });
      listen(state.off, button, 'blur', () => { button.style.outline = 'none'; });
      return button;
    });
    listen(state.off, window, 'resize', () => show(div, report, view, openPath, REST));
    div.style.position = 'relative';
    div.style.height = `${geo.cssH}px`;
    div.replaceChildren(canvas, ...buttons);
    state.canvas = canvas;
    state.geo = geo;
  };

  const render = (state, t) => {
    const { canvas, geo } = state;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, geo.cssW, geo.cssH);
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    geo.cells.forEach(({ col, x, y }) => {
      for (let row = 0; row < ROWS; row++) {
        const cell = cellAt(col, row, t);
        if (!cell) continue;
        const cx = x + geo.w / 2;
        const cy = y + row * CELL + CELL / 2;
        ctx.fillStyle = cell.color;
        ctx.shadowColor = BRIGHT;
        ctx.shadowBlur = cell.glow ? 6 : 0;
        if (cell.glyph.charCodeAt(0) >= KATA) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(-1, 1);
          ctx.fillText(cell.glyph, 0, 0);
          ctx.restore();
        } else {
          ctx.fillText(cell.glyph, cx, cy);
        }
      }
    });
  };

  const run = state => {
    let start = null;
    const frame = ts => {
      if (start === null) start = ts;
      const t = ts - start;
      if (t >= LIMIT) return render(state, REST);
      render(state, t);
      state.frame = requestAnimationFrame(frame);
    };
    state.frame = requestAnimationFrame(frame);
  };

  const show = (div, report, view, openPath, t) => {
    stop();
    live = { div, report, view, openPath, off: [], frame: 0 };
    build(live);
    if (t === 'run') run(live);
    else render(live, t);
  };

  const draw = (div, report, view, openPath) => {
    const param = new URLSearchParams(location.search).get('rain');
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (param !== null) return show(div, report, view, openPath, param === 'rest' ? REST : Number(param));
    if (reduced || view.seen.has('rain')) return show(div, report, view, openPath, REST);
    view.seen.add('rain');
    show(div, report, view, openPath, 'run');
  };

  window.RAIN = { draw, stop, cellAt, columns };
})();

themePart(["matrix", "classic", "pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const P = window.PAGE;
  const R = P ? P.run : window.REPORT;
  const root = P ? P.root : document.body;
  const params = new URLSearchParams(location.search);
  const hasRun = R.passed != null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || window.Show?.still === true;
  const live = f => { try { f(); } catch (e) {} };
  const off = [];
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    off.push(() => target.removeEventListener(type, fn, opts));
  };
  const glyphs = '01<>/#%&$';
  const unscramble = h => {
    const text = h.textContent;
    h.setAttribute('aria-label', text);
    const t0 = performance.now();
    const tick = t => {
      const k = Math.min(1, (t - t0) / 300);
      const n = Math.floor(k * text.length);
      h.textContent = text.slice(0, n) + [...text.slice(n)].map(c => c === ' ' ? c : glyphs[Math.floor(Math.random() * glyphs.length)]).join('');
      if (k < 1) requestAnimationFrame(tick);
      else h.textContent = text;
    };
    requestAnimationFrame(tick);
  };
  const burstAt = art => {
    const a = art.getBoundingClientRect(), t = art.querySelector('header.title').getBoundingClientRect();
    window.Live.burst(t.left + t.width / 2, (Math.max(a.top, 0) + t.top) / 2);
  };
  const stick = f => {
    const h = f.h2;
    if (h.matches(':hover')) return;
    const s = window.getSelection && window.getSelection();
    if (s && s.containsNode && s.containsNode(h, true)) return;
    f.stuck = true;
    live(() => burstAt(f.article));
    unscramble(h);
  };
  const top = (Array.isArray(R.tree) ? R.tree : [R.tree]).map(window.Nest.fileOf);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const ids = new Set();
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const uid = base => {
    let id = base, n = 2;
    while (ids.has(id)) id = base + '-' + n++;
    ids.add(id);
    return id;
  };
  const fmt = s => window.Nest.fmt(s);
  const clock = v => {
    const t = new Date(v);
    if (isNaN(t)) return String(v);
    const now = new Date();
    const hm = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
    const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (same(t, now)) return `today ${hm}`;
    const day = `${months[t.getMonth()].slice(0, 3)} ${t.getDate()}`;
    return (t.getFullYear() === now.getFullYear() ? day : `${day}, ${t.getFullYear()}`) + ', ' + hm;
  };
  const tier = s => s < 0.05 ? 't1' : s < 0.2 ? 't2' : s < 1 ? 't3' : 't4';
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const errorLine = line => {
    const m = line.match(/^(\s*)(expected|got):\s*(.*)$/);
    if (!m) return line;
    return el('span', m[2], m[1] + (m[2] + ':').padEnd(9) + ' ' + m[3]);
  };
  const lines = (pre, text, mark) => {
    String(text).split('\n').forEach(line => {
      if (line === '') return pre.append(el('span', 'gap'));
      const row = el('span', 'line');
      row.append(mark ? mark(line) : line);
      pre.append(row);
    });
    return pre;
  };
  const errorPre = text => lines(el('pre', 'error'), text, errorLine);
  const sameLines = (a, b) => {
    const n = a.length, m = b.length;
    const t = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const inA = new Array(n).fill(false), inB = new Array(m).fill(false);
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        inA[i] = inB[j] = true;
        i++;
        j++;
      } else if (t[i + 1][j] >= t[i][j + 1]) i++;
      else j++;
    }
    return {inA, inB};
  };
  const block = (text, same) => {
    const pre = el('pre', 'out');
    text.split('\n').forEach((line, i) => {
      if (line === '') return pre.append(el('span', 'gap'));
      const row = el('span', 'line');
      row.append(same[i] ? line : el('span', 'differs', line));
      pre.append(row);
    });
    return pre;
  };
  const compareEl = (expected, actual) => {
    const {inA, inB} = sameLines(expected.split('\n'), actual === '' ? [] : actual.split('\n'));
    const wrap = el('div', 'compare');
    const left = el('div', 'side expected');
    left.append(el('p', 'sidehead', 'expected'), block(expected, inA));
    const right = el('div', 'side actual');
    right.append(el('p', 'sidehead', 'got'));
    if (actual === '') right.append(el('p', 'nothing', 'printed nothing'));
    else right.append(block(actual, inB));
    wrap.append(left, right);
    return wrap;
  };

  const pending = new Map();
  const compareSlots = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      compareSlots.unobserve(e.target);
      e.target.replaceWith(pending.get(e.target)());
      pending.delete(e.target);
    }
  }, {rootMargin: '400px 0px'});
  const lazyCompare = (expected, actual) => {
    const slot = el('div', 'compare-slot');
    pending.set(slot, () => compareEl(expected, actual));
    compareSlots.observe(slot);
    return slot;
  };

  const BLOCKS = {describe: 'describe', fdescribe: 'describe', xdescribe: 'describe', context: 'context', shared_examples: 'context', shared_examples_for: 'context', shared_context: 'context', include_examples: 'context', it_behaves_like: 'context', it_should_behave_like: 'context', it: 'it', specify: 'it', example: 'it', let: 'let', 'let!': 'let', subject: 'let', before: 'let', after: 'let', around: 'let'};
  const kindOf = (kind, text) => kind === 'block' ? (BLOCKS[text.replace(/^RSpec\./, '')] || kind) : kind;
  const codeLine = ([no, tokens]) => {
    const row = el('div', 'line');
    row.append(el('span', 'no', String(no)));
    const src = el('span', 'src');
    tokens.forEach(([kind, text]) => src.append(el('span', 'r-' + kindOf(kind, text), text)));
    row.append(src);
    return row;
  };
  const rowsInto = (box, rows) => rows.forEach(row => box.append(codeLine(row)));
  const later = (file, job) => file.fills.push(job);
  const fillFile = file => {
    if (!file || file.filled) return;
    file.filled = true;
    file.fills.forEach(job => job());
    file.fills = [];
  };
  const bodyFill = (sec, body, sc) => () => {
    rowsInto(body, sc.lines.map((tokens, i) => [sc.line + i, tokens]));
    if (sc.seconds != null) sec.append(el('span', 'time', fmt(sc.seconds)));
  };
  const failurePart = sc => {
    if (sc.status !== 'failed') return null;
    if (window.Nest.compared(sc)) return lazyCompare(String(sc.expected), String(sc.actual));
    return sc.error ? errorPre(sc.error) : null;
  };

  const canvas = el('canvas');
  canvas.id = 'rain';
  const files = [], recs = [], folders = [], items = [];
  const byArticle = new Map();
  const list = el('aside', 'list');
  if (hasRun && !still && window.Show) list.classList.add('dim');
  const main = el('main', 'terminals');

  function specRec(file, n, sc) {
    return {sc, file, id: uid(slug(n.name + ' ' + sc.name)), els: [], text: window.Nest.textOf(n, sc)};
  }

  function scan(nodes, path, parent) {
    const ordered = [...(nodes || [])].sort((a, b) => (a.type === 'folder') - (b.type === 'folder'));
    for (const n of ordered) {
      if (n.type === 'folder') {
        const full = path ? path + '/' + n.name : n.name;
        const f = el('div', 'folder');
        f.append(el('p', 'head', full));
        parent.append(f);
        folders.push(f);
        scan(n.children, full, f);
      } else if (n.type === 'file') {
        const file = {node: n, name: n.name, path: window.Nest.titleOf(n), folder: path, id: uid('file-' + slug(n.name)), count: n.count, seconds: n.seconds, fills: [], recs: []};
        file.recs = window.Nest.specsOf(n.children).map(sc => specRec(file, n, sc));
        recs.push(...file.recs);
        files.push(file);
        const item = el('div', 'item');
        const a = el('a');
        a.href = '#' + file.id;
        a.append(el('span', 'name', n.name), el('span', 'count', String(file.count ?? file.recs.length)));
        const cells = el('div', 'cells');
        file.recs.forEach(rec => {
          const level = !hasRun || rec.sc.seconds == null ? 'norun' : tier(Number(rec.sc.seconds));
          const c = el('a', 'cell ' + level + (rec.sc.status === 'failed' ? ' failed' : ''));
          c.href = '#' + rec.id;
          c.title = rec.sc.name;
          c.setAttribute('aria-label', rec.sc.name);
          rec.cell = c;
          rec.lamp = c;
          cells.append(c);
        });
        item.classList.toggle('failed', file.recs.some(r => r.sc.status === 'failed'));
        item.classList.toggle('norun', !hasRun);
        item.append(a, cells);
        parent.append(item);
        items.push({el: item, file});
      }
    }
  }
  scan(top, '', list);
  const report = [];
  const walk = nodes => { for (const n of nodes || []) { if (n.type === 'folder') walk(n.children); else if (n.type === 'file') report.push(...window.Nest.specsOf(n.children)); } };
  walk(top);
  const byScenario = new Map(recs.map(r => [r.sc, r]));
  const specRecs = report.map(sc => byScenario.get(sc));

  const fails = recs.filter(r => r.sc.status === 'failed');
  const failed = fails.length;
  const red = failed > 0;
  document.body.classList.toggle('red', red);

  function runEl(file, run) {
    if (run.length === 1) return specEl(file, run[0]);
    const first = run[0];
    const sec = el('section', 'scenario');
    const body = el('div', 'code body');
    sec.append(body);
    later(file, () => rowsInto(body, first.lines.map((tokens, i) => [first.line + i, tokens])));
    const total = run.reduce((sum, sc) => sum + Number(sc.seconds || 0), 0);
    sec.append(el('span', 'times', `×${run.length}`), el('span', 'time', fmt(total)));
    const names = run.some(sc => sc.name !== first.name);
    run.forEach(sc => {
      const row = el('p', 'run', `${names ? sc.name + ' ' : ''}${fmt(sc.seconds)}`);
      row.id = byScenario.get(sc).id;
      byScenario.get(sc).els.push(sec);
      sec.append(row);
    });
    return sec;
  }
  function groupEl(file, g, depth) {
    const sec = el('section', 'group');
    sec.style.setProperty('--depth', depth);
    const open = el('div', 'code open');
    const setup = el('div', 'code setup');
    sec.append(open, setup);
    later(file, () => rowsInto(open, [[g.group.line, g.group.open]]));
    later(file, () => rowsInto(setup, g.group.setup));
    window.Nest.sameRuns(g.items).forEach(run => sec.append(run[0].items ? groupEl(file, run[0], depth + 1) : runEl(file, run)));
    return sec;
  }

  function specEl(file, sc) {
    const rec = byScenario.get(sc);
    const sec = el('section', 'scenario' + (sc.status === 'failed' ? ' failed' : ''));
    sec.id = rec.id;
    if (sc.lines) {
      const body = el('div', 'code body');
      sec.append(body);
      later(file, bodyFill(sec, body, sc));
    } else sec.append(el('p', 'from', sc.name), ...(sc.seconds != null ? [el('span', 'time', fmt(sc.seconds))] : []));
    const part = failurePart(sc);
    if (part) sec.append(part);
    rec.els.push(sec);
    rec.placeEl = sec;
    return sec;
  }

  function buildFile(file) {
    const art = el('article', 'terminal');
    if (file.recs.some(r => r.sc.status === 'failed')) art.classList.add('failing');
    art.id = file.id;
    art.style.containIntrinsicSize = `auto ${window.Nest.heightOf(file.node)}px`;
    const head = el('header', 'title');
    const name = el('div', 'name');
    const n = file.count ?? file.recs.length;
    file.h2 = el('h2', null, file.path);
    name.append(file.h2, el('span', 'meta', `${n} ${n === 1 ? 'spec' : 'specs'}` + (file.seconds != null ? ` ${fmt(file.seconds)}` : '')));
    head.append(el('span', 'folder', file.folder), name);
    art.append(head);
    window.Nest.groupsOf(file.node, null).forEach(g => art.append(groupEl(file, g, 0)));
    window.Nest.looseSpecs(file.node).forEach(sc => art.append(specEl(file, sc)));
    return art;
  }

  const failRow = tokens => tokens.some(([kind, text]) => kind === 'expect' || text === 'expect');
  function topFailure(rec) {
    const sec = el('section', 'scenario failed card');
    sec.id = 'fail-' + rec.id;
    const where = el('p', 'where');
    const a = el('a', null, rec.sc.lines ? `${rec.file.path}:${rec.sc.line}` : rec.file.path);
    a.href = '#' + rec.id;
    where.append(a);
    const body = el('div', 'code');
    const rows = window.Nest.groupRows(rec.file, rec.sc).concat((rec.sc.lines || []).map((tokens, i) => [rec.sc.line + i, tokens]));
    rows.forEach(row => {
      const line = codeLine(row);
      if (failRow(row[1])) line.classList.add('fail');
      body.append(line);
    });
    sec.append(where);
    if (rows.length) sec.append(body);
    if (!rec.sc.lines) sec.append(el('h4', null, rec.sc.name), el('p', 'from', `${rec.sc.status} ${fmt(rec.sc.seconds)}`));
    const part = failurePart(rec.sc);
    if (part) sec.append(part);
    return sec;
  }

  main.append(el('p', 'none', 'No spec has that.'));
  main.lastChild.hidden = true;
  const none = main.lastChild;

  let failArt = null;
  if (red) {
    const art = el('article', 'terminal failures failing');
    failArt = art;
    const head = el('header', 'title');
    head.append(el('h2', null, `${failed} failed`));
    art.append(head);
    const wrap = el('div', 'scenarios');
    for (const rec of fails) {
      const s = topFailure(rec);
      rec.els.push(s);
      wrap.append(s);
    }
    art.append(wrap);
    main.append(art);
  }

  const near = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      near.unobserve(e.target);
      fillFile(byArticle.get(e.target));
    }
  }, {rootMargin: '1500px 0px'});
  for (const file of files) {
    const art = buildFile(file);
    main.append(art);
    file.article = art;
    byArticle.set(art, file);
    near.observe(art);
  }
  const placeFails = fails.map(r => r.placeEl);

  const band = el('section', 'band');
  const count = hasRun ? `${R.passed} passed` : 'no run';
  band.append(el('h1', 'sr', red ? `${failed} failed, ${count}` : count));
  const verdict = el('div', 'verdict');
  const verdictWord = el('strong', null, !hasRun ? 'no run' : red ? 'failed' : 'passed');
  verdict.append(verdictWord);
  if (red) verdict.append(el('span', 'also', `${R.passed} passed`));
  window.Nest.metaOf(R, R.date && clock(R.date)).forEach(([cls, text], i) => {
    const m = el('span', cls, text);
    verdict.append(...(i ? [el('span', 'sep', cls === 'date' ? ', ' : ' · '), m] : [m]));
  });
  band.append(verdict);

  const bar = P ? P.bar : el('header', 'bar');
  const search = P ? P.search : el('input', 'search');
  const features = el('button', 'features', 'features');
  const result = el('span', 'result', red ? `${failed} failed` : count);
  bar.append(result, features);
  let next = null;
  if (red) {
    next = el('button', 'next');
    next.append('next', el('span', 'long', ' failure'));
    bar.append(next);
  }
  if (!P) {
    search.placeholder = '> find a spec';
    const looks = ['matrix', 'classic', 'pro'].map(name => {
      const b = el('button', null, name);
      b.setAttribute('aria-pressed', String(name === (window.THEME || 'matrix')));
      return b;
    });
    bar.append(el('nav', 'switch'));
    const cukes = el('a', 'specs', 'cukes');
    cukes.href = 'cukes.html';
    bar.lastChild.append(...looks, cukes);
    const phone = matchMedia('(max-width: 599px)');
    const placeSearch = () => (phone.matches ? list.prepend(search) : bar.insertBefore(search, features));
    placeSearch();
    phone.addEventListener('change', placeSearch);
    looks.forEach(b => on(b, 'click', () => {
      looks.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
      document.body.dataset.look = b.textContent;
    }));
  }

  const page = el('div', 'page');
  page.append(list, main);
  root.append(canvas, ...(P ? [] : [bar]), band, page);

  function filter() {
    const q = search.value.trim().toLowerCase();
    for (const rec of recs) {
      const hide = !!q && !rec.text.includes(q);
      for (const s of rec.els) s.hidden = hide;
      if (rec.cell) rec.cell.hidden = hide;
    }
    for (const sec of main.querySelectorAll('section.group')) sec.hidden = !!q && !sec.querySelector('section.scenario:not([hidden])');
    for (const art of main.querySelectorAll('article.terminal')) art.hidden = !!q && !art.querySelector('section.scenario:not([hidden])');
    for (const it of items) it.el.hidden = !!q && it.file.article.hidden;
    for (const f of folders) f.hidden = !!q && !f.querySelector('div.item:not([hidden])');
    none.hidden = !q || recs.some(r => r.els.some(s => !s.hidden));
    measure();
  }
  on(search, 'input', filter);
  on(search, 'keydown', e => {
    if (e.key === 'Escape') {
      search.value = '';
      filter();
    }
  });

  let current = null;
  function jumpTo(sec) {
    writer.unobserve(sec);
    sec.classList.remove('await', 'write');
    fillFile(byArticle.get(sec.closest('article')));
    placeFails.forEach(s => s.classList.remove('now'));
    if (placeFails.includes(sec)) {
      current = sec;
      sec.classList.add('now');
    }
    const title = sec.closest('article').querySelector('header.title');
    const line = bar.getBoundingClientRect().bottom + Math.ceil(title.getBoundingClientRect().height) + 32;
    window.scrollTo({top: scrollY + sec.getBoundingClientRect().top - line, behavior: 'auto'});
    if (!still && placeFails.includes(sec)) live(() => window.Live.dive());
  }
  function nextFailure() {
    const visible = placeFails.filter(s => !s.hidden);
    if (!visible.length) return;
    jumpTo(visible[(visible.indexOf(current) + 1) % visible.length]);
  }
  if (next) on(next, 'click', nextFailure);

  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') {
      e.preventDefault();
      search.focus();
    } else if (e.key === 'n' && red) nextFailure();
  });

  let visibleFiles = [];
  function measure() {
    visibleFiles = files.filter(f => !f.article.hidden);
  }

  let hereFile = null;
  function markHere() {
    const barB = bar.getBoundingClientRect().bottom;
    let cur = null;
    for (const f of visibleFiles) {
      const r = f.article.getBoundingClientRect();
      const titleH = f.article.querySelector('header.title').getBoundingClientRect().height;
      if (r.top <= barB && r.bottom > barB + titleH) cur = f;
    }
    if (cur === hereFile) return;
    hereFile = cur;
    for (const it of items) it.el.classList.toggle('here', it.file === cur);
    const hit = items.find(it => it.file === cur);
    if (!hit) return;
    const r = hit.el.getBoundingClientRect(), l = list.getBoundingClientRect();
    if (r.top < l.top || r.bottom > l.bottom) list.scrollTop += r.top - l.top - l.height / 3;
  }

  let midSpec = null;
  let midTimer = null;
  const placeMid = () => {
    const mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('section.scenario') ?? null;
    if (mid === midSpec) return;
    if (midSpec) midSpec.classList.remove('mid');
    midSpec = mid;
    if (mid) mid.classList.add('mid');
  };
  const markMid = () => {
    if (midTimer) return;
    midTimer = setTimeout(() => {
      midTimer = null;
      placeMid();
    }, 100);
  };
  let frameQueued = false;
  const frame = () => {
    frameQueued = false;
    document.body.classList.toggle('scrolled',band.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom);
    markHere();
    const barB = bar.getBoundingClientRect().bottom;
    for (const f of files) {
      const r = f.article.getBoundingClientRect();
      f.article.classList.toggle('in', r.bottom > barB && r.top < innerHeight);
      if (!still && !f.stuck && r.top <= barB) stick(f);
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--prog', max > 0 ? scrollY / max : 0);
  };
  const onScroll = () => {
    markMid();
    if (frameQueued) return;
    frameQueued = true;
    requestAnimationFrame(frame);
  };
  addEventListener('scroll', onScroll, {passive: true});
  addEventListener('resize', () => {
    measure();
    onScroll();
  });
  measure();
  onScroll();
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    const target = a && document.getElementById(a.hash.slice(1));
    if (!target) return;
    fillFile(byArticle.get(target.closest('article')));
    if (!target.classList.contains('scenario')) return;
    e.preventDefault();
    jumpTo(target);
  });

  on(features, 'click', () => document.body.classList.toggle('sheet'));
  list.addEventListener('click', e => {
    if (e.target.closest('a')) document.body.classList.remove('sheet');
  });

  const failSeen = new Set();
  const failWatch = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) failSeen.add(e.target);
      else failSeen.delete(e.target);
    }
  });
  for (const s of placeFails) failWatch.observe(s);
  if (failArt) failWatch.observe(failArt);
  const alert = () => failSeen.size > 0;

  const writer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      writer.unobserve(e.target);
      e.target.classList.replace('await', 'write');
      setTimeout(() => e.target.classList.remove('await', 'write'), 1500);
    }
  }, {threshold: 0.2});
  if (!still && window.IntersectionObserver) {
    for (const s of main.querySelectorAll('section.scenario')) {
      s.querySelectorAll('.line').forEach((l, i) => l.style.setProperty('--i', Math.min(i, 8)));
      s.classList.add('await');
      writer.observe(s);
    }
  }

  const rain = window.Rain.start(canvas, {
    number: params.get('number') ?? String(red ? failed : R.passed ?? ''),
    failed: red,
    words: report.map(sc => sc.name),
    band: () => band.getBoundingClientRect(),
    alert,
    wide: () => {
      const m = main.getBoundingClientRect(), b = band.getBoundingClientRect();
      return [new DOMRect(m.right, b.bottom, Math.max(0, innerWidth - m.right), Math.max(0, innerHeight - b.bottom))];
    },
    floor: () => verdict.getBoundingClientRect().top,
    quiet: () => {
      const v = verdict.getBoundingClientRect(), b = band.getBoundingClientRect();
      return {left: v.left - b.left, top: v.top - b.top, right: v.right - b.left, bottom: v.bottom - b.top};
    },
  });
  const placeNumber = () => band.style.setProperty('--number-right', hasRun ? rain.numberRect().right + 'px' : '8px');
  placeNumber();
  addEventListener('resize', placeNumber);
  const placeBar = () => document.documentElement.style.setProperty('--bar-height', bar.getBoundingClientRect().height + 'px');
  placeBar();
  addEventListener('resize', placeBar);
  const lamp = i => {
    const rec = specRecs[i];
    if (!rec || !rec.lamp) return;
    rec.lamp.classList.add('lit');
    if (rec.sc.status === 'failed') rec.lamp.classList.add('failed');
  };
  const lampAll = () => {
    list.classList.remove('dim');
    recs.forEach(r => r.lamp && r.lamp.classList.add('lit'));
  };
  const startLive = () => live(() => window.Live.start({failed: red}));
  let waveTargets = null;
  const onWave = y => {
    if (!waveTargets) {
      waveTargets = [...main.querySelectorAll('section.scenario'), ...list.querySelectorAll('.item')]
        .map(el => ({el, ...el.getBoundingClientRect().toJSON(), done: false}))
        .filter(t => t.bottom > 0 && t.top < innerHeight);
    }
    for (const t of waveTargets) {
      if (t.done || t.top > y) continue;
      t.done = true;
      t.el.classList.add('lit-wave');
      setTimeout(() => t.el.classList.remove('lit-wave'), 600);
    }
  };
  const holdFails = () => {
    if (!failArt) return;
    failArt.setAttribute('hidden-run', '');
    const watch = new MutationObserver(() => {
      if (verdictWord.hasAttribute('hidden-run')) return;
      failArt.removeAttribute('hidden-run');
      watch.disconnect();
    });
    watch.observe(verdictWord, {attributes: true});
  };
  const showCukes = report.map(sc => ({name: sc.name, seconds: sc.seconds, passed: sc.status !== 'failed'}));
  if (search.value.trim()) filter();
  if (typeof window.onUnmount === 'function') window.onUnmount(() => {
    off.forEach(f => f());
    if (!P) return;
    [result, features, next].forEach(e => e?.remove());
    bar.style.removeProperty('--prog');
    document.documentElement.style.removeProperty('--bar-height');
    document.body.classList.remove('red', 'scrolled', 'sheet');
    delete document.body.dataset.look;
  });
  if (still) lampAll();
  else if (!hasRun) { lampAll(); startLive(); }
  else {
    holdFails();
    try { window.Show.start({cukes: showCukes, lamps: lamp, verdict: verdictWord, onEnd: startLive, onWave}); }
    catch (e) { failArt?.removeAttribute('hidden-run'); lampAll(); startLive(); }
  }
})();
}, "specs");

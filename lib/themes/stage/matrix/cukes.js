themePart(["matrix", "classic", "vice"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const host = window.PAGE;
  const params = new URLSearchParams(location.search);
  const R = host ? host.run : window.REPORT;
  const root = host ? host.root : document.body;
  const vars = host ? root : document.documentElement;
  const S = window.Syntax;
  const given = R.passed != null;
  const hasRun = !!window.Kind || (R.passed ?? 0) + (R.failed ?? 0) > 0;
  const bare = () => window.WALLS?.[window.THEME]?.number === false && hasRun && innerWidth >= 900 && root.classList.contains('walled');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const showing = hasRun && !still && !!window.Show;
  const live = f => { try { f(); } catch (e) { console.error(e); } };
  const burstAt = art => {
    const a = art.getBoundingClientRect(), t = art.querySelector('header.title').getBoundingClientRect();
    window.Live?.burst(t.left + t.width / 2, (Math.max(a.top, 0) + t.top) / 2);
  };
  const stick = f => {
    const h = f.h2;
    if (stopY > 0 || h.matches(':hover')) return;
    const s = window.getSelection && window.getSelection();
    if (s && s.containsNode && s.containsNode(h, true)) return;
    f.stuck = true;
    live(() => burstAt(f.article));
  };
  const top = Array.isArray(R.tree) ? R.tree : [R.tree];
  const FOLD_ROWS = 40;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const ids = new Set();
  const fixtureButtons = new Map();
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const uid = base => {
    let id = base, n = 2;
    while (ids.has(id)) id = base + '-' + n++;
    ids.add(id);
    return id;
  };
  const fmt = s => {
    const n = Number(s || 0);
    return `${n < 1 ? n.toFixed(2) : n.toFixed(1)}s`;
  };
  const span = s => {
    if (s < 9.95) return [(Math.round(s * 10) / 10).toFixed(1), 'seconds'];
    const t = Math.round(s);
    if (t < 120) return [String(t), 'seconds'];
    if (t < 3600) return [`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 'minutes'];
    return [`${Math.floor(t / 3600)}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`, 'hours'];
  };
  const slowest = recs => recs.reduce((a, r) => r && r.sc.seconds != null && (!a || r.sc.seconds > a.sc.seconds) ? r : a, null);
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
  const decode = s => String(s ?? '').replace(/&gt;/g, '>');
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const txt = s => document.createTextNode(s);
  const nameEl = s => {
    const e = el('span', 'name');
    e.append(...String(s).split(/(?<=[/_.])/).flatMap((p, i) => (i ? [el('wbr'), txt(p)] : [txt(p)])));
    return e;
  };
  const linking = !!R.source;
  const segs = p => String(p).split('/').map(encodeURIComponent).join('/');
  const where = (kind, p, frag = '') => `${R.source}/${kind}/${R.sha}/${segs(p)}${frag}`;
  const anchor = (cls, node, href, title) => {
    const a = el('a', cls);
    a.href = href;
    a.title = title;
    a.append(node);
    return a;
  };
  const linkFile = (node, p, line) => !linking || !p ? node : anchor('src', node, where('blob', p, line == null ? '' : `#L${line}`), line == null ? p : `${p}:${line}`);
  const linkDir = (node, p) => !linking || !p ? node : anchor('src', node, where('tree', p), p);
  const quietLine = (p, line) => anchor('src quiet', `:${line}`, where('blob', p, `#L${line}`), `${p}:${line}`);
  const refLink = (cls, node, ref) => {
    const i = ref.lastIndexOf('#');
    return anchor(cls, node, where('blob', ref.slice(0, i), ref.slice(i)), ref);
  };
  const cards = [];
  const cardEl = (tag, cls) => {
    const e = el(tag, 'card ' + cls);
    cards.push(e);
    return e;
  };
  const defaults = {
    count: (folder, file) => folder ? String(folder.files.reduce((s, x) => s + (x.count ?? x.recs.length), 0)) : String(file.count ?? file.recs.length),
    shown: true,
    reach: 0,
    searchEmpty: () => false,
    head: (file, failedHere) => `${file.count ?? file.recs.length} cukes${failedHere ? ` · ${failedHere} failed` : ''}`,
    body: () => [],
    order: files => files,
    words: ({run, red, failed, passed}) => {
      const count = run ? `${passed} passed` : 'no run';
      return {
        band: red ? `${failed} failed, ${count}` : count,
        result: red ? `${failed} failed` : count,
        count: red ? failed : passed
      };
    },
    none: 'No cuke has that.',
    unit: 'features',
    figures: (R, _clock, recs) => {
      const slow = slowest(recs);
      const figs = [[R.passed, 'passed', 'pass'], [R.failed ?? 0, 'failed', 'fail']];
      if (slow) {
        const [n, unit] = span(slow.sc.seconds);
        figs.push([unit === 'seconds' ? `${n}s` : n, 'slowest', 'wait', slow.id ? '#' + slow.id : null]);
      }
      if (R.seconds != null) {
        const [n, unit] = span(R.seconds);
        figs.push([n, unit, 'wait', null, R.date ? new Date(R.date).toLocaleString() : null]);
      }
      return figs;
    },
    rain: ({red, failed, passed, report}) => ({number: String(red ? failed : passed ?? ''), words: report.map(sc => sc.name)})
  };
  const kind = {...defaults, ...window.Kind?.({R, el, txt, where, linkFile, clock})};
  const stepText = s => [decode(s.text), s.doc, ...(s.table || []).flat()].filter(Boolean).join(' ');
  const backgroundOf = (scenarios, inside) => (scenarios || []).map(sc => (sc.steps || []).filter(s => s.background && inside(s))).find(list => list.length) || [];
  const tagText = t => String(t).replace(/^@/, '').replace(':', ' ');
  const searchText = (sc, file) => [sc.name, sc.outline, ...(sc.examples || []).flatMap(t => t.rows.flat()), sc.rule,...(sc.tags || []).map(tagText), sc.error, file.description, ...file.background.map(stepText), ...(sc.steps || []).map(stepText)]
    .filter(Boolean).join(' ').toLowerCase();
  const placed = (s, places) => {
    const keys = linking && places ? Object.keys(places).sort((a, b) => b.length - a.length) : [];
    if (!keys.length) return [txt(s)];
    const re = new RegExp(`(${keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
    return s.split(re).map((p, i) => (i % 2 ? refLink('src', p, places[p]) : txt(p)));
  };
  const errorLine = (line, places) => {
    const m = line.match(/^(\s*)(expected|got):\s*(.*)$/);
    const body = placed(m ? m[3] : line, places);
    if (!m) return body;
    const s = el('span', m[2]);
    s.append(txt(m[1] + (m[2] + ':').padEnd(9) + ' '), ...body);
    return s;
  };
  const lines = (pre, text, mark) => {
    String(text).split('\n').forEach(line => {
      if (line === '') return pre.append(el('span', 'gap'));
      const row = el('span', 'line');
      row.style.setProperty('--in', String(line.match(/^ */)[0].length));
      row.append(...[].concat(mark ? mark(line) : line));
      pre.append(row);
    });
    return pre;
  };
  const errorPre = (text, places) => lines(el('pre', 'error'), text, line => errorLine(line, places));
  const output = (node, cols) => {
    const o = el('div', cols ? `output cols-${cols}` : 'output');
    o.append(node);
    return o;
  };
  const sideBox = (head, node) => {
    const side = el('div', 'side');
    side.append(el('p', 'sidehead', head), node);
    return side;
  };
  const fold = (button, box, open) => {
    const sign = el('span', 'sign');
    sign.setAttribute('aria-hidden', 'true');
    button.prepend(sign);
    const set = v => {
      open = v;
      button.setAttribute('aria-expanded', String(v));
      sign.textContent = v ? '−' : '+';
      box.hidden = !v;
    };
    set(open);
    button.addEventListener('click', () => set(!open));
    return {get open() { return open; }, set};
  };
  const SPACE = /[\s\u00AD\u200B-\u200D\u2060\uFEFF]/g;
  const INVIS = /[\u00AD\u200B-\u200D\u2060\uFEFF]/g;
  const signs = s => s.replace(/[ \u00A0]/g, '·').replace(/\t/g, '→').replace(INVIS, '▯');
  const split = s => (s === '' || s == null ? [] : String(s).split('\n'));
  const cut = (a, b) => {
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let q = 0;
    while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
    return [p, q];
  };
  const part = (s, p, q, cls) => [txt(s.slice(0, p)), el('span', cls, s.slice(p, s.length - q) || '\u00a0'), txt(s.slice(s.length - q))];
  const pairRow = (x, y) => {
    if (x !== undefined && y !== undefined && x === y) return {w: [el('span', 'same', x || ' ')], g: [el('span', 'same', y || ' ')], diff: false};
    if (x === undefined) return {w: null, g: part(y, 0, 0, 'x-got'), diff: true};
    if (y === undefined) return {w: part(x, 0, 0, 'x-want'), g: null, diff: true};
    const blank = x.replace(SPACE, '') === y.replace(SPACE, '');
    const a = blank ? signs(x) : x, b = blank ? signs(y) : y;
    const [p, q] = cut(a, b);
    return {w: part(a, p, q, 'x-want'), g: part(b, p, q, 'x-got'), diff: true};
  };
  const diffRows = (expected, actual) => {
    const a = split(expected), b = split(actual);
    const n = a.length, m = b.length;
    const t = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const rows = [];
    let i = 0, j = 0, wa = [], wb = [];
    const flush = () => {
      const k = Math.max(wa.length, wb.length);
      for (let x = 0; x < k; x++) rows.push(pairRow(wa[x], wb[x]));
      wa = [];
      wb = [];
    };
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) {
        flush();
        rows.push(pairRow(a[i], b[j]));
        i++;
        j++;
      } else if (j >= m || (i < n && t[i + 1][j] >= t[i][j + 1])) wa.push(a[i++]);
      else wb.push(b[j++]);
    }
    flush();
    return rows;
  };
  const column = (rows, k) => {
    const pre = el('pre', 'x-lines');
    rows.forEach(r => {
      const row = el('span', r.first ? 'row first' : 'row');
      row.append(...(r[k] || [txt(' ')]));
      pre.append(row);
    });
    return pre;
  };
  const nothing = () => el('p', 'nothing', 'printed nothing');
  const compareEl = (expected, actual) => {
    const rows = diffRows(String(expected), String(actual));
    const wrap = el('div', 'compare');
    const first = rows.find(r => r.diff);
    if (first) first.first = true;
    wrap.append(sideBox('expected', column(rows, 'w')), sideBox('got', actual === '' ? nothing() : column(rows, 'g')));
    return wrap;
  };
  const gutter = (node, n) => {
    if (n != null) node.prepend(el('span', 'ln', String(n)));
    return node;
  };
  const fixtureBody = (box, fixture) => {
    const list = [].concat(fixture).sort();
    list.forEach(path => fixtureFiles(box, path, list.length > 1));
  };
  const fixtureFiles = (box, fixture, whole) => {
    const cut = whole ? 0 : fixture.lastIndexOf('/') + 1;
    Object.keys(R.files || {}).filter(p => p === fixture || p.startsWith(fixture + '/')).sort().forEach(p => {
      const f = R.files[p];
      const name = p.slice(p.lastIndexOf('/') + 1);
      const label = el('p', 'filename');
      label.append(linkFile(txt(p.slice(cut)), p));
      box.append(label);
      if (f.text == null) {
        if (f.note != null) box.append(el('p', 'note', f.note));
        return;
      }
      const pre = el('pre');
      pre.append(S.rows(f.text));
      pre.setAttribute('tabindex', '0');
      pre.setAttribute('aria-label', name);
      box.append(pre);
    });
  };
  const fixtureTag = (tag, fixture, boxes) => {
    const pair = S.tags([tag]).firstChild;
    const b = el('button', pair.className);
    b.setAttribute('type', 'button');
    b.append(...pair.childNodes);
    const box = el('div', 'fixture');
    box.id = uid('fixture-' + slug(tag));
    b.setAttribute('aria-controls', box.id);
    fixtureButtons.set(box.id, b);
    b.addEventListener('click', () => window.holdAnchor());
    fold(b, box, false);
    let built = false;
    b.addEventListener('click', () => {
      if (built || box.hidden) return;
      built = true;
      fixtureBody(box, fixture);
    });
    boxes.push(box);
    return b;
  };
  const tagRow = (list, cls, fixtures = {}) => {
    const row = el('div', cls ? 'tags ' + cls : 'tags');
    const linked = t => linking && [].concat(fixtures[t] || []).length > 0;
    if (!list.some(linked)) {
      row.append(S.tags(list));
      return row;
    }
    const boxes = [];
    const line = el('span', 'x-tags');
    list.forEach((t, i) => {
      if (i) line.append(txt(' '));
      line.append(linked(t) ? fixtureTag(t, fixtures[t], boxes) : S.tags([t]).firstChild);
    });
    row.append(line, ...boxes);
    return row;
  };
  const scenarioTags = rec => {
    if (rec.sc.own && rec.sc.own.length) return rec.sc.own;
    const feature = rec.file.feature.tags || [];
    return (rec.sc.tags || []).filter(t => !feature.includes(t));
  };
  const fixturesOf = rec => ({ ...rec.file.feature.fixtures, ...rec.sc.fixtures });
  const fixturesOfAll = recs => {
    const out = {};
    for (const rec of recs) for (const [t, v] of Object.entries(fixturesOf(rec))) out[t] = [...new Set([...(out[t] || []), ...[].concat(v)])];
    return out;
  };

  const canvas = el('canvas');
  canvas.id = 'rain';
  const files = [], recs = [], folders = [], items = [], cukeArts = [];
  const list = el('aside', 'list');
  if (showing) list.classList.add('dim');
  const main = el('main', 'terminals');

  function openWay(file) {
    folders.forEach(f => { if (file && f.files.includes(file)) f.fold.set(true); });
  }
  function placeHere() {
    folders.forEach(f => f.head.classList.remove('here'));
    const shut = folders.find(f => !f.fold.open && f.files.includes(hereFile));
    if (shut) shut.head.classList.add('here');
  }
  function scan(nodes, path, parent, up = []) {
    for (const n of window.sideOrder(nodes, R)) {
      if (n.type === 'folder') {
        const full = path ? path + '/' + n.name : n.name;
        const f = el('div', 'folder');
        const head = el('button', 'head');
        const kids = el('div', 'kids');
        head.setAttribute('type', 'button');
        head.setAttribute('aria-controls', kids.id = uid('kids-' + slug(full)));
        f.append(head, kids);
        f.head = head;
        f.files = [];
        f.key = full;
        f.path = n.path;
        f.node = n;
        parent.append(f);
        folders.push(f);
        scan(n.children, full, kids, [...up, f]);
        const failed = f.files.reduce((s, x) => s + x.recs.filter(r => r.sc.status === 'failed').length, 0);
        head.append(nameEl(n.name), el('span', 'count', kind.count(f)));
        f.fold = fold(head, kids, failed > 0);
        if (failed) head.append(el('span', 'mark', `${failed} failed`));
        f.classList.toggle('failed', failed > 0);
        f.classList.toggle('norun', !given);
        head.addEventListener('click', placeHere);
      } else if (n.type === 'file') {
        const before = n.rules?.[0]?.line ?? Infinity;
        const file = {name: n.name, folder: path, path: n.path, dir: up.length ? up[up.length - 1].path : '', feature: n, id: uid('file-' + slug(n.name)), count: n.count, seconds: n.seconds, description: n.description, background: backgroundOf(n.children, s => s.line < before), recs: []};
        file.recs = (n.children || []).map(sc => ({sc, file, id: uid(slug(n.name + ' ' + sc.name)), els: [], text: searchText(sc, file)}));
        recs.push(...file.recs);
        files.push(file);
        up.forEach(g => g.files.push(file));
        const item = el('div', 'item');
        const a = el('a');
        a.href = '#' + file.id;
        a.title = n.name;
        const failedHere = file.recs.filter(r => r.sc.status === 'failed').length;
        const name = nameEl(n.name);
        if (failedHere) name.append(el('span', 'mark', `${failedHere} failed`));
        a.append(name);
        a.append(el('span', 'count', kind.count(null, file)));
        file.recs.forEach(rec => { rec.lamp = a; });
        item.classList.toggle('failed', failedHere > 0);
        item.classList.toggle('norun', !given);
        item.append(a);
        parent.append(item);
        items.push({el: item, file});
      }
    }
  }
  scan(top, '', list);
  const allOpen = folders.length + files.length <= FOLD_ROWS;
  folders.forEach(f => f.fold.set(allOpen || f.fold.open));
  const report = [];
  const walk = nodes => { for (const n of nodes || []) { if (n.type === 'folder') walk(n.children); else if (n.type === 'file') report.push(...(n.children || [])); } };
  walk(top);
  const byScenario = new Map(recs.map(r => [r.sc, r]));
  const cukeRecs = report.map(sc => byScenario.get(sc));

  const fails = recs.filter(r => r.sc.status === 'failed');
  const failed = fails.length;
  const red = failed > 0;
  root.classList.toggle('red', red);
  root.classList.toggle('norun', !hasRun);
  root.classList.add('cukespage');
  root.classList.toggle('counting', !!window.Show && hasRun && !still);

  function stepEl(s, sc, after, p) {
    const view = {...s, text: decode(s.text)};
    const cmd = view.text.startsWith('>');
    const skipped = s.status === 'skipped';
    const failing = s.status === 'failed';
    const expected = s.expected ?? s.doc;
    const diffed = failing && expected != null && s.actual !== undefined;
    const cat = cmd && view.text.slice(1).trimStart().startsWith('cat ');
    const d = el('div', ['step', cmd ? 'command' : 'plain', skipped && 'skipped', failing && 'failed', after && 'after'].filter(Boolean).join(' '));
    const line = el('p', 'stepline' + (cmd ? ' prompt' : ''));
    const words = S.step(view);
    if (failing) words.classList.add('fail');
    line.append(words);
    if (skipped) line.append(el('span', 'state', 'skipped'));
    if (linking && p && s.line != null) line.append(quietLine(p, s.line));
    if (linking && s.def) line.append(refLink('src quiet', 'def', s.def));
    d.append(line);
    if (diffed) d.append(output(compareEl(String(expected), String(s.actual))));
    else {
      if (s.doc) d.append(output(S.doc(s.doc, cat)));
      if (s.table) d.append(output(S.table(s.table), Math.max(0, ...s.table.map(r => r.length))));
      if (failing && sc?.error) d.append(errorPre(sc.error, sc.places));
    }
    if (s.output) d.append(output(S.doc(s.output)));
    if (s.attached) d.append(output(el('span', 'attached', s.attached.join(', '))));
    return gutter(d, s.line);
  }

  function full(rec, id, isFailed) {
    const sc = rec.sc;
    const sec = el('article', 'card cuke scenario' + (isFailed ? ' failed' : ''));
    cards.push(sec);
    cukeArts.push(sec);
    sec.id = id;
    const what = el('div', 'what');
    const tags = scenarioTags(rec);
    if (tags.length) what.append(tagRow(tags, null, fixturesOf(rec)));
    const head = el('div', 'hrow');
    const h = el('h4');
    h.append(linkFile(S.heading(sc.keyword || 'Scenario', sc.name), rec.file.path, sc.line));
    head.append(h);
    if (sc.seconds != null) head.append(el('span', 'time', fmt(sc.seconds)));
    what.append(gutter(head, sc.line));
    if (sc.description) what.append(el('p', 'description', sc.description));
    sec.append(what);
    const session = el('div', 'session');
    let after = false;
    for (const s of sc.steps || []) {
      if (s.background && s.status !== 'failed') continue;
      session.append(stepEl(s, sc, after, rec.file.path));
      if (s.status === 'failed') after = true;
    }
    if (sc.error && !(sc.steps || []).some(s => s.status === 'failed')) session.append(errorPre(sc.error, sc.places));
    sec.append(session);
    return sec;
  }

  function topFailure(rec) {
    const sc = rec.sc;
    const sec = el('article', 'card cuke scenario failed');
    cards.push(sec);
    cukeArts.push(sec);
    sec.id = 'fail-' + rec.id;
    const where = el('p', 'where');
    const a = el('a', null, [rec.file.folder, rec.file.name].filter(Boolean).join(' / '));
    a.href = '#' + rec.id;
    where.append(a);
    const h = el('h4');
    const title = S.heading(sc.keyword || 'Scenario', sc.name);
    const linked = linkFile(title, rec.file.path, sc.line);
    if (linked !== title) h.append(linked);
    else {
      const jump = el('a');
      jump.href = '#' + rec.id;
      jump.append(title);
      h.append(jump);
    }
    sec.append(where, h);
    const step = (sc.steps || []).find(s => s.status === 'failed');
    if (step) sec.append(stepEl(step, sc, false, rec.file.path));
    else if (sc.error) sec.append(errorPre(sc.error, sc.places));
    return sec;
  }

  const units = list => {
    const out = [];
    const byLine = new Map();
    for (const rec of list) {
      if (!rec.sc.outline) out.push(rec);
      else if (byLine.has(rec.sc.line)) byLine.get(rec.sc.line).push(rec);
      else {
        const rows = [rec];
        byLine.set(rec.sc.line, rows);
        out.push(rows);
      }
    }
    return out;
  };
  const resultOf = sc => sc.status === 'passed' || sc.status === 'failed' ? sc.status : 'skipped';
  function exRow(cells, cls, rec) {
    const row = el('div', 'exrow ' + cls);
    if (rec) {
      row.id = rec.id;
      rec.exrow = row;
    }
    row.append(el('span', 'x-bar', '|'));
    cells.forEach(c => row.append(el('span', 'excell', ' ' + String(c ?? '') + ' '), el('span', 'x-bar', '|')));
    const time = el('span', 'time', rec && rec.sc.seconds != null ? fmt(rec.sc.seconds) : '');
    if (linking && rec && rec.file.path && rec.sc.rowline != null) time.prepend(quietLine(rec.file.path, rec.sc.rowline));
    row.append(time);
    return row;
  }
  function failureEl(rec) {
    const step = (rec.sc.steps || []).find(s => s.status === 'failed');
    const node = step ? stepEl(step, rec.sc, false, rec.file.path) : null;
    rec.placeEl = node || rec.exrow;
    rec.els.push(rec.placeEl);
    return node;
  }
  function examplesEl(table, index, rows) {
    const wrap = el('div', 'examples');
    const label = el('p', 'exlabel');
    label.append(S.heading(table.keyword || 'Examples', table.name));
    const grid = el('div', 'extable');
    grid.style.gridTemplateColumns = `repeat(${2 * Math.max(...table.rows.map(r => r.length)) + 1}, max-content) max-content`;
    grid.append(exRow(table.rows[0], 'head'));
    const mine = rows.filter(r => r.sc.table === index).sort((a, b) => a.sc.rowline - b.sc.rowline);
    table.rows.slice(1).forEach((cells, k) => {
      const rec = mine[k];
      grid.append(exRow(cells, rec ? resultOf(rec.sc) : 'skipped', rec));
    });
    wrap.append(label, grid);
    for (const rec of mine) {
      const f = failureEl(rec);
      if (f) wrap.append(f);
    }
    return wrap;
  }
  function outlineEl(rows) {
    const first = rows[0];
    const sc = first.sc;
    const sec = el('article', 'card cuke scenario outline' + (rows.some(r => r.sc.status === 'failed') ? ' failed' : ''));
    sec.id = 'outline:' + first.id;
    cards.push(sec);
    cukeArts.push(sec);
    rows.forEach(r => r.els.push(sec));
    const what = el('div', 'what');
    const tags = scenarioTags(first);
    if (tags.length) what.append(tagRow(tags, null, fixturesOfAll(rows)));
    const head = el('div', 'hrow');
    const h = el('h4');
    h.append(linkFile(S.heading(sc.keyword || 'Scenario Outline', sc.outline), first.file.path, sc.line));
    head.append(h);
    what.append(gutter(head, sc.line));
    if (sc.description) what.append(el('p', 'description', sc.description));
    sec.append(what);
    const session = el('div', 'session');
    for (const s of (sc.steps || []).filter(s => !s.background)) {
      const raw = s.raw || {};
      session.append(stepEl({...s, status: undefined, text: raw.text ?? s.text, doc: raw.doc ?? (s.table ? undefined : s.doc), table: raw.table ?? s.table}, sc, false, first.file.path));
    }
    (sc.examples || []).forEach((t, i) => session.append(examplesEl(t, i, rows)));
    sec.append(session);
    return sec;
  }

  function rules(file) {
    const out = [];
    for (const rec of file.recs) {
      const key = rec.sc.rule || '';
      const last = out[out.length - 1];
      if (last && last.key === key) last.recs.push(rec);
      else out.push({key, recs: [rec]});
    }
    return out;
  }

  function backgroundEl(info, steps, p) {
    const bg = el('div', 'background');
    if (info) {
      const bh = el('div', 'hrow');
      const h4 = el('h4');
      h4.append(S.heading(info.keyword, info.name));
      bh.append(h4);
      bg.append(bh);
    }
    steps.forEach(s => bg.append(stepEl(s, undefined, false, p)));
    return bg;
  }

  function ruleSection(group, feature, into) {
    const sec = el('section', group.key ? 'rule' : 'rule norule');
    const info = group.key && (feature.rules || []).find(r => r.name === group.key);
    if (group.key) {
      const head = el('div', into ? 'rulehead' : 'rulehead slim');
      const h = el('h3');
      h.append(linkFile(S.heading('Rule', group.key), feature.path, info?.line ?? null));
      head.append(h);
      if (into) head.append(el('span', 'count', `${group.recs.length} cukes`));
      if (info && info.tags && info.tags.length) head.append(tagRow(info.tags, null, feature.fixtures));
      if (info && info.description) head.append(el('p', 'description', info.description));
      (into || sec).append(head);
    }
    if (info && info.background) sec.append(backgroundEl(info.background, backgroundOf(group.recs.map(r => r.sc), s => s.line > info.line), feature.path));
    const wrap = el('div', 'scenarios');
    for (const unit of units(group.recs)) {
      if (Array.isArray(unit)) {
        wrap.append(outlineEl(unit));
        continue;
      }
      const s = full(unit, unit.id, unit.sc.status === 'failed');
      unit.placeEl = s;
      unit.els.push(s);
      wrap.append(s);
    }
    sec.append(wrap);
    return sec;
  }

  main.append(el('p', 'none', kind.none));
  main.lastChild.hidden = true;
  const none = main.lastChild;

  let failArt = null;
  if (red) {
    const art = el('article', 'terminal failures');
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

  for (const file of kind.order(files)) {
    const art = el('article', 'terminal' + (file.recs.some(r => r.sc.status === 'failed') ? ' failed' : ''));
    art.id = file.id;
    const feat = cardEl('div', 'feature');
    const ftags = file.feature.tags || [];
    if (ftags.length) feat.append(tagRow(ftags, 'top', file.feature.fixtures));
    const block = el('div', 'block');
    const head = el('header', 'title');
    file.h2 = el('h2');
    file.h2.append(linkFile(S.heading(file.feature.keyword || 'Feature', file.name, kind.shown), file.path, file.feature.line));
    const failedHere = file.recs.filter(r => r.sc.status === 'failed').length;
    const counts = kind.head(file, failedHere);
    const dir = el('span', 'folder');
    if (linking && file.folder) dir.append(linkDir(txt(file.folder), file.dir), txt(' · ' + counts));
    else dir.textContent = [file.folder, counts].filter(Boolean).join(' · ');
    head.append(dir, file.h2);
    block.append(head);
    feat.append(block);
    if (file.description) feat.append(el('p', 'description', file.description));
    const sections = rules(file).map((g, i) => ruleSection(g, file.feature, i === 0 ? block : null));
    const bgInfo = file.feature.background;
    if (bgInfo || file.background.length) feat.append(backgroundEl(bgInfo, file.background, file.path));
    art.append(feat);
    for (const sec of sections) art.append(sec);
    art.append(...kind.body(file));
    main.append(art);
    file.article = art;
  }
  const placeFails = fails.map(r => r.placeEl);

  const band = el('section', 'band');
  const view = () => ({width: document.documentElement.clientWidth, height: document.documentElement.clientHeight});
  window.onUnmount(() => {
    root.classList.remove('walled');
    root.classList.remove('under');
    root.classList.remove('over');
  });
  const word = kind.words({run: hasRun, red, failed, passed: R.passed});
  band.append(el('h1', 'sr', word.band));
  const verdict = el('div', 'verdict');
  const sep = (p, row) => el('span', ['sep', p.className === 'repo' && 'repo', row && 'row'].filter(Boolean).join(' '), ' · ');
  const notRun = recs.filter(r => r.sc.status === 'pending');
  const pendingN = notRun.filter(r => r.sc.steps.some(s => s.status === 'pending')).length;
  const counts = [[notRun.length - pendingN, 'skipped'], [pendingN, 'pending']];
  const verdictWord = el('strong', null, window.Kind ? word.verdict : !hasRun ? 'no run' : red ? `${failed} failed` : `${R.passed} passed`);
  const big = window.Kind ? [verdictWord, ...(word.also ? [el('span', 'also', word.also)] : [])]
    : !hasRun ? [verdictWord]
    : red ? [el('span', null, `${R.passed} passed`), verdictWord]
    : [verdictWord, el('span', null, '0 failed')];
  const tallies = counts.filter(([n]) => n > 0).map(([n, text]) => el('span', null, `${n} ${text}`));
  let stand = null;
  const standIn = ([num, unit, , href, title]) => {
    const e = el(href ? 'a' : 'span', null, `${num} ${unit}`);
    if (href) e.href = href;
    if (title) e.title = title;
    return e;
  };
  const time = R.seconds == null ? [] : [Object.assign(el('span', 'time', span(R.seconds).join(' ')), R.date ? { title: new Date(R.date).toLocaleString() } : {})];
  const name = R.repo ? [el('span', 'repo', R.repo)] : [];
  let shown = [];
  let fitKey = '';
  const fitLine = () => {
    if (window.Kind) return;
    const key = [innerWidth, ...shown.map(p => p.textContent)].join('|');
    if (key === fitKey) return;
    fitKey = key;
    verdict.classList.remove('rows');
    const end = Math.max(...shown.map(p => p.getBoundingClientRect().right));
    verdict.classList.toggle('rows', innerWidth < 900 || end > innerWidth - 32);
  };
  const paint = () => {
    const stood = stand ? standIn(stand) : null;
    const parts = [...big, ...tallies, ...time, ...(stood ? [stood] : []), ...name];
    const starts = window.Kind ? [] : [big[1], tallies[0], time[0] || stood, name[0]];
    shown = parts.flatMap((p, k) => k ? [sep(p, starts.includes(p)), p] : [p]);
    verdict.replaceChildren(...shown);
    fitLine();
  };
  paint();
  band.append(verdict);

  const bar = host ? host.bar : el('header', 'bar');
  const search = host ? host.search : el('input', 'search');
  const lead = host && host.lead ? host.lead : el('div', 'lead');
  if (!host) search.placeholder = '> find a cuke';
  const hostButtons = host ? [...bar.querySelectorAll('button')] : [];
  const features = el('button', 'features', kind.unit);
  const result = el('span', red ? 'result red' : hasRun ? 'result' : 'result norun', word.result);
  if (hasRun) result.dataset.count = word.count;
  if (!host || !host.lead) bar.append(lead);
  bar.append(result, features);
  let next = null;
  if (red) {
    next = el('button', 'next');
    next.append('next', el('span', 'long', ' failure'));
    bar.append(next);
  }
  const looks = host ? hostButtons : ['matrix', 'classic', 'vice'].map((name, i) => {
    const b = el('button', null, name);
    b.setAttribute('aria-pressed', String(i === 0));
    return b;
  });
  if (!host) {
    bar.append(el('nav', 'switch'));
    bar.lastChild.append(...looks);
  }
  const phone = matchMedia('(max-width: 599px)');
  const placeSearch = () => (phone.matches ? list.prepend(search) : lead.append(search));
  placeSearch();
  phone.addEventListener('change', placeSearch);

  const page = el('div', 'page');
  page.append(list, main);
  root.append(canvas, ...(host ? [] : [bar]), band, page);

  let lastY = scrollY, hereFile = null, openBefore = null;
  let visibleFiles = [];

  function filter() {
    const q = search.value.trim().toLowerCase();
    if (q) root.classList.remove('counting');
    if (q) {
      openBefore ??= folders.map(f => f.fold.open);
      folders.forEach(f => f.fold.set(true));
    } else if (openBefore) {
      folders.forEach((f, i) => f.fold.set(openBefore[i]));
      openBefore = null;
      openWay(hereFile);
    }
    placeHere();
    for (const rec of recs) {
      const hide = !!q && !rec.text.includes(q);
      for (const s of rec.els) s.hidden = hide;
    }
    for (const sec of main.querySelectorAll('section.rule')) sec.hidden = !!q && !sec.querySelector('article.scenario:not([hidden])');
    for (const art of main.querySelectorAll('article.terminal')) art.hidden = !!q && !art.querySelector('article.scenario:not([hidden])');
    const emptyShown = kind.searchEmpty(files, q);
    for (const it of items) it.el.hidden = !!q && it.file.article.hidden;
    for (const f of folders) f.hidden = !!q && !f.querySelector('div.item:not([hidden])');
    none.hidden = !q || recs.some(r => !r.els[0].hidden) || emptyShown;
    measure();
    fitList();
    placeMonitors();
    stay();
    if (!q && pinned) {
      const sec = pinned;
      pinned = null;
      requestAnimationFrame(() => hold(sec, true));
    }
  }
  const onKey = e => {
    if (e.key === 'Escape') {
      search.value = '';
      filter();
    }
  };
  const onInput = () => {
    if (typed()) pinned = null;
    filter();
  };
  search.addEventListener('input', onInput);
  search.addEventListener('keydown', onKey);

  let current = null, pinned = null, holdFrame = 0, holdEnd = 0, stopY = 0, landedSec = null, landedTop = 0, solid = [], front = null;
  const high = sec => sec.getBoundingClientRect().bottom - (headOf(sec) || sec).getBoundingClientRect().top > innerHeight - stopY - gap(sec);
  const stay = () => {
    if (!root.classList.contains('over')) return;
    if (!root.classList.contains('under') || Math.abs(landedSec.getBoundingClientRect().top - landedTop) >= 1 || !high(landedSec)) root.classList.remove('over');
  };
  const typed = () => search.value.trim();
  function targetOf(sec, q = typed()) {
    return q ? sec.querySelector('h4') || sec : sec.closest('section.rule')?.querySelector(':scope > .rulehead h3') || sec.querySelector(':scope > .what > .tags') || sec.querySelector('h4') || sec;
  }
  const headOf = sec => { const rule = sec.closest('section.rule'); return rule && rule.querySelector('article.card') === sec ? rule.querySelector(':scope > .rulehead h3') : null; };
  const gap = sec => headOf(sec) ? 32 : 16;
  const sunk = () => stopY > 0 && !root.classList.contains('over');
  const line = () => Math.max(bar.getBoundingClientRect().bottom, sunk() ? stopY : 0);
  function offOf(sec, q = typed()) {
    if (sunk()) return (headOf(sec) || sec).getBoundingClientRect().top - stopY - gap(sec);
    const title = sec.closest('article.terminal').querySelector('header.title');
    const barB = line();
    const t = title.getBoundingClientRect();
    const low = stopY > 0 || t.top > barB ? barB : Math.max(barB, t.bottom);
    return targetOf(sec, q).getBoundingClientRect().top - low - (q ? 12 : 32);
  }
  function place(sec, q = typed()) {
    const target = targetOf(sec, q);
    if (target.closest('[hidden]') || (target.offsetParent === null && target.getBoundingClientRect().height === 0)) return;
    root.classList.toggle('over', root.classList.contains('under') && high(sec));
    front = sec;
    solid.forEach(e => e.classList.remove('solid'));
    solid = [sec, headOf(sec)?.closest('.rulehead')].filter(Boolean);
    solid.forEach(e => e.classList.add('solid'));
    const off = offOf(sec, q);
    if (Math.abs(off) > 0.5) window.scrollTo({top: scrollY + off, behavior: 'auto'});
    landedSec = sec;
    landedTop = sec.getBoundingClientRect().top;
  }
  function release() {
    cancelAnimationFrame(holdFrame);
    holdFrame = 0;
  }
  function hold(sec, q = typed()) {
    release();
    holdEnd = performance.now() + 600;
    const step = () => {
      if (performance.now() > holdEnd) return release();
      if (Math.abs(offOf(sec, q)) > 1) place(sec, q);
      holdFrame = requestAnimationFrame(step);
    };
    holdFrame = requestAnimationFrame(step);
  }
  function jumpTo(sec) {
    placeFails.forEach(s => s.classList.remove('now'));
    if (placeFails.includes(sec)) {
      current = sec;
      sec.classList.add('now');
    }
    pinned = typed() ? sec : null;
    place(sec);
    hold(sec);
    if (!still && placeFails.includes(sec)) {
      sec.classList.add('dive');
      setTimeout(() => sec.classList.remove('dive'), 700);
      live(() => window.Live?.dive());
    }
  }
  const scrollKey = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/;
  const byHand = () => {
    pinned = null;
    release();
  };
  addEventListener('wheel', byHand, {passive: true});
  addEventListener('touchmove', byHand, {passive: true});
  addEventListener('touchstart', release, {passive: true});
  addEventListener('pointerdown', release);
  addEventListener('keydown', e => {
    release();
    if (scrollKey.test(e.key) && !/INPUT|TEXTAREA/.test(e.target.tagName)) pinned = null;
  });
  function nextFailure() {
    const visible = placeFails.filter(s => !s.hidden);
    if (!visible.length) return;
    jumpTo(visible[(visible.indexOf(current) + 1) % visible.length]);
  }
  if (next) next.addEventListener('click', nextFailure);

  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') {
      e.preventDefault();
      search.focus();
    } else if (e.key === 'n' && red) nextFailure();
  });

  function measure() {
    visibleFiles = files.filter(f => !f.article.hidden);
  }

  const PAGE_PAD_TOP = 12, PAGE_PAD_BOTTOM = 64;
  let listH = 0;
  function fitList() {
    if (matchMedia('(max-width: 899px)').matches) return;
    if (stopY > 0) {
      const b = bar.getBoundingClientRect().height;
      const rest = Math.round(page.getBoundingClientRect().top + scrollY + PAGE_PAD_TOP - b);
      list.style.setProperty('--rest', rest + 'px');
      listH = Math.round(innerHeight - b);
      list.style.setProperty('--list-h', listH + 'px');
      list.classList.toggle('long', list.scrollHeight > list.clientHeight);
      return;
    }
    const r = page.getBoundingClientRect();
    const top = Math.max(bar.getBoundingClientRect().height + 16, r.top + PAGE_PAD_TOP);
    const bottom = Math.min(innerHeight - 16, r.bottom - PAGE_PAD_BOTTOM);
    const h = Math.max(160, Math.round(bottom - top));
    if (h !== listH) {
      listH = h;
      list.style.setProperty('--list-h', h + 'px');
    }
    list.classList.toggle('long', list.scrollHeight > list.clientHeight);
  }

  function markHere() {
    const barB = line();
    let cur = null;
    for (const f of visibleFiles) {
      const r = f.article.getBoundingClientRect();
      const titleH = f.article.querySelector('header.title').getBoundingClientRect().height;
      if (r.top <= barB + kind.reach && r.bottom > barB + titleH) cur = f;
    }
    if (cur === hereFile) return;
    hereFile = cur;
    for (const it of items) it.el.classList.toggle('here', it.file === cur);
    openWay(cur);
    placeHere();
    const hit = items.find(it => it.file === cur);
    if (!hit) return;
    const r = hit.el.getBoundingClientRect(), l = list.getBoundingClientRect();
    const top = Math.max(l.top, stopY);
    if (r.top < top || r.bottom > l.bottom) list.scrollTop += r.top - top - (l.bottom - top) / 3;
  }

  const wall = window.WALLS?.[window.THEME];
  const figures = wall && hasRun && (R.date || R.seconds != null) ? kind.figures(R, clock, cukeRecs) : null;
  const monitors = figures ? window.Monitors.layer(wall, figures) : null;
  if (monitors) root.prepend(monitors.el);
  const placeMonitors = () => {
    if (!monitors) return;
    const oks = monitors.update(monitors.el.getBoundingClientRect(), bar.getBoundingClientRect().bottom, verdict.getBoundingClientRect(), page.getBoundingClientRect(), root.classList.contains('walled'), root.classList.contains('under'));
    const slow = figures.findIndex(f => f[1] === 'slowest');
    stand = slow >= 0 && !(innerWidth >= 900 && oks[slow]) ? figures[slow] : null;
    paint();
  };
  if (host) host.signs = placeMonitors;
  const decide = () => {
    const w = window.WALLS?.[window.THEME];
    root.classList.add('walled');
    const at = r => ({ left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY });
    const on = !!w && (w.each ? innerWidth >= 900 : (hasRun
      ? window.Monitors.fits(w, view(), bar.getBoundingClientRect().bottom, at(verdict.getBoundingClientRect()), { top: at(page.getBoundingClientRect()).top }, figures?.length)
      : window.Monitors.whole(window.Monitors.place(w, view().width, view().height), view())));
    root.classList.toggle('walled', on);
    const under = on && hasRun && innerWidth >= 900 && innerHeight - at(verdict.getBoundingClientRect()).bottom >= 300;
    const was = root.classList.contains('under');
    root.classList.toggle('under', under);
    stopY = under ? Math.max(...window.Monitors.frames(w, view().width, view().height).flat().map(p => p[1])) : 0;
    stay();
    if (under) document.documentElement.style.setProperty('--stop', stopY + 'px');
    else document.documentElement.style.removeProperty('--stop');
    if (was !== under) fitList();
  };
  decide();
  let frameQueued = false;
  const frame = () => {
    frameQueued = false;
    lastY = scrollY;
    const scrolled = band.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom;
    root.classList.toggle('scrolled', scrolled);
    result.classList.toggle('scrolled', scrolled);
    fitList();
    placeMonitors();
    markHere();
    const barB = line();
    for (const f of files) {
      const r = f.article.getBoundingClientRect();
      f.article.classList.toggle('in', r.bottom > barB && r.top < innerHeight);
      if (!still && !f.stuck && r.top <= barB) stick(f);
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--prog', max > 0 ? scrollY / max : 0);
  };
  const onScroll = () => {
    stay();
    if (frameQueued) return;
    frameQueued = true;
    requestAnimationFrame(frame);
  };
  addEventListener('scroll', onScroll, {passive: true});
  addEventListener('resize', () => {
    decide();
    measure();
    fitList();
    fitLine();
    onScroll();
  });
  measure();
  fitList();
  onScroll();
  const kept = root.keep;
  if (kept) {
    markHere();
    const opens = new Map(kept.opens);
    folders.forEach(f => f.fold.set(opens.get(f.key) ?? f.fold.open));
    if (typed()) filter();
    list.scrollTop = kept.list;
  }
  function keepLand(kept) {
    const sec = placeFails[kept.fail] || document.getElementById(kept.card);
    const r = sec && sec.getBoundingClientRect();
    if (!r || !(r.height > 0)) return files[kept.feature]?.article.scrollIntoView({behavior: 'instant', block: 'start'});
    if (kept.over) return place(sec);
    const edge = Math.max(bar.getBoundingClientRect().bottom, stopY);
    const dist = Math.max(kept.dist, Math.min(gap(sec), kept.rest) - r.height);
    window.scrollTo({top: scrollY + r.top - edge - dist, behavior: 'auto'});
  }
  const CARDS = '.scenario[id], .exrow[id]';
  function cardAt() {
    if (root.classList.contains('over') && front) return {card: front.id, fail: placeFails.indexOf(front)};
    const edge = Math.max(bar.getBoundingClientRect().bottom, stopY);
    const rest = sec => sec.getBoundingClientRect().bottom - edge;
    const fits = sec => sec.getBoundingClientRect().height > 0 && rest(sec) >= gap(sec);
    const below = sec => sec.getBoundingClientRect().height > 0 && rest(sec) > 0;
    const pick = ok => {
      const start = Math.max(0, files.indexOf(hereFile));
      for (let i = 0; i < files.length; i++) {
        const file = files[(start + i) % files.length];
        const sec = [...file.article.querySelectorAll(CARDS)].find(ok);
        if (!sec) continue;
        const begun = sec.getBoundingClientRect().top < edge;
        const at = (begun && [...sec.querySelectorAll('.exrow[id]')].find(ok)) || sec;
        return {card: at.id, dist: at.getBoundingClientRect().top - edge, rest: rest(at)};
      }
    };
    return pick(fits) || pick(below) || {};
  }
  const named = hash => {
    let sec;
    try { sec = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
    return sec && (sec.classList.contains('scenario') || sec.classList.contains('exrow')) ? sec : null;
  };
  const landHash = () => {
    const sec = named(location.hash);
    if (sec) jumpTo(sec);
  };
  document.addEventListener('click', e => {
    const row = e.target.closest('div.item > a');
    const hit = row && typed() && items.find(it => it.el === row.parentElement).file.recs.find(r => !r.els[0].hidden);
    if (hit) {
      e.preventDefault();
      jumpTo(document.getElementById(hit.id));
      return;
    }
    const a = e.target.closest('a[href^="#"]');
    const sec = a && named(a.hash);
    if (!sec) return;
    e.preventDefault();
    jumpTo(sec);
  });

  features.addEventListener('click', () => root.classList.toggle('sheet'));
  list.addEventListener('click', e => {
    if (e.target.closest('a')) root.classList.remove('sheet');
    fitList();
  });
  const picks = looks.map(b => [b, () => {
    looks.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    root.dataset.look = b.textContent;
  }]);
  picks.forEach(([b, pick]) => b.addEventListener('click', pick));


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

  const wallOn = () => window.WALLS?.[window.THEME]?.number === false && innerWidth >= 900 && root.classList.contains('walled');
  const screens = () => (wallOn() ? window.Monitors.place(window.WALLS[window.THEME], view().width, view().height) : []);
  const frames = () => (wallOn() ? window.Monitors.frames(window.WALLS[window.THEME], view().width, view().height) : []);
  const corners = r => [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
  const bounds = q => ({ left: Math.min(...q.map(p => p[0])), top: Math.min(...q.map(p => p[1])), right: Math.max(...q.map(p => p[0])), bottom: Math.max(...q.map(p => p[1])) });
  const keepOut = () => { const s = frames(); return s.length ? [...s, corners(verdict.getBoundingClientRect())] : []; };
  const cue = kind.rain({red, failed, passed: R.passed, report});
  const rain = window.Rain?.start(canvas, {
    number: params.get('number') ?? cue.number,
    failed: red,
    words: cue.words,
    band: () => band.getBoundingClientRect(),
    alert,
    bare,
    keepOut,
    wide: () => {
      const m = main.getBoundingClientRect(), b = band.getBoundingClientRect();
      return [new DOMRect(m.right, b.bottom, Math.max(0, innerWidth - m.right), Math.max(0, innerHeight - b.bottom))];
    },
    floor: () => verdict.getBoundingClientRect().top,
    quiet: () => {
      if (!verdict.isConnected) return null;
      const r = verdict.getBoundingClientRect();
      return { left: r.left - 8, top: r.top - 8, right: r.right + 8, bottom: r.bottom + 8 };
    },
  });
  const finalText = params.get('number') ?? cue.number;
  const visibleCards = new Set();
  const cardWatch = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? visibleCards.add(e.target) : visibleCards.delete(e.target);
  });
  for (const c of main.querySelectorAll('.card')) if (!c.parentElement?.closest('.card')) cardWatch.observe(c);
  let stormed = false;
  const stormOn = () => { stormed = true; window.Storm?.start({ number: finalText, box: () => (bare() ? null : rain?.rectOf(finalText)), failed: red, load: () => window.Show?.count() ?? 0, cards: () => [...visibleCards].map(c => { const r = c.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, failed: c.classList.contains('failed') }; }), z: 0, after: document.querySelector('#rain'), zones: () => [verdict.getBoundingClientRect(), ...screens().map(bounds)] }); };
  const calmMove = () => (window.Calm ?? { move: 'calm' }).move;
  let liveUp = false;
  const onCalm = () => {
    if (calmMove() !== 'full') { if (stormed) { stormed = false; window.Storm?.stop(); } }
    else { if (!stormed) stormOn(); if (liveUp) window.Storm?.open(); }
    if (calmMove() === 'off') window.Show?.finish();
  };
  window.addEventListener('calm', onCalm);
  window.onUnmount(() => window.removeEventListener('calm', onCalm));
  if (calmMove() === 'full') stormOn();
  let gone = false;
  const placeNumber = () => band.style.setProperty('--number-right', (hasRun && rain && !bare() ? rain.rectOf(finalText).right : 8) + 'px');
  placeNumber();
  addEventListener('resize', placeNumber);
  if (document.fonts) document.fonts.ready.then(() => { if (!gone) { placeNumber(); fitKey = ''; fitLine(); } });
  const placeBar = () => { vars.style.setProperty('--bar-height', bar.getBoundingClientRect().height + 'px'); if (window.WALLS?.[window.THEME]?.top != null) window.WALLS[window.THEME].top = bar.getBoundingClientRect().bottom; decide(); };
  placeBar();
  kept?.tags?.forEach(id => fixtureButtons.get(id)?.click());
  placeMonitors();
  if (kept && !kept.top) keepLand(kept);
  addEventListener('resize', placeBar);
  const titleH = () => {
    const t = main.querySelector('header.title');
    return t ? t.getBoundingClientRect().height : 0;
  };
  const placeTitle = () => {
    if (main.querySelector('header.title')) vars.style.setProperty('--title-h', titleH() + 'px');
  };
  placeTitle();
  addEventListener('resize', placeTitle);
  if (document.fonts) document.fonts.ready.then(() => gone || placeTitle());
  const wave = y => {
    for (const c of cards) {
      if (c.waved) continue;
      const r = c.getBoundingClientRect();
      if (r.top >= y || r.bottom <= 0 || r.top >= innerHeight) continue;
      c.waved = true;
      c.classList.add('lit');
      setTimeout(() => c.classList.remove('lit'), 700);
    }
  };
  const flash = rec => {
    if (!rec || !rec.lamp) return;
    rec.lamp.classList.add('flash');
    setTimeout(() => rec.lamp.classList.remove('flash'), 400);
  };
  const lamp = i => {
    const rec = cukeRecs[i];
    if (!rec || !rec.lamp) return;
    rec.lamp.classList.add('lit');
    if (rec.sc.status === 'failed') rec.lamp.classList.add('failed');
  };
  const lampAll = () => {
    list.classList.remove('dim');
    recs.forEach(r => r.lamp && r.lamp.classList.add('lit'));
  };
  const startLive = () => {
    liveUp = true;
    root.classList.remove('counting');
    live(() => window.Live?.start({failed: red}));
    if (calmMove() === 'full') window.Storm?.open();
  };
  const cukes = report.map(sc => ({name: sc.name, seconds: sc.seconds, passed: sc.status !== 'failed'}));
  live(() => window.Cuke && window.Cuke.start({articles: cukeArts, bar: () => bar.getBoundingClientRect().height + titleH(), onRun: art => recs.forEach(r => r.els.includes(art) && flash(r))}));
  if (still) lampAll();
  else if (!hasRun || !window.Show) { lampAll(); startLive(); }
  else {
    try { window.Show.start({cukes, lamps: lamp, verdict: verdictWord, onEnd: () => { placeNumber(); startLive(); }, onWave: wave}); if (window.Opening !== true || calmMove() === 'off') window.Show.finish(); }
    catch (e) { console.error(e); lampAll(); startLive(); }
  }
  const fresh = !kept && [undefined, 'navigate'].includes(performance.getEntriesByType?.('navigation')?.[0]?.type);
  const loaded = () => { if (fresh) landHash(); };
  if (document.readyState === 'complete') loaded();
  else addEventListener('load', loaded, {once: true});
  addEventListener('hashchange', landHash);
  if (host) window.onUnmountFirst(() => {
    root.keep = {opens: folders.map((f, i) => [f.key, openBefore ? openBefore[i] : f.fold.open]), feature: files.indexOf(hereFile), top: scrollY === 0, list: list.scrollTop, over: root.classList.contains('over'), tags: [...fixtureButtons].filter(([, b]) => b.getAttribute('aria-expanded') === 'true').map(([id]) => id), ...cardAt()};
  });
  if (host) window.onUnmount(() => {
    gone = true;
    if (stormed) window.Storm?.stop();
    cardWatch.disconnect();
    visibleCards.clear();
    release();
    result.remove();
    features.remove();
    if (next) next.remove();
    root.classList.remove('cukespage', 'red', 'norun', 'counting', 'scrolled', 'sheet');
    delete root.dataset.look;
    for (const v of ['--bar-height', '--title-h', '--number-right']) vars.style.removeProperty(v);
    document.documentElement.style.removeProperty('--stop');
    bar.style.removeProperty('--prog');
    removeEventListener('hashchange', landHash);
    removeEventListener('load', loaded);
    search.removeEventListener('input', onInput);
    search.removeEventListener('keydown', onKey);
    phone.removeEventListener('change', placeSearch);
    picks.forEach(([b, pick]) => b.removeEventListener('click', pick));
    lead.append(search);
  });
})();
}, "cukes");

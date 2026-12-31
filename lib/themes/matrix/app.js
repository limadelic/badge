(() => {
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const txt = v => (v == null ? '' : String(v));
  const kids = n => (Array.isArray(n.children) ? n.children : []);
  const steps = n => (Array.isArray(n.steps) ? n.steps : []);
  const isLeaf = n => n.type === 'scenario' || n.type === 'example';
  const childPath = (base, n) => (base ? base + '/' + txt(n.name) : txt(n.name));
  const statusOf = (n, status) => (isLeaf(n) ? Number(n.status === status) : kids(n).reduce((sum, c) => sum + statusOf(c, status), 0));
  const failedOf = n => statusOf(n, 'failed');
  const matches = (n, q) => txt(n.name).toLowerCase().includes(q) || kids(n).some(c => matches(c, q));
  const ordered = list => [...list].sort((a, b) => failedOf(b) - failedOf(a));
  const secs = s => (s >= 10 ? Math.round(s) : Math.round(s * 10) / 10) + 's';
  const docLines = doc => (doc == null || doc === '' ? [] : Array.isArray(doc) ? doc.map(txt) : txt(doc).split('\n'));
  const label = n => n.shown ?? txt(n.name);
  const cut = (s, k) => s.split('::').slice(-k).join('::');

  function shorten(list) {
    const full = list.map(c => txt(c.name));
    const keep = full.map(() => 1);
    let again = true;
    while (again) {
      again = false;
      const shown = full.map((s, i) => cut(s, keep[i]));
      full.forEach((s, i) => {
        const clash = full.some((t, j) => t !== s && shown[j] === shown[i]);
        const twin = full.filter(t => t === s).length > 1;
        if (clash && !twin && keep[i] < s.split('::').length) {
          keep[i]++;
          again = true;
        }
      });
    }
    list.forEach((c, i) => (c.shown = cut(full[i], keep[i])));
  }

  function shortAll(list) {
    list.forEach(n => {
      if (isLeaf(n) || kids(n).length === 0) return;
      shorten(kids(n));
      shortAll(kids(n));
    });
  }

  function bodyOf(n) {
    const list = kids(n);
    const head = list[0];
    if (n.type === 'file' && head && !isLeaf(head) && txt(head.name) === txt(n.name)) return [...kids(head), ...list.slice(1)];
    return list;
  }

  function walk(list, base, fn) {
    list.forEach(n => {
      const path = childPath(base, n);
      fn(n, path);
      walk(kids(n), path, fn);
    });
  }

  function chainTo(list, base, target) {
    for (const n of list) {
      const path = childPath(base, n);
      if (path === target) return [path];
      const inner = chainTo(kids(n), path, target);
      if (inner) return [path, ...inner];
    }
    return null;
  }

  function firstWith(list, status, base) {
    for (const n of ordered(list)) {
      const path = childPath(base, n);
      const found = isLeaf(n) ? n.status === status && path : firstWith(kids(n), status, path);
      if (found) return found;
    }
    return null;
  }

  function failingFiles(list, file, out) {
    list.forEach(n => {
      const here = n.type === 'file' ? txt(n.name) : file;
      if (isLeaf(n) && n.status === 'failed') out.add(here);
      failingFiles(kids(n), here, out);
    });
    return out;
  }

  function glitch(R) {
    if (R.total === 0) return 'Nothing fell. No test ran.';
    const files = [...failingFiles(Array.isArray(R.tree) ? R.tree : [], '', new Set())];
    if (files.length === 0) return 'No glitch in this run.';
    if (files.length === 1) return 'Glitch in ' + files[0] + '.';
    return 'Glitch in ' + files.length + ' files.';
  }

  function verdict(R, link) {
    if (R.total === 0) return [['0 tests'], 'soft'];
    const parts = [];
    if (R.failed > 0) parts.push(link(R.failed + ' failed', 'failed'));
    if (R.pending > 0) parts.push(link(R.pending + ' pending', 'pending'));
    parts.push(R.passed + ' passed');
    return [parts, R.failed > 0 || R.pending > 0 ? '' : 'bright'];
  }

  function meta(R) {
    return ['eli' + (R.kind ? ' ' + R.kind : ''), R.seconds == null ? '' : secs(R.seconds)].filter(Boolean).join('  ');
  }

  function sign(n, leaf, expandable, open) {
    if (!leaf) return expandable ? el('span', 'sign', open ? '- ' : '+ ') : '';
    const [word, cls] = n.status === 'failed' ? ['FAIL', 'fail'] : n.status === 'pending' ? ['wait', 'wait'] : ['ok', 'ok'];
    return el('span', 'sign ' + cls, word + ' ');
  }

  const fill = (node, text) => text.split(/(?<=::)/).forEach(part => {
    node.append(part);
    if (part.endsWith('::')) node.append(el('wbr'));
  });

  function nameOf(text, q) {
    const span = el('span', 'name');
    const inner = el('span', 'label');
    span.append(inner);
    const at = q ? text.toLowerCase().indexOf(q) : -1;
    if (at < 0) fill(inner, text);
    else {
      const hit = el('mark', 'hit');
      fill(hit, text.slice(at, at + q.length));
      fill(inner, text.slice(0, at));
      inner.append(hit);
      fill(inner, text.slice(at + q.length));
    }
    return span;
  }

  function cells(rails, own) {
    const box = el('span', 'cells');
    box.setAttribute('aria-hidden', 'true');
    rails.forEach(on => box.append(el('span', 'cell ' + (on ? 'bar' : 'gap'))));
    if (own) box.append(el('span', 'cell ' + own));
    return box;
  }

  function detail(rails, cls, text, word) {
    const d = el('div', 'detail ' + cls);
    const body = el('span', 'text', text);
    if (word) body.append(el('span', 'word ' + word, '  ' + (word === 'failed' ? 'FAIL' : word)));
    d.append(cells(rails), body);
    return d;
  }

  let teardown = null;

  function unmount() {
    if (teardown) teardown();
    teardown = null;
  }

  function mount(root, report, view) {
    unmount();
    const R = report || {};
    const TREE = Array.isArray(R.tree) ? R.tree : [];
    shortAll(TREE);
    const v = view || {};
    v.open ??= new Set();
    v.query ??= '';
    v.seen ??= new Set();
    const isSpecs = R.kind === 'specs';
    const placeholder = isSpecs ? 'find an example' : 'find a scenario';
    const otherKind = isSpecs ? 'cukes' : 'specs';
    const query = () => v.query.toLowerCase();
    let parents = new Set();

    walk(TREE, '', (n, path) => {
      if (v.seen.has(path)) return;
      v.seen.add(path);
      if (!isLeaf(n) && failedOf(n) > 0) v.open.add(path);
    });

    const [parts, tone] = verdict(R, link);
    const answer = el('div', 'answer ' + tone);
    answer.append(...parts.flatMap((part, i) => (i ? [', ', part] : [part])));
    const glitchLine = el('div', 'small' + (R.failed > 0 ? ' red' : ''), glitch(R));
    const metaLine = el('div', 'small soft', meta(R));
    const rain = el('div', 'rain');
    const note = el('div', 'small soft', 'One column is one file. The longer, the more tests.');
    const form = el('form', 'search');
    form.addEventListener('submit', e => e.preventDefault());
    const input = el('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);
    input.value = v.query;
    form.append(el('span', 'gt', '> '), input);
    const other = el('a', 'other', otherKind);
    other.href = window.other?.(otherKind) ?? '../' + otherKind + '.html';
    const bar = el('div', 'bar');
    bar.append(form, other);
    const tree = el('div', 'tree');
    const main = el('div', 'matrix');
    main.append(answer, glitchLine, metaLine, rain, note, bar, tree);

    function rowFor(path) {
      return [...tree.querySelectorAll('.row')].find(b => b.dataset.path === path) ?? null;
    }

    function link(text, status) {
      const a = el('a', status, text);
      a.href = '#';
      a.addEventListener('click', e => {
        e.preventDefault();
        reveal(status);
      });
      return a;
    }

    function reveal(status) {
      const path = firstWith(TREE, status, '');
      if (path) show(path);
    }

    function matchParents() {
      const q = query();
      const out = new Set();
      if (q) walk(TREE, '', (n, path) => {
        if (!isLeaf(n) && kids(n).some(c => matches(c, q))) out.add(path);
      });
      return out;
    }

    function stepLines(box, s, below) {
      const kw = txt(s.keyword).trim();
      const word = s.status === 'failed' || s.status === 'skipped' ? s.status : '';
      box.append(detail(below, 'step', (kw ? kw + ' ' : '') + txt(s.text), word));
      docLines(s.doc).forEach(line => box.append(detail(below, 'doc', line)));
    }

    function stepsOf(box, n, below) {
      const list = steps(n);
      const at = list.findIndex(s => s.status === 'failed');
      list.forEach((s, i) => {
        stepLines(box, s, below);
        if (i === at && n.error) box.append(detail(below, 'error', txt(n.error)));
      });
      if (at < 0 && n.error) box.append(detail(below, 'error', txt(n.error)));
    }

    function row(n, rails, last, base) {
      const path = childPath(base, n);
      const leaf = isLeaf(n);
      const expandable = leaf ? steps(n).length > 0 : kids(n).length > 0;
      const open = expandable && (v.open.has(path) || parents.has(path));
      const below = [...rails, !last];
      const wrap = el('div', 'item');
      const btn = el('button', 'row ' + (leaf ? 'test' : 'branch') + (leaf && n.status === 'failed' ? ' fail' : ''));
      btn.type = 'button';
      btn.dataset.path = path;
      if (v.target === path) btn.classList.add('target');
      if (label(n) !== txt(n.name)) btn.title = txt(n.name);
      if (expandable) btn.setAttribute('aria-expanded', String(open));
      const name = nameOf(label(n), query());
      name.prepend(sign(n, leaf, expandable, open));
      const tally = el('span', 'tally');
      if (!leaf) {
        const failed = failedOf(n);
        const pending = statusOf(n, 'pending');
        const of = n.count == null ? '' : ' of ' + n.count;
        if (failed > 0) tally.append(el('span', 'red', failed + ' failed' + of));
        if (pending > 0) tally.append(el('span', 'yellow', pending + ' pending' + of));
        if (failed === 0 && pending === 0 && n.count != null) tally.append(el('span', '', String(n.count)));
      }
      btn.append(cells(rails, last ? 'corner' : 'tee'), name, tally);
      btn.addEventListener('click', () => {
        if (!expandable) return;
        if (v.open.has(path)) v.open.delete(path);
        else v.open.add(path);
        render(path);
      });
      wrap.append(btn);
      if (leaf && n.error && !open) wrap.append(detail(below, 'error', txt(n.error)));
      if (open) {
        const box = el('div', leaf ? 'kids test' : 'kids');
        if (leaf) stepsOf(box, n, below);
        else paint(box, bodyOf(n), below, path);
        wrap.append(box);
      }
      return wrap;
    }

    function paint(parent, list, rails, base) {
      const q = query();
      const items = ordered(q ? list.filter(n => matches(n, q)) : list);
      items.forEach((n, i) => parent.append(row(n, rails, i === items.length - 1, base)));
    }

    function render(focus) {
      parents = matchParents();
      tree.replaceChildren();
      paint(tree, TREE, [], '');
      if (v.query && !tree.firstChild) tree.append(el('div', 'detail none', 'No test has "' + v.query + '".'));
      if (focus) rowFor(focus)?.focus();
    }

    function show(path) {
      const chain = chainTo(TREE, '', path);
      if (!chain) return;
      v.query = '';
      input.value = '';
      chain.forEach(p => v.open.add(p));
      render(path);
      rowFor(path)?.scrollIntoView({ block: 'center' });
    }

    function openPath(path) {
      v.target = path;
      show(path);
    }

    function onInput() {
      v.query = input.value.trim();
      render();
    }

    input.addEventListener('input', onInput);
    root.replaceChildren(main);
    render();
    window.RAIN?.draw(rain, R, v, openPath);

    teardown = () => {
      input.removeEventListener('input', onInput);
      window.RAIN?.stop();
      root.replaceChildren();
    };
  }

  (window.THEMES ??= {}).matrix = { mount, unmount };
})();

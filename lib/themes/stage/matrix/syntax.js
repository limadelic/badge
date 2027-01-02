themePart(["matrix", "classic", "vice"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const text = s => document.createTextNode(s);
  const el = (tag, cls, value) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (value != null) e.textContent = value;
    return e;
  };
  const span = (cls, value) => el('span', cls, value);
  const row = parts => {
    const r = document.createElement('span');
    r.append(...parts);
    return r;
  };
  const ZERO = /[\u200D\uFE00-\uFE0F]/;
  const WIDE = /[\u1100-\u115F\u231A-\u231B\u23E9-\u23EC\u23F0\u23F3\u25FD-\u25FE\u2614-\u2615\u2648-\u2653\u267F\u2693\u26A1\u26AA-\u26AB\u26BD-\u26BE\u26C4-\u26C5\u26CE\u26D4\u26EA\u26F2-\u26F3\u26F5\u26FA\u26FD\u2705\u270A-\u270B\u2728\u274C\u274E\u2753-\u2755\u2757\u2795-\u2797\u27B0\u27BF\u2B1B-\u2B1C\u2B50\u2B55\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6\u{1F000}-\u{1FAFF}\u{20000}-\u{3FFFD}]/u;
  const width = s => [...String(s)].reduce((n, c) => n + (ZERO.test(c) ? 0 : WIDE.test(c) ? 2 : 1), 0);
  const TOKEN = /"[^"]*"?|'[^']*'?|<[^<>]*>|&&|\|\||>>|[|>]|\s+|#[\s\S]*|[\[\](){}]|[^\s"'<|>&\[\](){}]+|[\s\S]/g;
  const QUOTED = /("[^"]*"?|<[^<>]*>)/;
  const EXT = /\.(md|js|rb|css|json|html?|txt|ya?ml|feature|rake|lock|sh|log|toml|xml|svg|png|jpe?g|gif|patch|gemspec)$/i;
  const core = t => t.replace(/(:\d+(:\d+)?)?[:,.;!?]*$/, '');
  const isPath = t => core(t).includes('/') || EXT.test(core(t));
  const CHECK = /^[a-z][\w-]*\/[a-z][\w-]*$/;
  const WORD = [
    ['x-state', /^(no|not|none|missing|empty|unknown|over|only)$/i],
    ['x-good', /^(ok|clean|passed|done)$/i],
    ['x-verb', /^(has|have|is|are|was|reads|holds|cannot|needs|says|printed|repeats)$/i],
  ];
  const wordKind = t => {
    const w = WORD.find(([, re]) => re.test(t));
    return w && w[0];
  };
  const ruled = t => Boolean(wordKind(core(t)) || CHECK.test(core(t)));
  const LEAD = /^(\s*)([a-z][\w-]*)(?=\s+(\S+))/i;

  const kind = (p, pos, sub) => {
    if (pos === 0) return 'x-cmd';
    if (pos === 1 && sub) return 'x-sub';
    if (/^#/.test(p)) return 'x-note';
    if (/^["']/.test(p)) return 'x-str';
    if (/^(\|\|?|&&|>>?)$/.test(p) || /^[\[\](){}]$/.test(p)) return 'x-op';
    if (/^<[^<>]+>$/.test(p)) return 'x-hole';
    if (/^[-+]?\d+(\.\d+)?%?$/.test(p)) return 'x-num';
    if (/^-./.test(p)) return 'x-flag';
    if (CHECK.test(core(p))) return 'x-dcheck';
    if (isPath(p)) return 'x-path';
    return 'x-arg';
  };

  const command = rest => {
    const parts = rest.match(TOKEN) || [];
    const names = parts.filter(p => p.trim());
    const sub = /^(dude|eli)$/.test(names[0]) && /^[a-z][\w-]*$/i.test(names[1] || '');
    let n = 0;
    return parts.map(p => {
      if (!p.trim()) return text(p);
      return span(kind(p, n++, sub), p);
    });
  };

  const words = body => body.split(QUOTED).flatMap((p, i) => {
    if (!p) return [];
    if (i % 2) return [span(p[0] === '"' ? 'x-str' : 'x-hole', p)];
    return p.split(/(\s+)/).filter(Boolean).map(t => (/^\s+$/.test(t) ? text(t) : span(isPath(t) ? 'x-path' : 'x-words', t)));
  });

  const KIND = {Feature: 'x-feature', Rule: 'x-rule', Scenario: 'x-scenario', 'Scenario Outline': 'x-scenario', Background: 'x-background', Examples: 'x-examples'};
  const heading = (keyword, name, shown = true) => {
    const k = String(keyword).replace(/:$/, '');
    const h = span('x-heading ' + (KIND[k] || ''));
    if (shown) h.append(span('x-kw', k + ':'));
    if (name) h.append(...(shown ? [text(' ')] : []), span('x-title', String(name)));
    return h;
  };

  const tags = list => {
    const all = span('x-tags');
    list.forEach((t, i) => {
      if (i) all.append(text(' '));
      const name = String(t).replace(/^@+/, '');
      const at = name.indexOf(':');
      const pair = span('x-tag');
      if (at < 0) pair.append(span('x-tagname', '@' + name));
      else pair.append(span('x-tagname', '@' + name.slice(0, at)), text(':'), span('x-tagvalue', name.slice(at + 1)));
      all.append(pair);
    });
    return all;
  };

  const step = s => {
    const line = span('x-step');
    const keyword = String(s.keyword || '').trim();
    const body = String(s.text ?? '');
    if (keyword) line.append(span(keyword === '*' ? 'x-star' : 'x-kw', keyword), text(' '));
    if (body.startsWith('>')) line.append(span('x-prompt', '>'), ...command(body.slice(1)));
    else line.append(...words(body));
    return line;
  };

  const table = rows => {
    const pre = el('pre', 'x-table');
    const cells = rows.map(r => r.map(c => String(c ?? '')));
    const cols = Math.max(0, ...cells.map(r => r.length));
    const widths = Array.from({length: cols}, (_, i) => Math.max(0, ...cells.map(r => width(r[i] ?? ''))));
    const head = cells.length > 1 && cols > 1;
    cells.forEach((r, y) => {
      if (y) pre.append(text('\n'));
      pre.append(span('x-bar', '|'));
      for (let i = 0; i < cols; i++) {
        const c = r[i] ?? '';
        const hd = head && y === 0;
        pre.append(text(' '), ...c.split(/(\s+)/).filter(Boolean).map(t => (/^\s+$/.test(t) ? text(t) : span(CHECK.test(core(t)) ? 'x-dcheck' : isPath(t) ? 'x-path' : hd ? 'x-head' : 'x-cell', t))), text(' '.repeat(widths[i] - width(c) + 1)), span('x-bar', '|'));
      }
    });
    return pre;
  };

  const HEAD = /^#{1,6} /;
  const SHELL = /^(\s*)(\$ )(\S+)/;
  const LIST = /^(\s*)(- |\d+\. )/;
  const YAML = /^(\s*)([A-Za-z_][\w-]*)(:)(?= |$)/;
  const NOTE = /(^|\s)#/;
  const URL = /^https?:\/\//;
  const LOC = /^(\S+?)(:\d+(?::\d+)?)?([:,.;]?)$/;
  const NUM = /^\d+(\.\d+)?%?$/;
  const ERR = /^(error|warning|failed|fail)[:,.;]?$/;
  const piece = (tok, kinds) => {
    if (URL.test(tok)) return [span('x-durl', tok)];
    const c = core(tok);
    if (CHECK.test(c)) return [span('x-dcheck', c), text(tok.slice(c.length))];
    const m = tok.match(LOC);
    if (m && isPath(m[1])) {
      const out = [span('x-path', m[1])];
      if (m[2]) out.push(span('x-dline', m[2]));
      if (m[3]) out.push(text(m[3]));
      return out;
    }
    if (ERR.test(tok)) return [span('x-derr', tok)];
    const n = tok.replace(/[:,.;!?]+$/, '');
    const k = kinds && wordKind(n);
    if (k) return [span(k, n), text(tok.slice(n.length))];
    if (NUM.test(n)) return [span('x-dline', n), text(tok.slice(n.length))];
    return [text(tok)];
  };
  const run = (s, kinds) => s.split(/(\s+)/).flatMap(t => (/^\s+$/.test(t) || !t ? [text(t)] : piece(t, kinds)));
  const cells = (body, kinds) => body.split(/("[^"\n]*"?)/).flatMap((p, i) => (i % 2 ? [span('x-dquote', p)] : p ? run(p, kinds) : []));
  const docLine = line => {
    if (HEAD.test(line)) return [span('x-dhead', line)];
    const kinds = line.replace(/[^A-Za-z]/g, '').length <= 80;
    const out = [];
    let rest = line;
    const list = rest.match(LIST);
    if (list) {
      out.push(text(list[1]), span('x-dlist', list[2]));
      rest = rest.slice(list[0].length);
    }
    const shell = rest.match(SHELL);
    if (shell) {
      out.push(text(shell[1]), span('x-dsh', shell[2] + shell[3]));
      rest = rest.slice(shell[0].length);
    }
    const key = rest.match(YAML);
    if (key) {
      out.push(text(key[1]), span('x-dkey', key[2]), span('x-dkey', key[3]));
      rest = rest.slice(key[0].length);
      const note = NOTE.exec(rest);
      if (!note) return [...out, ...cells(rest, kinds)];
      const at = note.index + note[1].length;
      return [...out, ...cells(rest.slice(0, at), kinds), span('x-dnote', rest.slice(at))];
    }
    const lead = kinds && rest.match(LEAD);
    if (lead && ruled(lead[3])) {
      out.push(text(lead[1]), span('x-arg', lead[2]));
      rest = rest.slice(lead[0].length);
    }
    const note = NOTE.exec(rest);
    const at = note ? note.index + note[1].length : -1;
    out.push(...cells(at < 0 ? rest : rest.slice(0, at), kinds));
    if (at >= 0) out.push(span('x-dnote', rest.slice(at)));
    return out;
  };
  const rows = s => {
    const out = span('x-output');
    const total = String(s).split('\n').length;
    String(s).split('\n').forEach((line, k) => {
      const row = span('line');
      row.style.setProperty('--in', String(line.match(/^ */)[0].length));
      row.append(...docLine(line));
      if (k < total - 1) row.append(text('\n'));
      out.append(row);
    });
    return out;
  };
  const doc = (body, cat) => {
    const pre = el('pre', cat ? 'x-doc x-cat x-file' : 'x-doc x-seen');
    const out = rows(body);
    out.lastChild.append(text('\n'));
    pre.append(span('x-fence', '"""'), text('\n'), out, span('x-fence', '"""'));
    return pre;
  };

  const lines = s => (s === '' || s == null ? [] : String(s).split('\n'));
  const cut = (a, b) => {
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0;
    while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    return [p, s];
  };
  const mark = (line, p, s, cls) => {
    const mid = line.slice(p, line.length - s);
    const out = [text(line.slice(0, p))];
    if (mid) out.push(span(cls, mid));
    out.push(text(line.slice(line.length - s)));
    return out;
  };
  const block = rows => {
    const pre = el('pre', 'x-lines');
    rows.forEach((r, k) => {
      if (k) pre.append(text('\n'));
      pre.append(row(r));
    });
    return pre;
  };

  const compare = (expected, actual) => {
    const a = lines(expected), b = lines(actual);
    const n = a.length, m = b.length;
    const t = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const W = [], G = [];
    let i = 0, j = 0, wr = [], gr = [];
    const flush = () => {
      const k = Math.max(wr.length, gr.length);
      for (let x = 0; x < k; x++) {
        const w = wr[x], g = gr[x];
        if (w !== undefined && g !== undefined) {
          const [p, s] = cut(w, g);
          W.push(mark(w, p, s, 'x-want'));
          G.push(mark(g, p, s, 'x-got'));
        } else {
          if (w !== undefined) W.push(mark(w, 0, 0, 'x-want'));
          if (g !== undefined) G.push(mark(g, 0, 0, 'x-got'));
        }
      }
      wr = [];
      gr = [];
    };
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) {
        flush();
        W.push([text(a[i])]);
        G.push([text(b[j])]);
        i++;
        j++;
      } else if (j >= m || (i < n && t[i + 1][j] >= t[i][j + 1])) wr.push(a[i++]);
      else gr.push(b[j++]);
    }
    flush();
    return [block(W), block(G)];
  };

  window.Syntax = {heading, tags, step, table, doc, rows, compare};
})();
}, "cukes");

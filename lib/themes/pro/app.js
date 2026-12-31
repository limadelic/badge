(() => {
let ctx = null;

const HEADS = [["name", "Name"], ["tests", "Tests"], ["time", "Time"]];

function txt(v) {
  return v == null ? "" : String(v);
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function sep() {
  return el("span", "sep", "/");
}

function role(e, name) {
  e.setAttribute("role", name);
  return e;
}

function isLeaf(n) {
  return n.type === "scenario" || n.type === "example";
}

function isShown(n) {
  return n.type === "folder" || n.type === "file";
}

function raw(n) {
  return n.children || [];
}

function count(n) {
  return n.count ?? n.total;
}

function cut(s, k) {
  return /\s/.test(s) ? s : s.split("::").slice(-k).join("::");
}

function short(list) {
  const full = list.map(c => txt(c.name));
  const keep = full.map(() => 1);
  let again = true;
  while (again) {
    again = false;
    const shown = full.map((s, i) => cut(s, keep[i]));
    full.forEach((s, i) => {
      const clash = full.some((t, j) => t !== s && shown[j] === shown[i]);
      const twin = full.filter(t => t === s).length > 1;
      if (clash && !twin && keep[i] < s.split("::").length) {
        keep[i]++;
        again = true;
      }
    });
  }
  list.forEach((c, i) => (c.shown = cut(full[i], keep[i])));
}

function shown(n) {
  return n.shown ?? txt(n.name);
}

function chain(n) {
  const up = [];
  for (let p = n; p; p = p.up) {
    if (!up.length || txt(up[0].name) !== txt(p.name)) up.unshift(p);
  }
  return up;
}

function trail(n) {
  return chain(n.up).map(shown);
}

function owner(n) {
  return !n || isShown(n) ? n : owner(n.up);
}

function unfold(n) {
  for (let p = n.up; p; p = p.up) ctx.view.open.add(p.path);
  if (n.type === "folder") ctx.view.open.add(n.path);
}

function prepare(n, up) {
  n.up = up;
  n.path = up ? `${up.path}/${txt(n.name)}` : txt(n.name);
  ctx.byPath.set(n.path, n);
  if (isLeaf(n)) {
    n.total = 1;
    n.fails = Number(n.status === "failed");
    n.pends = Number(n.status === "pending");
  } else {
    n.total = 0;
    n.fails = 0;
    n.pends = 0;
    for (const c of raw(n)) {
      prepare(c, n);
      n.total += c.total;
      n.fails += c.fails;
      n.pends += c.pends;
    }
    short(raw(n));
    if (n.fails && !ctx.view.seen.has(n.path)) ctx.view.open.add(n.path);
  }
  ctx.view.seen.add(n.path);
}

function hits(n, q) {
  return txt(n.name).toLowerCase().includes(q) || raw(n).some(c => hits(c, q));
}

function flaggedLeaves(nodes, out = []) {
  for (const n of nodes) {
    if (!isLeaf(n)) flaggedLeaves(raw(n), out);
    else if (n.fails || n.pends) out.push(n);
  }
  return out;
}

function rank(n) {
  return n.fails ? 0 : n.pends ? 1 : 2;
}

function order(list, inAll) {
  const { key, dir } = ctx.sort;
  const value = n => key === "name" ? shown(n) : key === "tests" ? n.total : (n.seconds ?? -1);
  const group = n => inAll && isLeaf(n) && n.fails ? 0 : 1;
  return list.slice().sort((a, b) => {
    if (group(a) !== group(b)) return group(a) - group(b);
    if (!key) return rank(a) - rank(b);
    if (value(a) === value(b)) return 0;
    return (value(a) > value(b) ? 1 : -1) * dir;
  });
}

function candidates() {
  const q = ctx.view.query.trim().toLowerCase();
  const list = ctx.at ? raw(ctx.at) : [...flaggedLeaves(ctx.tree), ...ctx.tree];
  return list.filter(n => !q || hits(n, q));
}

function figure(kind, v, words) {
  const part = el("span", kind, String(v));
  if (words) part.append(el("span", "word", ` ${kind}`));
  return part;
}

function tally(box, fails, pends, total, words) {
  const parts = [];
  if (fails) parts.push(figure("failed", fails, words));
  if (pends) parts.push(figure("pending", pends, words));
  parts.forEach((part, i) => {
    if (i) box.append(", ");
    box.append(part);
  });
  box.append(parts.length ? ` of ${total}` : String(total));
  return box;
}

function jump(status, text) {
  const a = el("a", status, text);
  a.href = "#";
  a.dataset.act = "reveal";
  a.dataset.status = status;
  return a;
}

function answer(p) {
  if (!ctx.total) {
    p.textContent = "0 tests";
    return;
  }
  const passed = ctx.total - ctx.fails - ctx.pends;
  if (!ctx.fails && !ctx.pends) p.append(el("span", "lead"));
  const parts = [];
  if (ctx.fails) parts.push(jump("failed", `${ctx.fails} failed`));
  if (ctx.pends) parts.push(jump("pending", `${ctx.pends} pending`));
  if (passed) parts.push(`${passed} passed`);
  parts.forEach((part, i) => {
    if (i) p.append(", ");
    p.append(part);
  });
}

function when(data) {
  const parts = [];
  if (data.repo) parts.push(txt(data.repo));
  if (data.seconds != null) parts.push(`${Math.round(data.seconds)} seconds`);
  return parts.join(", ");
}

function tabs(current) {
  const nav = el("nav", "tabs");
  for (const kind of ["cukes", "specs"]) {
    const a = el("a", "tab", kind[0].toUpperCase() + kind.slice(1));
    if (kind === current) {
      a.href = window.other(kind);
      a.setAttribute("aria-current", "page");
    } else {
      window.linkOther(a, kind);
    }
    nav.append(a);
  }
  return nav;
}

function visible(nodes, level, rows) {
  for (const n of nodes.filter(isShown)) {
    rows.push([n, level]);
    if (ctx.view.open.has(n.path)) visible(raw(n), level + 1, rows);
  }
}

function leftRow(n, level) {
  const on = n ? n === owner(ctx.at) : !ctx.at;
  const row = el("button", on ? "row chosen" : "row");
  row.type = "button";
  row.dataset.act = "pick";
  row.dataset.path = n ? n.path : "";
  row.style.paddingLeft = `${12 + level * 16}px`;
  const foldable = Boolean(n) && raw(n).some(isShown);
  const caret = el("span", foldable && ctx.view.open.has(n.path) ? "caret open" : "caret");
  if (foldable) {
    caret.dataset.act = "fold";
    caret.dataset.path = n.path;
  }
  row.append(caret);
  const name = el("span", "name", n ? shown(n) : "All");
  name.title = n ? txt(n.name) : "All";
  row.append(name);
  const failed = n ? n.fails : ctx.fails;
  const pends = n ? n.pends : ctx.pends;
  const total = n ? count(n) : ctx.total;
  row.append(tally(el("span", "figs small"), failed, pends, total, false));
  return row;
}

function drawLeft() {
  const rows = [];
  visible(ctx.tree, 0, rows);
  ctx.left.textContent = "";
  ctx.left.append(leftRow(null, 0));
  rows.forEach(([n, level]) => ctx.left.append(leftRow(n, level)));
}

function mark(n) {
  const status = n.status ?? "passed";
  const box = el("span", `state ${status}`);
  box.append(el("span", "dot"));
  if (status !== "passed") box.append(el("span", "word", status));
  return box;
}

function secs(s) {
  const text = Number(s).toFixed(2);
  return s > 0 && text === "0.00" ? "< 0.01 s" : `${text} s`;
}

function detail(n, cols) {
  const tr = role(el("tr", "detail"), "row");
  const td = role(el("td"), "cell");
  td.colSpan = cols;
  const ol = el("ol", "steps");
  for (const s of n.steps) {
    const li = el("li", "step");
    li.append(el("span", "kw", txt(s.keyword).trim()), el("span", "text", txt(s.text)));
    if (s.status === "failed" || s.status === "skipped") li.append(el("span", `word ${s.status}`, s.status));
    if (s.doc) li.append(el("pre", "doc", s.doc));
    ol.append(li);
  }
  td.append(ol);
  tr.append(td);
  return tr;
}

function line(n, max, inAll, tests) {
  const leaf = isLeaf(n);
  const tr = role(el("tr", `line ${leaf ? "test" : "folder"}${leaf && n.fails ? " bad" : ""}`), "row");
  if (leaf) tr.dataset.status = n.status ?? "passed";
  tr.tabIndex = 0;
  tr.dataset.act = "open";
  tr.dataset.path = n.path;
  const cell = role(el("td", "cell"), "cell");
  cell.colSpan = leaf && tests ? 2 : 1;
  const head = el("div", "head-line");
  if (leaf) head.append(mark(n));
  const label = el("span", "label", shown(n));
  label.title = txt(n.name);
  head.append(label);
  cell.append(head);
  if (inAll && leaf) cell.append(el("div", "path", trail(n).join(" / ")));
  if (n.error) cell.append(el("pre", "error", n.error));
  const num = role(el("td", "num"), "cell");
  if (!leaf) tally(num, n.fails, n.pends, count(n), true);
  const clock = role(el("td", "clock"), "cell");
  if (n.seconds != null) {
    const share = max ? (n.seconds / max) * 100 : 0;
    const track = el("span", "track");
    const b = el("span", "bar");
    b.style.width = `${share}%`;
    track.append(b);
    clock.append(track, el("span", "sec", secs(n.seconds)));
  }
  tr.append(cell);
  if (tests && !leaf) tr.append(num);
  tr.append(clock);
  return tr;
}

function drawHeads(tests) {
  for (const [key, label] of HEADS) {
    const th = ctx.heads.get(key);
    const arrow = ctx.sort.key !== key ? "" : ctx.sort.dir > 0 ? " ↑" : " ↓";
    th.hidden = key === "tests" && !tests;
    th.querySelector("button").textContent = label + arrow;
  }
}

function drawTable() {
  const found = candidates();
  const tests = !found.length || found.some(isShown);
  if (!tests && ctx.sort.key === "tests") ctx.sort = { key: null, dir: 1 };
  const rows = order(found, !ctx.at);
  const max = Math.max(0, ...rows.map(n => n.seconds ?? 0));
  ctx.body.textContent = "";
  drawHeads(tests);
  rows.forEach(n => {
    ctx.body.append(line(n, max, !ctx.at, tests));
    if (isLeaf(n) && n.steps && ctx.view.open.has(n.path)) ctx.body.append(detail(n, tests ? 3 : 2));
  });
  const q = ctx.view.query.trim();
  ctx.none.textContent = `No test matches "${q}".`;
  ctx.none.hidden = !q || rows.length > 0;
}

function crumb(n) {
  const b = el("button", "crumb", shown(n));
  b.type = "button";
  b.dataset.act = "pick";
  b.dataset.path = n.path;
  return b;
}

function heading() {
  ctx.title.textContent = "";
  if (!ctx.at) {
    ctx.title.textContent = "All";
    return;
  }
  const home = el("span", "home-part");
  const all = el("button", "home", "All");
  all.type = "button";
  all.dataset.act = "pick";
  all.dataset.path = "";
  home.append(all, sep());
  ctx.title.append(home);
  const parts = chain(ctx.at);
  parts.forEach((part, i) => {
    if (i) ctx.title.append(sep());
    if (i < parts.length - 1) ctx.title.append(crumb(part));
    else ctx.title.append(el("span", "crumb last", shown(part)));
  });
}

function draw() {
  heading();
  drawLeft();
  drawTable();
}

function choose(path) {
  ctx.at = path ? ctx.byPath.get(path) : null;
  ctx.view.chosen = ctx.at ? ctx.at.path : null;
  if (ctx.at) unfold(ctx.at);
  draw();
}

function reveal(status) {
  ctx.find.value = "";
  ctx.view.query = "";
  choose(null);
  const target = ctx.body.querySelector(`tr.line.test[data-status="${status}"]`);
  target.scrollIntoView({ block: "center" });
  target.focus();
}

function toggle(path) {
  if (ctx.view.open.has(path)) ctx.view.open.delete(path);
  else ctx.view.open.add(path);
}

function openRow(path) {
  const n = ctx.byPath.get(path);
  if (!isLeaf(n)) choose(path);
  else if (n.steps) {
    toggle(path);
    drawTable();
  }
}

function sortBy(key) {
  const now = ctx.sort;
  const first = key === "name" ? 1 : -1;
  ctx.sort = now.key !== key ? { key, dir: first } : now.dir === first ? { key, dir: -first } : { key: null, dir: 1 };
  drawTable();
}

function onInput() {
  ctx.view.query = ctx.find.value;
  drawTable();
}

function onClick(e) {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const { act, path } = t.dataset;
  if (act === "pick") choose(path);
  if (act === "fold") {
    toggle(path);
    drawLeft();
  }
  if (act === "open") openRow(path);
  if (act === "sort") sortBy(t.dataset.key);
  if (act === "reveal") {
    e.preventDefault();
    reveal(t.dataset.status);
  }
}

function onKey(e) {
  if (e.key === "/" && !e.target.matches("input, textarea")) {
    e.preventDefault();
    ctx.find.focus();
    return;
  }
  if (e.target === ctx.find && e.key === "ArrowDown") {
    e.preventDefault();
    ctx.body.querySelector("tr.line")?.focus();
    return;
  }
  const rows = [...ctx.body.querySelectorAll("tr.line")];
  const at = rows.indexOf(e.target);
  if (at < 0) return;
  if (e.key === "Enter") e.target.click();
  else if (e.key === "ArrowDown") rows[at + 1]?.focus();
  else if (e.key === "ArrowUp") (at ? rows[at - 1] : ctx.find).focus();
  else return;
  e.preventDefault();
}

function mount(root, report, view) {
  unmount();
  const data = report || {};
  view = view || {};
  view.open ??= new Set();
  view.seen ??= new Set();
  view.query ??= "";
  ctx = { root, view, tree: data.tree || [], at: null, sort: { key: null, dir: 1 }, byPath: new Map(), heads: new Map() };
  ctx.tree.forEach(n => prepare(n, null));
  ctx.at = ctx.byPath.get(view.chosen) ?? null;
  if (ctx.at) unfold(ctx.at);
  ctx.fails = ctx.tree.reduce((sum, n) => sum + n.fails, 0);
  ctx.pends = ctx.tree.reduce((sum, n) => sum + n.pends, 0);
  ctx.total = data.total ?? ctx.tree.reduce((sum, n) => sum + n.total, 0);

  const main = el("main", "pro");
  main.dataset.kind = txt(data.kind);
  const top = el("header", "top");
  const ans = el("p", "answer");
  answer(ans);
  top.append(ans);
  const meta = when(data);
  if (meta) top.append(el("p", "small", meta));
  top.append(tabs(data.kind));

  const body = el("div", "body");
  ctx.left = el("nav", "left");
  const right = el("section", "right");
  const paneHead = el("div", "pane-head");
  ctx.title = el("h2", "title");
  paneHead.append(ctx.title);
  ctx.find = el("input", "find");
  ctx.find.type = "search";
  ctx.find.placeholder = matchMedia("(max-width: 759px)").matches ? "Filter tests" : "Filter tests, / to focus";
  ctx.find.setAttribute("aria-label", "Filter tests");
  ctx.find.value = view.query;
  ctx.none = el("p", "none");
  ctx.none.hidden = true;
  const table = role(el("table", "table"), "table");
  const thead = role(el("thead"), "rowgroup");
  const headRow = role(el("tr"), "row");
  for (const [key] of HEADS) {
    const th = role(el("th", key), "columnheader");
    const b = el("button", "sort");
    b.type = "button";
    b.dataset.act = "sort";
    b.dataset.key = key;
    th.append(b);
    headRow.append(th);
    ctx.heads.set(key, th);
  }
  thead.append(headRow);
  ctx.body = role(el("tbody"), "rowgroup");
  table.append(thead, ctx.body);
  right.append(paneHead, ctx.find, ctx.none, table);
  body.append(ctx.left, right);
  main.append(top, body);
  root.append(main);
  ctx.main = main;

  ctx.find.addEventListener("input", onInput);
  root.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  draw();
}

function unmount() {
  if (!ctx) return;
  ctx.find.removeEventListener("input", onInput);
  ctx.root.removeEventListener("click", onClick);
  document.removeEventListener("keydown", onKey);
  ctx.root.textContent = "";
  ctx = null;
}

(window.THEMES ??= {}).pro = { mount, unmount };
})();

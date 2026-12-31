(() => {
const kinds = {
  cukes: { label: "the cukes", other: "specs", otherLabel: "the specs", find: "Find a scenario" },
  specs: { label: "the specs", other: "cukes", otherLabel: "the cukes", find: "Find a spec" }
};

let ctx = null;

function txt(v) {
  return v == null ? "" : String(v);
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function isLeaf(n) {
  return n.type === "scenario" || n.type === "example";
}

function raw(n) {
  return n.children || [];
}

function sorted(list) {
  return list.slice().sort((a, b) => Number(b.hot) - Number(a.hot));
}

function kids(n) {
  return sorted(raw(n));
}

function query() {
  return ctx.find.value.trim().toLowerCase();
}

function hits(n, q) {
  return txt(n.name).toLowerCase().includes(q) || raw(n).some(c => hits(c, q));
}

function prepare(n, parent) {
  const name = txt(n.name);
  n.path = parent === null ? name : `${parent}/${name}`;
  if (isLeaf(n)) {
    n.total = 1;
    n.fails = Number(n.status === "failed");
    n.pends = Number(n.status === "pending");
  } else {
    n.total = 0;
    n.fails = 0;
    n.pends = 0;
    for (const c of raw(n)) {
      prepare(c, n.path);
      n.total += c.total;
      n.fails += c.fails;
      n.pends += c.pends;
    }
    short(raw(n));
  }
  n.hot = n.fails > 0;
  if (n.hot && !ctx.view.seen.has(n.path)) ctx.view.open.add(n.path);
  ctx.view.seen.add(n.path);
}

function full(n) {
  return !isLeaf(n) && n.fails === 0 && n.pends === 0 && n.total > 0;
}

function count(n) {
  return n.count ?? n.total;
}

function cut(s, k) {
  return s.split("::").slice(-k).join("::");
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
  list.forEach((c, i) => c.shown = cut(full[i], keep[i]));
}

function shown(n) {
  return n.shown ?? txt(n.name);
}

function tip(n) {
  const parts = [];
  if (shown(n) !== txt(n.name)) parts.push(txt(n.name));
  if (full(n)) parts.push(`${count(n)}, all passed`);
  return parts.join(", ");
}

function plain(e, s) {
  s.split("::").forEach((p, i, all) => {
    e.append(p);
    if (i < all.length - 1) e.append("::", el("wbr"));
  });
}

function fill(e, text, q, tail = e, cut = text.length) {
  const lower = text.toLowerCase();
  const hits = [];
  if (q) for (let at = lower.indexOf(q); at >= 0; at = lower.indexOf(q, at + q.length)) hits.push(at);
  const edges = [...new Set([0, cut, text.length, ...hits.flatMap(at => [at, at + q.length])])].sort((a, b) => a - b);
  for (let i = 0; i < edges.length - 1; i++) {
    const from = edges[i];
    const to = edges[i + 1];
    const box = from >= cut ? tail : e;
    if (hits.some(at => at <= from && to <= at + q.length)) box.append(el("u", null, text.slice(from, to)));
    else plain(box, text.slice(from, to));
  }
}

function fmt(s) {
  return `${Number(s).toFixed(2)} s`;
}

function flagOf(n) {
  if (!isLeaf(n)) return null;
  if (n.status === "failed") return el("span", "flag failed", "failed");
  if (n.status === "pending") return el("span", "flag pending", "not yet");
  return null;
}

function stepFlag(s) {
  if (s.status === "failed") return el("span", "stepflag failed", "failed");
  if (s.status === "skipped") return el("span", "stepflag skipped", "skipped");
  return null;
}

function figures(n) {
  if (isLeaf(n)) return n.seconds == null ? [] : [el("span", "small time", fmt(n.seconds))];
  const parts = [];
  if (n.fails) parts.push(el("span", "small failed", `${n.fails} failed`));
  if (n.pends) parts.push(el("span", "small pending", `${n.pends} not yet`));
  const of = n.fails || n.pends ? "of " : "";
  parts.push(el("span", "count", `${of}${txt(count(n))}`));
  return parts;
}

function steps(n) {
  if (!(n.steps && n.steps.length) && !n.error) return null;
  const box = el("div", "body steps");
  let placed = false;
  for (const s of n.steps || []) {
    const word = txt(s.keyword).trim();
    const kw = el("span", "kw", word);
    const tx = el("div", "tx");
    const flag = stepFlag(s);
    if (flag) (word ? kw : tx).prepend(flag);
    tx.append(el("span", "text", txt(s.text)));
    if (s.doc) tx.append(el("pre", "doc", s.doc));
    if (n.error && !placed && s.status === "failed") {
      tx.append(el("pre", "error", n.error));
      placed = true;
    }
    const step = el("div", "step");
    step.append(kw, tx);
    box.append(step);
  }
  if (n.error && !placed) box.append(el("pre", "error", n.error));
  return box;
}

function example(n, depth, q) {
  const li = el("li", "example");
  li.dataset.path = n.path;
  li.tabIndex = -1;
  li.style.setProperty("--depth", depth);
  if (n.status === "failed") li.classList.add("failed");
  const flag = flagOf(n);
  if (flag) li.append(flag);
  const name = el("span", "name");
  fill(name, shown(n), q);
  const title = el("span", "title");
  title.append("– ", name);
  li.append(title);
  if (n.seconds >= 0.1) li.append(el("span", "small time", fmt(n.seconds)));
  if (n.error) li.append(el("pre", "error", n.error));
  return li;
}

function entry(c, level, q) {
  if (c.type === "group") {
    const g = el("div", "group");
    g.style.setProperty("--depth", level);
    const head = el("div", "head");
    fill(head, shown(c), q);
    g.append(head);
    raw(c).filter(k => !q || hits(k, q)).forEach(k => g.append(entry(k, level + 1, q)));
    return g;
  }
  if (c.type === "example") return example(c, level, q);
  return node(c, level, q);
}

function index(n, depth, q) {
  const box = el("div", "body index");
  kids(n).filter(c => !q || hits(c, q)).forEach((c, i) => {
    if (i === 0 && c.type === "group" && txt(c.name) === txt(n.name)) {
      raw(c).filter(k => !q || hits(k, q)).forEach(k => box.append(entry(k, depth + 1, q)));
    } else {
      box.append(entry(c, depth + 1, q));
    }
  });
  return box;
}

function body(n, depth, q) {
  if (n.type === "scenario") return steps(n);
  if (raw(n).some(c => c.type === "group" || c.type === "example")) return index(n, depth, q);
  const ul = el("ul", "body");
  kids(n).filter(c => !q || hits(c, q)).forEach(c => ul.append(node(c, depth + 1, q)));
  return ul;
}

function isOpen(n) {
  return Boolean(query()) || ctx.view.open.has(n.path);
}

function node(n, depth, q) {
  if (n.type === "example") return example(n, depth, q);
  const li = el("li", "node");
  li.style.setProperty("--depth", depth);
  const flag = flagOf(n);
  if (flag) li.append(flag);
  const leaf = isLeaf(n);
  const row = el("button");
  row.type = "button";
  row.dataset.path = n.path;
  row.className = `row ${leaf ? "test" : "folder"}${depth === 0 ? " top" : ""}`;
  const title = tip(n);
  if (title) row.title = title;
  const name = el("span", "name");
  const words = el("span", "words");
  const last = el("span", "last");
  const text = shown(n);
  fill(words, text, q, last, text.lastIndexOf(" ") + 1);
  last.append(el("span", "mark", "›"));
  words.append(last);
  name.append(words);
  const leader = el("span", "leader");
  leader.setAttribute("aria-hidden", "true");
  row.append(name, leader, ...figures(n));
  const open = isOpen(n);
  row.setAttribute("aria-expanded", String(open));
  row.addEventListener("click", () => toggle(li, row, n, depth));
  li.append(row);
  const b = open ? body(n, depth, q) : null;
  if (b) li.append(b);
  return li;
}

function toggle(li, row, n, depth) {
  const q = query();
  if (ctx.view.open.has(n.path)) ctx.view.open.delete(n.path);
  else ctx.view.open.add(n.path);
  const open = Boolean(q) || ctx.view.open.has(n.path);
  row.setAttribute("aria-expanded", String(open));
  [...li.children].filter(c => c.classList.contains("body")).forEach(c => c.remove());
  const b = open ? body(n, depth, q) : null;
  if (b) li.append(b);
}

function draw() {
  const q = query();
  ctx.list.textContent = "";
  sorted(ctx.tree).forEach(n => {
    if (!q || hits(n, q)) ctx.list.append(node(n, 0, q));
  });
  ctx.none.textContent = `No scenario has “${ctx.find.value.trim()}”.`;
  ctx.none.hidden = !q || ctx.list.children.length > 0;
}

function onInput() {
  ctx.view.query = ctx.find.value;
  draw();
}

function firstWith(list, status, chain = []) {
  for (const n of sorted(list)) {
    const way = [...chain, n];
    if (isLeaf(n) && n.status === status) return way;
    const hit = !isLeaf(n) && firstWith(raw(n), status, way);
    if (hit) return hit;
  }
  return null;
}

function reveal(status) {
  const way = firstWith(ctx.tree, status);
  if (!way) return;
  ctx.find.value = "";
  ctx.view.query = "";
  way.forEach(n => ctx.view.open.add(n.path));
  draw();
  const at = way.at(-1).path;
  const target = [...ctx.list.querySelectorAll("[data-path]")].find(e => e.dataset.path === at);
  target.scrollIntoView({ block: "center", behavior: "instant" });
  target.focus();
}

function jump(text, cls, status) {
  const a = el("a", cls, text);
  a.href = "#";
  a.addEventListener("click", e => {
    e.preventDefault();
    reveal(status);
  });
  return a;
}

function answer(p, data) {
  if (data.failed) p.append(jump(`${data.failed} failed`, "failed", "failed"), ", ");
  if (data.pending) p.append(jump(`${data.pending} not yet`, "pending", "pending"), ", ");
  if (data.passed != null) p.append(`${data.passed} passed`);
}

function when(data) {
  const parts = [];
  if (data.seconds != null) parts.push(`${Math.floor(data.seconds)} seconds`);
  const date = new Date(data.date);
  if (data.date && !isNaN(date)) parts.push(date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }));
  return parts.join(", ");
}

function mount(root, report, view) {
  unmount();
  const data = report || {};
  const kind = kinds[data.kind] || { label: "", find: "Find a scenario" };
  view = view || {};
  view.open ??= new Set();
  view.seen ??= new Set();
  view.query ??= "";
  ctx = { root, view, tree: data.tree || [] };
  ctx.tree.forEach(n => prepare(n, null));

  root.textContent = "";
  const main = el("main");
  main.className = data.kind || "";
  const masthead = el("header", "masthead");
  masthead.append(el("p", "small", [txt(data.repo), kind.label].filter(Boolean).join(", ")));
  const ans = el("p", "answer");
  answer(ans, data);
  masthead.append(ans, el("p", "small", when(data)));

  const search = el("div", "search");
  const find = el("input");
  find.type = "search";
  find.placeholder = kind.find;
  find.setAttribute("aria-label", kind.find);
  find.value = view.query;
  const link = el("a");
  if (kind.other) {
    link.textContent = kind.otherLabel;
    link.href = window.other?.(kind.other) ?? `../${kind.other}.html`;
  } else {
    link.hidden = true;
  }
  search.append(find, link);

  const none = el("p", "none");
  none.hidden = true;
  const list = el("ul", "contents");
  main.append(masthead, search, none, list);
  root.append(main);
  ctx.find = find;
  ctx.list = list;
  ctx.none = none;
  find.addEventListener("input", onInput);
  draw();
}

function unmount() {
  if (!ctx) return;
  if (ctx.find) ctx.find.removeEventListener("input", onInput);
  ctx.root.textContent = "";
  ctx = null;
}

(window.THEMES ??= {}).classic = { mount, unmount };
})();

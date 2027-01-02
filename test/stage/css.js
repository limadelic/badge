const fs = require('fs');
const path = require('path');

const parseSel = s => {
  const parts = s.trim().split(/\s+/).filter(Boolean).filter(t => t !== '>');
  return parts.map(t => {
    const m = /^([a-z][\w-]*)?((?:\.[\w-]+)*)$/i.exec(t);
    if (!m) return null;
    return { tag: m[1] ? m[1].toLowerCase() : null, classes: m[2] ? m[2].slice(1).split('.') : [] };
  });
};

const parseBlock = (css, out, media, w) => {
  let pos = 0;
  while (pos < css.length) {
    const open = css.indexOf('{', pos);
    if (open < 0) break;
    const prelude = css.slice(pos, open).trim();
    let depth = 1, k = open + 1;
    while (depth && k < css.length) { if (css[k] === '{') depth++; else if (css[k] === '}') depth--; k++; }
    const body = css.slice(open + 1, k - 1);
    if (prelude.startsWith('@media')) parseBlock(body, out, media && mediaOk(prelude, w), w);
    else if (!prelude.startsWith('@') && media) for (const sel of prelude.split(',')) out.push({ sel: sel.trim(), decls: decls(body) });
    pos = k;
  }
  return out;
};

const decls = body => body.split(';').map(d => d.trim()).filter(Boolean).map(d => {
  const k = d.indexOf(':');
  return { prop: d.slice(0, k).trim(), value: d.slice(k + 1).trim().replace(/\s*!important$/, ''), important: /!important$/.test(d) };
});

const mediaOk = (q, w = 390) => {
  const max = /max-width:\s*(\d+)px/.exec(q);
  const min = /min-width:\s*(\d+)px/.exec(q);
  if (max && w > Number(max[1])) return false;
  if (min && w < Number(min[1])) return false;
  return !/reduce/.test(q);
};

const loadRules = (files, w = 390) => {
  const rules = [];
  files.forEach((f, fi) => {
    const css = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const out = parseBlock(css, [], true, w);
    out.forEach((r, ri) => rules.push({ ...r, order: fi * 100000 + ri, file: path.basename(f) }));
  });
  return rules;
};

const matchChain = (sels, chain) => {
  let ci = chain.length - 1;
  for (let si = sels.length - 1; si >= 0; si--) {
    const s = sels[si];
    if (!s) return null;
    if (si === sels.length - 1) {
      if (!compound(s, chain[ci])) return false;
      ci--;
      continue;
    }
    while (ci >= 0 && !compound(s, chain[ci])) ci--;
    if (ci < 0) return false;
    ci--;
  }
  return true;
};

const compound = (c, el) => (!c.tag || el.tag === c.tag) && c.classes.every(k => (el.classes || []).includes(k));

const spec = sel => {
  const parts = parseSel(sel);
  if (parts.some(p => !p)) return null;
  const cls = parts.reduce((n, p) => n + p.classes.length, 0);
  const tag = parts.filter(p => p.tag).length;
  return [cls, tag];
};

const cascade = (rules, chain, prop) => {
  let best = null;
  for (const r of rules) {
    const sp = spec(r.sel);
    if (!sp) continue;
    const sels = parseSel(r.sel);
    if (!matchChain(sels, chain)) continue;
    for (const d of r.decls) {
      if (d.prop !== prop) continue;
      const key = [d.important ? 1 : 0, sp[0], sp[1], r.order];
      if (!best || cmp(key, best.key) >= 0) best = { key, value: d.value, file: r.file, sel: r.sel };
    }
  }
  return best;
};

const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

module.exports = { loadRules, cascade, matchChain, decls, mediaOk, parseSel };

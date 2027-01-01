const fs = require('fs');
const path = require('path');
const { boot } = require(path.join(__dirname, 'shared', 'sandbox'));

const [theme, runName, stepArg, stageArg] = process.argv.slice(2);
const STAGE = stageArg || path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const RUN = path.join(__dirname, 'shared', 'run.json');
const BAR = 48, LEFT = 300, SAFE = 0.62, WORD_PX = 26, WORD_H = 39;
const step = Number(stepArg);
const range = (a, b, s) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s);
const WIDTHS = range(900, 2560, step);
const HEIGHTS = range(500, 1440, step);
const SCROLLBARS = [0, 15];

const BAND = W => Math.min(460, Math.max(260, 380 + (W - 1280) * 0.125));
const band = (theme, W, H) => H <= 860 ? (theme === 'matrix' ? 240 : Math.max(292, 0.175 * W)) : BAND(W);
const pageTop = (theme, W, H, walled) => BAR + (walled && theme === 'matrix' ? 0.222 * W + 16 : band(theme, W, H));
const verdictBottom = (theme, W, H, walled) => pageTop(theme, W, H, walled) - (theme === 'matrix' ? (walled ? 17 : 40) : 8);

const inside = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};

const geo = st => ({
  media: () => false,
  box: () => ({ scrollHeight: 0, clientHeight: 0 }),
  rect: e => {
    if (e.tag === 'header') return { left: 0, top: 0, right: st.W, bottom: BAR, width: st.W, height: BAR };
    if (e.className === 'monitors') return { left: 0, top: 0, right: st.W, bottom: st.H, width: st.W, height: st.H };
    if (e.className === 'page') {
      const t = pageTop(st.theme, st.W, st.H, st.walled());
      return { left: 0, top: t, right: st.W, bottom: t + 2000, width: st.W, height: 2000 };
    }
    if (e.className === 'verdict') {
      const walled = st.walled();
      const bottom = verdictBottom(st.theme, st.W, st.H, walled);
      const left = walled ? 32 : 444;
      return { left, right: left + 379, top: bottom - (walled ? 31 : 70), bottom, width: 379, height: walled ? 31 : 70 };
    }
    return undefined;
  }
});

const textBoxes = (M, s, q) => {
  const box = M.flat(q), t = M.homography(box.width, box.height, q);
  const pad = parseFloat(s.style.paddingTop) || 0;
  const [num, word] = s.children;
  const size = parseFloat(num.style.fontSize);
  const nw = String(num.textContent).length * SAFE * size;
  const ww = String(word.textContent).length * SAFE * WORD_PX;
  const top = pad + (box.height - pad - (size + WORD_H)) / 2;
  const rect = (w, y, h) => {
    const x = (box.width - w) / 2;
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  };
  return [rect(nw, top, size), rect(ww, top + size, WORD_H)].map(r => r.map(([x, y]) => M.map(t, x, y)));
};

const base = JSON.parse(fs.readFileSync(RUN, 'utf8'));
const data = runName === 'pass' ? { ...base, passed: 300, failed: 0, pending: 0 } : { ...base, passed: 299, failed: 1, pending: 0 };

const open = (st, W, H, scrollbar) => {
  const sb = boot(STAGE, RUN, 'cukes', geo(st));
  st.walled = () => sb.root().classList.contains('walled');
  sb.s.innerWidth = W;
  sb.s.innerHeight = H;
  sb.s.scrollBar = scrollbar;
  sb.mount(theme, data);
  sb.made().filter(e => /^screen( |$)/.test(String(e.className))).forEach(s => s.children.forEach(c => { c.textContent = String(c.textContent); }));
  return sb;
};

const stat = { windows: 0, four: 0, none: 0, underOn: 0, classicBar: 0, breaks: [], noneWins: [], fourWins: [] };

const check = (sb, st, M, wall, W, H, scrollbar) => {
  const cw = W - scrollbar;
  Object.assign(sb.s, { innerWidth: W, innerHeight: H, scrollBar: scrollbar });
  Object.assign(st, { W: cw, H });
  sb.fire('resize', {});
  sb.advance(16);
  stat.windows++;
  const at = (cat, detail) => stat.breaks.push({ W, H, cw, cat, detail });
  const screens = sb.made().filter(e => /^screen( |$)/.test(String(e.className)));
  const qs = M.place(wall, cw, H);
  const count = screens.filter(s => s.style.visibility === 'visible').length;
  const walled = sb.root().classList.contains('walled');
  const v = sb.made().find(e => e.className === 'verdict').getBoundingClientRect();
  const whole = v.left >= 0 && v.right <= cw && v.top >= BAR && v.bottom <= H;
  const inWin = ([x, y]) => x >= 0 && x <= cw && y >= BAR && y <= H;
  const textIn = screens.every((s, i) => textBoxes(M, s, qs[i]).every(b => b.every(p => inside(p, qs[i]) && inWin(p))));
  if (count === 4) { stat.four++; stat.fourWins.push([W, H]); }
  if (count === 0) { stat.none++; stat.noneWins.push([W, H]); }
  if (count === 4 && !textIn) at('a', 'text box outside glass or window or bar');
  else if (count === 0 && !whole) at('a', 'none shows, verdict cut');
  else if (count !== 0 && count !== 4) at('a', `${count} of 4 shown`);
  const left = H - verdictBottom(theme, cw, H, walled);
  const under = sb.root().classList.contains('under');
  if (under) stat.underOn++;
  if (under !== (count === 4 && left >= LEFT)) at('b', `under ${under}, ${count} shown, ${left.toFixed(1)} px left`);
  let cut = 0;
  if (count === 4) {
    M.frames(wall, cw, H).forEach(f => {
      const xs = f.map(p => p[0]), ys = f.map(p => p[1]);
      if (Math.min(...ys) < BAR) { if (theme === 'matrix') at('c', 'frame cut by bar'); else stat.classicBar++; cut++; }
      if (theme !== 'matrix') return;
      if (Math.min(...xs) < 0) { at('c', 'frame cut by left edge'); cut++; }
      if (Math.max(...xs) > cw) { at('c', 'frame cut by right edge'); cut++; }
    });
  }
};

const t0 = Date.now();
const st = { theme, W: 0, H: 0 };
const sb = open(st, WIDTHS[0], HEIGHTS[0], 0);
for (const sc of SCROLLBARS) for (const W of WIDTHS) for (const H of HEIGHTS) {
  check(sb, st, sb.s.Monitors, sb.s.WALLS[theme], W, H, sc);
}

const cats = ['a', 'b', 'c'].map(c => {
  const list = stat.breaks.filter(b => b.cat === c);
  if (!list.length) return `${c}: 0`;
  const ws = list.map(b => b.W), hs = list.map(b => b.H), cws = list.map(b => b.cw);
  return `${c}: ${list.length} (W ${Math.min(...ws)}-${Math.max(...ws)}, H ${Math.min(...hs)}-${Math.max(...hs)}, cw ${Math.min(...cws)}-${Math.max(...cws)}, e.g. W ${list[0].W} cw ${list[0].cw} H ${list[0].H} ${list[0].detail})`;
});
console.log(`${theme} ${runName} step ${step}: windows ${stat.windows}, four ${stat.four}, none ${stat.none}, under on ${stat.underOn}, classic frame under bar ${stat.classicBar}`);
console.log(cats.join('\n'));
if (stat.none) console.log(`none min W ${Math.min(...stat.noneWins.map(p => p[0]))} H ${Math.min(...stat.noneWins.map(p => p[1]))}; four max W ${Math.max(...stat.fourWins.map(p => p[0]))} H ${Math.max(...stat.fourWins.map(p => p[1]))}`);
console.log(`ms ${Date.now() - t0}`);
process.exitCode = stat.breaks.length ? 1 : 0;

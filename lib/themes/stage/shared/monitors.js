(() => {
  const FLAT = 200;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const mean = (a, b) => (a + b) / 2;

  const scale = (wall, W, H) => wall.fit === 'width' ? W / wall.width : Math.max(W / wall.width, (H - (wall.top || 0)) / wall.height);

  const share = (wall, W, H) => {
    const x = wall.x || 0;
    if (!wall.each || W < 900) return x;
    const s = scale(wall, W, H), Ws = wall.width * s;
    const last = wall.screens[wall.screens.length - 1];
    const R = Math.max(...last.map(p => p[0])) / 100 * Ws;
    if (Ws <= W || R + (W - Ws) * x <= W) return x;
    return Math.min(1, (R + 8 - W) / (Ws - W));
  };

  const at = (wall, W, H, parts) => {
    const top = wall.top || 0;
    const s = scale(wall, W, H);
    const dx = (W - wall.width * s) * share(wall, W, H);
    return parts.map(c => c.map(([x, y]) => [x / 100 * wall.width * s + dx, y / 100 * wall.height * s + top]));
  };

  const place = (wall, W, H) => at(wall, W, H, wall.screens);

  const frames = (wall, W, H) => at(wall, W, H, wall.frames);

  const clip = (wall, W, H) => `path('${frames(wall, W, H).map(q => `M${q.map(p => p.join(' ')).join(' L')} Z`).join(' ')}')`;

  const whole = (qs, view) => qs.every(q => q.every(([x, y]) => x >= 0 && x <= view.width && y >= 0 && y <= view.height));

  const fits = (wall, view, bar, verdict, page, count = wall.screens.length) => {
    const qs = place(wall, view.width, view.height).slice(0, count);
    return whole(qs, view) && qs.every(q => {
      const box = flat(q), t = homography(box.width, box.height, q);
      return shows(t, box, q, view, bar, verdict, page, wall.pad);
    });
  };

  const flat = q => ({
    width: Math.round(FLAT * mean(dist(q[0], q[1]), dist(q[3], q[2])) / mean(dist(q[0], q[3]), dist(q[1], q[2]))),
    height: FLAT
  });

  const sized = (wall, i, q, box, num, word) => {
    const real = mean(dist(q[0], q[3]), dist(q[1], q[2])) / FLAT;
    const digits = 0.6 * String(num).length;
    const letters = wall.lines[i] === 1 ? digits + 0.3 + 0.36 * word.length : Math.max(digits, 0.36 * word.length);
    let font = Math.min(wall.sizes[i], (box.width - 64) / letters);
    const words = 0.6 * font * real >= 11;
    if (!words) font = Math.min(wall.sizes[i], (box.width - 64) / digits);
    return { font, words, shown: font * real >= 12 };
  };

  const solve = (m, v) => {
    const n = v.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r;
      [m[i], m[p]] = [m[p], m[i]];
      [v[i], v[p]] = [v[p], v[i]];
      for (let r = i + 1; r < n; r++) {
        const k = m[r][i] / m[i][i];
        for (let c = i; c < n; c++) m[r][c] -= k * m[i][c];
        v[r] -= k * v[i];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = v[i];
      for (let c = i + 1; c < n; c++) s -= m[i][c] * x[c];
      x[i] = s / m[i][i];
    }
    return x;
  };

  const homography = (w, h, q) => {
    const src = [[0, 0], [w, 0], [w, h], [0, h]];
    const m = [], v = [];
    src.forEach(([x, y], i) => {
      const [X, Y] = q[i];
      m.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); v.push(X);
      m.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); v.push(Y);
    });
    const [a, b, c, d, e, f, g, k] = solve(m, v);
    return { a, b, c, d, e, f, g, h: k };
  };

  const map = (t, x, y) => {
    const s = t.g * x + t.h * y + 1;
    return [(t.a * x + t.b * y + t.c) / s, (t.d * x + t.e * y + t.f) / s];
  };

  const css = t => `matrix3d(${[t.a, t.d, 0, t.g, t.b, t.e, 0, t.h, 0, 0, 1, 0, t.c, t.f, 0, 1].join(',')})`;

  const edgeY = (p, r, x) => {
    const xc = Math.min(Math.max(x, Math.min(p[0], r[0])), Math.max(p[0], r[0]));
    return p[1] + (r[1] - p[1]) * (xc - p[0]) / (r[0] - p[0]);
  };

  const shows = (t, box, q, view, bar, verdict, page, pad = 0) => {
    const x0 = box.width * 0.18, x1 = box.width * 0.82, y0 = box.height * 0.2 + pad / 2, y1 = box.height * 0.8 + pad / 2;
    const text = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => map(t, x, y));
    const inside = text.every(([x, y]) => x >= 0 && x <= view.width && y >= bar && y <= view.height);
    const gb = Math.max(...q.map(p => p[1]));
    const a = Math.max(verdict.left, Math.min(...q.map(p => p[0]))), b = Math.min(verdict.right, Math.max(...q.map(p => p[0])));
    const edge = a <= b && verdict.top < Math.max(edgeY(q[3], q[2], a), edgeY(q[3], q[2], b));
    return inside && !edge && page.top + 12 > gb;
  };

  const when = at => {
    if (at.startsWith('today ')) return [at.slice(6), 'today'];
    const i = at.lastIndexOf(', ');
    return [at.slice(i + 2), at.slice(0, i)];
  };

  const layer = (wall, figures) => {
    const el = document.createElement('div');
    el.className = 'monitors';
    if (!figures.some(([, , , href]) => href)) el.setAttribute('aria-hidden', 'true');
    const front = document.createElement('div');
    front.className = 'front';
    el.append(front);
    const screens = figures.map(([num, word, cls, href, title], i) => {
      const s = document.createElement(href ? 'a' : 'div');
      s.className = `screen ${cls}${num === 0 ? ' calm' : ''}${wall.lines && wall.lines[i] === 1 ? ' single' : ''}`;
      if (href) s.href = href;
      if (title) s.title = title;
      const n = document.createElement('b');
      n.textContent = num;
      const w = document.createElement('small');
      w.textContent = word;
      s.append(n, w);
      el.append(s);
      return { s, n, w, num, word };
    });
    const update = (view, bar, verdict, page, on, under) => {
      if (wall.each) document.documentElement.style.setProperty('--wall-share', share(wall, view.width, view.height) * 100 + '%');
      const qs = place(wall, view.width, view.height);
      const all = whole(qs.slice(0, screens.length), view);
      front.style.clipPath = clip(wall, view.width, view.height);
      screens.forEach(({ s, n, w, num, word }, i) => {
        const q = qs[i], box = flat(q), t = homography(box.width, box.height, q);
        const sh = () => shows(t, box, q, view, bar, verdict, page, wall.pad);
        const ok = wall.each ? whole([q], view) && (under || on && sh()) : under || on && all && sh();
        s.style.width = box.width + 'px';
        s.style.height = box.height + 'px';
        s.style.transform = css(t);
        s.style.paddingTop = (wall.pad || 0) + 'px';
        if (wall.sizes) {
          const z = sized(wall, i, q, box, num, word);
          s.style.fontSize = z.font + 'px';
          w.style.display = z.words ? '' : 'none';
          s.style.visibility = ok && z.shown ? 'visible' : 'hidden';
        } else {
          s.style.visibility = ok ? 'visible' : 'hidden';
          n.style.fontSize = Math.min(88, 0.8 * box.width / (0.6 * n.textContent.length)) + 'px';
        }
      });
    };
    return { el, update };
  };

  window.Monitors = { place, frames, clip, whole, flat, homography, map, css, shows, fits, when, layer, share };
})();

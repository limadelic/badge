themePart(["matrix"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const GLYPHS = 'ｦｧｨｩｪｫｬｭｮｯﾀﾁﾂﾃﾄﾅﾆﾇﾈﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ0123456789';
  const CHARS = GLYPHS.split('');
  const CHAR_AT = new Map(CHARS.map((c, i) => [c, i]));
  const DIGITS = '0123456789'.split('');
  const GLYPH = 24;
  const CELL = 32;
  const SHEET = 2;
  const DIGIT = 200;
  const DP = 38;
  const GLYPH_COLORS = ['#E8FFEE', '#D7FF6B', '#00FF41', '#FF4D4D', '#FFE3E3', '#FFFFFF', '#FF3B3B', '#004D16', '#5A0A0A'];
  const FRAME = 33;
  const WARM = 16;
  const EASE = 200;
  const WORD_ODDS = 1 / 4;
  const LEVELS = 8;
  const HEAD = LEVELS;
  const TRAIL_INNER = 6;
  const PAD = 32;
  const TRACK = 0.04;
  const CAP = 0.72;
  const RINGS = 6;
  const RING_MS = 900;
  const RING_W = 60;
  const POINTER_R = 110;
  const POINTER_PUSH = 12;
  const POINTER_MS = 300;
  const QUIET_EDGE = 40;
  const QUIET_R = 24;
  const QUIET_CAP = 0.94;
  const QUIET_MS = 500;
  const HOLE_CUT = 12;
  const HOLE_EDGE = 12;
  const GROUND_RGB = [5, 8, 5];
  const EDGE = 'rgba(232, 255, 238, 0.6)';
  const NUM_FONT = size => `900 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const PALETTE = {
    green: { glow: '#00FF41', stops: ['#B8FFCB', '#00FF41', '#00B82F'], dark: '#004D16' },
    red: { glow: '#FF4D4D', stops: ['#FFC4C4', '#FF4D4D', '#C21F1F'], dark: '#5A0A0A' },
  };

  const FULL_DEFS = [
    { sizes: [9, 10, 11], every: [3, 6], len: [12, 18], stride: 3, gap: 0.9, speed: 0.5, dim: 0.5, glow: 4, soft: 0 },
    { sizes: [14, 16, 18], every: [1, 4], len: [15, 24], stride: 2, gap: 0.5, speed: 1, dim: 1, glow: 8, soft: 0, words: true },
    { sizes: [34, 46, 60], every: [1, 2], len: [8, 12], stride: 4, gap: 0.5, speed: 1.5, dim: 0.8, glow: 14, soft: 6 },
  ];
  const calmOf = () => window.Calm ?? { size: 1, move: 'calm' };
  const calmDef = size => {
    const px = Math.round((innerWidth >= 600 ? 14 : 12) * size);
    return { sizes: [px, px, px], every: [3, 4], len: [12, 18], stride: 3, gap: 0.5, speed: 0.5, dim: 1, glow: 0, soft: 0, calm: true };
  };
  const defsOf = () => (calmOf().move === 'full' ? FULL_DEFS : [calmDef(calmOf().size)]);
  const stillOf = () => calmOf().move === 'off';
  const glyphAt = (col, row, now) => (col * 13 + row * 7 + Math.floor((now + ((col * 37 + row * 11) % 500)) / 500) * 29) % CHARS.length;

  const hex = ([r, g, b]) => `rgb(${r}, ${g}, ${b})`;
  const mix = (t, to) => GROUND_RGB.map((v, i) => Math.round(v + (to[i] - v) * t));
  const ramp = (top, head) => [...Array.from({ length: LEVELS }, (_, k) => hex(mix((k + 1) / LEVELS, top))), hex(head)];
  const FAMILY = {
    green: ramp([0, 255, 65], [232, 255, 238]),
    red: ramp([255, 77, 77], [255, 227, 227]),
  };

  const pick = () => Math.floor(Math.random() * CHARS.length);
  const between = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const trailLength = def => between(...def.len);
  const stepEvery = def => between(...def.every);
  const sizeOf = def => def.sizes[Math.floor(Math.random() * def.sizes.length)];
  const rowsOf = (b, cellH) => ({ top: Math.ceil((b.top - cellH / 2) / cellH), bot: Math.floor((b.bottom - cellH / 2) / cellH) });
  const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  const hides = (box, x, y, w, h, m) => x < box.right + m && x + w > box.left - m && y < box.bottom + m && y + h > box.top - m;
  const levelOf = (i, len) => Math.min(LEVELS - 1, Math.max(0, Math.round((LEVELS - 1) * (1 - i / len))));
  const metricsOf = (size, blur) => {
    const pad = Math.ceil(blur * 1.5) + 2;
    return { pad, w: Math.ceil(size * 0.75) + 2 * pad, h: Math.ceil(size * 1.2) + 2 * pad };
  };
  const blurOf = (def, head) => (head ? def.glow : def.soft);
  const alphaOf = (def, b, y) => (y <= b.bottom ? 1 : 0.7) * def.dim;

  const widthOf = (ctx, text, size) => {
    ctx.font = NUM_FONT(size);
    return Array.from(text).reduce((w, ch) => w + ctx.measureText(ch).width + TRACK * size, 0);
  };
  const fitOf = (ctx, text, phone, bandW, bandH) => {
    const h = Math.min(phone ? 120 : 260 + (innerWidth - 1280) / 8, innerHeight <= 860 ? 200 : Infinity, bandH - 40);
    const maxW = bandW - (phone ? 32 : 64);
    const full = h / CAP;
    const size = full * Math.min(1, maxW / widthOf(ctx, text, full));
    return { size, w: widthOf(ctx, text, size), h: size * CAP };
  };

  const S = {
    under: [], over: [], text: null, pose: { dx: 0, dy: 0, scale: 1, light: 0 }, shift: 0,
    from: 1, to: 1, at: 0, now: 0, holdUntil: 0, frozen: 0, tint: 0, tintX: null, draw: null, mood: null,
    rings: [], ptr: { x: 0, y: 0 }, ptrOn: false, ptrK: 0, tear: null, live: false, opening: false,
  };
  const movingOf = () => S.opening || calmOf().move === 'full';
  const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = { dx: 0, dy: 0, b: 0 };
  const nudge = (x, y, now) => {
    let dx = 0, dy = 0, b = 0, cap = 0;
    const span = Math.hypot(innerWidth, innerHeight);
    for (const r of S.rings) {
      const age = now - r.at;
      if (age < 0 || age >= RING_MS) continue;
      const p = age / RING_MS;
      const ex = x - r.x, ey = y - r.y;
      const d = Math.hypot(ex, ey) || 1;
      const w = (1 - Math.abs(d - p * span) / RING_W) * (1 - p);
      if (w <= 0) continue;
      dx += ex / d * r.power * w;
      dy += ey / d * r.power * w;
      b += w;
      cap = Math.max(cap, r.power);
    }
    if (S.ptrK > 0) {
      const ex = x - S.ptr.x, ey = y - S.ptr.y;
      const d = Math.hypot(ex, ey) || 1;
      if (d < POINTER_R) {
        const w = (1 - d / POINTER_R) * S.ptrK;
        dx += ex / d * POINTER_PUSH * w;
        dy += ey / d * POINTER_PUSH * w;
        b += w / 2;
        cap = Math.max(cap, POINTER_PUSH);
      }
    }
    const m = Math.hypot(dx, dy);
    const k = m > cap ? cap / m : 1;
    N.dx = dx * k;
    N.dy = dy * k;
    N.b = Math.min(1, b);
    return N;
  };
  const speedAt = now => S.from + (S.to - S.from) * Math.min(1, Math.max(0, (now - S.at) / EASE));
  const reddened = (L, c) => S.tint > 0 && (S.tintX === null ? c.rank < S.tint : Math.abs(c.col * L.cellW - S.tintX) <= S.tint * innerWidth);

  const layer = (where, fn, onFail) => {
    const list = where === 'under' ? S.under : S.over;
    const L = { fn, onFail };
    list.push(L);
    return () => {
      const i = list.indexOf(L);
      if (i >= 0) list.splice(i, 1);
    };
  };

  const start = (canvas, { number: given, failed, band, alert = () => false, wide = () => [], floor = null, words = [], quiet = null }) => {
    const number = new URLSearchParams(location.search).get('number') || given;
    const ctx = canvas.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const t0 = performance.now();
    const ALPHA = [...new Set([...CHARS, ...Array.from(words.join(''))])];
    const wordIdx = words.map(w => Array.from(w, ch => ALPHA.indexOf(ch)));
    const atlases = new Map();
    const warm = [];
    const sheets = new Map();
    let scale = 1, layers = [], num = null, shownText, budget = 1, palName = failed ? 'red' : 'green', frame = null, last = 0;
    let quietBox = null, quietMask = null, quietAt = -Infinity, hole = null;

    Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0' });
    const snap = document.createElement('canvas');
    const snapCtx = snap.getContext('2d');
    const [shapeC, maskC, haloC, innerC, numC] = Array.from({ length: 5 }, () => document.createElement('canvas'));
    S.live = true;

    const makeSheet = (size, color, blur) => {
      const { pad, w, h } = metricsOf(size, blur);
      const el = document.createElement('canvas');
      el.width = Math.ceil(ALPHA.length * w * scale);
      el.height = Math.ceil(h * scale);
      const g = el.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.font = `bold ${size}px monospace`;
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillStyle = color;
      g.shadowColor = color;
      g.shadowBlur = blur;
      ALPHA.forEach((ch, k) => g.fillText(ch, k * w + pad, pad + size));
      return { canvas: el, w, h };
    };

    const sheetOf = (size, color, blur) => {
      const key = [size, color, blur].join('|');
      if (!atlases.has(key)) atlases.set(key, makeSheet(size, color, blur));
      return atlases.get(key);
    };

    const drawSprite = (sheet, k, x, y) => ctx.drawImage(sheet.canvas, k * sheet.w * scale, 0, sheet.w * scale, sheet.h * scale, x, y, sheet.w, sheet.h);

    const makeGlyphSheet = color => {
      const el = document.createElement('canvas');
      el.width = CHARS.length * CELL * SHEET;
      el.height = CELL * SHEET;
      const g = el.getContext('2d');
      g.setTransform(SHEET, 0, 0, SHEET, 0, 0);
      g.font = `bold ${GLYPH}px monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = color;
      CHARS.forEach((ch, k) => g.fillText(ch, k * CELL + CELL / 2, CELL / 2));
      return el;
    };
    GLYPH_COLORS.forEach(color => sheets.set(color, makeGlyphSheet(color)));

    const glyphSheet = color => {
      if (!sheets.has(color)) {
        if (!budget) return null;
        budget--;
        sheets.set(color, makeGlyphSheet(color));
      }
      return sheets.get(color);
    };

    const drawGlyph = (c, ch, x, y, size, color, alpha) => {
      const k = CHAR_AT.get(ch);
      const sheet = k === undefined ? null : glyphSheet(color);
      if (!sheet) return;
      const d = size * CELL / GLYPH;
      c.save();
      c.globalAlpha = alpha;
      c.drawImage(sheet, k * CELL * SHEET, 0, CELL * SHEET, CELL * SHEET, x - d / 2, y - d / 2, d, d);
      c.restore();
    };
    S.draw = drawGlyph;

    const digitK = Math.max(SHEET, Math.ceil(Math.max(120, 260 + (innerWidth - 1280) / 8) / CAP * Math.min(devicePixelRatio || 1, 2) / DIGIT));
    const sprite = (w, h, paint) => {
      const el = document.createElement('canvas');
      el.width = Math.ceil(w * digitK);
      el.height = Math.ceil(h * digitK);
      const g = el.getContext('2d');
      g.setTransform(digitK, 0, 0, digitK, 0, 0);
      g.font = NUM_FONT(DIGIT);
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      paint(g);
      return el;
    };
    ctx.font = NUM_FONT(DIGIT);
    const ADV = new Map(DIGITS.map(d => [d, ctx.measureText(d).width]));
    const digitSprite = (d, paint) => {
      const w = Math.ceil(ADV.get(d)) + 2 * DP + 2, h = Math.ceil(DIGIT * CAP) + 2 * DP + 2;
      return { el: sprite(w, h, paint), w, h };
    };
    const base = DP + DIGIT * CAP;
    const shapeOf = (p, d) => digitSprite(d, g => {
      g.shadowColor = p.glow;
      g.shadowBlur = 12 * digitK;
      g.fillStyle = p.glow;
      g.fillText(d, DP, base);
      g.shadowBlur = 0;
      g.fillStyle = EDGE;
      g.fillText(d, DP, base);
      const grad = g.createLinearGradient(0, DP, 0, base);
      p.stops.forEach((c, i) => grad.addColorStop(i / (p.stops.length - 1), c));
      g.fillStyle = grad;
      g.fillText(d, DP + 2, base + 2);
    });
    const maskOf = d => digitSprite(d, g => {
      g.fillStyle = '#FFFFFF';
      g.fillText(d, DP + 2, base + 2);
    });
    const haloOf = (d, color) => digitSprite(d, g => {
      g.shadowColor = color;
      g.shadowBlur = 20 * digitK;
      g.shadowOffsetX = 2000 * digitK;
      g.fillStyle = color;
      g.fillText(d, DP - 2000, base);
    });
    const shapes = Object.fromEntries(Object.keys(PALETTE).map(name => [name, new Map(DIGITS.map(d => [d, shapeOf(PALETTE[name], d)]))]));
    const masks = new Map(DIGITS.map(d => [d, maskOf(d)]));
    const halos = Object.fromEntries(Object.keys(PALETTE).map(name => [name, new Map(DIGITS.map(d => [d, haloOf(d, PALETTE[name].glow)]))]));

    const paintText = (canvasEl, sprites, text, n) => {
      const g = canvasEl.getContext('2d');
      const k = n.size / DIGIT;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      let cx = n.pad;
      for (const ch of text) {
        const s = sprites.get(ch);
        if (s) g.drawImage(s.el, cx - DP * k, n.pad - DP * k, s.w * k, s.h * k);
        cx += (ADV.get(ch) ?? 0) * k + TRACK * n.size;
      }
    };

    const stamp = (n, text) => {
      for (const c of [shapeC, maskC, haloC, innerC, numC]) {
        c.width = Math.ceil(n.cw * scale);
        c.height = Math.ceil(n.ch * scale);
      }
      paintText(shapeC, shapes[palName], text, n);
      paintText(maskC, masks, text, n);
      paintText(haloC, halos[palName], text, n);
    };

    const colorOf = (c, i, red, calm) => {
      const family = FAMILY[red ? 'red' : 'green'];
      if (i === 0) return family[calm ? LEVELS - 1 : HEAD];
      return family[c.word ? LEVELS - 1 : levelOf(i, c.len)];
    };

    const newDrop = (L, col, head, hot) => {
      const word = L.words.length && Math.random() < WORD_ODDS ? L.words[Math.floor(Math.random() * L.words.length)] : null;
      const len = word ? Math.max(word.length + 2, trailLength(L.def)) : trailLength(L.def);
      const trail = word ? Array(len).fill(-1) : Array.from({ length: len }, pick);
      return { col, len, head, hot, word, n: 0, size: sizeOf(L.def), every: stepEvery(L.def), counter: 0, trail, dir: 1, rank: Math.random() };
    };

    const stepDrop = (c, dir) => {
      c.dir = dir;
      c.head += dir;
      c.trail.unshift(c.word && dir > 0 && c.n < c.word.length ? c.word[c.n++] : pick());
      c.trail.pop();
    };

    const moveDrop = (L, c, b, wides, f) => {
      const x = c.col * L.cellW + L.cellW / 2, y = c.head * L.cellH + L.cellH / 2;
      c.counter += (y <= b.bottom || wides.some(r => inside(r, x, y)) ? 1 : 0.5) * L.def.speed * f;
      while (Math.abs(c.counter) >= c.every) {
        const dir = Math.sign(c.counter);
        c.counter -= dir * c.every;
        stepDrop(c, dir);
      }
      if (c.dir < 0 && c.head + c.len - 1 < 0) c.head = L.rows;
    };

    const advanceLayer = (L, b, wides, f) => {
      const { top, bot } = rowsOf(b, L.cellH);
      const half = Math.floor((bot - top + 1) * L.def.gap);
      L.lanes.forEach((lane, col) => {
        if (col % L.def.stride) return;
        const newest = lane[lane.length - 1];
        if (f > 0 && (!newest || newest.head - newest.len >= top + half)) {
          lane.push(newDrop(L, col, top - Math.floor(Math.random() * Math.max(1, half)), alert()));
        }
        lane.forEach(c => moveDrop(L, c, b, wides, f));
        while (lane.length && lane[0].head - lane[0].len >= L.rows) lane.shift();
      });
    };

    const rimOf = () => 20;

    const drawDrop = (L, c, b, box, now) => {
      for (let i = 0; i < c.trail.length; i++) {
        const row = c.head - i * c.dir;
        const k = L.def.calm ? glyphAt(c.col, row, now) : c.trail[i];
        if (row < 0 || row >= L.rows || k < 0) continue;
        const cx = c.col * L.cellW + L.cellW / 2, cy = row * L.cellH + L.cellH / 2;
        const red = c.hot || (failed && cy <= b.bottom) || reddened(L, c);
        const sheet = sheetOf(c.size, colorOf(c, i, red, L.def.calm), blurOf(L.def, i === 0));
        const n = nudge(cx, cy, now);
        const x = cx - sheet.w / 2 + n.dx;
        const y = cy - sheet.h / 2 + n.dy;
        if (hides(box, x, y, sheet.w, sheet.h, rimOf())) continue;
        ctx.globalAlpha = L.def.calm ? (i === 0 ? 0.35 : 0.2) : alphaOf(L.def, b, cy);
        drawSprite(sheet, k, x, y);
        if (n.b > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha *= n.b;
          drawSprite(sheet, k, x, y);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    };

    const drawLayer = (L, b, box, now) => L.lanes.forEach(lane => lane.forEach(c => drawDrop(L, c, b, box, now)));

    const tearNow = () => {
      const { strips, power } = S.tear;
      S.tear = null;
      snap.width = canvas.width;
      snap.height = canvas.height;
      snapCtx.drawImage(canvas, 0, 0);
      const h = canvas.height / strips;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < strips; i++) {
        const dx = (Math.random() * 2 - 1) * power * scale;
        ctx.drawImage(snap, 0, i * h, canvas.width, h, dx, i * h, canvas.width, h);
      }
    };

    const drawInner = (f, t) => {
      const gs = Math.max(6, Math.round(num.size / 16));
      const cols = Math.floor(num.w / gs), rows = Math.floor(num.h / gs);
      const dark = PALETTE[palName].dark;
      for (let col = 0; col < cols; col++) {
        const speed = 0.012 + (col % 3) * 0.004;
        const head = (t * speed + col * 0.37) % (rows + TRAIL_INNER);
        for (let k = 0; k < TRAIL_INNER; k++) {
          const r = Math.floor(head) - k;
          if (r < 0 || r >= rows) continue;
          drawGlyph(f, CHARS[(col * 7 + r * 3 + Math.floor(t / 250)) % CHARS.length], PAD + col * gs + gs / 2, PAD + (r + 1) * gs - gs / 2, gs, dark, 0.3);
        }
      }
    };

    const drawFrame = t => {
      const f = numC.getContext('2d');
      f.setTransform(scale, 0, 0, scale, 0, 0);
      f.clearRect(0, 0, num.cw, num.ch);
      f.drawImage(shapeC, 0, 0, num.cw, num.ch);
      const g = innerC.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, num.cw, num.ch);
      drawInner(g, t);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(maskC, 0, 0, num.cw, num.ch);
      g.globalCompositeOperation = 'source-over';
      f.drawImage(innerC, 0, 0, num.cw, num.ch);
    };

    const layoutOf = text => {
      const phone = innerWidth < 600;
      const b = band();
      const fit = fitOf(ctx, text, phone, b.width ?? innerWidth, b.height ?? innerHeight);
      const pad = Math.ceil((DP + 2) * fit.size / DIGIT);
      return { phone, size: fit.size, w: fit.w, h: fit.h, pad, cw: Math.ceil(fit.w) + 2 * pad, ch: Math.ceil(fit.h) + 2 * pad };
    };

    const sync = () => {
      const want = S.text ?? number;
      if (num && want === shownText) return;
      shownText = want;
      num = layoutOf(want);
      stamp(num, want);
    };

    const place = (b, n = num) => {
      const left0 = n.phone ? 16 : 32;
      const top0 = n.phone
        ? (floor ? floor() - 8 - n.h : b.bottom - 76 - n.h)
        : b.top + b.height / 2 - n.h / 2;
      const { dx, dy, scale: k } = S.pose;
      const width = n.w * k, height = n.h * k;
      const left = left0 + n.w / 2 - width / 2 + dx;
      const top = top0 + n.h / 2 - height / 2 + dy;
      return { left, top, width, height, right: left + width, bottom: top + height };
    };

    const drawNumber = (b, t) => {
      if (!num || b.bottom < 0 || b.top > innerHeight) return;
      const r = place(b);
      drawFrame(t);
      const k = S.pose.scale, light = S.pose.light;
      const x = r.left - num.pad * k, y = r.top - num.pad * k, w = num.cw * k, h = num.ch * k;
      if (light > 0) {
        ctx.globalAlpha = Math.min(light, 0.35);
        ctx.drawImage(haloC, x, y, w, h);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(numC, x, y, w, h);
    };

    const runLayers = (list, t, dt, b, box) => {
      const geo = {
        width: innerWidth, height: innerHeight, band: b,
        number: { x: box.left, y: box.top, width: box.width, height: box.height },
        scrollY: window.scrollY || 0,
      };
      for (const L of [...list]) {
        ctx.save();
        try {
          L.fn(ctx, t, dt, geo);
        } catch (e) {
          console.error(e);
          const i = list.indexOf(L);
          if (i >= 0) list.splice(i, 1);
          if (L.onFail) L.onFail();
        }
        ctx.restore();
      }
    };

    const quietMaskOf = (w, h) => {
      const el = document.createElement('canvas');
      el.width = Math.ceil((w + 2 * QUIET_EDGE) * scale);
      el.height = Math.ceil((h + 2 * QUIET_EDGE) * scale);
      const g = el.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.translate(QUIET_EDGE, QUIET_EDGE);
      g.fillStyle = `rgba(255, 255, 255, ${QUIET_CAP})`;
      g.beginPath();
      g.roundRect(0, 0, w, h, QUIET_R);
      g.fill();
      g.lineWidth = 1;
      for (let i = 0; i < QUIET_EDGE; i++) {
        const d = i + 0.5;
        g.strokeStyle = `rgba(255, 255, 255, ${QUIET_CAP * (1 - d / QUIET_EDGE)})`;
        g.beginPath();
        g.roundRect(-d, -d, w + 2 * d, h + 2 * d, QUIET_R + d);
        g.stroke();
      }
      const scratch = document.createElement('canvas');
      scratch.width = el.width;
      scratch.height = el.height;
      return { canvas: el, scratch, w, h };
    };

    const holeOf = (w, h) => {
      const cw = w + 2 * HOLE_CUT, ch = h + 2 * HOLE_CUT;
      const el = document.createElement('canvas');
      el.width = Math.ceil((cw + 2 * HOLE_EDGE) * scale);
      el.height = Math.ceil((ch + 2 * HOLE_EDGE) * scale);
      const g = el.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.fillStyle = 'rgba(255, 255, 255, 1)';
      g.beginPath();
      g.roundRect(HOLE_EDGE, HOLE_EDGE, cw, ch, QUIET_R);
      g.fill();
      g.lineWidth = 1;
      for (let i = 0; i < HOLE_EDGE; i++) {
        const d = i + 0.5;
        g.strokeStyle = `rgba(255, 255, 255, ${1 - d / HOLE_EDGE})`;
        g.beginPath();
        g.roundRect(HOLE_EDGE - d, HOLE_EDGE - d, cw + 2 * d, ch + 2 * d, QUIET_R + d);
        g.stroke();
      }
      return { canvas: el, w, h };
    };

    const askQuiet = (b, t) => {
      quietAt = t;
      const r = quiet?.();
      if (!r) { quietBox = null; quietMask = null; return; }
      const w = r.right - r.left, h = r.bottom - r.top;
      if (!quietMask || quietMask.w !== w || quietMask.h !== h) quietMask = quietMaskOf(w, h);
      quietBox = { left: r.left, top: r.top, band: b.top };
    };

    const eraseQuiet = (b, box) => {
      const x = quietBox.left - QUIET_EDGE, y = quietBox.top - QUIET_EDGE + S.shift + b.top - quietBox.band;
      const sc = quietMask.scratch.getContext('2d');
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.globalCompositeOperation = 'source-over';
      sc.clearRect(0, 0, quietMask.canvas.width, quietMask.canvas.height);
      sc.drawImage(quietMask.canvas, 0, 0);
      sc.globalCompositeOperation = 'destination-out';
      sc.drawImage(hole.canvas, (box.left - HOLE_CUT - HOLE_EDGE - x) * scale, (box.top + S.shift - HOLE_CUT - HOLE_EDGE - y) * scale);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(quietMask.scratch, x * scale, y * scale);
      ctx.restore();
    };

    const paint = (t, dt, tt) => {
      budget = 1;
      for (let k = 0; k < WARM && warm.length; k++) warm.shift()();
      sync();
      const b = band();
      S.ptrK = Math.min(1, Math.max(0, S.ptrK + (S.ptrOn ? dt : -dt) / POINTER_MS));
      S.rings = S.rings.filter(r => t - r.at < RING_MS);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, 0, S.shift * scale);
      ctx.globalAlpha = 1;
      const box = place(b);
      layers.forEach(L => drawLayer(L, b, box, t));
      runLayers(S.under, t, dt, b, box);
      sync();
      drawNumber(b, movingOf() ? tt : 0);
      runLayers(S.over, t, dt, b, box);
      if (quietBox) {
        if (!hole || hole.w !== box.width || hole.h !== box.height) hole = holeOf(box.width, box.height);
        eraseQuiet(b, box);
      }
      if (S.tear) tearNow();
    };

    const step = t => {
      const b = band(), wides = wide();
      if (quiet && t - quietAt >= QUIET_MS) askQuiet(b, t);
      const dt = t - S.now;
      S.now = t;
      const held = t < S.holdUntil;
      const f = held || stillOf() ? 0 : speedAt(t);
      layers.forEach(L => advanceLayer(L, b, wides, f));
      paint(t, dt, held ? S.frozen : t);
    };

    const seed = L => {
      L.lanes = Array.from({ length: L.cols }, (_, col) => (col % L.def.stride ? [] : [newDrop(L, col, Math.floor(Math.random() * L.rows), alert())]));
    };

    const layerOf = def => {
      const L = { def, words: def.words ? wordIdx : [] };
      ctx.font = `bold ${def.sizes[1]}px monospace`;
      L.cellW = Math.ceil(ctx.measureText('A').width);
      L.cellH = Math.ceil(def.sizes[1] * 1.15);
      L.cols = Math.floor(innerWidth / L.cellW);
      L.rows = Math.floor(innerHeight / L.cellH);
      seed(L);
      return L;
    };

    const resize = () => {
      scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = innerWidth * scale;
      canvas.height = innerHeight * scale;
      canvas.style.width = innerWidth + 'px';
      canvas.style.height = innerHeight + 'px';
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      atlases.clear();
      warm.length = 0;
      for (const def of defsOf()) for (const size of def.sizes) for (const blur of new Set([def.glow, def.soft])) for (const color of [...FAMILY.green, ...FAMILY.red]) warm.push(() => sheetOf(size, color, blur));
      layers = defsOf().map(layerOf);
      quietMask = null;
      hole = null;
      if (quiet) askQuiet(band(), performance.now() - t0);
      num = null;
      sync();
      if (calm.matches || stillOf()) paint(0, 0, 0);
    };

    const loop = time => {
      frame = null;
      if (document.hidden || stillOf()) return;
      frame = requestAnimationFrame(loop);
      if (time - last < FRAME) return;
      last = time;
      step(performance.now() - t0);
    };

    const wake = () => {
      if (!frame && !document.hidden && !calm.matches && !stillOf()) frame = requestAnimationFrame(loop);
    };

    S.wake = () => (calm.matches || stillOf() ? paint(0, 0, 0) : wake());
    S.paint = () => { if (canvas.width) paint(S.now, 0, S.now); };

    S.mood = name => {
      palName = name ?? (failed ? 'red' : 'green');
      num = null;
    };

    addEventListener('resize', resize);
    addEventListener('scroll', () => (calm.matches || stillOf()) && paint(0, 0, 0));
    document.addEventListener('visibilitychange', wake);
    const onCalm = () => { resize(); wake(); };
    window.addEventListener('calm', onCalm);
    window.onUnmount(() => window.removeEventListener('calm', onCalm));
    resize();
    wake();

    return { numberRect: () => { sync(); return place(band()); }, rectOf: text => place(band(), layoutOf(String(text))) };
  };

  window.Rain = {
    start,
    layer,
    glyph: (ctx, ch, x, y, size, color, alpha) => S.draw?.(ctx, ch, x, y, size, color, alpha),
    glyphs: () => CHARS[pick()],
    value: (text, now) => {
      S.text = text == null ? null : String(text);
      if (now && S.paint) S.paint();
      else S.wake?.();
    },
    pose: p => { S.pose = { dx: 0, dy: 0, scale: 1, light: 0, ...p }; },
    pace: factor => { S.from = speedAt(S.now); S.to = factor; S.at = S.now; },
    hold: ms => { S.frozen = S.now; S.holdUntil = S.now + ms; },
    shift: dy => { S.shift = dy; },
    mood: name => S.mood?.(name),
    open: flag => { S.opening = flag; },
    push: (x, y, power) => {
      if (!S.live || isCalm() || !movingOf()) return;
      if (S.rings.length >= RINGS) S.rings.shift();
      S.rings.push({ x, y, power, at: S.now });
    },
    pointer: (x, y) => {
      if (!S.live || isCalm() || !movingOf()) return;
      if (x == null) { S.ptrOn = false; return; }
      S.ptr = { x, y };
      S.ptrOn = true;
    },
    tear: (strips, power) => {
      if (!S.live || isCalm() || !movingOf()) return;
      S.tear = { strips, power };
    },
    tint: (amount, x) => { S.tint = amount; S.tintX = x ?? null; },
    get reduced() { return matchMedia('(prefers-reduced-motion: reduce)').matches; },
  };
})();
});

themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Neon2 = {
  make(opts = {}) {
    const BUDGET = 40 * 1024 * 1024;
    const POP_TOP = 1.25;
    const WORD = 'STRIKE';
    const DIGITS = '0123456789';
    const PALETTE = [330, 270, 210, 180, 120, 60, 40];
    const font = h => `900 ${h}px 'Arial Black', Arial, system-ui, sans-serif`;
    const gap = h => 0.03 * h;
    const measurer = document.createElement('canvas').getContext('2d');
    const scratch = document.createElement('canvas');
    const textWidth = (text, h) => { measurer.font = font(h); return measurer.measureText(text).width; };
    const area = (text, h) => Math.ceil(textWidth(text, h) + 0.6 * h) * Math.ceil(1.6 * h) * 4;
    const tone = red => red ? '#FF4438' : '#FF4FA3';
    const ring = red => red ? '#FF4438' : '#2FE6D6';
    const plateColor = 'rgba(5,7,18,.8)';
    const nearest = hue => PALETTE.reduce((best, p) => (Math.abs(p - hue) < Math.abs(best - hue) ? p : best));
    const key = (ch, red, hue) => [ch, red, hue].join('|');

    function plate(g, ch, h) {
      g.lineWidth = 0.2 * h;
      g.strokeStyle = plateColor;
      g.strokeText(ch, 0, 0);
      g.fillStyle = plateColor;
      g.fillText(ch, 0, 0);
    }

    function halo(g, ch, h, color) {
      g.lineWidth = 0.069 * h;
      g.strokeStyle = color;
      g.shadowColor = color;
      g.shadowBlur = 0.03 * h;
      g.strokeText(ch, 0, 0);
    }

    function tube(g, ch, h, color) {
      g.lineWidth = 0.09 * h;
      g.strokeStyle = color;
      g.shadowColor = color;
      [[0.12, 0.35], [0.04, 0.8], [0, 1]].forEach(([blur, alpha]) => {
        g.shadowBlur = blur * h;
        g.globalAlpha = alpha;
        g.strokeText(ch, 0, 0);
      });
    }

    function core(g, ch, h) {
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.lineWidth = 0.014 * h;
      g.strokeStyle = '#FFF6EE';
      g.strokeText(ch, 0, 0);
    }

    const hueTone = hue => `hsl(${hue},100%,60%)`;

    function layer(dw, h, pad) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(dw + 2 * pad);
      c.height = Math.ceil(h + 2 * pad);
      const g = c.getContext('2d');
      g.translate(pad, pad);
      g.font = font(h);
      g.textBaseline = 'top';
      g.lineJoin = 'round';
      g.lineCap = 'round';
      return { c, g };
    }

    function paint(ch, h, red, hue) {
      const tubeColor = hue === null ? tone(red) : hueTone(hue);
      const ringColor = hue === null ? ring(red) : hueTone(hue);
      const pad = 0.3 * h, dw = textWidth(ch, h);
      const body = layer(dw, h, pad);
      plate(body.g, ch, h);
      halo(body.g, ch, h, ringColor);
      tube(body.g, ch, h, tubeColor);
      core(body.g, ch, h);
      return { c: body.c, dw, pad, H: h };
    }

    function strikeLayer(h) {
      const pad = 0.3 * h, dw = textWidth(WORD, h);
      const { c, g } = layer(dw, h, pad);
      g.textBaseline = 'middle';
      g.translate(0, h / 2);
      ground(g, WORD, 0, 0, 0.22 * h);
      strikePass(g, WORD, h, '#FFC24B', 0.1, 0.3, 0.6);
      strikePass(g, WORD, h, '#2FE6D6', 0.05, 0.12, 1);
      strikePass(g, WORD, h, '#FFF6EE', 0.012, 0, 1);
      return { c, H: h };
    }

    let cfg, H, Hp, glyph, word, bytes, pending, gate, sig = '', now = 0, timer = null;

    const signature = o => [o.height, o.dpr || globalThis.devicePixelRatio || 1, !!o.red, !!o.strike, o.digits].join('|');

    function setup(o, from) {
      sig = signature(o);
      const dpr = Math.min(o.dpr || globalThis.devicePixelRatio || 1, 2);
      cfg = {
        red: !!o.red,
        strike: !!o.strike && !o.red,
        digits: o.red ? [] : [...new Set(o.digits || DIGITS)]
      };
      H = Math.round((o.height || 140) * POP_TOP * dpr);
      const counts = [...DIGITS].reduce((sum, ch) => sum + area(ch, H), 0);
      const palette = h => PALETTE.length * cfg.digits.reduce((sum, ch) => sum + area(ch, h), 0);
      const strikeBytes = cfg.strike ? area(WORD, H) : 0;
      Hp = counts + palette(H) + strikeBytes > BUDGET ? Math.round(H * 0.75) : H;
      bytes = counts + palette(Hp) + strikeBytes;
      glyph = {};
      word = null;
      [...DIGITS].forEach(ch => { glyph[key(ch, cfg.red, null)] = paint(ch, H, cfg.red, null); });
      pending = [
        ...(cfg.strike ? [() => { word = strikeLayer(H); }] : []),
        ...PALETTE.flatMap(hue => cfg.digits.map(ch => () => { glyph[key(ch, false, hue)] = paint(ch, Hp, false, hue); }))
      ];
      gate = from;
    }

    function advance(t) {
      now = t;
      if (t >= gate && pending.length) pending.shift()();
    }

    function resize(o) {
      const next = signature(o);
      if (next === sig) return;
      sig = next;
      clearTimeout(timer);
      timer = setTimeout(() => setup(o, now), 250);
    }

    function flicker(i, s) {
      if (!s.broken.includes(i)) return 1;
      return s.t % 1000 < 90 ? 0.25 : 0.45;
    }

    const ease = {
      in: k => k * k,
      out: k => 1 - (1 - k) * (1 - k),
      io: k => 0.5 - 0.5 * Math.cos(Math.PI * k)
    };

    const PEAKS = { 1: [55, 15, 32, 14], 2: [35, 10, 20, 9], 3: [22, 6, 12, 6] };

    function swing(e, [peak, back, again, rest]) {
      if (e < 300) return peak * ease.in(e / 300);
      if (e < 650) return peak;
      if (e < 1050) return peak + (back - peak) * ease.out((e - 650) / 400);
      if (e < 1400) return back + (again - back) * ease.io((e - 1050) / 350);
      if (e < 1800) return again + (rest - again) * ease.out((e - 1400) / 400);
      return rest;
    }

    function clear(deg, o) {
      const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
      return o.right - o.w * c - o.h * s >= o.minX
        && o.right + o.h * s <= o.maxX
        && o.top + o.w * s + o.h * c <= o.maxY;
    }

    function fall(e, n, o) {
      const keys = PEAKS[Math.min(3, n)];
      let scale = 1;
      while (scale > 0 && !clear(scale * keys[0], o)) scale -= 0.01;
      return {
        angle: swing(e, keys.map(a => a * scale)),
        x: o.right,
        y: o.top,
        low: e >= 300 && e < 650,
        scale
      };
    }

    function fit(k, w, room) {
      const sx = Math.min(k, room / w), over = k - sx;
      return { sx, sy: sx + Math.min(over, 0.1), light: Math.min(1, over * 4) };
    }

    const frame = (e, x, box) => {
      const f = box.h / e.H;
      return [x - e.pad * f, box.y - e.pad * f, e.c.width * f, e.c.height * f];
    };

    function reflect(ctx, e, x, box, s) {
      const top = box.y + box.h, step = box.h / 16;
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, top + k * step, e.dw * box.h / e.H, step);
        ctx.clip();
        ctx.translate(0, 2 * top);
        ctx.scale(1, -1);
        ctx.globalAlpha = s.power * 0.22 * (1 - k / 4);
        ctx.drawImage(e.c, ...frame(e, x, box));
        ctx.restore();
      }
    }

    function gleam(ctx, e, x, box, u, ch, s) {
      const w = e.c.width, h = e.c.height, c = u * w;
      const g = scratch.getContext('2d');
      if (scratch.width < w || scratch.height < h) {
        scratch.width = Math.max(scratch.width, w);
        scratch.height = Math.max(scratch.height, h);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      g.translate(e.pad, e.pad);
      g.font = font(e.H);
      g.textBaseline = 'top';
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.lineWidth = 0.09 * e.H;
      g.strokeStyle = '#FFFFFF';
      g.strokeText(ch, 0, 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const grad = g.createLinearGradient(c - 0.35 * h, h, c + 0.35 * h, 0);
      grad.addColorStop(0, 'rgba(255,246,238,0)');
      grad.addColorStop(0.5, 'rgba(255,246,238,0.9)');
      grad.addColorStop(1, 'rgba(255,246,238,0)');
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = s.power * 0.6;
      ctx.drawImage(scratch, 0, 0, w, h, ...frame(e, x, box));
    }

    function digit(ctx, e, x, box, s, ch, i, n) {
      const dest = frame(e, x, box);
      ctx.globalAlpha = s.power * flicker(i, s);
      ctx.drawImage(e.c, ...dest);
      if (s.light) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = s.light * 0.5 * s.power * flicker(i, s);
        ctx.drawImage(e.c, ...dest);
        ctx.globalCompositeOperation = 'source-over';
      }
      if (s.wave < 0) return;
      const u = s.wave * n - i;
      if (u < -0.5 || u > 1.5) return;
      gleam(ctx, e, x, box, u, ch, s);
      ctx.globalCompositeOperation = 'source-over';
    }

    function number(ctx, text, box, s) {
      advance(s.t);
      const chars = [...text];
      const hue = s.hue == null ? null : nearest(s.hue);
      let x = box.x;
      ctx.save();
      ctx.font = font(box.h);
      ctx.textBaseline = 'top';
      ctx.textAlign = 'start';
      chars.forEach((ch, i) => {
        const e = glyph[hue === null ? key(ch, cfg.red, null) : key(ch, false, hue)];
        ground(ctx, ch, x, box.y, 0.22 * box.h);
        if (e) {
          reflect(ctx, e, x, box, s);
          digit(ctx, e, x, box, s, ch, i, chars.length);
        }
        x += textWidth(ch, box.h) + gap(box.h);
      });
      ctx.restore();
    }

    function width(text, h) {
      const chars = [...text];
      return chars.reduce((w, ch) => w + textWidth(ch, h), 0) + gap(h) * (chars.length - 1);
    }

    function signPass(ctx, text, x, y, size, s, blur, alpha, lw, color) {
      ctx.shadowColor = color;
      ctx.shadowBlur = blur * size;
      ctx.globalAlpha = s.power * alpha;
      ctx.lineWidth = lw * size;
      ctx.strokeStyle = color;
      ctx.strokeText(text, x, y);
    }

    function sign(ctx, text, x, y, size, s) {
      ctx.save();
      ctx.font = `700 ${size}px Arial, system-ui, sans-serif`;
      ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      signPass(ctx, text, x, y, size, s, 0.3, 0.35, 0.04, '#FFC24B');
      signPass(ctx, text, x, y, size, s, 0.1, 0.8, 0.03, '#FFC24B');
      signPass(ctx, text, x, y, size, s, 0, 1, 0.03, '#FFC24B');
      signPass(ctx, text, x, y, size, s, 0, 1, 0.01, '#FFF6EE');
      ctx.restore();
    }

    function strikePass(ctx, text, size, color, lw, blur, alpha) {
      ctx.lineWidth = lw * size;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = blur * size;
      ctx.globalAlpha = alpha;
      ctx.strokeText(text, 0, 0);
    }

    function ground(ctx, text, x, y, line) {
      ctx.lineJoin = 'round';
      ctx.fillStyle = ctx.strokeStyle = 'rgb(5,7,18)';
      ctx.shadowColor = 'rgb(5,7,18)';
      ctx.shadowBlur = 6;
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = line;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }

    function strike(ctx, text, box, s) {
      advance(s.t);
      if (!word) return;
      const e = Math.max(0, s.t - s.struckAt);
      const f = fit(e < 200 ? 1 + 0.15 * (1 - e / 200) : 1, box.w, box.w);
      const k = Math.min(box.h, 100 * box.w / textWidth(text, 100)) / word.H;
      const dest = [-word.c.width * k / 2, -word.c.height * k / 2, word.c.width * k, word.c.height * k];
      ctx.save();
      ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
      ctx.scale(f.sx, f.sy);
      ctx.globalAlpha = 1;
      ctx.drawImage(word.c, ...dest);
      if (f.light) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = f.light * 0.5;
        ctx.drawImage(word.c, ...dest);
      }
      ctx.restore();
    }

    setup(opts, 200);

    return { number, sign, width, strike, fit, fall, advance, resize, memory: () => bytes };
  },
};
});

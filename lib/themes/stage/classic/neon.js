themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Neon2 = {
  make() {
    const cache = {};
    const measurer = document.createElement('canvas').getContext('2d');
    const font = h => `900 ${h}px 'Arial Black', Arial, system-ui, sans-serif`;
    const gap = h => 0.03 * h;
    const digitWidth = (ch, h) => { measurer.font = font(h); return measurer.measureText(ch).width; };
    const tone = red => red ? '#FF4438' : '#FF4FA3';
    const ring = red => red ? '#FF4438' : '#2FE6D6';
    const plateColor = 'rgba(5,7,18,.8)';
    const PALETTE = [330, 270, 210, 180, 120, 60, 40];
    const nearest = hue => PALETTE.reduce((best, p) => (Math.abs(p - hue) < Math.abs(best - hue) ? p : best));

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
      const pad = 0.3 * h, dw = digitWidth(ch, h);
      const body = layer(dw, h, pad);
      plate(body.g, ch, h);
      halo(body.g, ch, h, ringColor);
      tube(body.g, ch, h, tubeColor);
      core(body.g, ch, h);
      const mask = layer(dw, h, pad);
      mask.g.lineWidth = 0.09 * h;
      mask.g.strokeStyle = '#FFFFFF';
      mask.g.strokeText(ch, 0, 0);
      const gleam = layer(dw, h, pad);
      return { c: body.c, m: mask.c, sg: gleam.g, sc: gleam.c, dw, pad };
    }

    function glyph(ch, h, red, hue) {
      const key = [ch, h, red, hue].join('|');
      return cache[key] || (cache[key] = paint(ch, h, red, hue));
    }

    function flicker(i, s) {
      if (!s.broken.includes(i)) return 1;
      return s.t % 1500 < 110 ? 0.65 : 1;
    }

    function reflect(ctx, e, x, box, s) {
      const top = box.y + box.h, step = box.h / 16;
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, top + k * step, e.dw, step);
        ctx.clip();
        ctx.translate(0, 2 * top);
        ctx.scale(1, -1);
        ctx.globalAlpha = s.power * 0.22 * (1 - k / 4);
        ctx.drawImage(e.c, x - e.pad, box.y - e.pad);
        ctx.restore();
      }
    }

    function gleam(ctx, e, x, box, u, s) {
      const w = e.c.width, h = e.c.height, c = u * w;
      const sg = e.sg;
      sg.clearRect(0, 0, w, h);
      const grad = sg.createLinearGradient(c - 0.35 * h, h, c + 0.35 * h, 0);
      grad.addColorStop(0, 'rgba(255,246,238,0)');
      grad.addColorStop(0.5, 'rgba(255,246,238,0.9)');
      grad.addColorStop(1, 'rgba(255,246,238,0)');
      sg.fillStyle = grad;
      sg.fillRect(0, 0, w, h);
      sg.globalCompositeOperation = 'destination-in';
      sg.drawImage(e.m, 0, 0);
      sg.globalCompositeOperation = 'source-over';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = s.power * 0.6;
      ctx.drawImage(e.sc, x - e.pad, box.y - e.pad);
    }

    function digit(ctx, e, x, box, s, i, n) {
      const dx = x - e.pad, dy = box.y - e.pad;
      ctx.globalAlpha = s.power * flicker(i, s);
      ctx.drawImage(e.c, dx, dy);
      if (s.wave < 0) return;
      const u = s.wave * n - i;
      if (u < -0.5 || u > 1.5) return;
      gleam(ctx, e, x, box, u, s);
      ctx.globalCompositeOperation = 'source-over';
    }

    function number(ctx, text, box, s) {
      const chars = [...text];
      const hue = s.hue == null ? null : nearest(s.hue);
      let x = box.x;
      ctx.save();
      chars.forEach((ch, i) => {
        const e = glyph(ch, box.h, s.red, hue);
        glass(ctx, x, box.y, e.dw, box.h, 8);
        reflect(ctx, e, x, box, s);
        digit(ctx, e, x, box, s, i, chars.length);
        x += e.dw + gap(box.h);
      });
      ctx.restore();
    }

    function width(text, h) {
      const chars = [...text];
      return chars.reduce((w, ch) => w + digitWidth(ch, h), 0) + gap(h) * (chars.length - 1);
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

    function glass(ctx, x, y, w, h, blur) {
      ctx.fillStyle = 'rgb(5,7,18)';
      ctx.shadowColor = 'rgb(5,7,18)';
      ctx.shadowBlur = blur;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(x, y, w, h);
    }

    function strike(ctx, text, box, s) {
      const e = Math.max(0, s.t - s.struckAt);
      const pop = e < 200 ? 1 + 0.15 * (1 - e / 200) : 1;
      ctx.save();
      ctx.font = font(100);
      const size = Math.min(box.h, 100 * box.w / ctx.measureText(text).width);
      ctx.font = font(size);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
      ctx.scale(pop, pop);
      glass(ctx, -ctx.measureText(text).width / 2 - 12, -size / 2 - 12, ctx.measureText(text).width + 24, size + 24, 12);
      strikePass(ctx, text, size, '#FFC24B', 0.1, 0.3, 0.6);
      strikePass(ctx, text, size, '#2FE6D6', 0.05, 0.12, 1);
      strikePass(ctx, text, size, '#FFF6EE', 0.012, 0, 1);
      ctx.restore();
    }

    return { number, sign, width, strike };
  },
};
});

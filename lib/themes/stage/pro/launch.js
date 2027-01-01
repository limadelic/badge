themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Rain = {
  start(canvas, o) {
    const w = window.innerWidth, h = window.innerHeight;
    const red = !!o.failed;
    const number = String(o.number);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LIT = [400, 1200, 2000, 2800, 3200], WORD = red ? [5600, 6700] : [5200, 6700], COUNT_END = 4600, STILL = 8000;
    const band = o.band ? o.band() : {top: 0, bottom: 0.86 * h};
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    let px = w < 370 ? 96 : w < 900 ? 110 : 170;
    const measure = text => {
      ctx.font = `700 ${px}px monospace`;
      return ctx.measureText(text).width;
    };
    let textW = measure(number);
    while (textW + 32 > w && px > 8) {
      px--;
      textW = measure(number);
    }
    const boxW = textW + 32;
    const numberRect = {left: (w - boxW) / 2, top: band.top + 12, width: boxW, height: px * 1.2};
    numberRect.right = numberRect.left + boxW;
    numberRect.bottom = numberRect.top + numberRect.height;
    const header = {left: 0, top: 0, right: w, bottom: band.top};
    const base = o.floor() - 4, rh = w < 900 ? 260 : 0.85 * (band.bottom - band.top);
    const cd = Math.max(44, Math.min(56, Math.floor((w / 2 - rh * 3 / 13 - 10) / 2.4)));
    const color = red ? '#FF3B30' : '#30D158';
    const wordPx = (text) => Math.floor(px * (boxW - 32) / measure(text));
    let mv = reduced ? 'off' : (o.move || (window.Calm && window.Calm.move) || 'calm');
    const atEnd = window.Opening !== true;
    let elapsed = 0, t0 = null, raf = null, resume = 0, last = 0, boxes = [];

    const verdictGround = () => {
      const q = o.quiet();
      if (!q) return;
      ctx.save();
      ctx.shadowColor = 'rgba(5,6,8,0.85)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 10000;
      ctx.fillStyle = '#050608';
      ctx.fillRect(q.left - 10000, q.top, q.right - q.left, q.bottom - q.top);
      ctx.restore();
    };
    const headerFade = () => {
      const g = ctx.createLinearGradient(0, header.bottom, 0, header.bottom + 16);
      g.addColorStop(0, 'rgba(5,6,8,1)');
      g.addColorStop(1, 'rgba(5,6,8,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, header.bottom, w, 16);
    };
    const draw = (ms, m) => {
      const fixed = m === 'off', skip = fixed || atEnd;
      const s = fixed ? STILL / 1000 : ms / 1000;
      ctx.clearRect(0, 0, w, h);
      boxes = window.Scene1.draw({
        ctx, w, h, s, lit: skip ? LIT.length : LIT.filter(t => ms >= t).length, red, count: Number(o.number),
        top: band.top, base, rh, ignited: s >= 4, holes: skip || ms >= WORD[0] ? [numberRect, header] : [header],
        box: numberRect, band, move: m
      });
      verdictGround();
      headerFade();
      ctx.textAlign = 'left';
      if (!skip && ms < COUNT_END) {
        const k = Math.min(9, Math.floor(ms / 400));
        ctx.font = `700 ${cd}px monospace`;
        ctx.fillStyle = color;
        ctx.fillText(`T-${10 - k}`, 10, (band.top + band.bottom) / 2 + cd / 3);
      }
      if (!skip && ms >= WORD[0] && ms < WORD[1]) {
        const word = red ? 'HOLD' : 'LIFTOFF', lp = wordPx(word);
        ctx.font = `700 ${lp}px monospace`;
        ctx.fillStyle = color;
        ctx.fillText(word, numberRect.left + 16, numberRect.top + lp);
      } else if (skip || ms >= WORD[1]) {
        const cw = measure('0');
        ctx.font = `700 ${px}px monospace`;
        ctx.fillStyle = color;
        [...number].forEach((d, i) => ctx.fillText(d, numberRect.left + 16 + i * cw, numberRect.top + px));
      }
    };
    const tick = ms => {
      raf = null;
      if (t0 === null) t0 = ms - resume - (atEnd ? STILL : 0);
      elapsed = ms - t0;
      if (mv !== 'calm' || elapsed < STILL || elapsed - last >= 50) {
        last = elapsed;
        draw(elapsed, mv);
      }
      raf = requestAnimationFrame(tick);
    };
    const setMove = m => {
      const next = reduced ? 'off' : m;
      mv = next;
      if (next === 'off') {
        if (raf !== null) cancelAnimationFrame(raf);
        raf = null;
        draw(elapsed, mv);
        return;
      }
      if (raf === null) {
        resume = elapsed;
        t0 = null;
        raf = requestAnimationFrame(tick);
      }
    };

    if (mv === 'off') {
      elapsed = STILL;
      draw(elapsed, 'off');
    } else {
      if (atEnd) draw(STILL, mv);
      raf = requestAnimationFrame(tick);
    }

    const api = {
      numberRect: () => numberRect,
      count: () => boxes.length,
      boxes: () => boxes,
      setMove,
      end() {
        elapsed = STILL;
        t0 = null;
        resume = STILL - (atEnd ? STILL : 0);
        draw(elapsed, mv);
      },
      unmount() {
        if (raf !== null) cancelAnimationFrame(raf);
        raf = null;
        ctx.clearRect(0, 0, w, h);
      }
    };
    window.Rain.current = api;
    return api;
  }
};

});

themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Live = {
  start() {},
  dive() {},
  burst() {},
  stop() {}
};
window.Show = {
  get still() {
    return window.Opening !== true;
  },
  start(o) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pick = () => reduced ? 'off' : (o.move || (window.Calm && window.Calm.move) || 'calm');
    const endAt = o.failed ? 7000 : 7500;
    const floor = () => o.verdict.getBoundingClientRect().top;
    const quiet = () => {
      const r = o.verdict.getBoundingClientRect();
      return {left: r.left - 8, top: r.top - 8, right: r.right + 8, bottom: r.bottom + 8};
    };
    const rain = o.canvas ? window.Rain.start(o.canvas, {number: o.number, failed: o.failed, band: o.band, move: pick(), floor, quiet}) : window.Rain.current;
    let waved = false, ended = false;
    const wave = () => {
      if (waved) return;
      waved = true;
      o.onWave();
    };
    const close = () => {
      ended = true;
      clearTimeout(waveTimer);
      clearTimeout(endTimer);
      wave();
      o.onEnd();
    };
    const finish = () => {
      if (ended) return;
      rain.end();
      if (pick() !== 'calm') rain.setMove('off');
      close();
    };
    const waveTimer = setTimeout(wave, 4600);
    const endTimer = setTimeout(() => { if (!ended) close(); }, endAt);
    const onCalm = () => {
      const m = pick();
      rain.setMove(m);
      if (m === 'off') finish();
    };
    window.addEventListener('calm', onCalm);
    const tap = e => {
      if (e.isTrusted && !e.target.closest('.bar, input')) finish();
    };
    window.addEventListener('click', tap);
    window.addEventListener('touchstart', tap, {passive: true});
    live = finish;
    if (pick() === 'off') finish();
    return {
      numberRect: rain.numberRect,
      boxes: () => rain.boxes(),
      unmount() {
        window.Live.stop();
        ended = true;
        clearTimeout(waveTimer);
        clearTimeout(endTimer);
        window.removeEventListener('calm', onCalm);
        window.removeEventListener('click', tap);
        window.removeEventListener('touchstart', tap);
        if (live === finish) live = null;
        rain.unmount();
      }
    };
  },
  finish() {
    if (live) live();
  }
};
let live = null;

});

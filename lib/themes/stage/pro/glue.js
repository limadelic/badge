themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const start = window.Rain.start;
  window.Rain.start = (canvas, opts) => {
    const rain = start(canvas, opts);
    if (!rain.rectOf) rain.rectOf = () => rain.numberRect();
    return rain;
  };
})();
});

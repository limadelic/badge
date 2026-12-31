themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(() => {
  const start = window.Rain.start;
  window.Rain.start = (canvas, opts) => {
    const rain = start(canvas, opts);
    if (!rain.rectOf) rain.rectOf = () => rain.numberRect();
    window.onUnmount(() => rain.unmount());
    return rain;
  };
  const show = window.Show.start;
  window.Show.start = opts => {
    const api = show(opts);
    window.onUnmount(() => api.unmount());
    return api;
  };
  const live = window.Live.start;
  window.Live.start = opts => {
    live(opts);
    window.onUnmount(() => window.Live.stop());
  };
})();
});

(() => {
  const root = document.documentElement;
  let holds = 0;
  let saved = '';
  window.holdAnchor = () => {
    if (holds++ === 0) {
      saved = root.style.overflowAnchor;
      root.style.overflowAnchor = 'none';
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (--holds === 0) root.style.overflowAnchor = saved;
    }));
  };
})();

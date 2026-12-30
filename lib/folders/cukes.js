(() => {
  const data = window.FOLDERS || {};
  folderTree(() => [...document.querySelectorAll('[slot="trigger"]')]
    .map(b => ({ key: b.textContent.trim(), els: [b.closest('h3').parentElement], count: 1 }))
    .filter(({ key }) => Object.hasOwn(data, key)), ['feature', 'features']);
})();

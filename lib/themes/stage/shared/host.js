(function () {
  const realWindow = window;
  const realDocument = document;
  const PART_NAMES = ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'addEventListener', 'removeEventListener', 'matchMedia', 'IntersectionObserver', 'ResizeObserver', 'MutationObserver'];
  const parts = {};
  let current = null;

  window.THEMES = window.THEMES || {};
  window.sideOrder = (nodes, R) => R.ordered ? [...(nodes || [])] : [...(nodes || [])].sort((a, b) => (a.type === 'folder') - (b.type === 'folder'));

  function has(o, k) {
    return Object.prototype.hasOwnProperty.call(o, k);
  }

  function bound(t, k) {
    const v = t[k];
    return typeof v === 'function' && !v.prototype ? v.bind(t) : v;
  }

  function safe(f) {
    try { f(); } catch (e) { console.error(e); }
  }

  function isCapture(o) {
    return typeof o === 'object' && o !== null ? !!o.capture : !!o;
  }

  function makeHost(name, root, run, page) {
    let dead = false;
    const frames = new Set();
    const timeouts = new Set();
    const intervals = new Set();
    const listeners = [];
    const observers = [];
    const canvases = [];
    const made = [];
    const early = [];
    const late = [];
    const bar = page.bar;

    function raf(cb) {
      const id = realWindow.requestAnimationFrame(t => {
        frames.delete(id);
        if (!dead) cb(t);
      });
      frames.add(id);
      return id;
    }

    function caf(id) {
      frames.delete(id);
      realWindow.cancelAnimationFrame(id);
    }

    function st(cb, ms, ...args) {
      const id = realWindow.setTimeout(() => {
        timeouts.delete(id);
        if (!dead) cb(...args);
      }, ms);
      timeouts.add(id);
      return id;
    }

    function ct(id) {
      timeouts.delete(id);
      realWindow.clearTimeout(id);
    }

    function si(cb, ms, ...args) {
      const id = realWindow.setInterval(() => {
        if (!dead) cb(...args);
      }, ms);
      intervals.add(id);
      return id;
    }

    function ci(id) {
      intervals.delete(id);
      realWindow.clearInterval(id);
    }

    function listen(target, type, fn, options) {
      target.addEventListener(type, fn, options);
      listeners.push({ target, type, fn, capture: isCapture(options) });
    }

    function unlisten(target, type, fn, options) {
      const capture = isCapture(options);
      const i = listeners.findIndex(l => l.target === target && l.type === type && l.fn === fn && l.capture === capture);
      if (i >= 0) listeners.splice(i, 1);
      target.removeEventListener(type, fn, options);
    }

    function media(q) {
      const mql = realWindow.matchMedia(q);
      return new Proxy(mql, {
        get: (t, k) => k === 'addEventListener' ? (type, fn, o) => listen(t, type, fn, o)
          : k === 'removeEventListener' ? (type, fn, o) => unlisten(t, type, fn, o)
          : bound(t, k)
      });
    }

    function observe(Real) {
      return class extends Real {
        constructor(...args) {
          super(...args);
          observers.push(this);
        }
      };
    }

    function createElement(tag, options) {
      const el = realDocument.createElement(tag, options);
      made.push(new WeakRef(el));
      if (String(tag).toLowerCase() === 'canvas') canvases.push(el);
      return el;
    }

    function outside(el) {
      if (el && el.isConnected && !root.contains(el) && !(bar && bar.contains(el))) el.remove();
    }

    const recorded = {
      requestAnimationFrame: raf,
      cancelAnimationFrame: caf,
      setTimeout: st,
      clearTimeout: ct,
      setInterval: si,
      clearInterval: ci,
      addEventListener: (type, fn, o) => listen(realWindow, type, fn, o),
      removeEventListener: (type, fn, o) => unlisten(realWindow, type, fn, o),
      matchMedia: media,
      IntersectionObserver: observe(realWindow.IntersectionObserver),
      ResizeObserver: observe(realWindow.ResizeObserver),
      MutationObserver: observe(realWindow.MutationObserver),
      onUnmount: fn => late.push(fn),
      onUnmountFirst: fn => early.push(fn)
    };

    const own = { PAGE: Object.assign(page, { root, run }), REPORT: run, THEME: name };

    const win = new Proxy(own, {
      get: (t, k) => has(t, k) ? t[k] : has(recorded, k) ? recorded[k] : bound(realWindow, k),
      set: (t, k, v) => {
        t[k] = v;
        return true;
      }
    });

    const doc = new Proxy(realDocument, {
      get: (t, k) => k === 'createElement' ? createElement
        : k === 'addEventListener' ? (type, fn, o) => listen(t, type, fn, o)
        : k === 'removeEventListener' ? (type, fn, o) => unlisten(t, type, fn, o)
        : bound(t, k),
      set: (t, k, v) => {
        t[k] = v;
        return true;
      }
    });

    const args = [win, doc, ...PART_NAMES.map(k => recorded[k])];

    return {
      name,
      start(list, kind) {
        list.forEach(({ part, page: only }) => {
          if (!only || only === kind) part(...args);
        });
      },
      stop() {
        dead = true;
        const jobs = [
          ...early,
          ...[...frames].map(id => () => realWindow.cancelAnimationFrame(id)),
          ...[...timeouts].map(id => () => realWindow.clearTimeout(id)),
          ...[...intervals].map(id => () => realWindow.clearInterval(id)),
          ...listeners.map(l => () => l.target.removeEventListener(l.type, l.fn, l.capture)),
          ...observers.map(o => () => o.disconnect()),
          ...canvases.map(c => () => {
            c.width = 0;
            c.height = 0;
          }),
          ...made.map(ref => () => outside(ref.deref())),
          () => {
            made.length = 0;
          },
          () => {
            root.innerHTML = '';
          },
          () => styles().filter(s => !s.dataset.part).forEach(s => {
            s.media = 'not all';
          }),
          () => {
            delete realDocument.documentElement.dataset.theme;
          },
          ...late
        ];
        jobs.forEach(safe);
      }
    };
  }

  function styles() {
    return [...realDocument.querySelectorAll('style[data-theme]')];
  }

  function showStyles(name, kind) {
    styles().forEach(s => {
      const { theme, kind: only } = s.dataset;
      if (theme.split(/\s+/).includes(name) && (!only || only === kind)) s.media = 'all';
    });
  }

  function unmountCurrent() {
    if (current) {
      current.stop();
      current = null;
    }
  }

  function mount(name, root, run, page) {
    unmountCurrent();
    current = makeHost(name, root, run, page);
    realDocument.documentElement.dataset.theme = name;
    showStyles(name, page.kind);
    current.start(parts[name], page.kind);
  }

  function unmount(name) {
    if (current && current.name === name) unmountCurrent();
  }

  window.themePart = function (names, part, page) {
    names.forEach(name => {
      if (!parts[name]) {
        parts[name] = [];
        window.THEMES[name] = {
          mount: (root, run, page) => mount(name, root, run, page),
          unmount: () => unmount(name)
        };
      }
      parts[name].push({ part, page });
    });
  };
})();

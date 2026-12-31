const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PARTS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'lib', 'themes', 'stage', 'shared', 'parts.json'), 'utf8'));
const FILES = PARTS.scripts.filter(part => part.kind === null && part.themes.includes('pro') && part.file.startsWith('pro/')).map(part => part.file);

function recorder() {
  const ops = [];
  const state = {font: ''};
  const ctx = new Proxy(state, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return s => ({width: s.length * 0.6 * Number(t.font.match(/(\d+)px/)[1])});
      if (k.startsWith('createLinear') || k.startsWith('createRadial')) return () => ({addColorStop() {}});
      return (...a) => ops.push([k, ...a]);
    },
    set(t, k, v) {
      t[k] = v;
      ops.push(['set', k, v]);
      return true;
    }
  });
  return {ctx, ops};
}

function seed(sandbox) {
  vm.runInContext('let seed = 1; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;', sandbox);
}

function load(stage) {
  const main = recorder(), dummy = recorder();
  const sandbox = {now: 0, reduced: false, pending: new Map(), nextId: 1, timers: new Map(), tid: 1, listeners: []};
  sandbox.window = sandbox;
  sandbox.matchMedia = () => ({matches: sandbox.reduced});
  sandbox.asked = 0;
  sandbox.requestAnimationFrame = f => {
    sandbox.asked++;
    const id = sandbox.nextId++;
    sandbox.pending.set(id, f);
    return id;
  };
  sandbox.cancelAnimationFrame = id => sandbox.pending.delete(id);
  sandbox.setTimeout = (f, ms) => {
    const id = sandbox.tid++;
    sandbox.timers.set(id, {f, due: sandbox.now + ms});
    return id;
  };
  sandbox.clearTimeout = id => sandbox.timers.delete(id);
  sandbox.addEventListener = (type, f) => sandbox.listeners.push({type, f});
  sandbox.removeEventListener = (type, f) => {
    const i = sandbox.listeners.findIndex(l => l.type === type && l.f === f);
    if (i >= 0) sandbox.listeners.splice(i, 1);
  };
  sandbox.document = {createElement: () => ({width: 0, height: 0, getContext: () => dummy.ctx})};
  sandbox.themePart = (names, part) => part(sandbox, sandbox.document, sandbox.requestAnimationFrame, sandbox.cancelAnimationFrame,
    sandbox.setTimeout, sandbox.clearTimeout, undefined, undefined, sandbox.addEventListener, sandbox.removeEventListener, sandbox.matchMedia);
  vm.createContext(sandbox);
  seed(sandbox);
  FILES.forEach(file => vm.runInContext(fs.readFileSync(path.join(stage, file), 'utf8'), sandbox, {filename: file}));
  return {main, sandbox};
}

module.exports = {load, seed};

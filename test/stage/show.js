const assert = require('assert');
const path = require('path');
const { stand } = require('./stand');

const matrix = path.join(process.argv[2], '..', 'matrix');

const { window, load } = stand();
const ticks = [];
const timers = [];
const rain = new Proxy({
  text: '266',
  reduced: false,
  layer: (where, fn) => {
    ticks.push(fn);
    return () => {};
  },
  value: text => {
    rain.text = String(text);
  }
}, { get: (t, k) => k in t ? t[k] : () => {} });

let part = null;
window.Rain = rain;
window.setTimeout = fn => timers.push(fn);
window.clearTimeout = () => {};
window.themePart = (names, fn) => {
  part = fn;
};
load(path.join(matrix, 'show.js'));
part(...['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'addEventListener', 'removeEventListener', 'matchMedia', 'IntersectionObserver', 'ResizeObserver', 'MutationObserver'].map(k => k === 'window' ? window : window[k]));

const verdict = {
  textContent: '266 passed',
  attrs: {},
  setAttribute(k, v) {
    this.attrs[k] = v;
  },
  removeAttribute(k) {
    delete this.attrs[k];
  }
};
const cukes = Array.from({ length: 266 }, () => ({ passed: true, seconds: 0.1 }));

function reset() {
  ticks.length = 0;
  timers.length = 0;
  verdict.attrs = {};
  rain.text = '266';
}

function start() {
  window.Show.start({ cukes, lamps: () => {}, verdict, onEnd: () => {}, onWave: () => {} });
}

function fire() {
  while (timers.length) timers.shift()();
}

reset();
start();
assert.equal(rain.text, '266', 'hidden from start: number given to Rain before the count');
assert.ok(!('hidden-run' in verdict.attrs), 'hidden from start: hidden-run on the words');
fire();
assert.equal(rain.text, '266', 'hidden from start: number given to Rain at the end');
assert.ok(!('hidden-run' in verdict.attrs), 'hidden from start: hidden-run after the end');

reset();
start();
const geo = { number: { x: 0, y: 0, width: 0, height: 0 }, band: { x: 0, y: 0, width: 0, height: 0 }, width: 800, height: 600 };
ticks[0](null, 0, 0, geo);
ticks[0](null, 1000, 16, geo);
fire();
assert.equal(rain.text, '266', 'hidden mid count: number given to Rain');
assert.ok(!('hidden-run' in verdict.attrs), 'hidden mid count: hidden-run on the words');

console.log('show ok');

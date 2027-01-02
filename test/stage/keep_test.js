const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element, clock } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));
const run = JSON.parse(process.argv[3]);

const { window, load } = stand();
const timer = clock(window);
parts.scripts
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

const articles = [];
const scrolls = [];
window.addEventListener = (type, fn) => { if (type === 'scroll') scrolls.push(fn); };
window.document.getElementById = () => null;
const createElement = window.document.createElement;
window.document.createElement = tag => {
  const e = createElement(tag);
  e.listeners = {};
  e.addEventListener = (type, fn) => { (e.listeners[type] ??= []).push(fn); };
  e.removeEventListener = () => {};
  e.fire = type => (e.listeners[type] || []).forEach(fn => fn());
  e.click = () => e.fire('click');
  if (tag === 'article') {
    articles.push(e);
    e.getBoundingClientRect = () => {
      const top = articles.indexOf(e) * 1000 - window.scrollY;
      return { top, bottom: top + 900, left: 0, right: 0, width: 0, height: 900 };
    };
  }
  return e;
};

const root = element('div');
const bar = element('header');
const search = element('input');
const mountCukes = () => {
  articles.length = 0;
  window.THEMES.matrix.mount(root, run, { bar, search, kind: 'cukes' });
};
const unmountCukes = () => window.THEMES.matrix.unmount();

const find = (node, pred, out = []) => {
  if (pred(node)) out.push(node);
  (node.kids || []).forEach(k => find(k, pred, out));
  return out;
};
const folders = () => find(list(), n => n.tag === 'div' && n.className === 'folder');
const list = () => find(root, n => n.className === 'list').pop();
const shut = () => folders().map(f => f.kids[1].hidden);

mountCukes();
assert.deepEqual(articles.filter(a => a.scrolled.length), [], 'a fresh start scrolls nothing');
assert.equal(list().scrollTop, 0, 'a fresh start keeps the list at the top');

const at = articles.findIndex(a => a.className.startsWith('terminal') && !a.className.includes('failures'));
list().scrollTop = 40;
list().fire('scroll');
window.scrollY = at * 1000;
scrolls.forEach(fn => fn());
timer.step(16);
folders()[0].kids[0].click();
const closed = shut();
assert.ok(closed.includes(true), 'a folder is shut before the change');
unmountCukes();

mountCukes();
assert.deepEqual(shut(), closed, 'the same folders are open and shut after the change');
assert.equal(list().scrollTop, 40, 'the list stands at the same place after the change');
assert.deepEqual(articles[at].scrolled, [{ behavior: 'instant', block: 'start' }], 'the picked feature stands at the top');
assert.equal(articles.filter(a => a.scrolled.length).length, 1, 'no other feature is moved');

unmountCukes();
window.scrollY = 0;
mountCukes();
unmountCukes();
mountCukes();
assert.deepEqual(articles.filter(a => a.scrolled.length), [], 'at the top nothing is moved');

unmountCukes();
search.value = 'zzz-no-such-word';
mountCukes();
assert.ok(shut().every(s => !s), 'a word in the search opens every folder');
unmountCukes();
search.value = '';
unmountCukes();
console.log('keep ok');

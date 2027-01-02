const assert = require('assert');
const { boot } = require('./shared/sandbox');

const [stage, runFile, theme] = process.argv.slice(2);
const geo = { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect: e => e.rect || null, media: () => false };

const b = boot(stage, runFile, 'cukes', geo);
b.s.innerWidth = 1288;
b.s.innerHeight = 700;
const docs = [];
b.s.document.addEventListener = (type, fn) => docs.push({ type, fn });
const scrolls = [];
b.s.scrollTo = o => scrolls.push(o);
const asked = [];
let scenario = null;
b.s.document.getElementById = id => {
  asked.push(id);
  return scenario;
};

const data = b.green();
b.mount(theme, data);

const sign = b.made().find(e => e.tag === 'a' && / wait/.test(String(e.className)) && e.href);
assert.ok(sign, `${theme}: the slowest sign is a link`);
sign.hash = sign.href.slice(sign.href.indexOf('#'));

scenario = b.s.document.createElement('section');
scenario.classList.add('scenario');
scenario.rect = { top: 900, bottom: 920, left: 0, right: 100, width: 100, height: 20 };
const article = b.s.document.createElement('article');
const title = b.s.document.createElement('header');
title.rect = { top: 0, bottom: 20, left: 0, right: 100, width: 100, height: 20 };
article.querySelector = () => title;
scenario.closest = sel => (sel === 'article.terminal' ? article : null);

const click = { target: { closest: sel => (sel === 'a[href^="#"]' ? sign : null) }, preventDefault() { this.prevented = true; } };
const page = ev => docs.filter(d => d.type === 'click').forEach(d => d.fn(ev));

page(click);
assert.ok(asked.includes(sign.hash.slice(1)), `${theme}: the click asks for the scenario of the slowest sign`);
assert.ok(click.prevented, `${theme}: the page takes the click, not the browser`);
assert.ok(scrolls.length > 0, `${theme}: the click shows the scenario`);

const key = { key: 'Enter', target: sign, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
b.fire('keydown', key);
assert.ok(!key.defaultPrevented, `${theme}: no key handler stops Enter on the slowest sign`);

scrolls.length = 0;
const enter = { target: click.target, preventDefault() { this.prevented = true; } };
page(enter);
assert.ok(scrolls.length > 0, `${theme}: Enter on the slowest sign shows the scenario`);

const duration = b.made().find(e => /(^|\s)titled(\s|$)/.test(String(e.className)) && typeof e.title === 'string' && e.title);
assert.ok(duration, `${theme}: the duration sign has a hover text on its text`);
assert.strictEqual(duration.title, new Date(data.date).toLocaleString(), `${theme}: the hover text is the exact time of the run`);

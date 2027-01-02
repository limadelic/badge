const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');

const b = boot(stage, runFile, 'cukes');
const data = { ...JSON.parse(JSON.stringify(b.green())), passed: 1178 };
b.s.innerWidth = 900;
b.s.innerHeight = 700;
b.mount('vice', data);

assert.ok(b.made().some(e => e.tag === 'strong' && e.textContent === '1178 passed'), 'vice at 900x700 the verdict line says 1178 passed');

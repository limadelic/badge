const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const geo = { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect: () => null, media: () => false };

const b = boot(stage, runFile, 'cukes', geo);
b.s.innerWidth = 900;
b.s.innerHeight = 700;
b.mount('vice', b.green());
b.advance(100);
const vars = b.s.document.documentElement.style.vars;

assert.ok(vars['--wall-share'], 'the share is set while the cukes page runs');
b.unmount('vice');
assert.strictEqual(vars['--wall-share'], undefined, 'the share is gone when the cukes page leaves');

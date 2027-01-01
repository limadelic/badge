const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { stand, element } = require('./stand');

const shared = process.argv[2];
const stage = path.join(shared, '..');
const parts = JSON.parse(fs.readFileSync(path.join(shared, 'parts.json'), 'utf8'));

const { window, load } = stand();
parts.scripts
  .filter(s => s.themes.includes('matrix') && [null, 'cukes'].includes(s.kind))
  .forEach(s => load(path.join(stage, s.file)));

const text = node => typeof node === 'string' ? node : [node.textContent, ...node.kids.map(text)].join('');
const occurrences = (page, s) => page.split(s).length - 1;

const step = (line, text, extra = {}) => ({ keyword: 'Given ', text, status: 'passed', line, ...extra });
const bgStep = (line, text, extra = {}) => step(line, text, { background: true, ...extra });
const scenario = (line, name, rule, steps, extra = {}) => ({ type: 'scenario', name, rule, status: 'passed', seconds: 0.1, line, steps, ...extra });
const file = (children, extra = {}) => ({ type: 'file', name: 'login.feature', keyword: 'Feature', count: children.length, seconds: 0.1, children, ...extra });

function mount(tree) {
  const root = element('div');
  const run = { repo: 'eli', passed: 1, failed: 0, tree: [tree] };
  window.THEMES.matrix.mount(root, run, { bar: element('header'), search: element('input'), kind: 'cukes' });
  return text(root);
}

const featureBackground = { keyword: 'Background', name: 'signed in' };
const userBackground = { keyword: 'Background', name: 'a user exists' };

const featureOnly = file([
  scenario(10, 'logs in', undefined, [bgStep(3, 'the home page is shown'), step(11, 'a user logs in')]),
  scenario(14, 'logs out', undefined, [bgStep(3, 'the home page is shown'), step(15, 'a user logs out')])
], { background: featureBackground });
const page1 = mount(featureOnly);
assert.strictEqual(occurrences(page1, 'signed in'), 1, 'feature background name once');
assert.strictEqual(occurrences(page1, 'the home page is shown'), 1, 'feature background step once');

const ruleOnly = file([
  scenario(8, 'logs in', 'users log in', [bgStep(6, 'a user is stored'), step(9, 'a user logs in')]),
  scenario(12, 'logs out', 'users log in', [bgStep(6, 'a user is stored'), step(13, 'a user logs out')])
], { rules: [{ keyword: 'Rule', name: 'users log in', line: 4, background: userBackground }] });
const page2 = mount(ruleOnly);
assert.strictEqual(occurrences(page2, 'a user exists'), 1, 'rule background name once');
assert.strictEqual(occurrences(page2, 'a user is stored'), 1, 'rule background step once');

const both = file([
  scenario(8, 'logs in', 'users log in', [bgStep(2, 'the home page is shown'), bgStep(6, 'a user is stored'), step(9, 'a user logs in')]),
  scenario(12, 'logs out', 'users log in', [bgStep(2, 'the home page is shown'), bgStep(6, 'a user is stored'), step(13, 'a user logs out')])
], {
  background: featureBackground,
  rules: [{ keyword: 'Rule', name: 'users log in', line: 4, background: userBackground }]
});
const page3 = mount(both);
assert.strictEqual(occurrences(page3, 'signed in'), 1, 'both: feature background name once');
assert.strictEqual(occurrences(page3, 'the home page is shown'), 1, 'both: feature background step once');
assert.strictEqual(occurrences(page3, 'a user exists'), 1, 'both: rule background name once');
assert.strictEqual(occurrences(page3, 'a user is stored'), 1, 'both: rule background step once');

const twoRules = file([
  scenario(8, 'logs in', 'users log in', [bgStep(6, 'a user is stored'), step(9, 'a user logs in')]),
  scenario(16, 'logs out', 'users log out', [bgStep(14, 'a cart is open'), step(17, 'a user logs out')])
], {
  rules: [
    { keyword: 'Rule', name: 'users log in', line: 4, background: userBackground },
    { keyword: 'Rule', name: 'users log out', line: 12, background: { keyword: 'Background', name: 'an open session' } }
  ]
});
const page4 = mount(twoRules);
assert.strictEqual(occurrences(page4, 'a user exists'), 1, 'two rules: first background once');
assert.strictEqual(occurrences(page4, 'a user is stored'), 1, 'two rules: first step once');
assert.strictEqual(occurrences(page4, 'an open session'), 1, 'two rules: second background once');
assert.strictEqual(occurrences(page4, 'a cart is open'), 1, 'two rules: second step once');

const failed = file([
  scenario(8, 'logs in', 'users log in', [bgStep(6, 'a user is stored', { status: 'failed' }), step(9, 'a user logs in')], { error: 'boom' }),
  scenario(12, 'logs out', 'users log in', [bgStep(6, 'a user is stored'), step(13, 'a user logs out')])
], {
  rules: [{ keyword: 'Rule', name: 'users log in', line: 4, background: userBackground }]
});
const page5 = mount(failed);
assert.strictEqual(occurrences(page5, 'a user exists'), 1, 'failed: rule background name once');
assert.ok(page5.includes('boom'), 'failed: scenario shows the error');
assert.strictEqual(occurrences(page5, 'a user is stored'), 2, 'failed: failed step in background and in its scenario');

console.log('rule background ok');

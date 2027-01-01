const assert = require('assert');
const fs = require('fs');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];

const green = JSON.parse(fs.readFileSync(RUN, 'utf8'));

const shown = (theme, data) => {
  const sb = boot(STAGE, RUN, 'cukes');
  sb.mount(theme, data);
  const out = { norun: sb.root().classList.contains('norun'), verdict: sb.verdict(), result: sb.result().className.split(' ').includes('norun') };
  sb.unmount(theme);
  sb.leftovers(theme);
  return out;
};

for (const theme of ['matrix', 'classic', 'vice']) {
  const none = shown(theme, { ...green, passed: 0, failed: 0 });
  assert.strictEqual(none.norun, true, `${theme}: a run with 0 and 0 has norun`);
  assert.strictEqual(none.verdict, 'no run', `${theme}: 0 and 0 says no run`);
  assert.strictEqual(none.result, true, `${theme}: the result of a 0 and 0 run has norun`);

  const nulls = shown(theme, { ...green, passed: null, failed: null });
  assert.strictEqual(nulls.norun, true, `${theme}: a run with null has norun`);
  assert.strictEqual(nulls.verdict, 'no run', `${theme}: null says no run`);
  assert.strictEqual(nulls.result, true, `${theme}: the result of a null run has norun`);

  const failed = shown(theme, { ...boot(STAGE, RUN, 'cukes').red(), passed: 0, failed: 1 });
  assert.strictEqual(failed.norun, false, `${theme}: a fail has no norun`);
  assert.strictEqual(failed.verdict, theme === 'vice' ? '3 failed' : 'failed', `${theme}: 0 and 1 says failed`);
  assert.strictEqual(failed.result, false, `${theme}: the result of a fail has no norun`);

  const passed = shown(theme, { ...green, passed: 1, failed: 0 });
  assert.strictEqual(passed.norun, false, `${theme}: a pass has no norun`);
}

console.log('norun ok');

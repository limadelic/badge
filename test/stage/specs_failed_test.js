const assert = require('assert');
const { boot } = require('./shared/sandbox');

const STAGE = process.argv[2];
const RUN = process.argv[3];
const DATA = {
  repo: 'x', kind: 'specs', total: 1, passed: 0, failed: 1, pending: 0, seconds: 0.1,
  tree: [{
    type: 'file', name: 'a_spec.rb', path: 'spec/a_spec.rb', count: 1, seconds: 0.1, status: 'failed', groups: {},
    children: [{ type: 'example', name: 'fails', status: 'failed', seconds: 0.1, line: 2, lines: [[['block', 'it']]], error: 'boom' }]
  }]
};

const sb = boot(STAGE, RUN, 'specs');
sb.mount('matrix', DATA);
sb.advance(1000);
assert.strictEqual(sb.verdict(), 'failed');
sb.unmount('matrix');
sb.leftovers('failed spec');
console.log('specs failed ok');

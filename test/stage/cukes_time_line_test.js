const assert = require('assert');
const path = require('path');
const { boot } = require('./shared/sandbox');

const stage = path.join(__dirname, '..', '..', 'lib', 'themes', 'stage');
const runFile = path.join(__dirname, 'shared', 'run.json');
const W = 1288, H = 700, BAR = 48;
const rect = e => {
  if (e.tag === 'header') return { left: 0, top: 0, right: W, bottom: BAR, width: W, height: BAR };
  if (e.className === 'monitors') return { left: 0, top: 0, right: W, bottom: H, width: W, height: H };
  if (e.className === 'verdict') return { left: 16, top: 420, right: 420, bottom: 460, width: 404, height: 40 };
  if (e.className === 'page') return { left: 0, top: 320, right: W, bottom: H, width: W, height: H - 320 };
  return e.rect || null;
};
const geo = { box: () => ({ scrollHeight: 0, clientHeight: 0 }), rect, media: () => false };

const LOOKS = [[9.9, '9.9 seconds'], [45, '45 seconds'], [120, '2:00 minutes'], [3840, '1:04 hours']];

for (const theme of ['classic', 'matrix', 'vice']) {
  for (const [seconds, text] of LOOKS) {
    const b = boot(stage, runFile, 'cukes', geo);
    b.s.innerWidth = W;
    b.s.innerHeight = H;
    b.s.THEME = theme;
    b.mount(theme, Object.assign(JSON.parse(JSON.stringify(b.green())), { seconds }));
    b.advance(100);
    const time = b.made().filter(e => e.className === 'verdict').pop().children.find(p => p.className === 'time');
    assert.strictEqual(time.textContent, text, `${theme} ${seconds}s: the line says ${text}`);
    if (theme === 'vice') {
      const sign = b.made().filter(e => /(^|\s)screen(\s|$)/.test(String(e.className)))[3];
      assert.strictEqual(`${sign.children[0].textContent} ${sign.children[1].textContent}`, time.textContent, `vice ${seconds}s: the line says what the sign says`);
    }
  }
}

console.log('cukes time line ok');

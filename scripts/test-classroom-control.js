'use strict';
/**
 * test-classroom-control.js —— 极域风格课堂管控中心单元测试（零 DB 依赖）
 */
const assert = require('node:assert/strict');
const http = require('node:http');
const focus = require('../src/lib/focus-control');
const bus = require('../src/lib/focus-bus');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

async function testAsync(name, fn) {
  await fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

(async () => {
  console.log('\n[课堂管控中心] 单元测试');

  test('sanitizeRoute 允许 4 类合法站内路由并拒绝 XSS/外链', () => {
    assert.equal(focus.sanitizeRoute('#/level/io-ab'), '#/level/io-ab');
    assert.equal(focus.sanitizeRoute('#/level/gesp-1-202412-1'), '#/level/gesp-1-202412-1');
    assert.equal(focus.sanitizeRoute('#/knowledge'), '#/knowledge');
    assert.equal(focus.sanitizeRoute('#/knowledge/why-main'), '#/knowledge/why-main');
    assert.equal(focus.sanitizeRoute('#/knowledge#kb-mod-3'), '#/knowledge#kb-mod-3');
    assert.equal(focus.sanitizeRoute('#/gesp'), '#/gesp');
    assert.equal(focus.sanitizeRoute('#/rescue'), '#/rescue');
    assert.equal(focus.sanitizeRoute('#/map'), '#/map');
    assert.equal(focus.sanitizeRoute('#/progress'), '#/progress');
    // 拦截恶意/非法路由
    assert.equal(focus.sanitizeRoute('javascript:alert(1)'), '');
    assert.equal(focus.sanitizeRoute('https://evil.example/'), '');
    assert.equal(focus.sanitizeRoute('#/admin'), '');
    assert.equal(focus.sanitizeRoute('#/level/../../etc/passwd'), '');
    assert.equal(focus.sanitizeRoute('#/level/<script>'), '');
  });

  test('normalizeControls 规范化所有开关并限制数值边界', () => {
    const c = focus.normalizeControls({
      fullscreen: 1,
      blockKeyboard: 'yes',
      blockMouse: false,
      blackout: 0,
      blockPaste: true,
      pinRoute: 'javascript:alert(1)',
      pinLabel: '恶意',
      autoFreezeAfter: 99,
      frozen: false,
      broadcast: 'a'.repeat(200),
    });
    assert.equal(c.fullscreen, true);
    assert.equal(c.blockKeyboard, true);
    assert.equal(c.blockMouse, false);
    assert.equal(c.blackout, false);
    assert.equal(c.blockPaste, true);
    assert.equal(c.pinRoute, '');
    assert.equal(c.pinLabel, '');
    assert.equal(c.autoFreezeAfter, 20);
    assert.equal(c.broadcast.length, 120);

    const neg = focus.normalizeControls({ autoFreezeAfter: -5 });
    assert.equal(neg.autoFreezeAfter, 0);
  });

  test('hasActiveControls 准确区分空管控与激活管控', () => {
    assert.equal(focus.hasActiveControls(focus.emptyControls()), false);
    assert.equal(focus.hasActiveControls({ ...focus.emptyControls(), blockPaste: true }), true);
    assert.equal(focus.hasActiveControls({ ...focus.emptyControls(), blockKeyboard: true }), true);
    assert.equal(focus.hasActiveControls({ ...focus.emptyControls(), blockMouse: true }), true);
    assert.equal(focus.hasActiveControls({ ...focus.emptyControls(), blackout: true }), true);
    assert.equal(focus.hasActiveControls({ ...focus.emptyControls(), fullscreen: true }), true);
    assert.equal(focus.hasActiveControls({ ...focus.emptyControls(), pinRoute: '#/rescue' }), true);
    assert.equal(focus.hasActiveControls({ ...focus.emptyControls(), frozen: true }), true);
  });

  test('checkActionBlocked 非学生直接放行', async () => {
    assert.equal(await focus.checkActionBlocked(null), null);
    assert.equal(await focus.checkActionBlocked({ id: 1, role: 'teacher' }), null);
  });

  await testAsync('focus-bus SSE 分发与连接上限回收正常', async () => {
    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.flushHeaders();
      if (req.url === '/stu') bus.attachStudent(999991, res);
      else bus.attachTeacher(888881, res);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;

    const received = [];
    const stuReq = http.get(`http://127.0.0.1:${port}/stu`, (res) => {
      res.on('data', (chunk) => received.push(chunk.toString('utf8')));
    });
    await new Promise((r) => setTimeout(r, 80));
    const sent = bus.pushToStudent(999991, 'state', { locked: true });
    assert.equal(sent, 1);
    await new Promise((r) => setTimeout(r, 60));
    assert.match(received.join(''), /event: state\ndata: \{"locked":true\}/);
    const st = bus.stats();
    assert.ok(st.studentStreams >= 1);

    stuReq.destroy();
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(bus.stats().studentStreams, 0);
    await new Promise((r) => server.close(r));
  });

  test('JS 源码不含 AudioContext / speechSynthesis（永久静音红线）', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    for (const rel of ['public/js/admin-focus.js', 'public/js/focus-guard.js']) {
      const code = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
      assert.equal(/AudioContext|webkitAudioContext|speechSynthesis\.speak/i.test(code), false, `${rel} 不得使用音频 API`);
    }
  });

  console.log(`\n课堂管控中心单元测试汇总：通过 ${passed} / ${passed}，失败 0\n`);
})();

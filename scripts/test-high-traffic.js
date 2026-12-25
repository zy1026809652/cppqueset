#!/usr/bin/env node
'use strict';

/**
 * 高流量保护与学生代码防丢链路自动化测试（无需连接真实数据库 / Judge0）
 *
 * 运行方式：
 *   node scripts/test-high-traffic.js
 *   npm run test:high-traffic
 *
 * 覆盖范围（对应 docs/交接文档-未完成事项-2026-12-18.md §4）：
 *   1. code-vault.js 写前日志：save / read / markLinked / list / 幂等 key / 过期 cleanup
 *   2. POST /api/submissions 正常提交：先落恢复箱 → 落库 → 回写 submissionId → 入队 202 + clientToken 幂等去重
 *   3. 数据库故障（落库阶段失败）：返回 503 SUBMISSION_BACKUP + recoveryKey，恢复箱完整保留源码
 *   4. 数据库故障（前置查询阶段即不可用）：依然落恢复箱并返回 503 SUBMISSION_BACKUP + recoveryKey
 *   5. 判题队列打满（JUDGE_MAX_PENDING 饱和）：返回 202 status='failed' queueFull=true，库标记可重测且恢复箱已关联
 *   6. 单学生 60 秒限流（20 次/分钟）：第 21 次返回 429 TOO_MANY_REQUESTS
 *   7. 前端 api.js 错误透传：503 SUBMISSION_BACKUP 的 recoveryKey 完整挂到 ApiError.recoveryKey
 *   8. 前端 submit.js + code-outbox.js 本地待发箱：
 *      - 断网 / 401 / 429 / 503 自动入队；CANCELLED / 400 不入队
 *      - flushPending() 遇到 401/403/429/500/503/断网 绝不删除本地代码；仅 400/404/422 清理
 *      - 恢复网络与登录后自动补交成功并清空待发箱
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

const results = [];
async function test(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`  [PASS] ${name} (${Date.now() - t0}ms)`);
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - t0, err });
    console.error(`  [FAIL] ${name}: ${err && err.stack ? err.stack : err}`);
  }
}

function httpJson(baseUrl, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body), 'utf8');
    const url = new URL(urlPath, baseUrl);
    const req = http.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: data
        ? { 'Content-Type': 'application/json', 'Content-Length': data.length }
        : {},
    }, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = raw ? JSON.parse(raw) : null; } catch {}
        resolve({ status: res.statusCode, json, raw });
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function runBackendTests() {
  console.log('\n[1/2] 后端高流量保护链路测试');

  const tmpVaultDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-test-vault-'));
  process.env.CODE_VAULT_DIR = tmpVaultDir;

  // 在 require 任何业务模块前先加载真实 code-vault（它会读取 CODE_VAULT_DIR）
  const codeVault = require(path.join(ROOT, 'src/lib/code-vault'));
  assert.equal(codeVault.VAULT_DIR, path.resolve(tmpVaultDir));

  // 测试 1：code-vault 生命周期
  await test('code-vault: save / read / 幂等更新 / markLinked / list / cleanup', async () => {
    const key = codeVault.keyFor('tok_demo_0001');
    const savedKey = await codeVault.save({
      key,
      userId: 101,
      levelSlug: 'lvl-01',
      code: '#include <iostream>\nint main(){return 0;}',
      clientToken: 'tok_demo_0001',
    });
    assert.equal(savedKey, key);

    const first = await codeVault.read(key);
    assert.equal(first.userId, 101);
    assert.equal(first.levelSlug, 'lvl-01');
    assert.equal(first.submissionId, null);

    // 幂等覆盖应保留原 createdAt
    await wait(15);
    await codeVault.save({
      key,
      userId: 101,
      levelSlug: 'lvl-01',
      code: '#include <iostream>\nint main(){return 1;}',
      clientToken: 'tok_demo_0001',
    });
    const second = await codeVault.read(key);
    assert.equal(second.createdAt, first.createdAt);
    assert.match(second.code, /return 1;/);

    // 关联 submissionId
    const linked = await codeVault.markLinked(key, 888);
    assert.equal(linked, true);
    const afterLink = await codeVault.read(key);
    assert.equal(afterLink.submissionId, 888);
    assert.ok(afterLink.linkedAt);

    // 创建一个 20 天前的旧文件，验证 cleanup 只删过期文件
    const oldKey = await codeVault.save({
      key: 'old-entry-test',
      userId: 102,
      levelSlug: 'lvl-02',
      code: 'int main(){}',
    });
    const oldFile = path.join(tmpVaultDir, `${oldKey}.json`);
    const oldTime = new Date(Date.now() - 20 * 86400_000);
    await fsp.utimes(oldFile, oldTime, oldTime);

    const removed = await codeVault.cleanup(14);
    assert.equal(removed, 1);
    assert.equal(await codeVault.read(oldKey), null);
    assert.ok(await codeVault.read(key));
    const listed = await codeVault.list();
    assert.equal(listed.length, 1);
  });

  // 组装真实的 Express + src/routes/submissions.js + src/judge/queue.js，仅对 DB queries 与 runner 注入可控桩
  const express = require('express');
  const config = require(path.join(ROOT, 'src/config'));
  const { errorHandler } = require(path.join(ROOT, 'src/middleware/errors'));

  let currentUser = { id: 1, role: 'student', username: 'stu1' };
  const authPath = require.resolve(path.join(ROOT, 'src/middleware/auth'));
  require.cache[authPath] = {
    id: authPath,
    filename: authPath,
    loaded: true,
    exports: {
      requireAuth: (req, _res, next) => { req.user = { ...currentUser }; next(); },
    },
  };

  // 可控内存数据库桩
  let nextSubId = 1000;
  const dbSubs = new Map();
  const dbTokenIndex = new Map();
  let failOnPreCheck = false;
  let failOnCreate = false;

  const queriesStub = {
    async findLatestByClientToken(userId, clientToken) {
      if (failOnPreCheck) {
        const err = new Error('connect ECONNREFUSED 127.0.0.1:5432');
        err.code = 'ECONNREFUSED';
        throw err;
      }
      const id = dbTokenIndex.get(`${userId}:${clientToken}`);
      return id ? dbSubs.get(id) : null;
    },
    async findLevelBySlugForUser(_userId, slug) {
      if (failOnPreCheck) {
        const err = new Error('connect ECONNREFUSED 127.0.0.1:5432');
        err.code = 'ECONNREFUSED';
        throw err;
      }
      return { id: 10, slug, isPublished: true, unlocked: true };
    },
    async countTests() {
      if (failOnPreCheck) {
        const err = new Error('connect ECONNREFUSED 127.0.0.1:5432');
        err.code = 'ECONNREFUSED';
        throw err;
      }
      return 10;
    },
    async create({ userId, levelId, sourceCode, codeBytes, clientToken, totalTests }) {
      if (failOnCreate) {
        const err = new Error('remaining connection slots are reserved');
        err.code = '53300';
        throw err;
      }
      const id = ++nextSubId;
      const row = {
        id, userId, levelId, sourceCode, codeBytes, clientToken, totalTests,
        status: 'queued', verdict: null, errorMessage: null,
      };
      dbSubs.set(id, row);
      if (clientToken) dbTokenIndex.set(`${userId}:${clientToken}`, id);
      return row;
    },
    async markFailed(id, msg) {
      const row = dbSubs.get(id);
      if (row) {
        row.status = 'failed';
        row.verdict = 'IE';
        row.errorMessage = msg;
      }
    },
    async findById(id) { return dbSubs.get(id) || null; },
    async results() { return []; },
    async resetForRetry(id) {
      const row = dbSubs.get(id);
      if (row) { row.status = 'queued'; row.verdict = null; row.errorMessage = null; }
      return row;
    },
    async findStuckQueued() { return []; },
    async failStale() { return 0; },
  };
  const queriesPath = require.resolve(path.join(ROOT, 'src/db/queries/submissions'));
  require.cache[queriesPath] = {
    id: queriesPath,
    filename: queriesPath,
    loaded: true,
    exports: queriesStub,
  };

  // 可控判题 runner：支持手动卡住队列，模拟高并发排队打满
  let holdQueue = false;
  let releaseResolvers = [];
  const runnerStub = {
    async run(_submissionId) {
      if (holdQueue) {
        await new Promise((resolve) => releaseResolvers.push(resolve));
      }
    },
  };
  const runnerPath = require.resolve(path.join(ROOT, 'src/judge/runner'));
  require.cache[runnerPath] = {
    id: runnerPath,
    filename: runnerPath,
    loaded: true,
    exports: runnerStub,
  };

  // 压低队列并发与排队上限，方便实测队列饱和
  config.judgeConcurrency = 1;
  config.judgeMaxPending = 2;

  const submissionsRouter = require(path.join(ROOT, 'src/routes/submissions'));
  const app = express();
  app.use(express.json());
  app.use('/api', submissionsRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 测试 2：正常提交 + 恢复箱回写 + clientToken 幂等
    await test('POST /api/submissions 正常提交：落恢复箱 → 入库 → 回写 submissionId + 幂等去重', async () => {
      currentUser = { id: 11, role: 'student' };
      const token = 'tok_normal_0001';
      const code = '#include <iostream>\nusing namespace std;\nint main(){cout<<42;}';
      const r1 = await httpJson(baseUrl, 'POST', '/api/submissions', {
        levelSlug: 'lvl-01',
        code,
        clientToken: token,
      });
      assert.equal(r1.status, 202);
      assert.ok(r1.json.submissionId > 0);
      assert.equal(r1.json.status, 'queued');

      // 等待异步 markLinked 完成
      await wait(40);
      const vaultRow = await codeVault.read(codeVault.keyFor(token, currentUser.id));
      assert.ok(vaultRow, '恢复箱应存在记录');
      assert.equal(vaultRow.code, code);
      assert.equal(vaultRow.submissionId, r1.json.submissionId);

      // 相同 clientToken 重试应幂等返回
      const r2 = await httpJson(baseUrl, 'POST', '/api/submissions', {
        levelSlug: 'lvl-01',
        code,
        clientToken: token,
      });
      assert.equal(r2.status, 202);
      assert.equal(r2.json.deduplicated, true);
      assert.equal(r2.json.submissionId, r1.json.submissionId);
    });

    // 测试 3：数据库落库失败 → 503 SUBMISSION_BACKUP + recoveryKey
    await test('数据库落库失败：返回 503 SUBMISSION_BACKUP + recoveryKey 且恢复箱代码完好', async () => {
      currentUser = { id: 12, role: 'student' };
      failOnCreate = true;
      try {
        const token = 'tok_db_create_fail';
        const code = '// student work during db outage\nint main(){return 0;}';
        const r = await httpJson(baseUrl, 'POST', '/api/submissions', {
          levelSlug: 'lvl-02',
          code,
          clientToken: token,
        });
        assert.equal(r.status, 503);
        assert.equal(r.json.error.code, 'SUBMISSION_BACKUP');
        assert.equal(r.json.error.recoveryKey, codeVault.keyFor(token, currentUser.id));

        const vaultRow = await codeVault.read(r.json.error.recoveryKey);
        assert.ok(vaultRow);
        assert.equal(vaultRow.code, code);
        assert.equal(vaultRow.submissionId, null);
      } finally {
        failOnCreate = false;
      }
    });

    // 测试 4：数据库前置查询阶段即不可用 → 依然落恢复箱 + 503 SUBMISSION_BACKUP
    await test('数据库前置查询阶段即断连：依然先落恢复箱并返回 503 SUBMISSION_BACKUP', async () => {
      currentUser = { id: 13, role: 'student' };
      failOnPreCheck = true;
      try {
        const token = 'tok_db_precheck_fail';
        const code = '// student work when neon is totally down\nint main(){return 7;}';
        const r = await httpJson(baseUrl, 'POST', '/api/submissions', {
          levelSlug: 'lvl-03',
          code,
          clientToken: token,
        });
        assert.equal(r.status, 503);
        assert.equal(r.json.error.code, 'SUBMISSION_BACKUP');
        assert.equal(r.json.error.recoveryKey, codeVault.keyFor(token, currentUser.id));

        const vaultRow = await codeVault.read(r.json.error.recoveryKey);
        assert.ok(vaultRow, '即使前置查库失败，恢复箱也必须落盘');
        assert.equal(vaultRow.code, code);
      } finally {
        failOnPreCheck = false;
      }
    });

    // 测试 5：队列打满（concurrency=1, maxPending=2 → 第 4 个溢出）
    await test('判题队列打满：溢出提交标记 failed + queueFull=true，代码留在库和恢复箱可重测', async () => {
      currentUser = { id: 14, role: 'student' };
      holdQueue = true;
      try {
        const r1 = await httpJson(baseUrl, 'POST', '/api/submissions', {
          levelSlug: 'lvl-01', code: 'int main(){return 1;}', clientToken: 'tok_q_full_01',
        });
        const r2 = await httpJson(baseUrl, 'POST', '/api/submissions', {
          levelSlug: 'lvl-01', code: 'int main(){return 2;}', clientToken: 'tok_q_full_02',
        });
        const r3 = await httpJson(baseUrl, 'POST', '/api/submissions', {
          levelSlug: 'lvl-01', code: 'int main(){return 3;}', clientToken: 'tok_q_full_03',
        });
        assert.equal(r1.status, 202);
        assert.equal(r2.status, 202);
        assert.equal(r3.status, 202);

        // 第 4 个：此时 1 个 running + 2 个 pending = 满载
        const r4 = await httpJson(baseUrl, 'POST', '/api/submissions', {
          levelSlug: 'lvl-01', code: 'int main(){return 4;}', clientToken: 'tok_q_full_04',
        });
        assert.equal(r4.status, 202);
        assert.equal(r4.json.status, 'failed');
        assert.equal(r4.json.queueFull, true);

        const sub4 = dbSubs.get(r4.json.submissionId);
        assert.equal(sub4.status, 'failed');
        assert.equal(sub4.verdict, 'IE');
        assert.match(sub4.errorMessage, /重新评测/);

        await wait(30);
        const vault4 = await codeVault.read(codeVault.keyFor('tok_q_full_04', currentUser.id));
        assert.ok(vault4);
        assert.equal(vault4.submissionId, r4.json.submissionId);
      } finally {
        holdQueue = false;
        while (releaseResolvers.length) releaseResolvers.shift()();
        await wait(30);
      }
    });

    // 测试 6：单学生 60 秒 20 次限流
    await test('单学生限流：60 秒内前 20 次放行，第 21 次返回 429 TOO_MANY_REQUESTS', async () => {
      currentUser = { id: 15, role: 'student' };
      for (let i = 1; i <= 20; i++) {
        const r = await httpJson(baseUrl, 'POST', '/api/submissions', {
          levelSlug: 'lvl-01',
          code: `int main(){return ${i};}`,
          clientToken: `tok_rl_${String(i).padStart(4, '0')}`,
        });
        assert.equal(r.status, 202, `第 ${i} 次应放行`);
      }
      const r21 = await httpJson(baseUrl, 'POST', '/api/submissions', {
        levelSlug: 'lvl-01',
        code: 'int main(){return 21;}',
        clientToken: 'tok_rl_0021',
      });
      assert.equal(r21.status, 429);
      assert.equal(r21.json.error.code, 'TOO_MANY_REQUESTS');
      assert.match(r21.json.error.message, /待发箱/);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await wait(80);
    fs.rmSync(tmpVaultDir, { recursive: true, force: true });
  }
}

async function runFrontendTests() {
  console.log('\n[2/2] 前端待发箱（code-outbox / submit / api）自动化测试');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-test-fe-'));
  try {
    // 准备轻量化浏览器环境（无 IndexedDB，自动验证 localStorage 降级链路）
    const lsStore = new Map();
    const toasts = [];
    global.window = {};
    global.localStorage = {
      getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => { lsStore.set(k, String(v)); },
      removeItem: (k) => { lsStore.delete(k); },
    };

    // 写入与真实前端模块配套的最小桩模块
    fs.writeFileSync(path.join(tmpDir, 'ui.js'), `
      export function showVeil() {}
      export function hideVeil() {}
      export function toast(msg, type) { globalThis.__testToasts.push({ msg, type }); }
      export function esc(s) { return String(s ?? ''); }
      export function clip(s) { return String(s ?? ''); }
      export function banner() { return ''; }
    `);
    fs.writeFileSync(path.join(tmpDir, 'sound.js'), `export const sfx = {};`);
    fs.writeFileSync(path.join(tmpDir, 'desktop-motion.js'), `export function celebrate() {}`);
    fs.writeFileSync(path.join(tmpDir, 'kb-drawer.js'), `export function openKbDrawer() {}`);
    fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ type: 'module' }));

    for (const f of ['api.js', 'code-outbox.js', 'submit.js']) {
      fs.copyFileSync(path.join(ROOT, 'public/js', f), path.join(tmpDir, f));
    }
    global.__testToasts = toasts;

    // 可控 fetch 桩
    let mockFetchImpl = null;
    global.fetch = async (url, init) => {
      if (!mockFetchImpl) throw new Error('mockFetchImpl not set');
      return mockFetchImpl(url, init);
    };

    const apiMod = await import(pathToFileURL(path.join(tmpDir, 'api.js')).href);
    const outboxMod = await import(pathToFileURL(path.join(tmpDir, 'code-outbox.js')).href);
    const submitMod = await import(pathToFileURL(path.join(tmpDir, 'submit.js')).href);

    const makeRes = (status, bodyObj) => ({
      ok: status >= 200 && status < 300,
      status,
      text: async () => (bodyObj === undefined ? '' : JSON.stringify(bodyObj)),
    });

    // 测试 7：api.js 503 recoveryKey 透传
    await test('api.js: 503 SUBMISSION_BACKUP 正确透传 recoveryKey 到 ApiError', async () => {
      mockFetchImpl = async () => makeRes(503, {
        error: {
          code: 'SUBMISSION_BACKUP',
          message: '服务器忙，代码已保存',
          recoveryKey: 'ct-recover-9999',
        },
      });
      // api.js 对 503 会自动重试 3 次（0.6s + 1.2s），这里直接验证最终抛出的 ApiError
      let caught = null;
      try {
        await apiMod.api.post('/api/submissions', { levelSlug: 'lvl-01', code: 'int main(){}' }, { slowNotice: false });
      } catch (e) {
        caught = e;
      }
      assert.ok(caught instanceof apiMod.ApiError);
      assert.equal(caught.status, 503);
      assert.equal(caught.code, 'SUBMISSION_BACKUP');
      assert.equal(caught.recoveryKey, 'ct-recover-9999');
    });

    // 测试 8：submit.js 失败入队 + code-outbox.js 401/403/429/5xx 绝不丢代码 + 恢复后自动补交
    await test('submit.js + code-outbox.js: 断网/401/429/503 入队，CANCELLED/400 不入队，登录过期绝不删本地代码', async () => {
      lsStore.clear();
      toasts.length = 0;

      // 8.1 断网提交 → 入队
      mockFetchImpl = async () => { throw new TypeError('Failed to fetch'); };
      await assert.rejects(
        () => submitMod.createSubmission({ levelSlug: 'lvl-net', code: '// net', clientToken: 'tok_fe_net_01' }),
        (e) => e.outboxQueued === true,
      );

      // 8.2 401 登录过期提交 → 入队（不丢代码）
      mockFetchImpl = async () => makeRes(401, { error: { code: 'UNAUTHORIZED', message: '请重新登录' } });
      await assert.rejects(
        () => submitMod.createSubmission({ levelSlug: 'lvl-401', code: '// 401', clientToken: 'tok_fe_401_01' }),
        (e) => e.status === 401 && e.outboxQueued === true,
      );

      // 8.3 429 限流提交 → 入队
      mockFetchImpl = async () => makeRes(429, { error: { code: 'TOO_MANY_REQUESTS', message: '太快了' } });
      await assert.rejects(
        () => submitMod.createSubmission({ levelSlug: 'lvl-429', code: '// 429', clientToken: 'tok_fe_429_01' }),
        (e) => e.status === 429 && e.outboxQueued === true,
      );

      // 8.4 400 参数错误 → 不入队
      mockFetchImpl = async () => makeRes(400, { error: { code: 'BAD_REQUEST', message: '代码为空' } });
      await assert.rejects(
        () => submitMod.createSubmission({ levelSlug: 'lvl-400', code: '// 400', clientToken: 'tok_fe_400_01' }),
        (e) => e.status === 400 && !e.outboxQueued,
      );

      // 8.5 用户主动取消（CANCELLED）→ 不入队
      const ac = new AbortController();
      ac.abort();
      mockFetchImpl = async () => { throw new Error('aborted'); };
      await assert.rejects(
        () => submitMod.createSubmission({
          levelSlug: 'lvl-cancel', code: '// cancel', clientToken: 'tok_fe_cancel', signal: ac.signal,
        }),
        (e) => e.code === 'CANCELLED' && !e.outboxQueued,
      );

      assert.equal(await outboxMod.pendingCount(), 3);

      // 8.6 手动额外放一条将遭遇 404 的无效关卡记录，验证 flushPending 状态矩阵
      await outboxMod.enqueue({ clientToken: 'tok_fe_bad_404', levelSlug: 'deleted-lvl', code: '// 404' });
      assert.equal(await outboxMod.pendingCount(), 4);

      // 第一轮补交：分别模拟 401 / 403 / 429 / 404
      mockFetchImpl = async (_url, init) => {
        const body = JSON.parse(init.body);
        if (body.clientToken === 'tok_fe_net_01') return makeRes(401, { error: { message: '登录过期' } });
        if (body.clientToken === 'tok_fe_401_01') return makeRes(403, { error: { message: '权限变化' } });
        if (body.clientToken === 'tok_fe_429_01') return makeRes(429, { error: { message: '限流中' } });
        if (body.clientToken === 'tok_fe_bad_404') return makeRes(404, { error: { message: '关卡已删' } });
        return makeRes(202, { submissionId: 1, status: 'queued' });
      };
      const flushed1 = await outboxMod.flushPending();
      assert.equal(flushed1, 0);

      // 关键断言：401 / 403 / 429 三条全部保留，仅 404 被清理
      const leftAfter1 = (await outboxMod.listPending()).map((r) => r.clientToken);
      assert.deepEqual(leftAfter1, ['tok_fe_net_01', 'tok_fe_401_01', 'tok_fe_429_01']);

      // 第二轮补交：网络与登录恢复，全部返回 202
      const replayedTokens = [];
      mockFetchImpl = async (_url, init) => {
        const body = JSON.parse(init.body);
        replayedTokens.push(body.clientToken);
        return makeRes(202, { submissionId: 2000 + replayedTokens.length, status: 'queued' });
      };
      const flushed2 = await outboxMod.flushPending();
      assert.equal(flushed2, 3);
      assert.deepEqual(replayedTokens, ['tok_fe_net_01', 'tok_fe_401_01', 'tok_fe_429_01']);
      assert.equal(await outboxMod.pendingCount(), 0);
      assert.ok(toasts.some((t) => t.type === 'ok' && t.msg.includes('3')));
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

(async () => {
  await runBackendTests();
  await runFrontendTests();

  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(`\n高流量保护测试汇总：通过 ${passed} / ${results.length}，失败 ${failed}`);
  process.exit(failed === 0 ? 0 : 1);
})();

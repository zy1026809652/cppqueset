#!/usr/bin/env node
'use strict';

/**
 * 端到端冒烟测试
 *
 *   node scripts/smoke-test.js http://localhost:3000
 *   SMOKE_TEACHER=teacher SMOKE_PASSWORD=xxx node scripts/smoke-test.js https://你的网址
 *
 * 它模拟的是「开学第一天老师会做的动作」，而不是单元测试：
 *   1. 老师登录 → 建一个测试学生
 *   2. 学生登录 → 看关卡列表，第 1 关该开、第 2 关该锁
 *   3. 交一段编译不过的代码 → 必须判 CE
 *   4. 交正确答案 → 必须判 AC，并且第 2 关随之解锁
 *   5. 老师导出 CSV → 前 3 个字节必须是 UTF-8 BOM
 *
 * 任何一步失败退出码 1（可以直接挂在部署后的自检里）。
 * 没有老师账号时整轮跳过，退出码 0 —— 因为这不是失败，只是没配。
 */

const BASE = (process.argv[2] || process.env.SMOKE_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const TEACHER = process.env.SMOKE_TEACHER || '';
const PASSWORD = process.env.SMOKE_PASSWORD || '';

const CE_CODE = [
  '#include <iostream>',
  'using namespace std;',
  'int main() {',
  '    this line is definitely not c++',
  '    return 0;',
  '}',
].join('\n');

// 第 1 关是 A+B。用 long long 兜住边界，hidden 的 -1000 -1000 也能过。
const AC_CODE = [
  '#include <iostream>',
  'using namespace std;',
  'int main() {',
  '    long long a, b;',
  '    if (!(cin >> a >> b)) return 0;',
  '    cout << a + b << endl;',
  '    return 0;',
  '}',
].join('\n');

let passCount = 0;
let failCount = 0;
let skipCount = 0;

const useColor = !process.env.NO_COLOR;
const paint = (code) => (s) => (useColor ? `\u001b[${code}m${s}\u001b[0m` : s);
const green = paint('32');
const red = paint('31');
const yellow = paint('33');
const dim = paint('2');

function step(title) {
  console.log(`\n${dim('▶')} ${title}`);
}

function pass(message) {
  passCount += 1;
  console.log(`  ${green('✓')} ${message}`);
}

function fail(message) {
  failCount += 1;
  console.log(`  ${red('✗')} ${message}`);
}

function skip(message) {
  skipCount += 1;
  console.log(`  ${yellow('○')} 跳过：${message}`);
}

function assert(condition, message) {
  if (condition) {
    pass(message);
    return true;
  }
  fail(message);
  return false;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 最小 cookie 罐：Node 的 fetch 不会自动保存 cookie，得自己管 */
class Client {
  constructor(label) {
    this.label = label;
    this.jar = new Map();
  }

  cookieHeader() {
    return [...this.jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  store(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of list) {
      const pair = raw.split(';')[0];
      const idx = pair.indexOf('=');
      if (idx < 0) continue;
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1);
      if (value === '') this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }

  async request(path, { method = 'GET', body, raw = false } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && method !== 'HEAD') {
      headers['X-CSRF-Token'] = this.jar.get('cs_crf') || '';
    }
    const cookie = this.cookieHeader();
    if (cookie) headers.Cookie = cookie;

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.store(res);

    if (raw) return { status: res.status, buffer: Buffer.from(await res.arrayBuffer()), headers: res.headers };

    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { status: res.status, data, headers: res.headers };
  }
}

function errorMessage(result) {
  if (result && result.data && result.data.error && result.data.error.message) {
    return result.data.error.message;
  }
  return `HTTP ${result ? result.status : '?'}`;
}

/** 轮询一次提交直到判完；抛错表示超时或接口异常 */
async function waitForVerdict(client, submissionId, label) {
  const deadline = Date.now() + 120_000;
  let lastStatus = '';
  let dots = 0;

  while (Date.now() < deadline) {
    const res = await client.request(`/api/submissions/${submissionId}`);
    if (res.status !== 200) throw new Error(`查提交结果失败：${errorMessage(res)}`);

    const { status, verdict } = res.data || {};
    if (status !== lastStatus) {
      lastStatus = status;
      process.stdout.write(`      ${dim(`状态：${status}`)}`);
      dots = 0;
    }
    if (status === 'judged' || status === 'failed') {
      if (dots > 0) process.stdout.write('\n');
      return res.data;
    }

    process.stdout.write('.');
    dots += 1;
    if (dots > 40) {
      process.stdout.write('\n      ');
      dots = 0;
    }
    await sleep(2000);
  }

  throw new Error(`${label}等待评测超时（120 秒），判题服务可能排队太长`);
}

async function main() {
  console.log(`冒烟测试目标：${BASE}`);

  // 先确认服务活着：连不上就没必要往下走
  step('0. 服务可达性');
  let health;
  try {
    const res = await fetch(`${BASE}/api/health`);
    health = await res.json();
    assert(res.status === 200 && health.ok === true, `健康检查返回 200（判题模式 ${health.judgeMode}）`);
  } catch (err) {
    fail(`连不上 ${BASE}：${err.message}`);
    return;
  }

  if (!TEACHER || !PASSWORD) {
    console.log('');
    console.log(yellow('没有提供老师账号，跳过全部业务检查。'));
    console.log(dim('  设置方法：SMOKE_TEACHER=你的老师账号 SMOKE_PASSWORD=密码 node scripts/smoke-test.js ' + BASE));
    console.log(dim('  （Windows PowerShell：$env:SMOKE_TEACHER="teacher"; $env:SMOKE_PASSWORD="xxx"）'));
    return;
  }

  const teacher = new Client('teacher');
  let studentUsername = null;

  try {
    step('1. 老师登录');
    const login = await teacher.request('/api/auth/login', {
      method: 'POST',
      body: { username: TEACHER, password: PASSWORD },
    });
    if (!assert(login.status === 200 && login.data && login.data.user, `老师登录成功（${errorMessage(login)}）`)) return;
    if (!assert(login.data.user.role === 'teacher', '这个账号确实是老师角色')) return;

    step('2. 批量建一个测试学生');
    studentUsername = `smoke${String(Date.now()).slice(-8)}`;
    const created = await teacher.request('/api/admin/users/bulk-create', {
      method: 'POST',
      body: {
        mode: 'list',
        list: `${studentUsername} 冒烟测试`,
        cohort: '冒烟测试班',
      },
    });
    if (!assert(created.status === 201 && created.data.created && created.data.created.length === 1,
      `建号成功（${errorMessage(created)}）`)) return;

    const account = created.data.created[0];
    pass(`学号 ${account.username}，初始密码 ${account.password}（随机密码，不会要求改密）`);

    step('3. 学生登录');
    const student = new Client('student');
    const slogin = await student.request('/api/auth/login', {
      method: 'POST',
      body: { username: account.username, password: account.password },
    });
    if (!assert(slogin.status === 200 && slogin.data && slogin.data.user, `学生登录成功（${errorMessage(slogin)}）`)) return;

    step('4. 关卡列表的解锁状态');
    const list = await student.request('/api/levels');
    const levels = (list.data && list.data.levels) || [];
    if (!assert(list.status === 200 && levels.length >= 2, `拿到 ${levels.length} 个关卡`)) return;
    assert(levels[0].unlocked === true, `第 1 关「${levels[0].title}」是解锁的`);
    assert(levels[1].unlocked === false, `第 2 关「${levels[1].title}」还没解锁`);

    // hidden 测试点绝不能出现在响应里
    const detail = await student.request(`/api/levels/${levels[0].slug}`);
    const samples = (detail.data && detail.data.samples) || [];
    assert(detail.status === 200 && samples.length > 0, `第 1 关拿到 ${samples.length} 个样例`);
    assert(samples.every((s) => s.visibility === undefined && typeof s.expectedStdout === 'string'),
      '样例里没有混入 visibility 为 hidden 的测试点');

    step('5. 交一段编译不过的代码，必须判 CE');
    const ce = await student.request('/api/submissions', {
      method: 'POST',
      body: { levelSlug: levels[0].slug, code: CE_CODE },
    });
    if (!assert(ce.status === 202, `提交已受理（${errorMessage(ce)}）`)) return;
    const ceResult = await waitForVerdict(student, ce.data.submissionId, '编译错误');
    assert(ceResult.verdict === 'CE', `判题结果 verdict=${ceResult.verdict}（期望 CE）`);
    assert(Boolean(ceResult.compileExplanation), '编译器报错附带了中文解释');

    step('6. 交正确答案，必须判 AC 并解锁第 2 关');
    if (levels[0].slug !== 'io-ab') {
      skip(`第 1 关是 ${levels[0].slug}，脚本只内置了 io-ab（A+B）的答案`);
    } else {
      const ac = await student.request('/api/submissions', {
        method: 'POST',
        body: { levelSlug: levels[0].slug, code: AC_CODE },
      });
      if (assert(ac.status === 202, `提交已受理（${errorMessage(ac)}）`)) {
        const acResult = await waitForVerdict(student, ac.data.submissionId, '正确解答');
        assert(acResult.verdict === 'AC', `判题结果 verdict=${acResult.verdict}（期望 AC，通过 ${acResult.passedTests}/${acResult.totalTests}）`);

        const after = await student.request('/api/levels');
        const afterLevels = (after.data && after.data.levels) || [];
        const first = afterLevels[0] || {};
        const second = afterLevels[1] || {};
        assert(first.progressStatus === 'passed', '第 1 关的进度变成 passed');
        assert(second.unlocked === true, '第 2 关已经解锁');
      }
    }

    step('7. 进度汇总');
    const progress = await student.request('/api/progress');
    assert(progress.status === 200 && typeof progress.data.passed === 'number',
      `进度接口可用（已过 ${progress.data && progress.data.passed} / ${progress.data && progress.data.total}）`);
    assert(Array.isArray(progress.data.sections) && progress.data.sections.length > 0,
      `按模块统计到 ${(progress.data.sections || []).length} 个模块`);

    step('8. 导出 CSV，必须带 UTF-8 BOM');
    const csv = await teacher.request('/api/admin/export.csv', { raw: true });
    if (assert(csv.status === 200, `导出成功（HTTP ${csv.status}）`)) {
      const bom = [...csv.buffer.slice(0, 3)].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
      assert(bom === 'EF BB BF', `前 3 个字节是 ${bom}（期望 EF BB BF，否则 Excel 打开中文乱码）`);
      assert(csv.buffer.toString('utf8').includes('学号'), '表头里有「学号」');
      assert(csv.buffer.toString('utf8').includes(studentUsername), '导出的表里能找到刚建的测试学生');
    }

    step('9. 教师报表');
    const overview = await teacher.request('/api/admin/overview');
    if (assert(overview.status === 200, `三张报表拿到（${errorMessage(overview)}）`)) {
      const data = overview.data || {};
      assert(Array.isArray(data.students) && data.students.length > 0, `学生报表 ${(data.students || []).length} 行`);
      assert(Array.isArray(data.levels) && data.levels.length === levels.length, `关卡报表 ${(data.levels || []).length} 行`);
      assert(Array.isArray(data.hints), '提示分布报表存在');
    }
  } catch (err) {
    fail(`未预期的异常：${err.message}`);
  } finally {
    // 清理：把测试学生归档，避免污染真实班级名单
    if (studentUsername) {
      try {
        const list = await teacher.request('/api/admin/overview');
        const target = ((list.data && list.data.students) || []).find((s) => s.username === studentUsername);
        if (target) {
          await teacher.request(`/api/admin/users/${target.id}/archive`, { method: 'POST', body: {} });
          console.log(`\n${dim(`已归档测试学生 ${studentUsername}`)}`);
        }
      } catch {
        console.log(`\n${dim('清理测试学生失败（不影响结论）')}`);
      }
    }
  }
}

main()
  .then(() => {
    console.log('');
    console.log('─'.repeat(56));
    const summary = `通过 ${passCount} 项，失败 ${failCount} 项，跳过 ${skipCount} 项`;
    console.log(failCount === 0 ? green(summary) : red(summary));
    if (failCount > 0) {
      console.log(red('有检查没通过。先看上面第一条 ✗，它就是根因。'));
      process.exit(1);
    }
    if (passCount === 0) {
      console.log(yellow('本轮没有验证任何东西（缺老师账号），退出码按通过处理。'));
    }
    process.exit(0);
  })
  .catch((err) => {
    console.error(red(`脚本自身出错：${err.stack || err.message}`));
    process.exit(1);
  });

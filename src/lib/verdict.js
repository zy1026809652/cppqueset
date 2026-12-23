'use strict';

/**
 * 【判题引擎部 · judge】判定树
 *
 * 契约：judgeOne({ testCase, result, compareMode }) -> {
 *   verdict, timeMs, stdout, stderr, message, statusId, statusText
 * }
 *
 * result 是 judge0.execute() 的返回：
 *   { statusId, statusText, compile:{ok,output}, run:{stdout,stderr,exitCode,timeSec,...}, message }
 *
 * ⚠️ 全项目最容易写错的一条（写错学生写什么都会「通过」）：
 *
 *   Judge0 的 status.id = 3 (Accepted) 只代表「程序正常退出」，不代表答案正确。
 *   因为我们绝不把 expected_output 传给第三方（隐藏测试点不能泄题），
 *   Judge0 永远没有比对对象，永远不会自己判 WA。
 *
 *   所以：
 *     statusId !== 3  → 按状态码映射（5 TLE / 6 CE / 7-12 RE / 13 IE / 14 RE）
 *     statusId === 3  → 我们自己把 run.stdout 与 testCase.expected_stdout 比对 → AC 或 WA
 *
 * 判定顺序（顺序错了会误判）：
 *   1. 编译失败（statusId 6）           → CE
 *   2. 输出超过 64KB                    → OLE（防内存爆）
 *   3. statusId 5 / run.timedOut        → TLE（内存逼近上限时改判 MLE）
 *   4. statusId 7-12 / 14               → RE
 *   5. statusId 13                      → IE
 *   6. statusId 3                       → 自己比对输出 → AC / WA
 *   7. 其它（1/2 等未终结状态）          → IE
 */

const { outputsEqual, DEFAULT_MODE } = require('./normalize');

const VERDICTS = ['AC', 'WA', 'TLE', 'MLE', 'RE', 'CE', 'OLE', 'IE'];

// 64KB。再大就不是「答案」而是「程序在刷屏」，继续比下去只会吃内存。
const MAX_STDOUT_BYTES = 64 * 1024;

const STATUS_VERDICT = {
  5: 'TLE',
  6: 'CE',
  7: 'RE',
  8: 'RE',
  9: 'RE',
  10: 'RE',
  11: 'RE',
  12: 'RE',
  13: 'IE',
  14: 'RE',
};

function stdoutBytes(text) {
  return Buffer.byteLength(String(text ?? ''), 'utf8');
}

// Judge0 没有独立的 MLE 状态码，内存超限常表现为「被杀掉」+ 峰值贴着上限
function looksLikeMle(result) {
  const run = result.run || {};
  if (run.memoryExceeded) return true;
  const text = `${run.stderr || ''}\n${result.message || ''}\n${result.statusText || ''}`;
  return /memory limit|out of memory|cannot allocate|bad_alloc|MemoryError/i.test(text);
}

function judgeOne({ testCase, result, compareMode } = {}) {
  const base = {
    verdict: 'IE',
    timeMs: null,
    stdout: '',
    stderr: '',
    message: null,
    statusId: null,
    statusText: null,
  };

  if (!result || typeof result !== 'object') {
    return { ...base, message: '判题服务没有返回结果' };
  }

  const run = result.run || {};
  const compile = result.compile || {};
  const statusId = result.statusId == null ? null : Number(result.statusId);
  const statusText = result.statusText || null;

  const stdout = String(run.stdout ?? '');
  const stderr = String(run.stderr ?? '');
  const timeMs = run.timeSec == null ? null : Math.round(Number(run.timeSec) * 1000);

  const common = { ...base, timeMs, stdout, stderr, statusId, statusText };

  // ① 编译失败
  if (statusId === 6 || compile.ok === false) {
    return { ...common, verdict: 'CE', message: '编译失败，看右边的中文解读' };
  }

  // ② 输出过大（不比对，直接 OLE）
  if (stdoutBytes(stdout) > MAX_STDOUT_BYTES) {
    return { ...common, verdict: 'OLE', message: '输出超过 64KB，可能程序在刷屏（死循环里输出）' };
  }

  // ③ 超时 / ④ 运行时错误 / ⑤ 判题内部错误
  const mapped = statusId == null ? null : STATUS_VERDICT[statusId];

  if (statusId === 5 || run.timedOut === true) {
    if (looksLikeMle(result)) {
      return { ...common, verdict: 'MLE', message: '内存超限，数组开太大了或递归太深' };
    }
    return { ...common, verdict: 'TLE', message: '运行超时，检查循环是否停不下来' };
  }

  if (mapped === 'RE') {
    if (looksLikeMle(result)) {
      return { ...common, verdict: 'MLE', message: '内存超限，数组开太大了或递归太深' };
    }
    return { ...common, verdict: 'RE', message: stderr.trim().slice(0, 300) || '程序运行时崩了' };
  }

  if (mapped === 'IE') {
    return { ...common, verdict: 'IE', message: '判题服务内部出错，稍后点「重新评测」' };
  }

  // ④ statusId = 4 只有在我们主动传 expected_output 时才会出现。我们永远不传，
  //    但万一哪天后端改了这一行，也必须按 WA 处理，不能掉进 AC。
  if (statusId === 4) {
    return { ...common, verdict: 'WA', message: '输出和预期不一致' };
  }

  // ⑥ 一切「非正常结束」都不能当 AC
  if (statusId !== 3) {
    return { ...common, verdict: 'IE', message: `判题服务返回了未知状态（${statusId ?? '无'}）` };
  }

  // ⑦ 程序正常退出 —— 现在才轮到我们自己做比对
  const expected =
    testCase && testCase.expected_stdout !== undefined
      ? testCase.expected_stdout
      : testCase && testCase.expectedStdout;

  if (expected === undefined || expected === null) {
    // 没有期望输出就无法判定。绝不能默认 AC —— 这正是「status=3 就通过」的翻车现场。
    return { ...common, verdict: 'IE', message: '测试点缺少期望输出，无法判定' };
  }

  const mode = compareMode || (testCase && testCase.compare_mode) || DEFAULT_MODE;

  if (outputsEqual(stdout, expected, mode)) {
    return { ...common, verdict: 'AC', message: null };
  }

  return { ...common, verdict: 'WA', message: '输出和预期不一致' };
}

function isAccepted(verdict) {
  return verdict === 'AC';
}

module.exports = { judgeOne, isAccepted, VERDICTS, MAX_STDOUT_BYTES };

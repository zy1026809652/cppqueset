'use strict';

/**
 * 【判题引擎部 · judge】本地假判题
 *
 * 用途：JUDGE_MODE=mock 时替代 judge0.execute。
 * 让前端和接口层可以完全离线开发，不依赖外网。
 *
 * 约定（只服务开发联调，不需要聪明）：
 *   - 没有 #include                       → CE
 *   - while(1) / for(;;) 且没有 break     → TLE
 *   - 其余一律返回 statusId = 3（正常结束），真实判定交给 lib/verdict.js 比对输出
 *
 * 最后这条很重要：mock 绝不能自己返回「AC」。
 * 它必须和 Judge0 一样只报告「进程结束了」，让 verdict.judgeOne 去比对 stdout。
 * 这样 mock 模式下跑通的流程，换到 judge0 才不会是假绿灯。
 */

let counter = 0;

function shape(statusId, { stdout = '', stderr = '', compileOutput = '', timedOut = false, message = null } = {}) {
  counter += 1;
  return {
    backend: 'mock',
    token: `mock-${counter}`,
    statusId,
    statusText: statusId === 3 ? 'Accepted' : statusId === 5 ? 'Time Limit Exceeded' : 'Compilation Error',
    compile: { ok: statusId !== 6, output: compileOutput },
    run: {
      stdout,
      stderr,
      exitCode: statusId === 3 ? 0 : null,
      timeSec: statusId === 3 ? 0.001 : null,
      memoryKb: statusId === 3 ? 320 : null,
      timedOut,
      memoryExceeded: false,
    },
    message,
  };
}

function stripComments(code) {
  // 注释里的 while(1) 和 #include 不能算数
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

function decodeEscapes(text) {
  return text
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

function stringLiterals(code) {
  const out = [];
  const re = /"((?:\\.|[^"\\])*)"/g;
  let m = re.exec(code);
  while (m) {
    out.push(decodeEscapes(m[1]));
    m = re.exec(code);
  }
  return out;
}

function readVariables(code) {
  // cin >> a >> b;  →  ['a', 'b']
  const vars = [];
  const re = /cin\s*>>\s*([^;]+);/g;
  let m = re.exec(code);
  while (m) {
    const parts = m[1].split('>>');
    for (const part of parts) {
      const name = part.trim();
      if (/^[A-Za-z_]\w*$/.test(name)) vars.push(name);
    }
    m = re.exec(code);
  }
  return vars;
}

// 只认 a + b 这种最简单的二元运算：足够演示「读入两个数求和」的联调
function tryCompute(code, stdin) {
  const vars = readVariables(code);
  if (vars.length < 2) return null;

  const numbers = String(stdin ?? '').trim().split(/\s+/).map(Number);
  const env = {};
  for (let i = 0; i < vars.length; i += 1) {
    if (!Number.isFinite(numbers[i])) return null;
    env[vars[i]] = numbers[i];
  }

  const re = /cout\s*<<\s*([^;]+);/g;
  let m = re.exec(code);
  while (m) {
    for (const piece of m[1].split('<<')) {
      const expr = piece.trim();
      const binary = /^([A-Za-z_]\w*)\s*([+\-*/%])\s*([A-Za-z_]\w*)$/.exec(expr);
      if (!binary) continue;
      const [, left, op, right] = binary;
      if (!(left in env) || !(right in env)) continue;
      const a = env[left];
      const b = env[right];
      if (op === '/' && b === 0) return 'division by zero';
      let value;
      if (op === '+') value = a + b;
      else if (op === '-') value = a - b;
      else if (op === '*') value = a * b;
      else if (op === '/') value = Math.trunc(a / b);
      else value = a % b;
      return String(value);
    }
    m = re.exec(code);
  }
  return null;
}

async function execute({ code, stdin } = {}) {
  const source = String(code ?? '');
  const clean = stripComments(source);

  if (!/^\s*#\s*include\b/m.test(clean)) {
    // 造一段和 gcc 长得像的报错，顺带让 lib/gcc-zh.js 的解读也能在 mock 下测
    return shape(6, {
      compileOutput: "main.cpp:1:1: error: 'cout' was not declared in this scope",
      message: 'mock: 缺少 #include',
    });
  }

  const infinite = /while\s*\(\s*(?:1|true)\s*\)|for\s*\(\s*;\s*;\s*\)/.test(clean);
  if (infinite && !/\bbreak\b/.test(clean)) {
    return shape(5, { timedOut: true, message: 'mock: 死循环' });
  }

  const computed = tryCompute(clean, stdin);
  const literals = stringLiterals(clean).join('\n');
  const stdout = computed !== null && computed !== 'division by zero' ? computed : literals;

  return shape(3, { stdout });
}

module.exports = { execute };

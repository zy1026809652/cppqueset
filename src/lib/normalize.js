'use strict';

/**
 * 【判题引擎部 · judge】输出归一化
 *
 * 契约：
 *   normalize(text, mode='trimmed') -> string
 *   outputsEqual(actual, expected, mode='trimmed') -> boolean
 *
 * 规则（这是学生挫败感的分水岭，改之前想清楚）：
 *   - CRLF → LF
 *   - 去掉每行行尾的空格与制表符
 *   - 去掉文件末尾多余的空行
 *   - **不去行首空格** —— 图形题、对齐题依赖它，宽容了会放过错误答案
 *
 * mode:
 *   'trimmed' 默认，上面这套规则
 *   'exact'   原样比较（只统一换行符）
 *   'float'   逐 token 比较，数值容差 1e-6
 *
 * 为什么 float 不能用字符串比较：
 *   C++ 的 cout 默认只输出 6 位有效数字，3.14159265 会变成 3.14159。
 *   字符串一比就错，学生写的算法完全正确却被判 WA —— 这是最伤人的误判。
 */

const DEFAULT_MODE = 'trimmed';
const FLOAT_EPS = 1e-6;

function toLf(text) {
  // \r\n 与孤立的 \r 都统一成 \n
  return String(text ?? '').replace(/\r\n?/g, '\n');
}

function trimTrailing(text) {
  const lines = toLf(text).split('\n');
  // 只裁行尾空白：行首空格可能是图形题/对齐题的一部分，绝不能动
  for (let i = 0; i < lines.length; i += 1) {
    lines[i] = lines[i].replace(/[ \t]+$/, '');
  }
  // 文件末尾多余的空行全部去掉（不保留结尾换行）
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines.join('\n');
}

function normalize(text, mode = DEFAULT_MODE) {
  if (mode === 'exact') return toLf(text);
  // float 的最终比较靠 outputsEqual 逐 token 做，这里先给出「可读的规范化文本」
  return trimTrailing(text);
}

function tokenize(text) {
  const normalized = trimTrailing(text).trim();
  return normalized === '' ? [] : normalized.split(/\s+/);
}

function isNumericToken(token) {
  // 允许 1e-9 / -0.5 / .5 / 3. 这类写法
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(token);
}

function numbersEqual(a, b) {
  const diff = Math.abs(a - b);
  if (diff <= FLOAT_EPS) return true;
  // 大数（比如 1e9）的绝对误差没有意义，补一条相对容差
  return diff <= FLOAT_EPS * Math.max(1, Math.abs(b));
}

function outputsEqual(actual, expected, mode = DEFAULT_MODE) {
  if (mode === 'exact') {
    return toLf(actual) === toLf(expected);
  }

  if (mode === 'float') {
    const a = tokenize(actual);
    const b = tokenize(expected);
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] === b[i]) continue;
      if (!isNumericToken(a[i]) || !isNumericToken(b[i])) return false;
      if (!numbersEqual(Number(a[i]), Number(b[i]))) return false;
    }
    return true;
  }

  // trimmed（默认）
  return trimTrailing(actual) === trimTrailing(expected);
}

module.exports = {
  normalize,
  outputsEqual,
  tokenize,
  DEFAULT_MODE,
  FLOAT_EPS,
};

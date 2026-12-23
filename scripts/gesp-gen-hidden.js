/**
 * 在服务器上运行：为「已通过编译 + 全部样例实跑」的 GESP 参考程序批量生成隐藏评测数据。
 *
 * 思路：官方只公布样例，不公布评测点。这里用官方参考程序作为答案生成器，
 * 在「保持输入结构不变」的前提下对数值做合法变体，跑出期望输出，作为 hidden 测试点。
 *
 * 保守约束（避免造出非法输入）：
 *   1. 行数、每行 token 数完全不变；
 *   2. 非纯整数 token 一律原样保留（字符串、浮点、字符矩阵）；
 *   3. 疑似结构参数（n / m / T，单值行、等于某行 token 数或行数-1、很小的计数）保持不变；
 *   4. 只替换其余纯整数，且限制量级、保留符号；
 *   5. 只做「同位置换值」，绝不交换数值位置（shuffle 会把「年 月」变成「月 年」，
 *      程序照样有输出，但输入语义已经非法，输出校验根本拦不住）；
 *   6. 不生成 0（避免除零）、不生成超大值（避免溢出 / 超出题目约束）；
 *   7. 参考程序崩溃 / 超时 / 输出为空 / 输出异常（nan、inf、超长）一律丢弃该点。
 *
 * 输入：/tmp/gc/verified.json  输出：/tmp/gc/hidden.json
 */
const fs = require('fs');
const cp = require('child_process');
const path = require('path');

const V = require('/tmp/gc/verified.json').filter((r) => r.ok && r.code && /#include/.test(r.code));
const RUN = '/tmp/gc/gen';
fs.mkdirSync(RUN, { recursive: true });
const SRC = path.join(RUN, 't.cpp');
const BIN = path.join(RUN, 't.out');

function norm(s) {
  return String(s || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n+$/g, '');
}

function splitInput(stdin) {
  const lines = String(stdin || '').replace(/\r\n/g, '\n').split('\n');
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.map((l) => l.trim().split(/[ \t]+/).filter(Boolean));
}

const isInt = (t) => /^-?\d+$/.test(t);
function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

/** 标记「不可动」的 token：非整数，或疑似长度/计数参数 */
function structuralFlags(grid) {
  const flags = grid.map((row) => row.map(() => false));
  const rowLens = grid.map((r) => r.length);
  const nLines = grid.length;
  for (let i = 0; i < nLines; i++) {
    for (let j = 0; j < grid[i].length; j++) {
      const t = grid[i][j];
      if (!isInt(t)) { flags[i][j] = true; continue; }
      const v = Number(t);
      if (rowLens[i] === 1 && i < nLines - 1) { flags[i][j] = true; continue; } // n / T
      if (v > 1 && (rowLens.includes(v) || v === nLines - 1)) { flags[i][j] = true; continue; }
      if (v >= 1 && v <= 3 && nLines > 1) { flags[i][j] = true; continue; }
    }
  }
  return flags;
}

function collectMutable(grid, flags) {
  const cells = [];
  for (let i = 0; i < grid.length; i++)
    for (let j = 0; j < grid[i].length; j++)
      if (!flags[i][j]) cells.push({ i, j, v: Number(grid[i][j]) });
  return cells;
}

function variant(grid, flags, mode) {
  const work = grid.map((r) => r.slice());
  const cells = collectMutable(grid, flags);
  if (!cells.length) return null;

  /* 只做「同位置、原值邻域」扰动：绝不交换位置、绝不生成 0 或超大值。
     原样例一定在题目约束内，数据值做小幅邻域变化后大概率仍在约束内；
     结构参数（n / 数组长度）由 structuralFlags 保持不动，因此不会越界。 */
  for (const c of cells) {
    const sign = c.v < 0 ? -1 : 1;
    const av = Math.abs(c.v);
    let nv = c.v;
    switch (mode) {
      case 'plus':   nv = av + rand(1, 5); break;
      case 'minus':  nv = Math.max(1, av - rand(1, 5)); break;
      case 'scale':  nv = Math.max(1, Math.round(av * rand(6, 15) / 10)); break;
      case 'mix':    nv = rand(0, 1) ? av + rand(1, 4) : Math.max(1, av - rand(1, 4)); break;
      case 'near':   nv = Math.max(1, av + rand(-3, 3)); break;
      default:       nv = c.v;
    }
    work[c.i][c.j] = String(nv * sign);
  }
  return work.map((r) => r.join(' ')).join('\n') + '\n';
}

function compile(code) {
  fs.writeFileSync(SRC, code);
  const r = cp.spawnSync('g++', ['-std=c++14', '-O2', '-o', BIN, SRC], { timeout: 40000 });
  return r.status === 0;
}

function runOne(stdin) {
  const r = cp.spawnSync(BIN, [], { input: stdin, timeout: 4000, maxBuffer: 8 * 1024 * 1024 });
  if (r.error || r.status !== 0) return null;
  const out = norm((r.stdout || '').toString());
  if (!out || out.length > 200000) return null;
  if (/\b(nan|inf|segmentation|core dumped)\b/i.test(out)) return null;
  return out + '\n';
}

const MODES = ['near', 'plus', 'minus', 'scale', 'mix'];
const out = [];
let totalTests = 0;
let withTests = 0;

for (const p of V) {
  if (!compile(p.code)) continue;
  const seen = new Set(p.samples.map((s) => norm(s.stdin)));
  const tests = [];
  /* 参考程序在官方样例上的输出，作为「正常输出」的长度基准：
     扰动后若输出暴涨（例如数组越界/死循环前刷屏），说明这个输入很可能非法，丢弃。 */
  const refLens = p.samples.map((s) => norm(s.stdout).length).filter((n) => n > 0);
  const maxRefLen = refLens.length ? Math.max(...refLens) : 200;

  for (const s of p.samples) {
    const grid = splitInput(s.stdin);
    if (!grid.length) continue;
    const flags = structuralFlags(grid);
    if (!collectMutable(grid, flags).length) continue;

    for (const mode of MODES) {
      if (tests.length >= 8) break;
      const stdin = variant(grid, flags, mode);
      if (!stdin) continue;
      const key = norm(stdin);
      if (seen.has(key)) continue;
      const expected = runOne(stdin);
      if (!expected) continue;
      if (expected.trim().length > Math.max(200, maxRefLen * 4)) continue;
      seen.add(key);
      tests.push({ stdin, expectedStdout: expected, mode });
    }
    if (tests.length >= 8) break;
  }

  if (tests.length) withTests += 1;
  totalTests += tests.length;
  out.push({
    session: p.session,
    grade: p.grade,
    part: p.part,
    title: p.title,
    verifiedSamples: p.samples.length,
    tests,
  });
}

fs.writeFileSync('/tmp/gc/hidden.json', JSON.stringify(out, null, 1));
console.log('problems', out.length, 'withHiddenTests', withTests, 'totalHiddenTests', totalTests);
const dist = {};
for (const x of out) dist[x.tests.length] = (dist[x.tests.length] || 0) + 1;
console.log('hidden test count distribution', JSON.stringify(dist));

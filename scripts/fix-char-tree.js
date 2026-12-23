#!/usr/bin/env node
/**
 * fix-char-tree.js —— 修两处「题面说的和判题数据不是一回事」的旧账
 *
 * 1) 52-char-ascii：7、8 两组原来按「UTF-8 码点」算其他字符（中文算 1 个），
 *    题面讲的却是 char 数组 / ASCII，学生按字节统计必然 WA。
 *    这两组换成纯 ASCII 的边界样例，中文一律不出现，口径回到题面。
 *
 * 2) tree-orders-b：题面写「0 表示没有孩子」，但 5–10 组数据混进了 -1，
 *    还把 -1 当占位符打印，输出长度从 n 变成 2n+1。
 *    整组重写成统一用 0、只输出真实节点的形式。
 *
 * 改完必须跑：
 *   node scripts/verify-refs-local.js --only=char-ascii
 *   node scripts/verify-refs-local.js --only=tree-orders
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

// ---------- 1) char-ascii ----------
const charFile = path.join(ROOT, 'content', 'levels', '52-char-ascii.json');
const charJson = JSON.parse(fs.readFileSync(charFile, 'utf8'));

function countAscii(s) {
  let letters = 0, digits = 0, spaces = 0, other = 0;
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) letters += 1;
    else if (c >= 48 && c <= 57) digits += 1;
    else if (c === 32) spaces += 1;
    else other += 1;
  }
  return { letters, digits, spaces, other };
}

const asciiCases = [
  '!#$%&()*+,-./:;<=>?@[]^_`{|}~', // 全标点：其他 32，其余全 0
  'aA zZ 09  ',                     // 大小写 + 数字 + 尾部两个空格
];

[6, 7].forEach((idx, i) => {
  const line = asciiCases[i];
  const c = countAscii(line);
  charJson.testCases[idx].stdin = `${line}\n`;
  charJson.testCases[idx].expectedStdout = `${c.letters}\n${c.digits}\n${c.spaces}\n${c.other}\n`;
});

fs.writeFileSync(charFile, `${JSON.stringify(charJson, null, 2)}\n`, 'utf8');
console.log('char-ascii 第 7、8 组已换成纯 ASCII');
charJson.testCases.slice(6).forEach((t) => {
  console.log(`  #${t.seq} ${JSON.stringify(t.stdin)} -> ${JSON.stringify(t.expectedStdout)}`);
});

// ---------- 2) tree-orders-b ----------
const treeFile = path.join(ROOT, 'content', 'levels', 'parts', 'tree-orders-b.json');
const treeJson = JSON.parse(fs.readFileSync(treeFile, 'utf8'));

/** 按题面规则模拟：0 表示没有孩子，根是 1 号，层序只输出真实节点 */
function levelOrder(n, pairs) {
  const lc = new Array(n + 1).fill(0);
  const rc = new Array(n + 1).fill(0);
  pairs.forEach(([l, r], i) => { lc[i + 1] = l; rc[i + 1] = r; });
  const out = [];
  const q = [1];
  for (let h = 0; h < q.length; h += 1) {
    const u = q[h];
    if (u < 1 || u > n) continue;
    out.push(u);
    if (lc[u]) q.push(lc[u]);
    if (rc[u]) q.push(rc[u]);
  }
  return out.join(' ');
}

const treeCases = [
  { n: 4, pairs: [[2, 0], [3, 0], [4, 0], [0, 0]] },          // 只往左的链
  { n: 5, pairs: [[0, 2], [0, 3], [0, 4], [0, 5], [0, 0]] },  // 只往右的链
  { n: 5, pairs: [[3, 2], [5, 4], [0, 0], [0, 0], [0, 0]] },  // 孩子编号乱序
  { n: 7, pairs: [[2, 3], [4, 5], [6, 7], [0, 0], [0, 0], [0, 0], [0, 0]] }, // 满二叉树
  { n: 3, pairs: [[0, 2], [0, 3], [0, 0]] },                  // 三个点的右斜树
  { n: 8, pairs: [[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [0, 0]] }, // 八层左链
];

treeCases.forEach((c, i) => {
  const tc = treeJson.testCases[4 + i];
  tc.stdin = `${c.n}\n${c.pairs.map(([l, r]) => `${l} ${r}`).join('\n')}\n`;
  tc.expectedStdout = `${levelOrder(c.n, c.pairs)}\n`;
});

fs.writeFileSync(treeFile, `${JSON.stringify(treeJson, null, 2)}\n`, 'utf8');
console.log('\ntree-orders-b 第 5–10 组已统一为 0 表示空');
treeJson.testCases.slice(4).forEach((t) => {
  console.log(`  #${t.seq} -> ${JSON.stringify(t.expectedStdout)}`);
});

#!/usr/bin/env node
/**
 * bump-font.js —— 全站字号 +3px
 *
 * 改三类地方：
 *   1) CSS 里字面写死的 font-size（含 var(--fs-N, 12px) 的兜底值）
 *   2) `font:` 简写里的字号（font: 700 14px/1.1 ...）
 *   3) CSS 变量 --fs-1..8
 *
 * 不动：font-size: 0（那是用来藏字的）、em/rem/% 相对字号（父级变大它自然变大）。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const CSS_DIR = path.join(ROOT, 'public', 'css');
const DELTA = 3;

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

let total = 0;
const report = [];

function bump(text, label) {
  let n = 0;

  // --fs-N: 11px;
  text = text.replace(/(--fs-\d+:\s*)([\d.]+)px/g, (m, head, num) => {
    n += 1;
    return `${head}${fmt(Number(num) + DELTA)}px`;
  });

  // font-size: 12px / var(--fs-2, 12px)
  text = text.replace(/(font-size:\s*)([\d.]+)px/g, (m, head, num) => {
    if (Number(num) === 0) return m;
    n += 1;
    return `${head}${fmt(Number(num) + DELTA)}px`;
  });

  // font: 700 14px/1.1 ... （只动 px 的那个字号）
  text = text.replace(/(font:\s*[^;{}]*?)([\d.]+)px(\s*\/)/g, (m, head, num, tail) => {
    if (Number(num) === 0) return m;
    n += 1;
    return `${head}${fmt(Number(num) + DELTA)}px${tail}`;
  });

  // 内联 style="font-size:12px"
  text = text.replace(/(style="[^"]*font-size:\s*)([\d.]+)px/g, (m, head, num) => {
    if (Number(num) === 0) return m;
    n += 1;
    return `${head}${fmt(Number(num) + DELTA)}px`;
  });

  if (n) report.push(`${label}: ${n} 处`);
  total += n;
  return text;
}

for (const f of fs.readdirSync(CSS_DIR).filter((x) => x.endsWith('.css'))) {
  const p = path.join(CSS_DIR, f);
  const before = fs.readFileSync(p, 'utf8');
  const after = bump(before, f);
  if (after !== before) fs.writeFileSync(p, after, 'utf8');
}

for (const f of ['index.html', 'admin.html']) {
  const p = path.join(ROOT, 'public', f);
  if (!fs.existsSync(p)) continue;
  const before = fs.readFileSync(p, 'utf8');
  const after = bump(before, f);
  if (after !== before) fs.writeFileSync(p, after, 'utf8');
}

console.log(report.join('\n'));
console.log(`共调整 ${total} 处字号，每处 +${DELTA}px`);

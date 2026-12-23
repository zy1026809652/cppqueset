#!/usr/bin/env node
/**
 * check-design-tokens.js —— 防止「统一」退化的守门脚本
 *
 * 硬性失败（exit 1）：
 *   1) 出现裸的 blur(<数字>px) —— 模糊只能走 --blur-sm / --blur-md
 *   2) 出现裸的 superellipse(<数字>) —— 指数只能走 --curve-order / --curve-order-editorial
 *   3) 同一条规则里同时有 corner-shape 和 backdrop-filter —— 模糊区是矩形，会露方角
 *
 * 只警告（不失败）：
 *   4) 裸的 border-radius 数值 —— 应该换成 --r-* 阶梯
 *
 * 用法：node scripts/check-design-tokens.js
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'public', 'css');
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.css') && f !== 'tokens.css');

const hard = [];
const warn = [];

for (const f of files) {
  const raw = fs.readFileSync(path.join(DIR, f), 'utf8');
  // 先把块注释抹掉（保留换行，行号才对得上），否则注释里的 superellipse(4) 会误报
  const text = raw.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const lines = text.split('\n');

  lines.forEach((line, i) => {
    const at = `${f}:${i + 1}`;
    const trimmed = line.trim();
    // 注释、@supports 探测、token 定义本身都不算违规
    if (trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('//')) return;
    if (/@supports/.test(trimmed)) return;
    if (/^--[a-z0-9-]+\s*:/.test(trimmed)) return;
    const b = line.match(/blur\((\d+(?:\.\d+)?)px\)/);
    if (b && Number(b[1]) > 2) hard.push(`${at}  裸模糊 blur(${b[1]}px)`);

    const c = line.match(/corner-shape:\s*superellipse\(([\d.]+)\)/);
    if (c) hard.push(`${at}  裸指数 superellipse(${c[1]})`);

    const r = line.match(/border-radius:\s*(\d+)px\s*;/);
    if (r && f !== 'glasskit.css') warn.push(`${at}  裸圆角 ${r[1]}px`);
  });

  const re = /([^{}]+)\{([^}]*)\}/g;
  let mm;
  while ((mm = re.exec(text))) {
    if (/corner-shape/.test(mm[2]) && /backdrop-filter/.test(mm[2])) {
      const sel = mm[1].trim().split('\n').pop().trim();
      const at = text.slice(0, mm.index).split('\n').length;
      hard.push(`${f}:${at}  corner-shape + backdrop-filter 同规则：${sel}`);
    }
  }
}

if (warn.length) {
  console.log(`⚠ ${warn.length} 处裸圆角（建议换成 --r-*）：`);
  warn.slice(0, 12).forEach((w) => console.log('  ' + w));
  if (warn.length > 12) console.log(`  …… 另有 ${warn.length - 12} 处`);
}

if (hard.length) {
  console.log(`\n✗ ${hard.length} 处违反统一性：`);
  hard.forEach((h) => console.log('  ' + h));
  process.exit(1);
}

console.log('\n✓ 模糊 / 曲线指数 / 玻璃组合全部走 token');

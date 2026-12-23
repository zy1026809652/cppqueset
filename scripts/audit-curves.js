#!/usr/bin/env node
/**
 * audit-curves.js —— 曲线 / 玻璃 / 动效的「统一性体检」
 *
 * 扫 public/css/*.css，输出：
 *   1) 圆角取值分布（哪些是散装的、哪些该收敛成 token）
 *   2) 背景模糊取值（是否都走 glasskit 的 --gk-blur）
 *   3) corner-shape 与 backdrop-filter 写在同一条规则里（会裂出方角，必须禁止）
 *   4) 动效曲线是否都走 token
 *
 * 用法：node scripts/audit-curves.js [--md]
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'public', 'css');
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.css'));

const radii = new Map();
const blurs = new Map();
const shapes = [];
const easings = new Map();
const risky = [];

for (const f of files) {
  const text = fs.readFileSync(path.join(DIR, f), 'utf8');
  const lines = text.split('\n');

  lines.forEach((line, i) => {
    const m = line.match(/border-radius:\s*([^;]+);/);
    if (m) {
      const v = m[1].trim();
      if (!radii.has(v)) radii.set(v, []);
      radii.get(v).push(`${f}:${i + 1}`);
    }
    const b = line.match(/backdrop-filter:\s*[^;]*blur\(([^)]+)\)/);
    if (b) {
      const v = b[1].trim();
      if (!blurs.has(v)) blurs.set(v, []);
      blurs.get(v).push(`${f}:${i + 1}`);
    }
    const c = line.match(/corner-shape:\s*([^;]+);/);
    if (c) shapes.push({ f, line: i + 1, v: c[1].trim() });
    if (/animation|transition/.test(line)) {
      const e = line.match(/(cubic-bezier\([^)]+\)|steps\([^)]+\)|ease-in-out|ease-out|ease-in|linear|ease)/);
      if (e) {
        const v = e[0];
        if (!easings.has(v)) easings.set(v, []);
        easings.get(v).push(`${f}:${i + 1}`);
      }
    }
  });

  // 同一条规则里既有 corner-shape 又有 backdrop-filter —— 模糊区是矩形，会露方角
  const re = /([^{}]+)\{([^}]*)\}/g;
  let mm;
  while ((mm = re.exec(text))) {
    const body = mm[2];
    if (/corner-shape/.test(body) && /backdrop-filter/.test(body)) {
      const sel = mm[1].trim().split('\n').pop().trim();
      const at = text.slice(0, mm.index).split('\n').length;
      risky.push(`${f}:${at}  ${sel}`);
    }
  }
}

const top = (m, n) => [...m.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, n);
const fmt = (m, n) => top(m, n).map(([v, w]) => `  ${String(w.length).padStart(3)}x  ${v}`).join('\n');

const out = [];
out.push('# 曲线 / 玻璃 / 动效 统一性体检');
out.push(`生成：${new Date().toISOString()}`);
out.push('');
out.push(`## 圆角取值（共 ${radii.size} 种）`);
out.push(fmt(radii, 18));
out.push('');
out.push(`## 背景模糊取值（共 ${blurs.size} 种）`);
out.push(fmt(blurs, 12));
out.push('');
out.push(`## corner-shape 用法（${shapes.length} 处）`);
shapes.forEach((s) => out.push(`  ${s.f}:${s.line}  ${s.v}`));
out.push('');
out.push(`## 危险：corner-shape + backdrop-filter 同规则（${risky.length} 处）`);
risky.forEach((r) => out.push('  ' + r));
out.push('');
out.push(`## 动效曲线（共 ${easings.size} 种）`);
out.push(fmt(easings, 12));

const md = out.join('\n');
if (process.argv.includes('--md')) {
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'design-audit.md'), md + '\n', 'utf8');
  console.log('已写入 docs/design-audit.md');
} else {
  console.log(md);
}

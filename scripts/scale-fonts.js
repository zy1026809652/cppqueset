#!/usr/bin/env node
/**
 * scale-fonts.js —— 把所有裸字号改成 calc(Npx * var(--font-scale))
 *
 * 幂等：已经是 calc(...) 的不会重复包一层。
 * 覆盖三种写法：font-size: Npx、font: 600 Npx/1.5 xxx、--fs-N: Npx。
 * 用法：node scripts/scale-fonts.js [--dry]
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'public', 'css');
const dry = process.argv.includes('--dry');
let n = 0;

for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.css') && x !== 'tokens.css')) {
  const full = path.join(DIR, f);
  const before = fs.readFileSync(full, 'utf8');
  let text = before;

  // 1) font-size: Npx
  text = text.replace(/font-size:\s*(\d+(?:\.\d+)?)px/g, (m, v) => {
    n += 1;
    return 'font-size: calc(' + v + 'px * var(--font-scale))';
  });

  // 2) font 简写里的字号：font: 600 12px/1.5 var(--font-mono)
  text = text.replace(/font:\s*([^;\n]*?)(\d+(?:\.\d+)?)px(\s*\/\s*[\d.]+)?/g, (m, head, v, lh) => {
    if (/calc\(/.test(m)) return m;
    n += 1;
    return 'font: ' + head + 'calc(' + v + 'px * var(--font-scale))' + (lh || '');
  });

  // 3) 字号 token 定义：--fs-3: 16px
  text = text.replace(/(--fs-\d+:\s*)(\d+(?:\.\d+)?)px/g, (m, head, v) => {
    n += 1;
    return head + 'calc(' + v + 'px * var(--font-scale))';
  });

  if (text !== before && !dry) fs.writeFileSync(full, text, 'utf8');
  if (text !== before) console.log('  改写 ' + f);
}

console.log('共改写 ' + n + ' 处字号' + (dry ? '（dry run）' : ''));

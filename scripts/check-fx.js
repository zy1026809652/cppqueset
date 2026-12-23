#!/usr/bin/env node
/**
 * check-fx.js —— 特效目录自检
 * 用法：node scripts/check-fx.js [wave2]
 * 检查：index.js 的 FILES 列表 ↔ 磁盘文件 是否一致、每个文件是否注册了 FX、
 *       id 是否重复、语法是否通过（调用 node --check）。
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const wave = process.argv[2] || '';
const root = path.join(__dirname, '..', 'public', 'js', 'fx');
const dirs = ['cursor', 'trail', 'tutor'].map((c) => path.join(root, c, wave));

let problems = 0;
const seen = new Set();

for (const dir of dirs) {
  if (!fs.existsSync(dir)) { console.log('缺少目录', dir); continue; }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'index.js');
  const index = fs.readFileSync(path.join(dir, 'index.js'), 'utf8');
  const listed = [...index.matchAll(/'([\w-]+\.js)'/g)].map((m) => m[1]);

  for (const f of files) {
    if (!listed.includes(f)) { console.log('未挂到 index:', path.basename(dir), f); problems += 1; }
  }
  for (const f of listed) {
    if (!files.includes(f)) { console.log('index 指向不存在:', path.basename(dir), f); problems += 1; }
  }

  for (const f of files) {
    const full = path.join(dir, f);
    const src = fs.readFileSync(full, 'utf8');
    const ids = [...src.matchAll(/register\(\s*'(cursor|trail|tutor)'\s*,\s*'([\w-]+)'/g)].map((m) => m[2]);
    const shared = f.startsWith('_') || f === 'core.js';
    if (!ids.length && !shared) { console.log('没有注册:', path.basename(dir), f); problems += 1; }
    for (const id of ids) {
      if (seen.has(id)) { console.log('id 重复:', id, f); problems += 1; }
      seen.add(id);
    }
    try { execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' }); }
    catch (e) { console.log('语法错误:', f, String(e.stderr || e.message).split('\n')[0]); problems += 1; }
  }
  console.log(path.basename(path.dirname(dir)) + '/' + (wave || ''), files.length, 'files', listed.length, 'listed');
}
console.log(problems ? `❌ ${problems} 个问题` : '✅ 全部通过');
process.exit(problems ? 1 : 0);

#!/usr/bin/env node
/**
 * apply-refs.js —— 把 refs/<slug>.cpp 回填进关卡 JSON 的 referenceCode 字段
 *
 * refs 目录只放「老师参考答案」，不参与判题数据生成。
 * 回填后 bootstrap 会把 referenceCode 写进 levels.reference_code，
 * 接口按角色下发：只有老师拿得到，学生永远收到 null。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content', 'levels');
const PARTS_DIR = path.join(LEVEL_DIR, 'parts');
const REFS_DIR = path.join(LEVEL_DIR, 'refs');

const missing = [];
const bad = [];
let ok = 0;

const refFiles = fs.existsSync(REFS_DIR)
  ? new Set(fs.readdirSync(REFS_DIR).filter((f) => f.endsWith('.cpp')))
  : new Set();

function apply(file) {
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const name = `${json.slug}.cpp`;
  if (!refFiles.has(name)) {
    missing.push(json.slug);
    return;
  }
  const code = fs.readFileSync(path.join(REFS_DIR, name), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  if (!code.includes('int main')) bad.push(`${json.slug}: 没有 int main`);
  if (!/#include\s*</.test(code)) bad.push(`${json.slug}: 没有 #include`);
  if (code.includes('```')) bad.push(`${json.slug}: 混进了 markdown 围栏`);

  json.referenceCode = `${code}\n`;
  fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
  ok += 1;
}

for (const f of fs.readdirSync(LEVEL_DIR).filter((x) => x.endsWith('.json'))) {
  apply(path.join(LEVEL_DIR, f));
}
for (const f of fs.readdirSync(PARTS_DIR).filter((x) => x.endsWith('.json'))) {
  apply(path.join(PARTS_DIR, f));
}

console.log(`已回填 ${ok} 道题`);
if (missing.length) console.log(`缺参考解 ${missing.length} 道：\n  ${missing.join('\n  ')}`);
if (bad.length) {
  console.error(`格式有问题 ${bad.length} 条：\n  ${bad.join('\n  ')}`);
  process.exit(1);
}

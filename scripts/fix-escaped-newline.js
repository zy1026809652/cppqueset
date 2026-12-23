#!/usr/bin/env node
/**
 * fix-escaped-newline.js —— 修 C++ 字符常量里的换行被写坏的问题
 *
 * 历史数据里有两种坏法：
 *   1) 源码里写的是真换行：  cout << (i == n ? '<LF>' : ' ');
 *   2) 被过度转义成两个反斜杠：cout << (i == n ? '\\n' : ' ');
 * 两种都会让程序编不过或输出乱码。统一修成 '\'' + 反斜杠 + n + '\''。
 *
 * 用法：node scripts/fix-escaped-newline.js [--check]
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'content', 'knowledge', 'modules');
const checkOnly = process.argv.includes('--check');

const BAD_REAL = "'" + '\n' + "'";          // 真换行
const BAD_DOUBLE = "'" + '\\' + '\\' + "n'"; // 两个反斜杠
const GOOD = "'" + '\\' + "n'";             // 一个反斜杠 + n

let total = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
  const full = path.join(DIR, f);
  const doc = JSON.parse(fs.readFileSync(full, 'utf8'));
  let n = 0;

  const fix = (o) => {
    if (typeof o === 'string') {
      let s = o;
      if (s.includes(BAD_REAL)) { n += s.split(BAD_REAL).length - 1; s = s.split(BAD_REAL).join(GOOD); }
      if (s.includes(BAD_DOUBLE)) { n += s.split(BAD_DOUBLE).length - 1; s = s.split(BAD_DOUBLE).join(GOOD); }
      return s;
    }
    if (Array.isArray(o)) return o.map(fix);
    if (o && typeof o === 'object') {
      for (const k of Object.keys(o)) o[k] = fix(o[k]);
      return o;
    }
    return o;
  };

  const before = JSON.stringify(doc);
  fix(doc);
  const after = JSON.stringify(doc);
  if (before !== after) {
    total += n;
    if (!checkOnly) fs.writeFileSync(full, JSON.stringify(doc, null, 2) + '\n', 'utf8');
    console.log(`${checkOnly ? '发现' : '已修'} ${f}：${n} 处`);
  }
}

console.log(total ? `共 ${total} 处${checkOnly ? '待修' : '已修'}` : '没有坏掉的字符常量');
process.exit(checkOnly && total ? 1 : 0);

#!/usr/bin/env node
/**
 * gen-fx-catalog.js —— 扫描 public/js/fx 下的特效注册，生成服务端目录
 *
 * 服务端要按目录校验 fx 购买与定价（防客户端伪造价格），
 * 而 fx 的 id 只存在于前端文件里，所以用这个脚本把 id 抽出来固化成
 * src/lib/fx-catalog.js。新增特效后重跑一次即可。
 *
 * 用法：node scripts/gen-fx-catalog.js
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'public', 'js', 'fx');
const channels = ['cursor', 'trail', 'tutor'];
const out = {};

for (const ch of channels) {
  const ids = [];
  for (const wave of ['', 'wave2']) {
    const dir = path.join(root, ch, wave);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      for (const m of src.matchAll(/register\(\s*'(cursor|trail|tutor)'\s*,\s*'([\w-]+)'/g)) {
        if (m[1] === ch && !ids.includes(m[2])) ids.push(m[2]);
      }
    }
  }
  ids.sort();
  out[ch] = ids;
}

const banner = `/**
 * fx-catalog.js —— 由 scripts/gen-fx-catalog.js 生成，不要手改
 * 生成时间：${new Date().toISOString()}
 * 用途：服务端校验 fx 购买、计算 fx 价格（100–188 稳定随机）。
 */
`;
const body = 'module.exports = ' + JSON.stringify(out, null, 2) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'src', 'lib', 'fx-catalog.js'), banner + body);

for (const ch of channels) console.log(ch, out[ch].length, out[ch].join(','));

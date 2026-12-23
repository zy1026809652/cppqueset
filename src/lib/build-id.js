'use strict';

/**
 * 【部署部 · ops】构建版本号
 *
 * 目的：网站更新之后，已经打开页面的学生**不用手动刷新**也能拿到新版本。
 *
 * 做法：把 public/ 下会被浏览器缓存的静态文件（html / js / css）的名字、大小、
 * 修改时间拼起来算个 sha1。部署脚本 scp 新文件后 mtime 必然变化，版本号就变了。
 * 前端每 20 秒问一次，发现变了就自己刷新。
 *
 * 为什么不用 git commit 或 package.json 版本号：这个项目是「scp 覆盖 + pm2 restart」
 * 直接上线的，没有构建步骤，文件时间戳是唯一可靠且零成本的信号。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const WATCH_DIRS = ['css', 'js', 'img'];
const WATCH_FILES = ['index.html', 'admin.html', 'dev/glasskit-demo.html'];

let cached = { id: '', at: 0 };

function collect(dir, acc) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      collect(full, acc);
      continue;
    }
    // 只关心会被缓存的类型；.map 之类不参与
    if (!/\.(html|js|css|svg|png|woff2?)$/i.test(e.name)) continue;
    try {
      const st = fs.statSync(full);
      acc.push(`${path.relative(PUBLIC_DIR, full)}:${st.size}:${Math.round(st.mtimeMs)}`);
    } catch { /* 单个文件读不到就算了 */ }
  }
  return acc;
}

function computeBuildId() {
  const parts = [];
  for (const d of WATCH_DIRS) collect(path.join(PUBLIC_DIR, d), parts);
  for (const f of WATCH_FILES) {
    try {
      const st = fs.statSync(path.join(PUBLIC_DIR, f));
      parts.push(`${f}:${st.size}:${Math.round(st.mtimeMs)}`);
    } catch { /* 忽略 */ }
  }
  parts.sort();
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 12);
}

/** 3 秒内复用同一个结果：全班同时在问也不会把磁盘读穿 */
function buildId() {
  const now = Date.now();
  if (cached.id && now - cached.at < 3000) return cached;
  const id = computeBuildId();
  cached = { id, at: now };
  return cached;
}

module.exports = { buildId, computeBuildId };

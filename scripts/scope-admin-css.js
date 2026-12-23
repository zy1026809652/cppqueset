#!/usr/bin/env node
/**
 * scope-admin-css.js —— 把教师后台的样式限定在 .admin-scope 里
 *
 * 为什么：教师后台原来是一个独立页面（admin.html），它可以直接用
 * `h1`、`code`、`header`、`.topbar` 这种全局选择器。现在要把它装进主站
 * （#/admin 路由），这些选择器会顺手把学生端的标题、代码块、顶栏一起改掉。
 *
 * 做法：给每条规则的选择器加上 `.admin-scope ` 前缀；`html, body` 这种
 * 根选择器映射到 `.admin-scope` 本身。@media / @supports 递归进去，
 * @keyframes 和 @font-face 不动。
 *
 * 用法：node scripts/scope-admin-css.js [--check]
 */
const fs = require('fs');
const path = require('path');

const FILES = ['admin.css', 'ideas-admin.css'];
const DIR = path.join(__dirname, '..', 'public', 'css');
const PREFIX = '.admin-scope';
const checkOnly = process.argv.includes('--check');

function scopeSelector(sel) {
  const s = sel.trim();
  if (!s) return s;
  if (s.startsWith('@')) return s;
  if (s.startsWith(PREFIX)) return s;
  if (s === ':root') return PREFIX;
  // 根选择器：html / body / html, body
  if (/^(html|body)(\s*,\s*(html|body))?$/.test(s)) return PREFIX;
  if (/^html\s+/.test(s)) return s.replace(/^html\s+/, PREFIX + ' ');
  if (/^body\s+/.test(s)) return s.replace(/^body\s+/, PREFIX + ' ');
  return PREFIX + ' ' + s;
}

function scopeCss(css) {
  let out = '';
  let i = 0;
  const stack = [];      // 'rule' | 'media' | 'keyframes' | 'fontface'
  let buf = '';

  while (i < css.length) {
    const ch = css[i];

    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const comment = css.slice(i, end === -1 ? css.length : end + 2);
      out += buf + comment;
      buf = '';
      i += comment.length;
      continue;
    }

    if (ch === '{') {
      const raw = buf;
      const head = raw.trim();
      const lead = raw.slice(0, raw.length - raw.trimStart().length);   // 保留原来的缩进与空行
      buf = '';
      if (head.startsWith('@')) {
        out += lead + head + ' {';
        if (/^@(-webkit-)?keyframes/.test(head)) stack.push('keyframes');
        else if (/^@font-face/.test(head)) stack.push('fontface');
        else stack.push('media');
      } else if (stack[stack.length - 1] === 'keyframes' || stack[stack.length - 1] === 'fontface') {
        out += lead + head + ' {';
        stack.push('rule');
      } else {
        const parts = [...new Set(head.split(',').map(scopeSelector))];
        out += lead + parts.join(', ') + ' {';
        stack.push('rule');
      }
      i += 1;
      continue;
    }

    if (ch === '}') {
      out += buf + '}';
      buf = '';
      stack.pop();
      i += 1;
      continue;
    }

    buf += ch;
    i += 1;
  }
  out += buf;
  return out;
}

let changed = 0;
for (const f of FILES) {
  const full = path.join(DIR, f);
  const src = fs.readFileSync(full, 'utf8');
  if (src.includes(PREFIX + ' h1') || src.includes(PREFIX + ' .topbar')) {
    console.log('已是 scoped：' + f);
    continue;
  }
  const out = scopeCss(src);
  if (checkOnly) {
    console.log('待处理：' + f + `（${(out.match(new RegExp(PREFIX.replace('.', '\\.'), 'g')) || []).length} 处前缀）`);
  } else {
    fs.writeFileSync(full, out, 'utf8');
    console.log('已 scoped：' + f + `（${(out.match(new RegExp(PREFIX.replace('.', '\\.'), 'g')) || []).length} 处前缀）`);
  }
  changed += 1;
}
console.log(changed ? `完成 ${changed} 个文件` : '没有需要处理的文件');

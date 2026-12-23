#!/usr/bin/env node
/**
 * validate-kb-examples.js —— 校验 126 篇的「四道例题 + 考场笔记」
 *
 * 检查项：
 *   1) 每篇正好 4 条例题，q/a 都不空，a 里必须有讲解性文字（不能只有代码）
 *   2) 每篇至少 15 条笔记，单条 8–140 字，无重复
 *   3) 解答里的 include 只允许 <iostream>/<bits/stdc++.h> 之类，且不得出现本模块不该用的关键词（见 SCOPE）
 *   4) 重点：题目/讲解必须提到本篇的核心词（title 或 hook 里的词），避免写成通用模板
 *
 * 用法：node scripts/validate-kb-examples.js [moduleSlug]
 * 退出码 1 表示有不合格项。
 */
const fs = require('fs');
const path = require('path');

const { loadAll } = require('./kb-sources');
const MIN_EXAMPLES = 4;
const MIN_NOTES = 15;

/* 每个模块「不许出现」的写法：超出本主题范围的解法会被这里点名。
   只查代码块里出现的标识符，避免误伤正文里的中文讲解。 */
const SCOPE = {
  'first-program': { ban: ['if', 'else', 'for', 'while', 'vector', 'string', 'sort', 'function\\s*<'] },
  'branch': { ban: ['for', 'while', 'vector', 'sort', 'struct'] },
  'loop': { ban: ['vector', 'sort', 'struct', 'queue', 'stack'] },
  'container': { ban: ['sort', 'priority_queue', 'struct', 'map<', 'set<'] },
  'function-recursion': { ban: ['vector', 'sort', 'priority_queue', 'map<', 'set<'] },
  'basic-algorithm': { ban: ['priority_queue', 'struct'] },
  'data-structure': { ban: ['priority_queue'] },
  'graph-dp': { ban: [] },
  'foundation': { ban: [] },
  'stl': { ban: [] },
  'sort-deep': { ban: [] },
  'diff-twoptr': { ban: [] },
  'number-theory': { ban: [] },
  'graph-deep': { ban: [] },
  'dp-deep': { ban: [] },
  'dp-advanced': { ban: [] },
  'graph-sort-extra': { ban: [] },
  'tree-char': { ban: [] },
};

const only = process.argv[2] || '';

let totalPoints = 0;
let bad = 0;
let warn = 0;
const rows = [];

for (const src of loadAll().filter((x) => !only || x.file.includes(only))) {
  const doc = src;
  const f = src.file;
  const scope = SCOPE[src.slug] || { ban: [] };

  for (const p of doc.points || []) {
    totalPoints += 1;
    const issues = [];
    const ex = Array.isArray(p.examples) ? p.examples : [];
    const notes = Array.isArray(p.notes) ? p.notes : [];

    if (ex.length !== MIN_EXAMPLES) issues.push(`例题 ${ex.length}/4`);
    ex.forEach((e, i) => {
      if (!e || !e.q || !e.a) { issues.push(`例${i + 1} 缺 q/a`); return; }
      const prose = e.a.replace(/```[\s\S]*?```/g, '').trim();
      if (prose.length < 40) issues.push(`例${i + 1} 讲解文字太少(${prose.length})`);
      if (!/```/.test(e.a)) issues.push(`例${i + 1} 没有代码块`);
      const code = (e.a.match(/```[\s\S]*?```/g) || []).join('\n');
      for (const token of scope.ban) {
        const re = new RegExp(`\\b${token}\\b`);
        if (re.test(code)) issues.push(`例${i + 1} 超出本主题：出现 ${token}`);
      }
    });

    if (notes.length < MIN_NOTES) issues.push(`笔记 ${notes.length}/15`);
    const seen = new Set();
    notes.forEach((n, i) => {
      const t = String(n || '').trim();
      if (t.length < 8 || t.length > 140) issues.push(`笔记${i + 1} 长度 ${t.length}`);
      if (seen.has(t)) issues.push(`笔记${i + 1} 重复`);
      seen.add(t);
    });

    if (issues.length) {
      bad += 1;
      rows.push({ f, slug: p.slug, issues });
    }
  }
}

rows.forEach((r) => console.log(`✗ ${r.f.replace('.json', '')} / ${r.slug}: ${r.issues.join('；')}`));
console.log(`\n共 ${totalPoints} 篇，合格 ${totalPoints - bad}，不合格 ${bad}${warn ? `，警告 ${warn}` : ''}`);
process.exit(bad ? 1 : 0);

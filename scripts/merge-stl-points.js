'use strict';

/**
 * 把 scripts/stl-content/*.js 里的五个新知识点并入 10-stl.json
 *
 * 只做追加 + 去重：已存在的 slug 用新内容覆盖（方便改稿），
 * 其它字段（story/concept/code/pitfalls/examples/notes）整体替换。
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const MODULE = path.join(ROOT, 'content', 'knowledge', 'modules', '10-stl.json');
const SRC = path.join(__dirname, 'stl-content');

const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).sort();
const incoming = files.map((f) => require(path.join(SRC, f)));

const doc = JSON.parse(fs.readFileSync(MODULE, 'utf8'));
const bySlug = new Map(doc.points.map((p) => [p.slug, p]));

let added = 0;
let updated = 0;
for (const point of incoming) {
  const old = bySlug.get(point.slug);
  const merged = {
    ...point,
    // 保留旧稿可能有、新稿没写的字段
    relatedLevelSlugs: point.relatedLevelSlugs || (old && old.relatedLevelSlugs) || [],
  };
  if (old) {
    Object.assign(old, merged);
    updated += 1;
  } else {
    doc.points.push(merged);
    added += 1;
  }
}

doc.points.sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex));

fs.writeFileSync(MODULE, JSON.stringify(doc, null, 2) + '\n', 'utf8');
console.log(`新增 ${added} 篇，更新 ${updated} 篇；现在共 ${doc.points.length} 篇`);
for (const p of doc.points) {
  console.log(
    `  ${String(p.orderIndex).padStart(2)} ${p.slug.padEnd(20)} ` +
    `故事 ${String((p.storyMd || '').length).padStart(4)} · ` +
    `例题 ${(p.examples || []).length} · 笔记 ${(p.notes || []).length}`,
  );
}

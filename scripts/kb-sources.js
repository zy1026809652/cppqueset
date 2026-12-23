/**
 * kb-sources.js —— 知识库内容源的统一读取
 *
 * 知识库有两处内容：
 *   content/knowledge/modules/*.json  概念主篇（一个文件一个模块，points 是文章）
 *   content/knowledge/angles/*.json   换个讲法（挂到某个模块下，variants 也是文章）
 *
 * 以前校验脚本只扫 modules，angles 里那 7 篇「换个讲法」就被漏掉了 ——
 * 数据库里它们是 133 篇而不是 126 篇，例题和笔记却一篇都没有。
 * 现在所有脚本都从这里取「全部文章」，别再各扫各的。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'content', 'knowledge');

function readDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
}

/** 返回 [{ kind, file, full, slug, doc, points }]，kind: 'module' | 'angle' */
function loadAll() {
  const out = [];
  for (const f of readDir(path.join(ROOT, 'modules'))) {
    const full = path.join(ROOT, 'modules', f);
    const doc = JSON.parse(fs.readFileSync(full, 'utf8'));
    out.push({ kind: 'module', file: f, full, slug: doc.slug, doc, points: doc.points || [] });
  }
  for (const f of readDir(path.join(ROOT, 'angles'))) {
    const full = path.join(ROOT, 'angles', f);
    const doc = JSON.parse(fs.readFileSync(full, 'utf8'));
    out.push({ kind: 'angle', file: f, full, slug: doc.moduleSlug, doc, points: doc.variants || [] });
  }
  return out;
}

/** 写回原文件（保持它原本的结构：modules 写 points，angles 写 variants） */
function save(src) {
  fs.writeFileSync(src.full, JSON.stringify(src.doc, null, 2) + '\n', 'utf8');
}

/** slug → 所在的源 */
function indexBySlug(sources = loadAll()) {
  const map = new Map();
  for (const src of sources) {
    for (const p of src.points) {
      if (!map.has(p.slug)) map.set(p.slug, { src, point: p });
    }
  }
  return map;
}

module.exports = { loadAll, save, indexBySlug, ROOT };

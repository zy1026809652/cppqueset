/**
 * link-knowledge-levels.js —— 让每篇知识文章至少关联 4 道「相关」题目
 *
 * 相关性规则（从强到弱）：
 *   1. 内容作者原有的 relatedLevelSlugs —— 保留，且排在最前
 *   2. 同一知识点（topic）的全部主关 —— 排序类有 5 关，全部保留
 *   3. 同一章节内、按 orderIndex 距离最近的关卡
 *   4. 相邻章节的边界关卡
 *
 * 只关联 52 个「主关」，不写分题 slug：分题没有独立路由，
 * 写进去会让知识页的「去做这一关」404。
 *
 * 用法：
 *   node scripts/link-knowledge-levels.js          # 只出报告
 *   node scripts/link-knowledge-levels.js --write  # 备份后写回 JSON
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content/levels');
const KB_DIR = path.join(ROOT, 'content/knowledge/modules');
const WRITE = process.argv.includes('--write');

const mains = [];
for (const f of fs.readdirSync(LEVEL_DIR).filter((x) => x.endsWith('.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(LEVEL_DIR, f), 'utf8'));
  if (j.slug && j.orderIndex) mains.push(j);
}
mains.sort((a, b) => a.orderIndex - b.orderIndex);
const bySlug = new Map(mains.map((m) => [m.slug, m]));
const byTopic = new Map();
for (const m of mains) {
  const t = m.topic || '其他';
  if (!byTopic.has(t)) byTopic.set(t, []);
  byTopic.get(t).push(m);
}
const sections = [...new Set(mains.map((m) => m.section))];
const secIndex = (m) => sections.indexOf(m.section);

/* 知识点族：同一族内的题目才算「相关」，避免只按关卡距离把
   DP 文章配到 BFS、DFS 文章配到素数筛这种「物理相邻、知识不相邻」。 */
const FAMILY = {
  '输入输出': '基础', '整除取余': '基础', '多分支': '基础', '循环': '基础',
  '数组': '基础', '字符串': '基础', '函数': '基础', '递归': '基础',
  '结构体与排序': '基础', '二维数组': '基础',
  '排序': '算法', '二分': '算法', '前缀和': '算法', '双指针': '算法',
  '差分': '算法', '贪心': '算法', '枚举': '算法', '模拟': '算法', '递推': '算法',
  '栈': '结构', '并查集': '结构', '链表': '结构', 'vector': '结构',
  '优先队列': '结构', 'map': '结构', '二叉树': '结构',
  'BFS': '图论', 'DFS': '图论', '图的存储': '图论', '最短路': '图论',
  '最小生成树': '图论', '拓扑排序': '图论',
  '01 背包': 'DP', '线性 DP': 'DP', '完全背包': 'DP',
  '区间 DP': 'DP', '树形 DP': 'DP', '状压 DP': 'DP',
  '数论': '数学', '进制转换': '数学', '位运算': '数学',
  '高精度': '数学', '数学函数': '数学',
};
const familyOf = (m) => FAMILY[m.topic] || m.topic || '其他';
const MAX_LINKS = 4;

function build(point) {
  const orig = (point.relatedLevelSlugs || []).filter((s) => bySlug.has(s));
  const anchor = bySlug.get(orig[0]) || mains[0];
  const out = [];
  const seen = new Set();
  const push = (slug) => {
    if (!slug || seen.has(slug) || !bySlug.has(slug)) return;
    seen.add(slug);
    out.push(slug);
  };

  // 1. 保留内容作者原有的关联（顺序即推荐顺序）
  orig.forEach(push);

  // 2. 同知识点全部主关
  (byTopic.get(anchor.topic) || []).forEach((m) => push(m.slug));

  // 3. 同族：同一知识族内按课程距离补（DP 只配 DP，图论只配图论）
  if (out.length < MAX_LINKS) {
    const fam = familyOf(anchor);
    mains
      .filter((m) => familyOf(m) === fam)
      .sort((a, b) => Math.abs(a.orderIndex - anchor.orderIndex) - Math.abs(b.orderIndex - anchor.orderIndex))
      .forEach((m) => { if (out.length < MAX_LINKS) push(m.slug); });
  }

  // 4. 同章节就近
  if (out.length < 4) {
    mains
      .filter((m) => m.section === anchor.section)
      .sort((a, b) => Math.abs(a.orderIndex - anchor.orderIndex) - Math.abs(b.orderIndex - anchor.orderIndex))
      .forEach((m) => { if (out.length < 4) push(m.slug); });
  }

  // 5. 相邻章节
  if (out.length < 4) {
    const si = secIndex(anchor);
    mains
      .filter((m) => Math.abs(secIndex(m) - si) <= 1)
      .sort((a, b) => Math.abs(a.orderIndex - anchor.orderIndex) - Math.abs(b.orderIndex - anchor.orderIndex))
      .forEach((m) => { if (out.length < 4) push(m.slug); });
  }

  // 6. 兜底（理论上到不了这里）
  if (out.length < 4) {
    mains
      .slice()
      .sort((a, b) => Math.abs(a.orderIndex - anchor.orderIndex) - Math.abs(b.orderIndex - anchor.orderIndex))
      .forEach((m) => { if (out.length < 4) push(m.slug); });
  }
  return out;
}

const report = [];
const changes = [];

for (const f of fs.readdirSync(KB_DIR).filter((x) => x.endsWith('.json')).sort()) {
  const file = path.join(KB_DIR, f);
  const mod = JSON.parse(fs.readFileSync(file, 'utf8'));
  let dirty = false;
  for (const p of mod.points || []) {
    const before = (p.relatedLevelSlugs || []).slice();
    const after = build(p);
    report.push({ module: mod.slug, slug: p.slug, title: p.title, before, after });
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      p.relatedLevelSlugs = after;
      dirty = true;
      changes.push({ slug: p.slug, added: after.filter((s) => !before.includes(s)).length });
    }
  }
  if (dirty && WRITE) {
    fs.writeFileSync(file, JSON.stringify(mod, null, 2) + '\n');
  }
}

const dist = {};
report.forEach((r) => { dist[r.after.length] = (dist[r.after.length] || 0) + 1; });
const under = report.filter((r) => r.after.length < 4);

console.log('文章数', report.length);
console.log('关联数量分布', JSON.stringify(dist));
console.log('不足 4 道', under.length);
console.log('本次改动', changes.length, '篇，共新增', changes.reduce((s, c) => s + c.added, 0), '条关联');
console.log('模式', WRITE ? '已写回' : '仅报告（加 --write 写回）');

if (!WRITE) {
  const picks = [0, 18, 33, 52, 70, 88, 104, 118];
  picks.forEach((i) => {
    const r = report[i];
    if (!r) return;
    console.log('\n[' + r.module + '] ' + r.title);
    console.log('  ' + (r.before.join(', ') || '（空）') + '  →  ' + r.after.join(', '));
  });
}

/**
 * scripts/gesp/build.js —— 按 GESP 1–8 级生成关卡
 *
 * 两条硬规则（这一版的重点）：
 *   1. 不超纲：一关 5 道题，所有题型的 GESP 级别都必须 ≤ 这一关的级别。
 *      「进制转换」关不许出现快速幂/逆元，「并查集」关不许出现网格 BFS。
 *   2. 难度接近：同一关的 5 道题共用一个 difficulty 值，且优先取
 *      与同关已有分题难度最接近的变体——不会出现第 1 题入门、第 5 题竞赛。
 *
 * 产出：
 *   - 58 个新主关（orderIndex 59–116），每关 5 题（主关 + 4 个 part）
 *   - 现有 58 关各补第 5 题（-e）
 *
 * 用法：node scripts/gesp/build.js [--write]
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const A = require('./types-a.js');
const B = require('./types-b.js');

const TYPES = [...A.types, ...B.types];
const byId = new Map(TYPES.map((t) => [t.id, t]));

const ROOT = path.join(__dirname, '..', '..');
const LEVELS = path.join(ROOT, 'content', 'levels');
const PARTS = path.join(LEVELS, 'parts');
const WRITE = process.argv.includes('--write');

const TITLE = {
  'sum-basic': '求和', arith: '四则运算', branch: '条件判断', 'loop-count': '循环计数',
  'array-basic': '数组', 'string-basic': '字符串', digit: '数位处理', prime: '质数与因数',
  'sort-basic': '排序', matrix: '二维数组', bsearch: '二分查找', 'prefix-sum': '前缀和',
  'stack-basic': '栈', 'bfs-grid': '网格搜索', knapsack: '背包', dijkstra: '最短路',
  lis: '序列动态规划', 'tree-dp': '树形 DP', bitmask: '位运算与状压', 'number-theory': '数论',
};

/**
 * 每一关的「教学级别」。
 * 原有 58 关是按知识点排的主线，没有 grade 字段，这里按它教的东西定级：
 * 只有题型级别 ≤ 这个数，才允许出现在该关。
 */
const GRADE_BY_TOPIC = {
  输入输出: 1, 整除取余: 1, 多分支: 1, 循环: 1, 'for 循环': 1,
  数组: 2, 字符串: 2, 枚举: 2, 模拟: 2, 二维数组: 2, 结构体与排序: 2,
  排序: 3, 二分: 3, 前缀和: 3, 函数: 3, 递归: 3, 数学函数: 3, 进制转换: 3,
  位运算: 4, 高精度: 4, vector: 4, map: 4, 插入排序: 4,
  栈: 5, 链表: 5, 优先队列: 5, 贪心: 5, 递推: 5, 差分: 5, 双指针: 5, 并查集: 5,
  BFS: 6, DFS: 6, 二叉树: 6, 归并排序: 6, 图的存储: 6, 数论: 6,
  最短路: 7, 最小生成树: 7, 拓扑排序: 7, 背包: 6, '01 背包': 6,
  '线性 DP': 7, 完全背包: 7, '区间 DP': 8,
  '树形 DP': 8, '状压 DP': 8, 计数排序: 8,
};

/** 原有主线关的备选题型（只是偏好顺序，仍会被级别过滤） */
const TOPIC_POOL = {
  输入输出: ['sum-basic', 'arith'],
  整除取余: ['digit', 'arith'],
  多分支: ['branch', 'loop-count'],
  循环: ['sum-basic', 'loop-count'],
  'for 循环': ['loop-count', 'sum-basic'],
  数组: ['array-basic', 'digit'],
  字符串: ['string-basic', 'digit'],
  函数: ['prime', 'sum-basic'],
  递归: ['sum-basic', 'prime'],
  排序: ['sort-basic', 'array-basic'],
  二分: ['bsearch', 'prefix-sum'],
  前缀和: ['prefix-sum', 'bsearch'],
  栈: ['stack-basic', 'prefix-sum'],
  并查集: ['stack-basic', 'bfs-grid'],
  BFS: ['bfs-grid', 'stack-basic'],
  背包: ['knapsack', 'lis'],
  '01 背包': ['knapsack', 'lis'],
  进制转换: ['digit', 'arith'],
  位运算: ['bitmask', 'digit'],
  枚举: ['loop-count', 'arith'],
  模拟: ['loop-count', 'array-basic'],
  结构体与排序: ['sort-basic', 'matrix'],
  二维数组: ['matrix', 'array-basic'],
  数学函数: ['prime', 'arith'],
  贪心: ['sort-basic', 'knapsack'],
  递推: ['sum-basic', 'lis'],
  数论: ['prime', 'digit'],
  二叉树: ['tree-dp', 'stack-basic'],
  DFS: ['bfs-grid', 'stack-basic'],
  链表: ['stack-basic', 'array-basic'],
  高精度: ['digit', 'arith'],
  vector: ['array-basic', 'sort-basic'],
  优先队列: ['sort-basic', 'knapsack'],
  map: ['string-basic', 'sort-basic'],
  插入排序: ['sort-basic', 'array-basic'],
  归并排序: ['sort-basic', 'prefix-sum'],
  差分: ['prefix-sum', 'array-basic'],
  双指针: ['bsearch', 'sort-basic'],
  图的存储: ['dijkstra', 'bfs-grid'],
  最短路: ['dijkstra', 'bfs-grid'],
  最小生成树: ['dijkstra', 'tree-dp'],
  拓扑排序: ['dijkstra', 'bsearch'],
  '线性 DP': ['lis', 'knapsack'],
  完全背包: ['knapsack', 'lis'],
  '区间 DP': ['lis', 'knapsack'],
  '树形 DP': ['tree-dp', 'bitmask'],
  '状压 DP': ['bitmask', 'tree-dp'],
  计数排序: ['sort-basic', 'array-basic'],
};

/** 新增关：按级别分配，每关 5 题 */
const PLAN = [
  { level: 1, count: 8, pools: [['sum-basic', 'arith'], ['branch', 'loop-count'], ['arith', 'branch'], ['sum-basic', 'branch']] },
  { level: 2, count: 8, pools: [['loop-count', 'digit'], ['array-basic', 'digit'], ['string-basic', 'array-basic'], ['digit', 'loop-count']] },
  { level: 3, count: 8, pools: [['prime', 'digit'], ['sort-basic', 'array-basic'], ['matrix', 'sort-basic'], ['prime', 'matrix']] },
  { level: 4, count: 7, pools: [['digit', 'sort-basic'], ['sort-basic', 'digit'], ['prime', 'matrix']] },
  { level: 5, count: 8, pools: [['bsearch', 'sort-basic'], ['prefix-sum', 'array-basic'], ['stack-basic', 'prefix-sum'], ['bsearch', 'prefix-sum']] },
  { level: 6, count: 7, pools: [['bfs-grid', 'stack-basic'], ['knapsack', 'lis'], ['bfs-grid', 'prefix-sum']] },
  { level: 7, count: 6, pools: [['dijkstra', 'bfs-grid'], ['lis', 'knapsack'], ['dijkstra', 'lis']] },
  { level: 8, count: 6, pools: [['tree-dp', 'tree-dp'], ['bitmask', 'bitmask'], ['number-theory', 'number-theory']] },
];

const gradeOfTopic = (topic, orderIndex) => {
  if (GRADE_BY_TOPIC[topic]) return GRADE_BY_TOPIC[topic];
  // 兜底：按主线位置粗分（1–14 基础 / 15–28 进阶 / 29–45 工具 / 46+ 算法）
  if (orderIndex <= 14) return 1;
  if (orderIndex <= 28) return 3;
  if (orderIndex <= 45) return 5;
  return 7;
};

/** 允许出现在某级别关卡里的题型：级别 ≤ grade */
const allowed = (grade) => TYPES.filter((t) => t.level <= grade);

/**
 * 为一个主线关挑第 5 题：
 *   1. 题型级别 ≤ 该关级别（不超纲）
 *   2. 优先同 topic / 同族的题型
 *   3. 变体的 diff 与同关已有分题的中位难度最接近（难度接近）
 */
function pickFifth(topic, grade, wantedDiff) {
  const pool = TOPIC_POOL[topic] || [];
  const cands = allowed(grade);
  const score = (t) => {
    let s = 0;
    if (t.topic === topic) s += 100;
    const pi = pool.indexOf(t.id);
    if (pi >= 0) s += 60 - pi * 10;
    s += t.level * 2;                       // 同分时取级别更高（更贴近本关）
    return s;
  };
  const ranked = cands.slice().sort((a, b) => score(b) - score(a));
  if (!ranked.length) return null;
  const t = ranked[0];

  // 变体里挑难度最接近的；同分取更靠后的变体，避免和已有题重复太像
  let best = 0;
  let bestGap = Infinity;
  t.variants.forEach((v, i) => {
    const gap = Math.abs((v.diff || 1) - wantedDiff) + i * 0.01;
    if (gap < bestGap) { bestGap = gap; best = i; }
  });
  return { type: t, variant: t.variants[best] };
}

/**
 * 为一个新增关挑 5 题（同级别）：
 *   优先同 grade 的题型；不足 2 类时才下探 grade-1（仍然不超纲）。
 *   5 题共用同一个 difficulty，保证「难度接近」。
 */
function pickFiveAtLevel(level, seq) {
  const exact = TYPES.filter((t) => t.level === level);
  let pool = exact.slice();
  if (pool.length < 2) pool = TYPES.filter((t) => t.level <= level).slice();
  pool.sort((a, b) => b.level - a.level || a.id.localeCompare(b.id));

  const t1 = pool[0];
  const t2 = pool[1] || pool[0];
  const rot = seq % 2;
  const pairs = [
    [t1, (0 + rot) % 4], [t1, (1 + rot) % 4],
    [t2, (0 + rot) % 4], [t2, (1 + rot) % 4],
    [t1, (2 + rot) % 4],
  ];
  return pairs.map(([t, vi]) => ({ type: t, variant: t.variants[vi] }));
}

const exampleBlock = (tc) => [
  '**例子**', '', '输入：', '```', tc.stdin.trimEnd(), '```', '输出：', '```', tc.expectedStdout.trimEnd(), '```',
].join('\n');

function problemJson({ slug, parentSlug, title, type, variant, difficulty, partNo }) {
  /* scopeLevel 落盘：这是「解法所需的最低 GESP 级别」，审计脚本据此判断有没有超纲 */
  /* scopeLevel 落盘：这是「解法所需的最低 GESP 级别」，审计脚本据此判断有没有超纲 */
  const cases = variant.cases();
  if (cases.length !== 10) throw new Error(`${slug}: 数据组数 ${cases.length} ≠ 10`);
  const samples = cases.filter((c) => c.visibility === 'sample').length;
  if (samples < 2) throw new Error(`${slug}: sample 少`);

  const body = {
    slug,
    title,
    statementMd: `${variant.stmt}\n\n${exampleBlock(cases[0])}`,
    inputFormatMd: variant.inf,
    outputFormatMd: variant.outf,
    starterCode: A.STARTER,
    testCases: cases,
    referenceCode: variant.cpp,
    hints: [],
    difficulty: difficulty || variant.diff,
    typeId: type.id,
    scopeLevel: type.level,
  };
  if (parentSlug) return { ...body, parentSlug, partNo: partNo || 2 };
  return body;
}

/* ---------------------------------------------------------------- 收集现状 */

const mainFiles = fs.readdirSync(LEVELS).filter((f) => f.endsWith('.json')).sort();
const mains = [];
for (const f of mainFiles) {
  const j = JSON.parse(fs.readFileSync(path.join(LEVELS, f), 'utf8'));
  if (j.slug && j.orderIndex && !j.parentLevelId && !/^g[1-8]-/.test(j.slug)) mains.push({ file: f, j });
}
mains.sort((a, b) => a.j.orderIndex - b.j.orderIndex);

const maxOrder = fs.readdirSync(LEVELS).filter((f) => f.endsWith('.json')).reduce((m, f) => {
  const j = JSON.parse(fs.readFileSync(path.join(LEVELS, f), 'utf8'));
  return j.parentLevelId ? m : Math.max(m, j.orderIndex || 0);
}, 0);

// 已有分题的难度：第 5 题要和它们「难度接近」，不能和主关的标称难度对齐了却比兄弟题难两档
const siblingDiff = new Map();
for (const f of fs.readdirSync(PARTS)) {
  if (!f.endsWith('.json')) continue;
  const p = JSON.parse(fs.readFileSync(path.join(PARTS, f), 'utf8'));
  if (!p.parentSlug || /^g[1-8]-/.test(p.slug)) continue;
  if (!siblingDiff.has(p.parentSlug)) siblingDiff.set(p.parentSlug, []);
  siblingDiff.get(p.parentSlug).push(Number(p.difficulty) || 1);
}
const median = (arr) => {
  if (!arr || !arr.length) return null;
  const a = arr.slice().sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
};

const existingParts = new Set(fs.readdirSync(PARTS).map((f) => f.replace(/\.json$/, '')));

const outMain = [];
const outPart = [];

/* 1) 现有 58 关：只补第 5 题（-e），难度对齐同关兄弟题 */
mains.forEach(({ j }) => {
  const grade = gradeOfTopic(j.topic, j.orderIndex);
  const wanted = median(siblingDiff.get(j.slug)) || Number(j.difficulty) || 1;
  const pick = pickFifth(j.topic, grade, wanted);
  if (!pick) return;
  const slug = `${j.slug}-e`;
  if (existingParts.has(slug)) return;
  outPart.push({
    file: `${slug}.json`,
    data: problemJson({
      slug,
      parentSlug: j.slug,
      title: `${TITLE[pick.type.id] || pick.type.id}：${pick.variant.name}`,
      type: pick.type,
      variant: pick.variant,
      difficulty: wanted,
      partNo: 5,
    }),
  });
});

/* 2) 新增 58 关：主关 + 4 parts，5 题同级别、同难度 */
let order = maxOrder;
let seq = 0;
for (const stage of PLAN) {
  for (let k = 0; k < stage.count; k += 1) {
    const picks = pickFiveAtLevel(stage.level, k);
    const mainType = picks[0].type;
    const tag = TITLE[mainType.id] || mainType.id;
    const slug = `g${stage.level}-${mainType.id}-${k + 1}`;
    const diff = Math.max(1, Math.min(5, Math.ceil((stage.level + 1) / 2)));
    order += 1;
    seq += 1;

    const [first, ...rest] = picks;
    const main = problemJson({
      slug,
      title: `GESP ${stage.level} · ${tag} ${k + 1}`,
      type: first.type,
      variant: first.variant,
      difficulty: diff,
    });
    main.orderIndex = order;
    main.unlockAfterSlug = null;
    main.section = `GESP ${stage.level}`;
    main.topic = tag;
    main.grade = stage.level;
    main.displayTimeLimitMs = 1000;
    main.execTimeLimitMs = 2000;
    main.memoryLimitMb = 128;
    main.resources = [];
    outMain.push({ file: `${String(order).padStart(3, '0')}-${slug}.json`, data: main });

    rest.forEach((p, i) => {
      const ps = `${slug}-${'bcde'[i]}`;
      outPart.push({
        file: `${ps}.json`,
        data: problemJson({
          slug: ps,
          parentSlug: slug,
          title: `${TITLE[p.type.id] || p.type.id}：${p.variant.name}`,
          type: p.type,
          variant: p.variant,
          difficulty: diff,          // 同关 5 题同难度
          partNo: i + 2,
        }),
      });
    });
  }
}

/* 3) 串解锁链：新关按顺序，前一关指向后一关 */
for (let i = 1; i < outMain.length; i += 1) outMain[i].data.unlockAfterSlug = outMain[i - 1].data.slug;

console.log(`现有主关 ${mains.length}，新增主关 ${outMain.length}，新增分题 ${outPart.length}`);
console.log(`orderIndex ${maxOrder + 1} – ${maxOrder + outMain.length}`);
const byLevel = {};
outMain.forEach((x) => { byLevel[x.data.section] = (byLevel[x.data.section] || 0) + 1; });
console.log('按级别:', JSON.stringify(byLevel));

if (WRITE) {
  /* 级别清单：审计脚本与后续课程调整都以它为准，避免把定级规则抄两遍 */
  const scope = {};
  mains.forEach(({ j }) => { scope[j.slug] = { grade: gradeOfTopic(j.topic, j.orderIndex), by: 'topic' }; });
  outMain.forEach(({ data }) => { scope[data.slug] = { grade: data.grade, by: 'plan' }; });
  fs.writeFileSync(path.join(ROOT, 'content', 'gesp-scope.json'), JSON.stringify(scope, null, 2) + '\n', 'utf8');

  for (const { file, data } of outMain) fs.writeFileSync(path.join(LEVELS, file), JSON.stringify(data, null, 2) + '\n', 'utf8');
  for (const { file, data } of outPart) fs.writeFileSync(path.join(PARTS, file), JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`已写入 ${outMain.length} 个主关、${outPart.length} 个分题`);
} else {
  console.log('（未写入，加 --write 生效）');
}

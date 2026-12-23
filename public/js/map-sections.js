/**
 * map-sections.js —— 地图分段 = GESP 一至八级
 *
 * 以前地图按「九炉」把全部关卡平均切成 9 段，换到 116 关后每段 13 关，
 * 和考级体系完全对不上：学生会看到一级的四则运算关和八级的状压 DP 关
 * 被分进同一个「炉」。现在地图直接按 GESP 一级 → 八级的考纲顺序排：
 *   · 每一级是一段（章头 01~08），段内先概念关、后该级别的真题专项关；
 *   · 段的边界来自关卡数据里的 grade（1~8，入库时写入 levels.grade）；
 *   · 颜色仍用 map-render.js 的 HUES，一级青、八级金，一级级往上走。
 *
 * 字段沿用旧接口：{ name, short, intro, from, to, count, passed }
 * from / to 是「在 levels 数组里的 1 起闭区间」，和 map-render 的
 * levels.slice(from - 1, to) 对齐。
 */

export const GESP_SECTIONS = [
  {
    grade: 1,
    name: '一级 · 语法基础',
    short: '语法基础',
    intro: '输入输出 / 四则运算 / 分支 / 循环',
  },
  {
    grade: 2,
    name: '二级 · 数组与字符串',
    short: '数组与字符串',
    intro: '数组 / 字符串 / 枚举 / 模拟 / ASCII',
  },
  {
    grade: 3,
    name: '三级 · 函数与排序',
    short: '函数与排序',
    intro: '函数 / 递归 / 排序 / 二分 / 进制',
  },
  {
    grade: 4,
    name: '四级 · 位运算与数组',
    short: '位运算与数组',
    intro: '位运算 / 高精度 / vector / map',
  },
  {
    grade: 5,
    name: '五级 · 栈与链表',
    short: '栈与链表',
    intro: '栈 / 链表 / 贪心 / 差分 / 双指针',
  },
  {
    grade: 6,
    name: '六级 · 树与图论',
    short: '树与图论',
    intro: '树 / 图 / 搜索 / 数论 / 背包',
  },
  {
    grade: 7,
    name: '七级 · 最短路与 DP',
    short: '最短路与 DP',
    intro: '最短路 / 生成树 / 拓扑 / 线性 DP',
  },
  {
    grade: 8,
    name: '八级 · 高级 DP',
    short: '高级 DP',
    intro: '区间 DP / 树形 DP / 状压 DP',
  },
];

/* 兼容旧名：有些地方还 import MAP_SECTIONS 做长度/标题兜底 */
export const MAP_SECTIONS = GESP_SECTIONS;

export function sectionStarts() {
  return GESP_SECTIONS.map((s) => s.grade);
}

function withGrade(meta, levels) {
  const list = Array.isArray(levels) ? levels : [];
  let from = 0;
  let to = 0;
  let count = 0;
  let passed = 0;
  for (let i = 0; i < list.length; i += 1) {
    const lv = list[i];
    if (Number(lv && lv.grade) !== meta.grade) continue;
    if (!count) from = i + 1;
    to = i + 1;
    count += 1;
    if (lv.passed) passed += 1;
  }
  return count ? { ...meta, from, to, count, passed } : null;
}

/**
 * 每段的进度。levels 是 API 返回的、按 orderIndex 排好的全量数组；
 * 有 grade 字段就按 GESP 1~8 切段（缺哪级就跳过哪级），
 * 没有 grade（很老的数据 / 单测假数据）退回按 8 段等分。
 */
export function sectionProgress(levels) {
  const list = Array.isArray(levels) ? levels : [];
  const hasGrade = list.some((lv) => Number(lv && lv.grade) >= 1 && Number(lv && lv.grade) <= 8);

  if (hasGrade) {
    return GESP_SECTIONS.map((meta) => withGrade(meta, list)).filter(Boolean);
  }

  // 兜底：没有 grade 时平均分成 8 段，保证地图还能连续画出来
  const n = GESP_SECTIONS.length;
  const size = Math.max(1, Math.ceil(list.length / n));
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const from = i * size + 1;
    const to = Math.min(list.length, (i + 1) * size);
    if (from > list.length) break;
    const lvls = list.slice(from - 1, to);
    out.push({
      ...GESP_SECTIONS[i],
      from,
      to,
      count: lvls.length,
      passed: lvls.filter((l) => l.passed).length,
    });
  }
  return out;
}

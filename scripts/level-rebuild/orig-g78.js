'use strict';

const { makeProblem, makeRng } = require('./lib');

function edgesToStr(edges) {
  return edges.map((e) => e.join(' ')).join('\n');
}

function makeGraphInput(n, edges, headerExtra = '', tail = '') {
  const head = headerExtra ? `${n} ${edges.length} ${headerExtra}` : `${n} ${edges.length}`;
  const parts = [head];
  if (edges.length) parts.push(edgesToStr(edges));
  if (tail) parts.push(tail);
  return parts.join('\n');
}

function uniqueEdgesUndir(rng, n, targetM, wLo, wHi, ensureConn = true) {
  return rng.graph(n, targetM, { directed: false, connected: ensureConn, wLo, wHi });
}

function uniqueEdgesDir(rng, n, targetM, wLo, wHi) {
  return rng.graph(n, targetM, { directed: true, connected: false, wLo, wHi });
}

function buildQueries(rng, n, q, allowSame = true) {
  const out = [];
  for (let i = 0; i < q; i++) {
    let u = rng.int(1, n);
    let v = rng.int(1, n);
    if (!allowSame && n > 1) {
      while (v === u) v = rng.int(1, n);
    }
    out.push(`${u} ${v}`);
  }
  return out.join('\n');
}

function buildChain(n, wLo, wHi, rng, directed = false) {
  const edges = [];
  for (let i = 1; i < n; i++) {
    const w = wLo === null ? null : rng.int(wLo, wHi);
    edges.push(w === null ? [i, i + 1] : [i, i + 1, w]);
  }
  if (!directed) return edges;
  return edges;
}

function shuffleEdges(rng, edges) {
  return rng.shuffle(edges);
}

function buildRandomMatrix(rng, n, wLo, wHi, noEdgeProb = 0, sym = false, diagZero = true) {
  const mat = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = sym ? i + 1 : 0; j < n; j++) {
      if (i === j) {
        mat[i][j] = diagZero ? 0 : rng.int(wLo, wHi);
        continue;
      }
      const val = rng.bool(noEdgeProb) ? -1 : rng.int(wLo, wHi);
      mat[i][j] = val;
      if (sym) mat[j][i] = val;
    }
  }
  return mat.map((r) => r.join(' ')).join('\n');
}

// ---------- 1. floyd-path (grade 7) ----------
function buildFloydPath() {
  const P1 = (() => {
    const rng = makeRng('floyd-path');
    const mk = (n, edges, qs) => makeGraphInput(n, edges, '', `${qs.length}\n${qs.map((q) => `${q[0]} ${q[1]}`).join('\n')}`);
    const mkQ = (n, q) => Array.from({ length: q }, () => [rng.int(1, n), rng.int(1, n)]);
    return makeProblem({
      parentSlug: 'floyd-path',
      partNo: 1,
      grade: 7,
      title: 'Floyd：任意两点间的最短路',
      desc: '阿零在做一个公交查询小工具：n 个站点、m 条**单向**带权线路，每条线路的票价为非负整数。接下来有 q 次询问，每次问从站点 s 到站点 t 的最小总票价；如果无法到达输出 `-1`。\n\n注意输入中可能包含**重边**与**自环**。用 Floyd 算法一次性预处理所有点对的最短路，再 O(1) 回答每次查询。',
      input: '第一行两个整数 n、m。\n接下来 m 行，每行三个整数 u、v、w，表示一条从 u 到 v、票价为 w 的单向边。\n接下来一行一个整数 q。\n最后 q 行，每行两个整数 s、t，表示一次查询。',
      output: '共 q 行，每行一个整数：s 到 t 的最短距离；无法到达输出 `-1`。',
      range: '1 ≤ n ≤ 100，0 ≤ m ≤ 5000，1 ≤ q ≤ 1000，1 ≤ u, v ≤ n，0 ≤ w ≤ 10^9。\n答案可能超过 32 位有符号整数，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long d[105][105];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i)
        for (int j = 1; j <= n; ++j)
            d[i][j] = (i == j ? 0 : INF);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        if (w < d[u][v]) d[u][v] = w;
    }
    for (int k = 1; k <= n; ++k) {
        for (int i = 1; i <= n; ++i) {
            if (d[i][k] >= INF) continue;
            for (int j = 1; j <= n; ++j) {
                if (d[k][j] >= INF) continue;
                if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
            }
        }
    }
    int q;
    cin >> q;
    while (q--) {
        int s, t;
        cin >> s >> t;
        if (d[s][t] >= INF / 2) cout << -1 << '\\n';
        else cout << d[s][t] << '\\n';
    }
    return 0;
}`,
      hints: [
        '初始化时对角线 `d[i][i] = 0`，其余设为足够大的 `INF`（如 `4e18`），读边时取最小值 `min(d[u][v], w)` 以正确处理重边。',
        'Floyd 的三层循环顺序必须是中转点 `k` 在最外层：`for k -> for i -> for j`，并在 `d[i][k] == INF` 或 `d[k][j] == INF` 时跳过防溢出。',
        '当边权可达 10^9 时，路径总和可达 10^11，务必使用 `long long` 存储距离矩阵。',
      ],
      cases: [
        ['中转更优三点图', mk(3, [[1, 2, 10], [1, 3, 2], [3, 2, 3]], [[1, 2], [2, 1], [1, 1]])],
        ['不可达与反向边', mk(4, [[1, 2, 4], [2, 3, 5]], [[1, 3], [3, 1], [1, 4], [2, 2]])],
        ['重边取最小权', mk(3, [[1, 2, 9], [1, 2, 3], [2, 3, 7], [2, 3, 2], [1, 3, 8]], [[1, 3], [1, 2], [2, 3]])],
        ['单节点无边与自环', mk(1, [[1, 1, 5]], [[1, 1]])],
        ['完全无边孤立图', mk(5, [], [[1, 2], [3, 3], [5, 1], [2, 4]])],
        ['零权边连通图', mk(5, [[1, 2, 0], [2, 3, 0], [3, 4, 5], [4, 5, 0], [1, 5, 10]], [[1, 5], [1, 3], [5, 1]])],
        ['长链防 int 溢出', mk(40, buildChain(40, 1000000000, 1000000000, rng, true), [[1, 40], [10, 35], [40, 1]])],
        ['多跳绕行优于直达', mk(8, [[1, 8, 100], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 6, 1], [6, 7, 1], [7, 8, 1], [3, 6, 50]], [[1, 8], [1, 7], [2, 8], [6, 3]])],
        ['双分量不连通图', mk(12, [...uniqueEdgesDir(rng, 6, 12, 1, 50), ...uniqueEdgesDir(rng, 6, 10, 1, 50).map(([u, v, w]) => [u + 6, v + 6, w])], [[1, 6], [1, 12], [7, 11], [9, 2]])],
        ['中等规模随机有向图', mk(30, uniqueEdgesDir(rng, 30, 160, 1, 1000), mkQ(30, 60))],
        ['较大规模高权图', mk(60, uniqueEdgesDir(rng, 60, 450, 100000, 1000000000), mkQ(60, 150))],
        ['满规模压力测试', mk(100, uniqueEdgesDir(rng, 100, 900, 1, 1000000000), mkQ(100, 250))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('floyd-path-b');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'floyd-path',
      partNo: 2,
      grade: 7,
      title: 'Floyd：统计不可达无序点对',
      desc: '给定一张 n 个点、m 条**无向**边的图。请你统计有多少对无序点对 `(i, j)`（满足 `1 ≤ i < j ≤ n`）之间互相无法到达（即使经过其他点中转也无法连通）。\n\n使用 Floyd 求出任意两点间的连通性（传递闭包），再枚举上三角统计不可达点对数量。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行两个整数 u、v，表示一条无向边。可能包含重边或自环。',
      output: '一行一个整数：互相无法到达的无序点对数量。',
      range: '1 ≤ n ≤ 100，0 ≤ m ≤ 5000，1 ≤ u, v ≤ n。',
      code: `#include <bits/stdc++.h>
using namespace std;

bool reach[105][105];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i) reach[i][i] = true;
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        reach[u][v] = reach[v][u] = true;
    }
    for (int k = 1; k <= n; ++k)
        for (int i = 1; i <= n; ++i) {
            if (!reach[i][k]) continue;
            for (int j = 1; j <= n; ++j)
                if (reach[k][j]) reach[i][j] = true;
        }
    long long ans = 0;
    for (int i = 1; i <= n; ++i)
        for (int j = i + 1; j <= n; ++j)
            if (!reach[i][j]) ++ans;
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '只需关心「能否到达」，用布尔矩阵 `reach[i][j]` 即可，无向边记得双向赋值 `reach[u][v] = reach[v][u] = true`。',
        'Floyd 传递闭包转移：`if (reach[i][k] && reach[k][j]) reach[i][j] = true`。',
        '统计时只遍历 `i < j`，避免重复计数以及把点自己和自己算进去。',
      ],
      cases: [
        ['两个分离的小组', mk(4, [[1, 2], [3, 4]])],
        ['全连通三角链', mk(4, [[1, 2], [2, 3], [3, 1], [3, 4]])],
        ['全是孤立点', mk(5, [])],
        ['单点无边', mk(1, [])],
        ['单点带自环', mk(1, [[1, 1]])],
        ['两点无边', mk(2, [])],
        ['全重边与自环', mk(4, [[1, 1], [1, 2], [2, 1], [1, 2], [3, 3]])],
        ['三块大小不一', mk(9, [[1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [8, 9]])],
        ['长链仅差一刀断开', mk(20, buildChain(20, null, null, rng).filter(([u]) => u !== 10))],
        ['稀疏十点图', mk(10, rng.graph(10, 6, { connected: false }))],
        ['中规模半连通图', mk(40, rng.graph(40, 35, { connected: false }))],
        ['大规模全孤立百点', mk(100, [])],
        ['大规模百点随机稀疏', mk(100, rng.graph(100, 95, { connected: false }))],
        ['大规模百点全连通', mk(100, rng.graph(100, 600, { connected: true }))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('floyd-path-c');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'floyd-path',
      partNo: 3,
      grade: 7,
      title: 'Floyd：有向正权图直径',
      desc: '给定 n 个点和 m 条**带正权有向边**（可能有重边和自环）。对所有满足 `i ≠ j` 且从 `i` 可以走到 `j` 的有序点对 `(i, j)`，定义它们的最短距离为 `dist(i, j)`。\n\n求所有这些有限 `dist(i, j)` 中的最大值（称为该有向图的可达直径）。如果不存在任何一对可达的不同点，输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行三个整数 u、v、w，表示一条从 u 到 v、权值为 w 的有向边。',
      output: '一行一个整数：最大有限最短距离；若不存在可达的不同点对，输出 `-1`。',
      range: '1 ≤ n ≤ 100，0 ≤ m ≤ 5000，1 ≤ u, v ≤ n，1 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long d[105][105];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i)
        for (int j = 1; j <= n; ++j)
            d[i][j] = (i == j ? 0 : INF);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        if (w < d[u][v]) d[u][v] = w;
    }
    for (int k = 1; k <= n; ++k)
        for (int i = 1; i <= n; ++i) {
            if (d[i][k] >= INF) continue;
            for (int j = 1; j <= n; ++j) {
                if (d[k][j] >= INF) continue;
                if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
            }
        }
    long long ans = -1;
    for (int i = 1; i <= n; ++i)
        for (int j = 1; j <= n; ++j)
            if (i != j && d[i][j] < INF / 2 && d[i][j] > ans) ans = d[i][j];
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '先跑一遍 Floyd 算出所有点对间的最短路 `d[i][j]`，注意保留 `min` 处理重边。',
        '统计答案时务必同时满足 `i != j` 与 `d[i][j] < INF / 2`，否则不可达的 `INF` 会污染最大值，或单节点图会误输出 `0`。',
        '若图只有自环或无边，`ans` 保持初值 `-1` 直接输出。',
      ],
      cases: [
        ['三点单向链', mk(3, [[1, 2, 4], [2, 3, 6]])],
        ['存在捷径的三点图', mk(3, [[1, 2, 4], [2, 3, 6], [1, 3, 7]])],
        ['全孤立无可达点对', mk(4, [])],
        ['仅含自环', mk(3, [[1, 1, 5], [2, 2, 100], [3, 3, 999]])],
        ['单节点图', mk(1, [])],
        ['重边压短直径', mk(3, [[1, 2, 100], [1, 2, 2], [2, 3, 100], [2, 3, 3]])],
        ['强连通环路', mk(5, [[1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6], [5, 1, 7]])],
        ['非连通取较大分量', mk(7, [[1, 2, 10], [2, 3, 20], [4, 5, 100], [6, 7, 15], [7, 6, 15]])],
        ['星形辐射图', mk(10, [[1, 2, 10], [1, 3, 25], [1, 4, 30], [5, 1, 40], [6, 1, 50], [7, 1, 60]])],
        ['有向长链防溢出', mk(30, buildChain(30, 1000000000, 1000000000, rng, true))],
        ['稀疏随机有向图', mk(20, uniqueEdgesDir(rng, 20, 45, 1, 500))],
        ['中等随机稠密图', mk(35, uniqueEdgesDir(rng, 35, 250, 1, 10000))],
        ['双大权分量', mk(40, [...uniqueEdgesDir(rng, 20, 60, 100000, 10000000), ...uniqueEdgesDir(rng, 20, 60, 100000, 10000000).map(([u, v, w]) => [u + 20, v + 20, w])])],
        ['大权长链百点', mk(100, buildChain(100, 900000000, 1000000000, rng, true))],
        ['百点随机稀疏图', mk(100, uniqueEdgesDir(rng, 100, 350, 1, 1000000))],
        ['百点随机高权压力', mk(100, uniqueEdgesDir(rng, 100, 950, 1, 1000000000))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('floyd-path-d');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'floyd-path',
      partNo: 4,
      grade: 7,
      title: 'Floyd：有向图最小正权环',
      desc: '给定一张 n 个点、m 条**带正权有向边**的图（允许重边与自环）。请你找出图中权值总和最小的**有向环**（至少包含 1 条边，因此自环本身也算一个环）。\n\n如果图中不存在任何有向环，输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行三个整数 u、v、w，表示一条从 u 到 v、权值为 w 的有向边。',
      output: '一行一个整数：最小有向环的边权总和；无环输出 `-1`。',
      range: '1 ≤ n ≤ 100，0 ≤ m ≤ 5000，1 ≤ u, v ≤ n，1 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long d[105][105];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i)
        for (int j = 1; j <= n; ++j)
            d[i][j] = INF;
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        if (w < d[u][v]) d[u][v] = w;
    }
    for (int k = 1; k <= n; ++k)
        for (int i = 1; i <= n; ++i) {
            if (d[i][k] >= INF) continue;
            for (int j = 1; j <= n; ++j) {
                if (d[k][j] >= INF) continue;
                if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
            }
        }
    long long ans = INF;
    for (int i = 1; i <= n; ++i)
        if (d[i][i] < ans) ans = d[i][i];
    if (ans >= INF / 2) cout << -1 << '\\n';
    else cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '和平时写 Floyd 不同，这里必须把对角线 `d[i][i]` 也初始化为 `INF`（而不是 0），这样 `d[i][i]` 才能代表「从 i 出发至少走一条边回到 i」的最短路径。',
        '由于所有边权为正，最短非空闭合路径一定是简单环（不会平白无故绕多余的圈）。读入自环 `u == v` 时用 `min(d[u][u], w)` 直接计入候选。',
        '跑完 Floyd 后取 `min_{1≤i≤n} d[i][i]`；若仍为 `INF`，说明全图是 DAG（无环），输出 `-1`。',
      ],
      cases: [
        ['简单三元有向环', mk(3, [[1, 2, 4], [2, 3, 5], [3, 1, 6]])],
        ['无环有向链', mk(4, [[1, 2, 1], [2, 3, 2], [3, 4, 3]])],
        ['自环直接胜出', mk(3, [[1, 2, 10], [2, 3, 10], [3, 1, 10], [2, 2, 7]])],
        ['重边构成最小二元环', mk(2, [[1, 2, 100], [1, 2, 3], [2, 1, 50], [2, 1, 4]])],
        ['单点无自环', mk(1, [])],
        ['单点有自环', mk(1, [[1, 1, 123456789]])],
        ['双环取较小', mk(6, [[1, 2, 10], [2, 3, 10], [3, 1, 10], [4, 5, 5], [5, 6, 6], [6, 4, 4]])],
        ['大环套小环', mk(5, [[1, 2, 2], [2, 3, 2], [3, 4, 2], [4, 5, 2], [5, 1, 2], [3, 1, 3]])],
        ['大 DAG 绝无环', mk(30, rng.dag(30, 180, 1, 1000))],
        ['大权环防 int 溢出', mk(15, [...buildChain(15, 1000000000, 1000000000, rng, true), [15, 1, 1000000000]])],
        ['带重边自环混合图', mk(12, [...uniqueEdgesDir(rng, 12, 40, 50, 200), [4, 4, 99], [7, 7, 15], [7, 7, 88]])],
        ['中等稀疏随机图', mk(25, uniqueEdgesDir(rng, 25, 60, 1, 500))],
        ['中等稠密随机图', mk(35, uniqueEdgesDir(rng, 35, 300, 1, 10000))],
        ['大权随机无自环图', mk(50, uniqueEdgesDir(rng, 50, 400, 100000000, 1000000000))],
        ['百点无环 DAG 压力', mk(100, rng.dag(100, 900, 1, 1000000))],
        ['百点唯一超长环', mk(100, [...buildChain(100, 500000000, 1000000000, rng, true), [100, 1, 1000000000]])],
        ['百点随机稀疏有向图', mk(100, uniqueEdgesDir(rng, 100, 280, 1, 1000000))],
        ['百点随机稠密压力', mk(100, uniqueEdgesDir(rng, 100, 950, 1, 1000000000))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('floyd-path-e');
    const mk = (n, times, edges, qs) => {
      const lines = [`${n} ${edges.length}`, times.join(' ')];
      for (const e of edges) lines.push(e.join(' '));
      lines.push(String(qs.length));
      for (const q of qs) lines.push(q.join(' '));
      return lines.join('\n');
    };
    const mkTimes = (n, lo, hi, r) => Array.from({ length: n }, () => r.int(lo, hi)).sort((a, b) => a - b);
    const mkQs = (n, q, maxT, r) => Array.from({ length: q }, () => [r.int(1, n), r.int(1, n), r.int(0, maxT)]).sort((a, b) => a[2] - b[2]);
    return makeProblem({
      parentSlug: 'floyd-path',
      partNo: 5,
      grade: 7,
      title: 'Floyd：依次开放中转站的动态查询',
      desc: '有 n 个站点（编号 `1..n`）和 m 条**无向**带权道路。每个站点 i 有一个修复完成时间 `t[i]`，保证 `t[1] ≤ t[2] ≤ ... ≤ t[n]`。在时刻 T，只有满足 `t[u] ≤ T` 的站点处于开放状态。\n\n给出 q 次询问，每次给出 `(x, y, T)`（T 按非降序给出），询问在时刻 T 仅允许经过**已开放站点**（包含起点 x 和终点 y）时，从 x 到 y 的最短距离；如果此时 x 或 y 尚未开放，或二者无法仅通过已开放站点连通，输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n第二行 n 个非降序整数 `t[1..n]`。\n接下来 m 行，每行三个整数 u、v、w，表示一条无向道路（可能有重边）。\n接下来一行一个整数 q。\n最后 q 行，每行三个整数 x、y、T，保证 T 非降序。',
      output: '共 q 行，每行一个整数：对应时刻的最短距离或 `-1`。',
      range: '1 ≤ n ≤ 100，0 ≤ m ≤ 5000，1 ≤ q ≤ 1000，0 ≤ t[i], T ≤ 10^9，0 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long d[105][105], t[105];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i) cin >> t[i];
    for (int i = 1; i <= n; ++i)
        for (int j = 1; j <= n; ++j)
            d[i][j] = (i == j ? 0 : INF);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        if (w < d[u][v]) d[u][v] = d[v][u] = w;
    }
    int q;
    cin >> q;
    int ptr = 1;
    while (q--) {
        int x, y;
        long long T;
        cin >> x >> y >> T;
        while (ptr <= n && t[ptr] <= T) {
            int k = ptr++;
            for (int i = 1; i <= n; ++i) {
                if (d[i][k] >= INF) continue;
                for (int j = 1; j <= n; ++j) {
                    if (d[k][j] >= INF) continue;
                    if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
                }
            }
        }
        if (t[x] > T || t[y] > T || d[x][y] >= INF / 2) cout << -1 << '\\n';
        else cout << d[x][y] << '\\n';
    }
    return 0;
}`,
      hints: [
        '由于站点开放时间 `t[1..n]` 与询问时间 `T` 均单调不降，只需维护指针 `ptr` 按顺序把所有 `t[k] ≤ T` 的站点 `k` 作为 Floyd 最外层中转点逐个「放开」。',
        '放开 `k` 时对全部 `1 ≤ i, j ≤ n` 做一次 `d[i][j] = min(d[i][j], d[i][k] + d[k][j])` 即可；尚未开放的站点不会提前作为中转点被使用，因此答案严格合法。',
        '回答询问时别忘了特判 `t[x] > T || t[y] > T`（包括 `x == y` 但该站点还没开放的情况！），此时必须输出 `-1`。',
      ],
      cases: [
        ['中转站按时解锁', mk(4, [1, 3, 5, 10], [[1, 2, 10], [1, 3, 2], [3, 2, 3], [2, 4, 4]], [[1, 2, 2], [1, 2, 3], [1, 2, 5], [1, 4, 10]])],
        ['起点终点未开放', mk(3, [5, 5, 8], [[1, 2, 2], [2, 3, 3]], [[1, 1, 4], [1, 2, 5], [1, 3, 6], [1, 3, 8]])],
        ['同刻批量开放', mk(4, [2, 2, 2, 5], [[1, 4, 100], [1, 2, 1], [2, 3, 1], [3, 4, 1]], [[1, 3, 1], [1, 3, 2], [1, 4, 4], [1, 4, 5]])],
        ['重边与零时刻', mk(3, [0, 0, 10], [[1, 2, 9], [1, 2, 2], [1, 3, 50], [2, 3, 1]], [[1, 2, 0], [1, 3, 5], [1, 3, 10], [2, 2, 0]])],
        ['单点边界测试', mk(1, [7], [], [[1, 1, 0], [1, 1, 6], [1, 1, 7], [1, 1, 100]])],
        ['全图无边', mk(5, [1, 2, 3, 4, 5], [], [[1, 1, 1], [1, 2, 5], [3, 5, 10], [5, 5, 4]])],
        ['绕远路随时间变短', mk(6, [0, 0, 2, 4, 6, 8], [[1, 2, 100], [1, 3, 1], [3, 2, 90], [3, 4, 1], [4, 2, 80], [4, 5, 1], [5, 2, 70], [5, 6, 1], [6, 2, 1]], [[1, 2, 0], [1, 2, 2], [1, 2, 4], [1, 2, 6], [1, 2, 8]])],
        ['两分量互不连通', mk(8, [1, 1, 2, 2, 3, 3, 4, 4], [[1, 2, 5], [2, 3, 5], [3, 4, 5], [5, 6, 2], [6, 7, 2], [7, 8, 2]], [[1, 4, 10], [1, 5, 10], [5, 8, 4], [5, 8, 3]])],
        ['大权长链防溢出', mk(30, mkTimes(30, 0, 100, rng), buildChain(30, 900000000, 1000000000, rng), [[1, 30, 50], [1, 30, 100], [5, 20, 80], [1, 2, 100]])],
        ['所有站点同时开放', mk(20, new Array(20).fill(50), uniqueEdgesUndir(rng, 20, 60, 1, 1000), mkQs(20, 40, 100, rng))],
        ['询问时间全超出最大值', mk(25, mkTimes(25, 0, 100, rng), uniqueEdgesUndir(rng, 25, 80, 1, 5000), Array.from({ length: 40 }, () => [rng.int(1, 25), rng.int(1, 25), rng.int(100, 200)]).sort((a, b) => a[2] - b[2]))],
        ['询问时间全早于开放', mk(20, mkTimes(20, 500, 1000, rng), uniqueEdgesUndir(rng, 20, 70, 1, 500), Array.from({ length: 30 }, () => [rng.int(1, 20), rng.int(1, 20), rng.int(0, 499)]).sort((a, b) => a[2] - b[2]))],
        ['中规模渐进随机', mk(35, mkTimes(35, 0, 200, rng), uniqueEdgesUndir(rng, 35, 150, 1, 10000), mkQs(35, 80, 220, rng))],
        ['较大规模非连通', mk(50, mkTimes(50, 0, 500, rng), rng.graph(50, 80, { connected: false, wLo: 1, wHi: 100000 }), mkQs(50, 100, 520, rng))],
        ['较大规模高权图', mk(60, mkTimes(60, 0, 1000000000, rng), uniqueEdgesUndir(rng, 60, 350, 1, 1000000000), mkQs(60, 120, 1000000000, rng))],
        ['百点同刻密集查询', mk(100, Array.from({ length: 100 }, (_, i) => Math.floor(i / 10) * 10), uniqueEdgesUndir(rng, 100, 600, 1, 100000), mkQs(100, 200, 100, rng))],
        ['百点严格递增时间', mk(100, Array.from({ length: 100 }, (_, i) => i * 10), uniqueEdgesUndir(rng, 100, 650, 1, 1000000), mkQs(100, 200, 1000, rng))],
        ['百点最大权值混合查询', mk(100, mkTimes(100, 0, 1000000000, rng), uniqueEdgesUndir(rng, 100, 750, 1, 1000000000), mkQs(100, 250, 1000000000, rng))],
        ['百点稀疏长链渐进', mk(100, Array.from({ length: 100 }, (_, i) => i), buildChain(100, 100000000, 1000000000, rng), mkQs(100, 200, 120, rng))],
        ['满规模综合压力测试', mk(100, mkTimes(100, 0, 1000000000, rng), uniqueEdgesUndir(rng, 100, 800, 0, 1000000000), mkQs(100, 280, 1000000000, rng))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 2. mst-kruskal (grade 7) ----------
function buildMstKruskal() {
  const P1 = (() => {
    const rng = makeRng('mst-kruskal');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'mst-kruskal',
      partNo: 1,
      grade: 7,
      title: '最小生成树：修最便宜的路',
      desc: '乡里有 n 个村子，候选道路有 m 条，每条道路连接两个村子并有一个修建造价 w。要求修完之后**任意两个村子都能互相连通**（可直接或间接到达），求最小总造价；如果无论如何也无法连通，输出 `-1`。\n\n使用 Kruskal 算法：将所有边按造价从小到大排序，依次用并查集判断两端点是否已经连通，未连通就修建。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行三个整数 u、v、w，表示一条无向候选道路及造价。可能存在重边或自环。',
      output: '一行一个整数：最小生成树的总造价；图不连通输出 `-1`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v ≤ n，0 ≤ w ≤ 10^9。\n总造价可能超出 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Edge {
    int u, v;
    long long w;
};

int fa[1005];

int findRoot(int x) {
    while (fa[x] != x) {
        fa[x] = fa[fa[x]];
        x = fa[x];
    }
    return x;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<Edge> e(m);
    for (int i = 0; i < m; ++i) cin >> e[i].u >> e[i].v >> e[i].w;
    sort(e.begin(), e.end(), [](const Edge& a, const Edge& b) { return a.w < b.w; });
    for (int i = 1; i <= n; ++i) fa[i] = i;
    long long total = 0;
    int used = 0;
    for (int i = 0; i < m && used < n - 1; ++i) {
        int ru = findRoot(e[i].u), rv = findRoot(e[i].v);
        if (ru == rv) continue;
        fa[ru] = rv;
        total += e[i].w;
        ++used;
    }
    if (used < n - 1) cout << -1 << '\\n';
    else cout << total << '\\n';
    return 0;
}`,
      hints: [
        '将所有边按边权升序排序，维护带路径压缩的并查集。',
        '每次取一条边 `(u, v, w)`，若 `find(u) != find(v)` 则合并并累加 `w`，同时计数器 `used++`；自环和重边都会被自然跳过。',
        '循环结束后检查 `used == n - 1`；单节点图 `n = 1` 时 `used = 0 == n - 1`，输出 `0`。',
      ],
      cases: [
        ['四村选三条路', mk(4, [[1, 2, 1], [2, 3, 2], [3, 4, 3], [1, 4, 10], [1, 3, 5]])],
        ['不连通输出负一', mk(4, [[1, 2, 3], [3, 4, 4]])],
        ['重边与自环过滤', mk(3, [[1, 1, 1], [1, 2, 10], [1, 2, 2], [2, 3, 8], [2, 3, 3]])],
        ['单点无边', mk(1, [])],
        ['单点带自环', mk(1, [[1, 1, 99]])],
        ['全等权边', mk(6, [[1, 2, 5], [2, 3, 5], [3, 4, 5], [4, 5, 5], [5, 6, 5], [1, 6, 5], [2, 5, 5]])],
        ['零权边全免费', mk(5, [[1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 5, 0], [1, 5, 100]])],
        ['大权长链防溢出', mk(30, buildChain(30, 900000000, 1000000000, rng))],
        ['仅差一条边不连通', mk(50, rng.wTree(50, 1, 1000).slice(0, 48))],
        ['中等规模随机连通', mk(100, uniqueEdgesUndir(rng, 100, 350, 1, 10000))],
        ['较大规模高权图', mk(400, uniqueEdgesUndir(rng, 400, 900, 100000, 1000000000))],
        ['千点稀疏连通压力', mk(1000, uniqueEdgesUndir(rng, 1000, 1100, 1, 1000000000))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('mst-kruskal-b');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'mst-kruskal',
      partNo: 2,
      grade: 7,
      title: '最小生成树：瓶颈边最小化',
      desc: '给定 n 个点和 m 条带权无向边。你想挑选一棵生成树连接所有节点，要求**这棵生成树中最贵的那条边（瓶颈边）尽量便宜**。求这个最小的瓶颈边权值。\n\n若图不连通输出 `-1`；若只有一个节点输出 `0`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行三个整数 u、v、w，表示一条无向边及权值。',
      output: '一行一个整数：生成树最大边权的最小值；不连通输出 `-1`；`n = 1` 输出 `0`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v ≤ n，0 ≤ w ≤ 10^9。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Edge {
    int u, v;
    long long w;
};

int fa[1005];

int findRoot(int x) {
    while (fa[x] != x) {
        fa[x] = fa[fa[x]];
        x = fa[x];
    }
    return x;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<Edge> e(m);
    for (int i = 0; i < m; ++i) cin >> e[i].u >> e[i].v >> e[i].w;
    sort(e.begin(), e.end(), [](const Edge& a, const Edge& b) { return a.w < b.w; });
    for (int i = 1; i <= n; ++i) fa[i] = i;
    long long mx = 0;
    int used = 0;
    for (int i = 0; i < m && used < n - 1; ++i) {
        int ru = findRoot(e[i].u), rv = findRoot(e[i].v);
        if (ru == rv) continue;
        fa[ru] = rv;
        if (e[i].w > mx) mx = e[i].w;
        ++used;
    }
    if (used < n - 1) cout << -1 << '\\n';
    else cout << mx << '\\n';
    return 0;
}`,
      hints: [
        '最小生成树本身也是「最小瓶颈生成树」——Kruskal 选出的最后一条边就是最小的瓶颈边权。',
        '每当 Kruskal 合并两个不同连通块时更新 `mx = max(mx, w)` 即可。',
        '别忘了特判不连通输出 `-1` 以及 `n = 1` 时没有选边输出 `0`。',
      ],
      cases: [
        ['绕开高价直达边', mk(4, [[1, 2, 3], [2, 3, 5], [3, 4, 4], [1, 4, 20]])],
        ['不连通图', mk(5, [[1, 2, 1], [2, 3, 2], [4, 5, 3]])],
        ['全重边选最轻', mk(3, [[1, 2, 100], [1, 2, 7], [2, 3, 9], [2, 3, 200]])],
        ['单点无边', mk(1, [])],
        ['单点带大权自环', mk(1, [[1, 1, 999999999]])],
        ['全零权边', mk(6, [[1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 5, 0], [5, 6, 0]])],
        ['一条关键高价桥边', mk(6, [[1, 2, 2], [2, 3, 2], [4, 5, 2], [5, 6, 2], [3, 4, 1000000000]])],
        ['环路剔除唯一重边', mk(5, [[1, 2, 10], [2, 3, 10], [3, 4, 10], [4, 5, 10], [5, 1, 99]])],
        ['等权星形图', mk(15, rng.wTree(15, 7, 7, 'star'))],
        ['链式断开不连通', mk(40, rng.wTree(40, 1, 100, 'chain').slice(0, 38))],
        ['中等规模随机图', mk(80, uniqueEdgesUndir(rng, 80, 300, 1, 50000))],
        ['较大规模带桥图', mk(200, [...uniqueEdgesUndir(rng, 100, 300, 1, 1000), ...uniqueEdgesUndir(rng, 100, 300, 1, 1000).map(([u, v, w]) => [u + 100, v + 100, w]), [50, 150, 500000000]])],
        ['五百点随机连通', mk(500, uniqueEdgesUndir(rng, 500, 1000, 1, 1000000000))],
        ['千点稀疏随机压力', mk(1000, uniqueEdgesUndir(rng, 1000, 1100, 1, 1000000000))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('mst-kruskal-c');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'mst-kruskal',
      partNo: 3,
      grade: 7,
      title: '最小生成树：按边权选出施工清单',
      desc: '有 n 个站点和 m 条候选无向道路（编号 `1..m`），每条道路有造价 w。执行 Kruskal 算法时，先按造价**升序**排序；**如果两条道路造价相同，编号小的排在前面优先考虑**。\n\n请你输出最终被选中修建的所有道路的原始编号，按**编号升序**排列。如果图不连通，输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，第 i 行三个整数 u、v、w，表示编号为 i 的道路。',
      output: '一行若干整数：被选中道路的编号（升序，空格分隔）；不连通输出 `-1`。',
      range: '2 ≤ n ≤ 300，0 ≤ m ≤ 5000，1 ≤ u, v ≤ n，0 ≤ w ≤ 10^9。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Edge {
    int u, v, id;
    long long w;
};

int fa[305];

int findRoot(int x) {
    while (fa[x] != x) {
        fa[x] = fa[fa[x]];
        x = fa[x];
    }
    return x;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<Edge> e(m);
    for (int i = 0; i < m; ++i) {
        cin >> e[i].u >> e[i].v >> e[i].w;
        e[i].id = i + 1;
    }
    sort(e.begin(), e.end(), [](const Edge& a, const Edge& b) {
        if (a.w != b.w) return a.w < b.w;
        return a.id < b.id;
    });
    for (int i = 1; i <= n; ++i) fa[i] = i;
    vector<int> chosen;
    for (int i = 0; i < m && (int)chosen.size() < n - 1; ++i) {
        int ru = findRoot(e[i].u), rv = findRoot(e[i].v);
        if (ru == rv) continue;
        fa[ru] = rv;
        chosen.push_back(e[i].id);
    }
    if ((int)chosen.size() < n - 1) {
        cout << -1 << '\\n';
        return 0;
    }
    sort(chosen.begin(), chosen.end());
    for (int i = 0; i < (int)chosen.size(); ++i) {
        if (i) cout << ' ';
        cout << chosen[i];
    }
    cout << '\\n';
    return 0;
}`,
      hints: [
        '在边结构体中额外保存原始编号 `id = i + 1`，排序比较器写双关键字：先比 `w`，再比 `id`。',
        '每选入一条边就把它的 `id` 放进 `chosen` 数组。',
        'Kruskal 结束后先判断 `chosen.size() < n - 1` 输出 `-1`；否则对 `chosen` 再次排序（按编号升序）后输出。',
      ],
      cases: [
        ['无平局标准图', mk(4, [[1, 4, 10], [1, 2, 1], [2, 3, 2], [3, 4, 3]])],
        ['等权按编号破平局', mk(3, [[1, 2, 5], [2, 3, 5], [1, 3, 5]])],
        ['重边等权选早出现', mk(3, [[1, 2, 4], [1, 2, 4], [2, 3, 7], [2, 3, 2]])],
        ['不连通输出负一', mk(4, [[1, 2, 1], [3, 4, 2]])],
        ['两点无边', mk(2, [])],
        ['两点仅自环', mk(2, [[1, 1, 1], [2, 2, 1]])],
        ['全部逆序给边', mk(6, [[5, 6, 1], [4, 5, 2], [3, 4, 3], [2, 3, 4], [1, 2, 5], [1, 6, 6]])],
        ['全等权五元完全图', mk(5, uniqueEdgesUndir(rng, 5, 10, 7, 7))],
        ['大量零权边混合', mk(8, shuffleEdges(rng, [[1, 2, 0], [2, 3, 0], [1, 3, 0], [3, 4, 1], [4, 5, 0], [5, 6, 0], [4, 6, 0], [6, 7, 2], [7, 8, 0], [1, 8, 5]]))],
        ['只有一棵树本身', mk(15, shuffleEdges(rng, rng.wTree(15, 1, 100)))],
        ['差一条边断开', mk(25, rng.wTree(25, 1, 100).slice(0, 23))],
        ['小规模双权值随机', mk(30, uniqueEdgesUndir(rng, 30, 120, 1, 3))],
        ['中等规模随机图', mk(60, uniqueEdgesUndir(rng, 60, 250, 1, 500))],
        ['较多平局百点图', mk(100, uniqueEdgesUndir(rng, 100, 400, 1, 5))],
        ['二百点大权随机', mk(200, uniqueEdgesUndir(rng, 200, 650, 1, 1000000000))],
        ['三百点满规模压力', mk(300, uniqueEdgesUndir(rng, 300, 950, 1, 1000000))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('mst-kruskal-d');
    const mk = (n, edges, must) => `${n} ${edges.length} ${must.length}\n${edges.length ? edgesToStr(edges) + '\n' : ''}${must.length ? must.join(' ') : ''}`.trimEnd();
    return makeProblem({
      parentSlug: 'mst-kruskal',
      partNo: 4,
      grade: 7,
      title: '最小生成树：保留必建路段的最小总价',
      desc: '城市规划中有 n 个节点和 m 条候选无向道路（编号 `1..m`），其中有 k 条道路因为政策原因**必须全部修建**（即使它们之间已经形成环，造价也要全部计入）。\n\n请你在此基础上再从剩余候选道路中挑选若干条，使得全城所有节点最终连通，且总造价最小。若无法连通，输出 `-1`。',
      input: '第一行三个整数 n、m、k。\n接下来 m 行，第 i 行三个整数 u、v、w，表示编号为 i 的无向道路及造价。\n若 k > 0，最后一行 k 个互不相同的整数，表示必须修建的道路编号（均在 `1..m` 内）。',
      output: '一行一个整数：包含全部必建路段且全图连通的最小总造价；无法连通输出 `-1`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，0 ≤ k ≤ m，1 ≤ u, v ≤ n，0 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Edge {
    int u, v;
    long long w;
    bool must;
};

int fa[1005];

int findRoot(int x) {
    while (fa[x] != x) {
        fa[x] = fa[fa[x]];
        x = fa[x];
    }
    return x;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, k;
    if (!(cin >> n >> m >> k)) return 0;
    vector<Edge> e(m);
    for (int i = 0; i < m; ++i) {
        cin >> e[i].u >> e[i].v >> e[i].w;
        e[i].must = false;
    }
    for (int i = 0; i < k; ++i) {
        int id;
        cin >> id;
        e[id - 1].must = true;
    }
    for (int i = 1; i <= n; ++i) fa[i] = i;
    long long total = 0;
    int comps = n;
    vector<Edge> opt;
    for (int i = 0; i < m; ++i) {
        if (e[i].must) {
            total += e[i].w;
            int ru = findRoot(e[i].u), rv = findRoot(e[i].v);
            if (ru != rv) {
                fa[ru] = rv;
                --comps;
            }
        } else {
            opt.push_back(e[i]);
        }
    }
    sort(opt.begin(), opt.end(), [](const Edge& a, const Edge& b) { return a.w < b.w; });
    for (int i = 0; i < (int)opt.size() && comps > 1; ++i) {
        int ru = findRoot(opt[i].u), rv = findRoot(opt[i].v);
        if (ru == rv) continue;
        fa[ru] = rv;
        total += opt[i].w;
        --comps;
    }
    if (comps > 1) cout << -1 << '\\n';
    else cout << total << '\\n';
    return 0;
}`,
      hints: [
        '第一步先把所有必建边全部计入总价 `total`，并在并查集中合并它们的端点（注意：即使端点已经连通形成环，造价依然要累加，只是不再减少连通块数 `comps`）。',
        '第二步把剩余的可选边按造价升序排序，运行标准 Kruskal，直到 `comps == 1`。',
        '最后检查 `comps > 1` 则说明无法连通，输出 `-1`；别忘了使用 `long long` 防止必建高价边叠加溢出。',
      ],
      cases: [
        ['强制修建昂贵边', mk(4, [[1, 2, 1], [2, 3, 2], [3, 4, 3], [1, 4, 100]], [4])],
        ['必建边本身成环', mk(3, [[1, 2, 10], [2, 3, 20], [1, 3, 30]], [1, 2, 3])],
        ['无必建边退化普通 MST', mk(4, [[1, 2, 5], [2, 3, 2], [3, 4, 4], [1, 4, 9]], [])],
        ['必建边含自环', mk(3, [[1, 1, 50], [1, 2, 3], [2, 3, 4], [1, 3, 10]], [1])],
        ['单点无边无必建', mk(1, [], [])],
        ['单点强制修自环', mk(1, [[1, 1, 777]], [1])],
        ['必建全图但仍不连通', mk(5, [[1, 2, 1], [2, 3, 2], [4, 5, 3]], [1, 2, 3])],
        ['必建边已让全图连通', mk(4, [[1, 2, 5], [2, 3, 6], [3, 4, 7], [1, 4, 1]], [1, 2, 3])],
        ['必建重边双重收费', mk(3, [[1, 2, 100], [1, 2, 200], [2, 3, 5]], [1, 2])],
        ['全零权混合必建', mk(6, [[1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 5, 0], [5, 6, 0], [1, 6, 10]], [6])],
        ['大权必建防溢出', mk(20, [...buildChain(20, 800000000, 1000000000, rng), [1, 20, 1000000000]], [20])],
        ['差一条边无法连通', mk(40, uniqueEdgesUndir(rng, 40, 38, 1, 100, false), [1, 2, 3])],
        ['小规模随机必建', mk(30, uniqueEdgesUndir(rng, 30, 100, 1, 1000), rng.perm(100).slice(0, 12))],
        ['中等规模随机半数必建', mk(80, uniqueEdgesUndir(rng, 80, 260, 1, 50000), rng.perm(260).slice(0, 40))],
        ['较大规模高权图', mk(200, uniqueEdgesUndir(rng, 200, 600, 1, 1000000000), rng.perm(600).slice(0, 50))],
        ['五百点少量必建', mk(500, uniqueEdgesUndir(rng, 500, 900, 1, 100000000), rng.perm(900).slice(0, 25))],
        ['五百点大量成环必建', mk(500, uniqueEdgesUndir(rng, 500, 950, 1, 1000000), rng.perm(950).slice(0, 300))],
        ['千点综合压力测试', mk(1000, uniqueEdgesUndir(rng, 1000, 1080, 1, 1000000000), rng.perm(1080).slice(0, 60))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('mst-kruskal-e');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'mst-kruskal',
      partNo: 5,
      grade: 7,
      title: '最小生成树：严格次小生成树',
      desc: '给定一张 n 个点、m 条无向带权边（可能有重边和自环）的图。设最小生成树的总权值为 `W`。请你求**严格大于 `W`** 的所有生成树中，总权值最小的那一棵的总权值（即**严格次小生成树**）。\n\n如果图不连通，或者不存在总权值严格大于 `W` 的生成树，输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行三个整数 u、v、w，表示一条无向边及权值。',
      output: '一行一个整数：严格次小生成树的总权值；不存在输出 `-1`。',
      range: '1 ≤ n ≤ 400，0 ≤ m ≤ 5000，1 ≤ u, v ≤ n，0 ≤ w ≤ 10^9。\n答案可能超过 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

struct Edge {
    int u, v;
    long long w;
    bool inMst;
};

int fa[405];
long long mx1[405][405], mx2[405][405];
vector<pair<int, long long>> g[405];

int findRoot(int x) {
    while (fa[x] != x) {
        fa[x] = fa[fa[x]];
        x = fa[x];
    }
    return x;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<Edge> e(m);
    for (int i = 0; i < m; ++i) {
        cin >> e[i].u >> e[i].v >> e[i].w;
        e[i].inMst = false;
    }
    sort(e.begin(), e.end(), [](const Edge& a, const Edge& b) { return a.w < b.w; });
    for (int i = 1; i <= n; ++i) fa[i] = i;
    long long mst = 0;
    int used = 0;
    for (int i = 0; i < m && used < n - 1; ++i) {
        int ru = findRoot(e[i].u), rv = findRoot(e[i].v);
        if (ru == rv) continue;
        fa[ru] = rv;
        e[i].inMst = true;
        mst += e[i].w;
        ++used;
        g[e[i].u].push_back(make_pair(e[i].v, e[i].w));
        g[e[i].v].push_back(make_pair(e[i].u, e[i].w));
    }
    if (used < n - 1) {
        cout << -1 << '\\n';
        return 0;
    }
    vector<int> st, par(n + 1);
    for (int r = 1; r <= n; ++r) {
        mx1[r][r] = -1;
        mx2[r][r] = -1;
        par[r] = 0;
        st.clear();
        st.push_back(r);
        while (!st.empty()) {
            int u = st.back();
            st.pop_back();
            for (int i = 0; i < (int)g[u].size(); ++i) {
                int v = g[u][i].first;
                long long w = g[u][i].second;
                if (v == par[u]) continue;
                par[v] = u;
                long long b1 = mx1[r][u], b2 = mx2[r][u];
                if (w > b1) { b2 = b1; b1 = w; }
                else if (w < b1 && w > b2) { b2 = w; }
                mx1[r][v] = b1;
                mx2[r][v] = b2;
                st.push_back(v);
            }
        }
    }
    long long ans = INF;
    for (int i = 0; i < m; ++i) {
        if (e[i].inMst || e[i].u == e[i].v) continue;
        int u = e[i].u, v = e[i].v;
        long long w = e[i].w;
        if (w > mx1[u][v]) {
            long long cand = mst - mx1[u][v] + w;
            if (cand < ans) ans = cand;
        } else if (mx2[u][v] != -1 && w > mx2[u][v]) {
            long long cand = mst - mx2[u][v] + w;
            if (cand < ans) ans = cand;
        }
    }
    if (ans >= INF / 2) cout << -1 << '\\n';
    else cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '严格次小生成树一定可以通过「在最小生成树中加入一条非树边 `e = (u, v, w)`，并删掉树上 `u` 到 `v` 路径上的一条边」得到。',
        '为了保证新权值严格大于 `W`，对每个起点 `r` 在 MST 上做一次 DFS，预处理路径 `(r, v)` 上的**最大值 `mx1[r][v]`** 与**严格次大值 `mx2[r][v]`**。',
        '枚举非树边（跳过自环）：若 `w > mx1[u][v]` 就替换 `mx1`；若 `w == mx1[u][v]` 且存在 `mx2[u][v] != -1` 就替换 `mx2`。注意全等权边图或原本就是一棵树的图都输出 `-1`。',
      ],
      cases: [
        ['经典四点换边', mk(4, [[1, 2, 1], [2, 3, 2], [3, 4, 3], [1, 3, 4], [2, 4, 5]])],
        ['相等最大值需用次大', mk(4, [[1, 2, 1], [2, 3, 5], [3, 4, 5], [1, 4, 5]])],
        ['全等权完全图无解', mk(4, [[1, 2, 7], [1, 3, 7], [1, 4, 7], [2, 3, 7], [2, 4, 7], [3, 4, 7]])],
        ['本身就是一棵树', mk(5, [[1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6]])],
        ['单点带自环无解', mk(1, [[1, 1, 10]])],
        ['图不连通无解', mk(5, [[1, 2, 1], [2, 3, 2], [1, 3, 3], [4, 5, 4]])],
        ['仅靠重边形成次小', mk(3, [[1, 2, 2], [1, 2, 5], [2, 3, 3], [2, 3, 10]])],
        ['跳过自环防误选', mk(3, [[1, 2, 1], [2, 3, 2], [1, 1, 1], [2, 2, 1], [1, 3, 10]])],
        ['必须跳过相等最大边', mk(5, [[1, 2, 2], [2, 3, 10], [3, 4, 10], [4, 5, 10], [1, 5, 10], [1, 3, 10], [2, 4, 11]])],
        ['零权边与正权非树边', mk(5, [[1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 5, 0], [1, 5, 1]])],
        ['大权长链防溢出', mk(30, [...buildChain(30, 800000000, 1000000000, rng), [1, 30, 1000000000]])],
        ['含重边三元差额', mk(4, [[1, 2, 1], [2, 3, 2], [3, 4, 3], [1, 2, 1], [2, 3, 2], [3, 4, 4]])],
        ['小规模两权值平局密集', mk(20, uniqueEdgesUndir(rng, 20, 80, 1, 2))],
        ['中等规模随机图', mk(50, uniqueEdgesUndir(rng, 50, 200, 1, 1000))],
        ['百点随机树加少量非树边', mk(100, [...rng.wTree(100, 1, 1000), ...Array.from({ length: 50 }, () => [rng.int(1, 50), rng.int(51, 100), rng.int(1, 1000)])])],
        ['百点全同权图加一条高权边', mk(100, [...rng.wTree(100, 5, 5), ...Array.from({ length: 60 }, () => [rng.int(1, 100), rng.int(1, 100), 5]), [1, 100, 6]])],
        ['二百点随机高权', mk(200, uniqueEdgesUndir(rng, 200, 600, 1, 1000000000))],
        ['三百点随机图', mk(300, uniqueEdgesUndir(rng, 300, 800, 1, 100000))],
        ['四百点链状压力', mk(400, [...rng.wTree(400, 10, 1000, 'chain'), ...Array.from({ length: 120 }, () => [rng.int(1, 400), rng.int(1, 400), rng.int(50, 2000)])])],
        ['四百点满规模压力', mk(400, uniqueEdgesUndir(rng, 400, 950, 1, 1000000000))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 3. topo-sort (grade 7) ----------
function buildTopoSort() {
  const P1 = (() => {
    const rng = makeRng('topo-sort');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'topo-sort',
      partNo: 1,
      grade: 7,
      title: '拓扑排序：先修课表',
      desc: '选课系统里有 n 门课（编号 `1..n`）和 m 条先修关系：`u v` 表示课 u 必须在课 v 之前修完。请你排出一张包含全部 n 门课的合法修课顺序。\n\n如果有多种合法顺序，请输出**字典序最小**的那一种。若存在循环依赖（有向环）导致无法修完所有课，输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行两个整数 u、v，表示 u 是 v 的先修课（可能有重复边或自环）。',
      output: '一行 n 个整数：字典序最小的合法拓扑序（空格分隔）；有环输出 `-1`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v ≤ n。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> adj(n + 1);
    vector<int> indeg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        ++indeg[v];
    }
    priority_queue<int, vector<int>, greater<int>> pq;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) pq.push(i);
    vector<int> order;
    while (!pq.empty()) {
        int u = pq.top();
        pq.pop();
        order.push_back(u);
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i];
            if (--indeg[v] == 0) pq.push(v);
        }
    }
    if ((int)order.size() != n) {
        cout << -1 << '\\n';
        return 0;
    }
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << order[i];
    }
    cout << '\\n';
    return 0;
}`,
      hints: [
        '用 Kahn 算法维护每个点的入度，把普通队列换成**小根堆** `priority_queue<int, vector<int>, greater<int>>`。',
        '每次从堆中取出编号最小的入度为 0 的课程，并把它的后继入度减 1；减到 0 时加入堆中。',
        '若最终出队课程数 `< n`，说明存在环（包括自环），输出 `-1`。',
      ],
      cases: [
        ['多解取字典序最小', mk(4, [[3, 1], [4, 2]])],
        ['简单二元环', mk(3, [[1, 2], [2, 1], [2, 3]])],
        ['无先修直接升序', mk(5, [])],
        ['单课无依赖', mk(1, [])],
        ['自环导致无解', mk(3, [[2, 2]])],
        ['重边不破坏正确性', mk(4, [[4, 1], [4, 1], [1, 3], [1, 3], [3, 2]])],
        ['逆序单链唯一解', mk(6, [[6, 5], [5, 4], [4, 3], [3, 2], [2, 1]])],
        ['深层链带晚解锁小点', mk(8, [[8, 7], [7, 6], [6, 1], [5, 4], [4, 2], [3, 2]])],
        ['局部环在非主干上', mk(7, [[1, 2], [2, 3], [4, 5], [5, 6], [6, 4]])],
        ['中等规模随机 DAG', mk(50, rng.shuffle(rng.dag(50, 180)))],
        ['五百点大 DAG 压力', mk(500, rng.shuffle(rng.dag(500, 1200)))],
        ['千点满规模 DAG', mk(1000, rng.shuffle(rng.dag(1000, 1800)))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('topo-sort-b');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'topo-sort',
      partNo: 2,
      grade: 7,
      title: '拓扑排序：每门课最早第几学期修',
      desc: '有 n 门课（编号 `1..n`）和 m 条先修关系：`u v` 表示 u 必须在 v **之前**的学期修完。每个学期可以同时修任意多门满足先修条件的课程，没有先修课的课程可以在第 1 学期修。\n\n请你求出每门课最早能在第几个学期修完；若存在环导致无法修完所有课，输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行两个整数 u、v，表示 u 是 v 的先修课。',
      output: '若无环，输出一行 n 个整数，第 i 个表示课程 i 的最早学期；若有环，输出 `-1`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v ≤ n。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> adj(n + 1);
    vector<int> indeg(n + 1, 0), sem(n + 1, 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        ++indeg[v];
    }
    queue<int> q;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) q.push(i);
    int cnt = 0;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        ++cnt;
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i];
            if (sem[u] + 1 > sem[v]) sem[v] = sem[u] + 1;
            if (--indeg[v] == 0) q.push(v);
        }
    }
    if (cnt != n) {
        cout << -1 << '\\n';
        return 0;
    }
    for (int i = 1; i <= n; ++i) {
        if (i > 1) cout << ' ';
        cout << sem[i];
    }
    cout << '\\n';
    return 0;
}`,
      hints: [
        '每门课的最早学期 `sem[v]` 等于它所有先修课 `u` 的 `max(sem[u]) + 1`；没有先修课时为 `1`。',
        '在 Kahn 拓扑排序出队 `u` 并遍历边 `u -> v` 时，顺手更新 `sem[v] = max(sem[v], sem[u] + 1)`。',
        '注意重边也要正常让 `indeg[v]` 减 1，若最终访问节点数 `< n` 则存在环输出 `-1`。',
      ],
      cases: [
        ['平行链汇合', mk(4, [[1, 2], [2, 4], [3, 4]])],
        ['无先修全第一学期', mk(5, [])],
        ['环导致无解', mk(3, [[1, 2], [2, 3], [3, 1]])],
        ['单点边界', mk(1, [])],
        ['单点自环', mk(1, [[1, 1]])],
        ['菱形依赖', mk(5, [[1, 2], [1, 3], [2, 4], [3, 5], [4, 5]])],
        ['重边汇聚', mk(3, [[1, 2], [1, 2], [2, 3], [2, 3], [1, 3]])],
        ['双分离不同深度', mk(8, [[1, 2], [2, 3], [3, 4], [4, 5], [6, 7], [7, 8]])],
        ['逆编号长链', mk(20, Array.from({ length: 19 }, (_, i) => [20 - i, 19 - i]))],
        ['局部成环大 DAG', mk(30, [...rng.dag(30, 80), [15, 10]])],
        ['中等规模随机 DAG', mk(80, rng.shuffle(rng.dag(80, 260)))],
        ['二百点随机分层', mk(200, rng.shuffle(rng.dag(200, 600)))],
        ['五百点长链 DAG', mk(500, rng.shuffle(buildChain(500, null, null, rng, true)))],
        ['千点满规模压力', mk(1000, rng.shuffle(rng.dag(1000, 1800)))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('topo-sort-c');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'topo-sort',
      partNo: 3,
      grade: 7,
      title: '拓扑排序：判断唯一合法顺序',
      desc: '给定 n 个任务和 m 条先后依赖关系 `u v`（u 必须在 v 之前完成）。请你判断拓扑排序的结果属于以下哪一种情况：\n\n1. 若存在有向环，输出 `CYCLE`；\n2. 若存在**唯一**的合法拓扑序，第一行输出 `UNIQUE`，第二行输出该顺序（空格分隔）；\n3. 若存在**不止一种**合法拓扑序，输出 `MULTIPLE`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行两个整数 u、v，表示 u 必须在 v 之前。',
      output: '按题目要求输出 `CYCLE`、`MULTIPLE`，或两行 `UNIQUE` 及其唯一顺序。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v ≤ n。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> adj(n + 1);
    vector<int> indeg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        ++indeg[v];
    }
    queue<int> q;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) q.push(i);
    vector<int> order;
    bool multi = false;
    while (!q.empty()) {
        if ((int)q.size() > 1) multi = true;
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i];
            if (--indeg[v] == 0) q.push(v);
        }
    }
    if ((int)order.size() != n) {
        cout << "CYCLE\\n";
    } else if (multi) {
        cout << "MULTIPLE\\n";
    } else {
        cout << "UNIQUE\\n";
        for (int i = 0; i < n; ++i) {
            if (i) cout << ' ';
            cout << order[i];
        }
        cout << '\\n';
    }
    return 0;
}`,
      hints: [
        'Kahn 算法的每一步队列里存放的都是「当前所有可以选的节点」。如果在某一步 `q.size() > 1`，说明这一步至少有两种选择，因此合法顺序不唯一。',
        '注意优先级：`CYCLE` 的判定必须优先于 `MULTIPLE`！因为图中可能前几步有分叉，但后面藏着一个环。',
        '当且仅当出队总数等于 `n` 且每一步队列大小始终恰好为 1 时，拓扑序才是 `UNIQUE`。',
      ],
      cases: [
        ['严格单链唯一解', mk(4, [[3, 1], [1, 4], [4, 2]])],
        ['存在分叉多种解', mk(4, [[1, 2], [1, 3], [2, 4], [3, 4]])],
        ['含环且入口分叉', mk(5, [[1, 2], [3, 4], [4, 5], [5, 3]])],
        ['单点唯一', mk(1, [])],
        ['单点自环成环', mk(1, [[1, 1]])],
        ['两点无边多解', mk(2, [])],
        ['唯一链加冗余前向边', mk(5, [[1, 2], [2, 3], [3, 4], [4, 5], [1, 3], [1, 5], [2, 4]])],
        ['重边构成唯一链', mk(4, [[2, 4], [2, 4], [4, 1], [1, 3], [1, 3]])],
        ['末尾才分叉', mk(6, [[1, 2], [2, 3], [3, 4], [4, 5], [4, 6]])],
        ['开头分叉末尾合流', mk(6, [[1, 3], [2, 3], [3, 4], [4, 5], [5, 6]])],
        ['隐蔽长环', mk(10, [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 4]])],
        ['随机乱序唯一百点链', (() => { const p = rng.perm(100); const es = []; for (let i = 0; i < 99; i++) es.push([p[i], p[i + 1]]); for (let i = 0; i < 200; i++) { const a = rng.int(0, 98), b = rng.int(a + 1, 99); es.push([p[a], p[b]]); } return mk(100, rng.shuffle(es)); })()],
        ['百点随机 DAG 多解', mk(100, rng.shuffle(rng.dag(100, 400)))],
        ['百点多解再加小环', mk(100, [...rng.dag(100, 200), [80, 20]])],
        ['五百点唯一链压力', (() => { const p = rng.perm(500); const es = []; for (let i = 0; i < 499; i++) es.push([p[i], p[i + 1]]); for (let i = 0; i < 600; i++) { const a = rng.int(0, 498), b = rng.int(a + 1, 499); es.push([p[a], p[b]]); } return mk(500, rng.shuffle(es)); })()],
        ['千点满规模 DAG', mk(1000, rng.shuffle(rng.dag(1000, 1800)))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('topo-sort-d');
    const mk = (n, edges, s, t) => makeGraphInput(n, edges, `${s} ${t}`);
    return makeProblem({
      parentSlug: 'topo-sort',
      partNo: 4,
      grade: 7,
      title: '拓扑排序：DAG 起点到终点方案数',
      desc: '给定一张 n 个点、m 条有向边的**有向无环图（DAG）**（允许重边，每条重边算作不同的路径），以及起点 s 和终点 t。\n\n请你计算从 s 出发走到 t 的不同有向路径条数，答案对 `1000000007` 取模。',
      input: '第一行四个整数 n、m、s、t。\n接下来 m 行，每行两个整数 u、v，表示一条从 u 到 v 的有向边。保证图中无环。',
      output: '一行一个整数：从 s 到 t 的不同路径数对 `1000000007` 取模。',
      range: '1 ≤ n ≤ 2000，0 ≤ m ≤ 10000，1 ≤ s, t, u, v ≤ n。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s, t;
    if (!(cin >> n >> m >> s >> t)) return 0;
    vector<vector<int>> adj(n + 1);
    vector<int> indeg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        ++indeg[v];
    }
    vector<long long> ways(n + 1, 0);
    ways[s] = 1;
    queue<int> q;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) q.push(i);
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i];
            ways[v] += ways[u];
            if (ways[v] >= MOD) ways[v] -= MOD;
            if (--indeg[v] == 0) q.push(v);
        }
    }
    cout << ways[t] % MOD << '\\n';
    return 0;
}`,
      hints: [
        '初始化 `ways[s] = 1`，其余为 `0`。注意：不能只把 `s` 放进入度队列！必须把**所有入度为 0 的点**都入队，否则 `s` 的前驱没被处理会导致后续节点永远无法入队。',
        '沿拓扑序转移：`ways[v] = (ways[v] + ways[u]) % MOD`。',
        '当 `s == t` 时，因为是 DAG 没有环能回到 `s`，答案自然是 `1`。',
      ],
      cases: [
        ['菱形两路汇合', mk(4, [[1, 2], [1, 3], [2, 4], [3, 4]], 1, 4)],
        ['s 前有无关前驱', mk(5, [[1, 2], [2, 3], [3, 4], [3, 5], [4, 5]], 2, 5)],
        ['重边按不同路计数', mk(3, [[1, 2], [1, 2], [2, 3], [2, 3], [2, 3]], 1, 3)],
        ['无法到达终点', mk(4, [[1, 2], [3, 4]], 1, 4)],
        ['起点终点相同', mk(5, [[1, 2], [2, 3], [3, 4], [4, 5]], 3, 3)],
        ['单点边界', mk(1, [], 1, 1)],
        ['反向无路', mk(4, [[1, 2], [2, 3], [3, 4]], 4, 1)],
        ['多层指数爆炸链', (() => { const es = []; for (let i = 1; i <= 18; i++) { const a = 2 * i - 1, b = 2 * i, c = 2 * i + 1; es.push([a, c], [b, c]); } for (let i = 1; i <= 17; i++) es.push([2 * i - 1, 2 * i + 2]); return mk(37, es, 1, 37); })()],
        ['双倍重边指数递增', (() => { const es = []; for (let i = 1; i < 35; i++) { es.push([i, i + 1], [i, i + 1]); } return mk(35, es, 1, 35); })()],
        ['中间节点无关支路', mk(10, [[1, 2], [2, 3], [1, 3], [3, 4], [4, 5], [6, 3], [7, 4], [5, 8], [5, 9], [8, 10]], 1, 5)],
        ['完全小 DAG（8 点）', mk(8, rng.dag(8, 28), 1, 8)],
        ['中等完全 DAG（18 点）', mk(18, rng.dag(18, 153), 1, 18)],
        ['百点随机 DAG', mk(100, rng.shuffle(rng.dag(100, 450)), 1, 100)],
        ['百点随机重边', mk(100, rng.shuffle([...rng.dag(100, 300), ...rng.dag(100, 300)]), 5, 95)],
        ['五百点稀疏 DAG', mk(500, rng.shuffle(rng.dag(500, 1200)), 1, 500)],
        ['千点随机 DAG', mk(1000, rng.shuffle(rng.dag(1000, 1800)), 1, 1000)],
        ['二千点单链无环', mk(2000, rng.shuffle(buildChain(2000, null, null, rng, true)), 1, 2000)],
        ['二千点满规模随机', mk(2000, rng.shuffle(rng.dag(2000, 1800)), 1, 2000)],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('topo-sort-e');
    const mk = (n, durs, edges) => `${n} ${edges.length}\n${durs.join(' ')}${edges.length ? '\n' + edgesToStr(edges) : ''}`;
    return makeProblem({
      parentSlug: 'topo-sort',
      partNo: 5,
      grade: 7,
      title: '拓扑排序：关键路径与最小总工期',
      desc: '一个工程包含 n 个任务（编号 `1..n`），每个任务 i 需要耗时 `dur[i]` 天完成。给出 m 条先后依赖关系 `u v`，表示任务 u 必须**全部完成后**，任务 v 才能开始。相互独立的任务可以并行进行。\n\n请你计算：\n1. 完成全部任务所需的最小总工期 `T`；\n2. 所有**关键任务**的编号（升序排列）。所谓关键任务，是指只要它的耗时增加 1 天，就会导致总工期 `T` 增加的任务。\n\n如果依赖关系中存在环，只输出一行 `-1`。',
      input: '第一行两个整数 n 和 m。\n第二行 n 个正整数 `dur[1..n]`。\n接下来 m 行，每行两个整数 u、v，表示 u 必须在 v 之前完成。',
      output: '若有环，输出一行 `-1`。\n否则第一行输出最小总工期 `T`；第二行按升序输出所有关键任务的编号（空格分隔）。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ dur[i] ≤ 10^9，1 ≤ u, v ≤ n。\n总工期请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<long long> dur(n + 1);
    for (int i = 1; i <= n; ++i) cin >> dur[i];
    vector<vector<int>> adj(n + 1), radj(n + 1);
    vector<int> indeg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        radj[v].push_back(u);
        ++indeg[v];
    }
    queue<int> q;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) q.push(i);
    vector<int> order;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i];
            if (--indeg[v] == 0) q.push(v);
        }
    }
    if ((int)order.size() != n) {
        cout << -1 << '\\n';
        return 0;
    }
    vector<long long> est(n + 1, 0), eft(n + 1, 0);
    long long total = 0;
    for (int i = 0; i < n; ++i) {
        int u = order[i];
        eft[u] = est[u] + dur[u];
        if (eft[u] > total) total = eft[u];
        for (int j = 0; j < (int)adj[u].size(); ++j) {
            int v = adj[u][j];
            if (eft[u] > est[v]) est[v] = eft[u];
        }
    }
    vector<long long> lft(n + 1, total), lst(n + 1, 0);
    for (int i = n - 1; i >= 0; --i) {
        int u = order[i];
        lst[u] = lft[u] - dur[u];
        for (int j = 0; j < (int)radj[u].size(); ++j) {
            int p = radj[u][j];
            if (lst[u] < lft[p]) lft[p] = lst[u];
        }
    }
    cout << total << '\\n';
    bool first = true;
    for (int i = 1; i <= n; ++i) {
        if (est[i] == lst[i]) {
            if (!first) cout << ' ';
            cout << i;
            first = false;
        }
    }
    cout << '\\n';
    return 0;
}`,
      hints: [
        '先跑一遍拓扑排序判环并得到拓扑序 `order`。按正向拓扑序算出每个任务的最早开始时间 `est[u]` 和最早完成时间 `eft[u] = est[u] + dur[u]`，总工期 `T = max(eft[u])`。',
        '再按**逆向**拓扑序在反图上算出最晚完成时间 `lft[u]`（初始均为 `T`）和最晚开始时间 `lst[u] = lft[u] - dur[u]`，并用 `lft[p] = min(lft[p], lst[u])` 更新前驱。',
        '任务 `u` 没有时间松弛（`est[u] == lst[u]`）当且仅当它是关键任务；注意可能同时有多条并行的关键路径，全部都要输出。',
      ],
      cases: [
        ['一条唯一关键路径', mk(4, [3, 5, 2, 4], [[1, 2], [1, 3], [2, 4], [3, 4]])],
        ['两条并行关键路径', mk(4, [3, 5, 5, 4], [[1, 2], [1, 3], [2, 4], [3, 4]])],
        ['并行独立取最长', mk(4, [2, 7, 7, 3], [])],
        ['依赖成环无解', mk(3, [1, 2, 3], [[1, 2], [2, 3], [3, 1]])],
        ['单任务边界', mk(1, [42], [])],
        ['单任务自环', mk(1, [42], [[1, 1]])],
        ['短链前置被长链支配', mk(6, [10, 1, 1, 2, 5, 100], [[1, 5], [2, 3], [3, 4], [4, 5], [5, 6]])],
        ['重边不干扰工期', mk(3, [4, 6, 8], [[1, 2], [1, 2], [2, 3], [1, 3]])],
        ['大权单链防溢出', mk(30, rng.arr(30, 900000000, 1000000000), buildChain(30, null, null, rng, true))],
        ['全体耗时相等随机网', mk(15, new Array(15).fill(10), rng.shuffle(rng.dag(15, 40)))],
        ['末尾多分支关键', mk(7, [5, 4, 3, 20, 20, 19, 20], [[1, 2], [2, 3], [3, 4], [3, 5], [3, 6], [3, 7]])],
        ['双分量并存关键', mk(8, [10, 20, 5, 15, 20, 10, 1, 1], [[1, 2], [3, 4], [5, 6], [7, 8]])],
        ['中规模局部成环', mk(40, rng.arr(40, 1, 1000), [...rng.dag(40, 100), [35, 5]])],
        ['中规模随机 AOE', mk(50, rng.arr(50, 1, 10000), rng.shuffle(rng.dag(50, 150)))],
        ['百点随机 AOE 高权', mk(100, rng.arr(100, 1, 1000000000), rng.shuffle(rng.dag(100, 350)))],
        ['二百点全等权长链', mk(200, new Array(200).fill(500000000), rng.shuffle(buildChain(200, null, null, rng, true)))],
        ['三百点多层菱形', (() => { const d = rng.arr(300, 10, 50); const es = []; for (let i = 1; i <= 290; i++) { es.push([i, i + 1]); if (i % 3 === 1 && i + 5 <= 300) es.push([i, i + 5]); } return mk(300, d, rng.shuffle(es)); })()],
        ['五百点随机 AOE', mk(500, rng.arr(500, 1, 100000), rng.shuffle(rng.dag(500, 1100)))],
        ['千点满规模随机 AOE', mk(1000, rng.arr(1000, 1, 1000000), rng.shuffle(rng.dag(1000, 1500)))],
        ['千点全并行等权', mk(1000, new Array(1000).fill(1000000000), [])],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 4. lis-linear (grade 7) ----------
function buildLisLinear() {
  const P1 = (() => {
    const rng = makeRng('lis-linear');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'lis-linear',
      partNo: 1,
      grade: 7,
      title: '线性 DP：最长上升子序列',
      desc: '给定一个长度为 n 的整数序列 `a[1..n]`。从序列中选出若干个数（可以跳过中间元素，但必须保持原有先后顺序），使它们**严格递增**（后一个严格大于前一个）。求这样的子序列最大长度。',
      input: '第一行一个整数 n。\n第二行 n 个整数 `a[1..n]`。',
      output: '一行一个整数：最长严格上升子序列（LIS）的长度。',
      range: '1 ≤ n ≤ 2000，−10^9 ≤ a[i] ≤ 10^9。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> tails;
    for (int i = 0; i < n; ++i) {
        long long x;
        cin >> x;
        auto it = lower_bound(tails.begin(), tails.end(), x);
        if (it == tails.end()) tails.push_back(x);
        else *it = x;
    }
    cout << tails.size() << '\\n';
    return 0;
}`,
      hints: [
        '朴素线性 DP：`dp[i]` 表示以第 i 个元素结尾的最长上升子序列长度，枚举 `j < i` 且 `a[j] < a[i]` 转移，时间复杂度 O(n²)。',
        '也可以用贪心 + 二分维护数组 `tails`，`tails[len-1]` 表示长度为 `len` 的上升子序列的最小结尾值，用 `lower_bound` 找第一个 `>= x` 的位置替换。',
        '注意严格上升时相等元素不能接在后面，序列也可能包含负数。',
      ],
      cases: [
        ['经典小样例', mk([1, 3, 2, 4, 5])],
        ['全相等严格上升为 1', mk([7, 7, 7, 7, 7])],
        ['含负数序列', mk([-5, -2, -8, -1, 0, -3, 4])],
        ['单元素', mk([42])],
        ['严格递减', mk([10, 8, 6, 4, 2, 0, -2])],
        ['严格递增', mk([-10, -5, 0, 5, 10, 15, 20])],
        ['锯齿交替', mk([1, 10, 2, 9, 3, 8, 4, 7, 5, 6])],
        ['极值边界', mk([-1000000000, 0, 1000000000, -1000000000, 1000000000])],
        ['小规模随机', mk(rng.arr(20, -50, 50))],
        ['中等随机含大量重复', mk(rng.arr(200, 1, 15))],
        ['较大随机无重复', mk(rng.perm(800))],
        ['满规模随机测试', mk(rng.arr(2000, -1000000000, 1000000000))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('lis-linear-b');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'lis-linear',
      partNo: 2,
      grade: 7,
      title: '线性 DP：最长不下降子序列',
      desc: '给定一个长度为 n 的整数序列 `a[1..n]`。请你求出最长的**不下降子序列**（LNDS）的长度，即保持原有先后顺序，并满足选出的相邻两项满足 `b[k] ≤ b[k+1]`（允许相等）。',
      input: '第一行一个整数 n。\n第二行 n 个整数 `a[1..n]`。',
      output: '一行一个整数：最长不下降子序列的长度。',
      range: '1 ≤ n ≤ 2000，−10^9 ≤ a[i] ≤ 10^9。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> tails;
    for (int i = 0; i < n; ++i) {
        long long x;
        cin >> x;
        auto it = upper_bound(tails.begin(), tails.end(), x);
        if (it == tails.end()) tails.push_back(x);
        else *it = x;
    }
    cout << tails.size() << '\\n';
    return 0;
}`,
      hints: [
        '与严格上升相比，不下降子序列允许相等，因此朴素 DP 把条件 `a[j] < a[i]` 改为 `a[j] <= a[i]`。',
        '若使用二分优化，把 `lower_bound` 改成 `upper_bound`（找第一个严格大于 `x` 的位置替换）。',
        '全相等序列的答案等于序列长度 `n`。',
      ],
      cases: [
        ['相等元素可连续', mk([2, 2, 1, 2, 3, 3, 2])],
        ['全相等等于长度', mk([9, 9, 9, 9, 9, 9])],
        ['严格递减为 1', mk([100, 50, 20, 0, -10, -50])],
        ['单元素', mk([-999])],
        ['两元素相等', mk([5, 5])],
        ['阶梯平台上升', mk([1, 1, 1, 2, 2, 0, 3, 3, 3, 3])],
        ['负数与零混合', mk([-5, -5, -6, -4, -4, -4, -1, -1, 0])],
        ['先降后平再升', mk([10, 9, 8, 1, 1, 1, 2, 2, 3, 3])],
        ['小规模随机', mk(rng.arr(25, -5, 5))],
        ['二值序列测试', mk(rng.arr(100, 0, 1))],
        ['中等重复密度', mk(rng.arr(300, -10, 10))],
        ['较大规模排列', mk(rng.perm(800))],
        ['满规模全相等', mk(new Array(2000).fill(1000000000))],
        ['满规模随机测试', mk(rng.arr(2000, -1000000000, 1000000000))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('lis-linear-c');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'lis-linear',
      partNo: 3,
      grade: 7,
      title: '线性 DP：最长先升后降子序列',
      desc: '给定一个长度为 n 的整数序列 `a[1..n]`。请你选出一个子序列，使其先**严格上升**到一个峰顶，再从峰顶**严格下降**（允许峰顶位于子序列的首端或尾端，即纯上升或纯下降也算合法）。\n\n求这样的子序列最大长度。',
      input: '第一行一个整数 n。\n第二行 n 个整数 `a[1..n]`。',
      output: '一行一个整数：最长先升后降子序列的长度。',
      range: '1 ≤ n ≤ 1500，−10^9 ≤ a[i] ≤ 10^9。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    vector<int> L(n, 1), R(n, 1);
    for (int i = 0; i < n; ++i)
        for (int j = 0; j < i; ++j)
            if (a[j] < a[i] && L[j] + 1 > L[i]) L[i] = L[j] + 1;
    for (int i = n - 1; i >= 0; --i)
        for (int j = n - 1; j > i; --j)
            if (a[j] < a[i] && R[j] + 1 > R[i]) R[i] = R[j] + 1;
    int ans = 0;
    for (int i = 0; i < n; ++i)
        if (L[i] + R[i] - 1 > ans) ans = L[i] + R[i] - 1;
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '枚举峰顶位置 `i`：左边是以 `i` 结尾的最长严格上升子序列 `L[i]`，右边是以 `i` 开头的最长严格下降子序列 `R[i]`。',
        '反着求一遍 LIS 就是以 `i` 开头的最长严格下降子序列 `R[i]`。',
        '拼起来时峰顶 `i` 被计算了两次，所以以 `i` 为峰顶的最大长度是 `L[i] + R[i] - 1`。',
      ],
      cases: [
        ['经典山峰形', mk([1, 4, 2, 5, 3, 2, 1])],
        ['纯严格上升', mk([1, 2, 3, 4, 5])],
        ['纯严格下降', mk([9, 7, 5, 3, 1])],
        ['全相等为 1', mk([8, 8, 8, 8, 8])],
        ['单元素', mk([0])],
        ['谷底形', mk([10, 5, 1, 5, 10])],
        ['双峰取较长', mk([1, 3, 5, 2, 1, 2, 4, 6, 8, 5, 3, 1])],
        ['含相等峰顶不可重复', mk([1, 2, 5, 5, 2, 1])],
        ['负数山峰', mk([-10, -5, -1, -3, -7, -20])],
        ['交替波浪', mk([1, 10, 2, 9, 3, 8, 4, 7, 5, 6, 4, 3, 2, 1])],
        ['小规模随机', mk(rng.arr(25, -20, 20))],
        ['先升后降完整序列', mk([...Array.from({ length: 100 }, (_, i) => i), ...Array.from({ length: 100 }, (_, i) => 99 - i)])],
        ['中等重复密度', mk(rng.arr(200, 1, 20))],
        ['随机排列五百', mk(rng.perm(500))],
        ['大规模山谷形', mk([...Array.from({ length: 600 }, (_, i) => 600 - i), ...Array.from({ length: 600 }, (_, i) => i + 1)])],
        ['满规模随机测试', mk(rng.arr(1500, -1000000000, 1000000000))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('lis-linear-d');
    const mk = (a, w) => `${a.length}\n${a.join(' ')}\n${w.join(' ')}`;
    return makeProblem({
      parentSlug: 'lis-linear',
      partNo: 4,
      grade: 7,
      title: '线性 DP：带权最长上升子序列',
      desc: '给定 n 个元素，第 i 个元素有两个属性：值 `a[i]` 和权值 `w[i]`（权值**可为负数**）。\n\n请你选出一个**非空**子序列，要求选出元素的 `a` 值**严格上升**，并且它们的 `w` 值之和尽可能大。输出这个最大权值总和。',
      input: '第一行一个整数 n。\n第二行 n 个整数 `a[1..n]`。\n第三行 n 个整数 `w[1..n]`。',
      output: '一行一个整数：最大权值总和。',
      range: '1 ≤ n ≤ 1500，−10^9 ≤ a[i], w[i] ≤ 10^9。\n答案可能超出 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n), w(n), dp(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    for (int i = 0; i < n; ++i) cin >> w[i];
    long long ans = -(long long)4e18;
    for (int i = 0; i < n; ++i) {
        dp[i] = w[i];
        for (int j = 0; j < i; ++j) {
            if (a[j] < a[i] && dp[j] + w[i] > dp[i]) dp[i] = dp[j] + w[i];
        }
        if (dp[i] > ans) ans = dp[i];
    }
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '令 `dp[i]` 表示**必须以第 i 个元素结尾**的严格上升子序列最大权值和，初值为 `dp[i] = w[i]`（单独选自己）。',
        '对每个 `j < i`，若 `a[j] < a[i]`，则尝试用 `dp[j] + w[i]` 更新 `dp[i]`（如果 `dp[j]` 是负数，不会优于只选 `w[i]`，自动被跳过）。',
        '因为要求子序列非空且全权值可能为负，`ans` 的初值要设为极小负数（如 `-4e18`），不能设为 `0`！',
      ],
      cases: [
        ['放弃更长选高权', mk([1, 2, 3, 10], [1, 1, 1, 100])],
        ['全负权取最大单个', mk([1, 2, 3, 4], [-5, -2, -8, -3])],
        ['跳过中间负权点', mk([1, 2, 3, 4], [10, -100, 10, 10])],
        ['相等值不可接续', mk([5, 5, 5], [10, 20, 30])],
        ['单元素负权', mk([7], [-999999999])],
        ['单元素正权', mk([-7], [999999999])],
        ['正权累加防溢出', mk(Array.from({ length: 10 }, (_, i) => i + 1), new Array(10).fill(1000000000))],
        ['严格递减选最大权', mk([10, 8, 6, 4, 2], [3, 50, 12, 99, 7])],
        ['小权长链击败大单点', mk([1, 2, 3, 4, 5, 6, 100], [20, 20, 20, 20, 20, 20, 119])],
        ['零权混合', mk([1, 2, 3, 4, 5], [0, -1, 0, -2, 0])],
        ['小规模随机正负权', mk(rng.arr(20, -10, 10), rng.arr(20, -50, 50))],
        ['大量重复值高正权', mk(rng.arr(100, 1, 5), rng.arr(100, 1, 1000000))],
        ['中等全负权随机', mk(rng.arr(200, -100, 100), rng.arr(200, -1000000000, -1))],
        ['中等正负随机', mk(rng.arr(300, -1000, 1000), rng.arr(300, -1000000, 1000000))],
        ['较大规模排列全正', mk(rng.perm(600), rng.arr(600, 100000000, 1000000000))],
        ['大规模严格递增正权', mk(Array.from({ length: 800 }, (_, i) => i), rng.arr(800, 100000000, 1000000000))],
        ['大规模高重复随机', mk(rng.arr(1000, 1, 20), rng.arr(1000, -1000000, 1000000))],
        ['千点满规模综合压力', mk(rng.arr(1000, -1000000000, 1000000000), rng.arr(1000, -1000000000, 1000000000))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('lis-linear-e');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'lis-linear',
      partNo: 5,
      grade: 7,
      title: '线性 DP：最长上升子序列长度与方案数',
      desc: '给定一个长度为 n 的整数序列 `a[1..n]`。请同时求出：\n\n1. 最长**严格上升**子序列的长度 `L`；\n2. 长度恰好为 `L` 的**不同下标子序列**个数（即使数值组合相同，只要选出的下标集合不同就算不同方案），答案对 `1000000007` 取模。',
      input: '第一行一个整数 n。\n第二行 n 个整数 `a[1..n]`。',
      output: '一行两个整数 `L` 和方案数（对 `1000000007` 取模），用空格隔开。',
      range: '1 ≤ n ≤ 1500，−10^9 ≤ a[i] ≤ 10^9。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n), cnt(n, 1);
    vector<int> len(n, 1);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int best = 0;
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < i; ++j) {
            if (a[j] < a[i]) {
                if (len[j] + 1 > len[i]) {
                    len[i] = len[j] + 1;
                    cnt[i] = cnt[j];
                } else if (len[j] + 1 == len[i]) {
                    cnt[i] += cnt[j];
                    if (cnt[i] >= MOD) cnt[i] -= MOD;
                }
            }
        }
        if (len[i] > best) best = len[i];
    }
    long long ways = 0;
    for (int i = 0; i < n; ++i) {
        if (len[i] == best) {
            ways += cnt[i];
            if (ways >= MOD) ways -= MOD;
        }
    }
    cout << best << ' ' << ways << '\\n';
    return 0;
}`,
      hints: [
        '对每个位置 `i` 同时维护两个值：以 `i` 结尾的最长严格上升子序列长度 `len[i]`，以及达到该长度的方案数 `cnt[i]`（初值均为 1）。',
        '当 `j < i` 且 `a[j] < a[i]` 时：若 `len[j] + 1 > len[i]` 则覆盖 `len[i]` 和 `cnt[i] = cnt[j]`；若相等则累加 `cnt[i] = (cnt[i] + cnt[j]) % MOD`。',
        '最后遍历所有位置，把所有满足 `len[i] == best` 的 `cnt[i]` 相加取模即可。',
      ],
      cases: [
        ['两条等长上升子序列', mk([1, 3, 5, 4, 7])],
        ['全相等方案数等于 n', mk([2, 2, 2, 2, 2])],
        ['严格递减长度 1', mk([9, 7, 5, 3, 1])],
        ['严格递增唯一方案', mk([1, 2, 3, 4, 5, 6])],
        ['单元素', mk([100])],
        ['重复数字产生多解', mk([1, 1, 2, 2, 3, 3])],
        ['指数爆炸分层构造', mk(Array.from({ length: 40 }, (_, i) => Math.floor(i / 2) * 10 + (1 - (i % 2))))],
        ['大指数分层触发取模', mk(Array.from({ length: 80 }, (_, i) => Math.floor(i / 2) * 10 + (1 - (i % 2))))],
        ['三元分层触发取模', mk(Array.from({ length: 90 }, (_, i) => Math.floor(i / 3) * 10 + (2 - (i % 3))))],
        ['负数与极值', mk([-1000000000, -1000000000, 0, 0, 1000000000, 1000000000])],
        ['锯齿组合', mk([1, 3, 2, 4, 3, 5, 4, 6, 5, 7])],
        ['小规模随机', mk(rng.arr(20, 1, 8))],
        ['中等重复值随机', mk(rng.arr(150, 1, 10))],
        ['中等排列随机', mk(rng.perm(250))],
        ['二百层二元倍增', mk(Array.from({ length: 200 }, (_, i) => Math.floor(i / 2) * 10 + (1 - (i % 2))))],
        ['较高重复值五百', mk(rng.arr(500, 1, 30))],
        ['随机千点排列', mk(rng.perm(1000))],
        ['千点中等值域', mk(rng.arr(1000, 1, 25))],
        ['满规模全相等', mk(new Array(1500).fill(-7))],
        ['满规模随机压力', mk(rng.arr(1500, -1000000000, 1000000000))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 5. knapsack-full (grade 7) ----------
function buildKnapsackFull() {
  const P1 = (() => {
    const rng = makeRng('knapsack-full');
    const mk = (V, items) => `${items.length} ${V}\n${items.map((x) => x.join(' ')).join('\n')}`;
    const gen = (n, wLo, wHi, vLo, vHi) => Array.from({ length: n }, () => [rng.int(wLo, wHi), rng.int(vLo, vHi)]);
    return makeProblem({
      parentSlug: 'knapsack-full',
      partNo: 1,
      grade: 7,
      title: '完全背包：每种物资无限件',
      desc: '仓库里有 n 种物资，第 i 种每件重 `w[i]` 千克、价值 `v[i]` 元，**每种物资的数量无限多**。一个箱子最多装 V 千克，求箱子能装下的最大总价值。',
      input: '第一行两个整数 n 和 V。\n接下来 n 行，每行两个整数 `w[i]` 和 `v[i]`。',
      output: '一行一个整数：最大总价值。',
      range: '1 ≤ n ≤ 200，1 ≤ V ≤ 5000，1 ≤ w[i] ≤ 5000，0 ≤ v[i] ≤ 10^9。\n答案可能超出 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, 0);
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = w; j <= V; ++j)
            if (dp[j - w] + v > dp[j]) dp[j] = dp[j - w] + v;
    }
    cout << dp[V] << '\\n';
    return 0;
}`,
      hints: [
        '完全背包与 01 背包唯一的区别是内层容量循环方向：**正序** `for (j = w; j <= V; j++)`。',
        '正序遍历时，`dp[j - w]` 可能已经包含当前物资，因此同一物资会被自然地重复选取任意多次。',
        '注意单个物品重量 `w` 可能大于 `V`，此时循环自动不执行；总价值可能很大，记得使用 `long long`。',
      ],
      cases: [
        ['经典小样例', mk(10, [[2, 3], [3, 5], [7, 11]])],
        ['所有物资都装不下', mk(5, [[6, 10], [8, 20], [10, 30]])],
        ['性价比反直觉组合', mk(11, [[6, 10], [4, 6], [5, 8]])],
        ['单种物资整除', mk(100, [[7, 13]])],
        ['全零价值', mk(50, [[1, 0], [3, 0], [5, 0]])],
        ['高价值防 int 溢出', mk(5000, [[1, 1000000000]])],
        ['重复同重取高价', mk(20, [[5, 10], [5, 12], [5, 9], [4, 8]])],
        ['小容量多种物资', mk(15, gen(12, 1, 10, 1, 50))],
        ['重量略大干扰项', mk(30, gen(15, 25, 40, 100, 500))],
        ['中等规模随机', mk(500, gen(60, 5, 120, 1, 100000))],
        ['较大规模高价值', mk(2000, gen(120, 3, 300, 1, 1000000000))],
        ['满规模压力测试', mk(5000, gen(200, 1, 500, 1, 1000000000))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('knapsack-full-b');
    const mk = (V, items) => `${items.length} ${V}\n${items.map((x) => x.join(' ')).join('\n')}`;
    const gen = (n, wLo, wHi, vLo, vHi) => Array.from({ length: n }, () => [rng.int(wLo, wHi), rng.int(vLo, vHi)]);
    return makeProblem({
      parentSlug: 'knapsack-full',
      partNo: 2,
      grade: 7,
      title: '完全背包：恰好装满的最大价值',
      desc: '仓库里有 n 种物资，每种无限件，第 i 种每件重 `w[i]` 千克、价值 `v[i]` 元。箱子容量为 V 千克，要求装入物资的总重量**恰好等于 V**。\n\n求此时能获得的最大总价值；如果无论怎么组合都凑不出正好 V 千克，输出 `-1`。',
      input: '第一行两个整数 n 和 V。\n接下来 n 行，每行两个整数 `w[i]` 和 `v[i]`。',
      output: '一行一个整数：恰好装满的最大总价值；无法凑出输出 `-1`。',
      range: '1 ≤ n ≤ 200，1 ≤ V ≤ 5000，1 ≤ w[i] ≤ 5000，0 ≤ v[i] ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long NEG = -(long long)4e18;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, NEG);
    dp[0] = 0;
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = w; j <= V; ++j)
            if (dp[j - w] > NEG / 2 && dp[j - w] + v > dp[j]) dp[j] = dp[j - w] + v;
    }
    if (dp[V] <= NEG / 2) cout << -1 << '\\n';
    else cout << dp[V] << '\\n';
    return 0;
}`,
      hints: [
        '要求「恰好装满」时，初始化 `dp[0] = 0`，其余 `dp[1..V]` 设为负无穷（如 `-4e18`），表示暂时不可达。',
        '转移前先检查 `dp[j - w]` 是可达状态，再用 `dp[j - w] + v` 更新 `dp[j]`。',
        '因为价值允许为 `0`，判无解不能看 `dp[V] == 0`，而要看 `dp[V] <= NEG / 2`。',
      ],
      cases: [
        ['可以恰好装满', mk(10, [[3, 5], [4, 7], [7, 15]])],
        ['全偶数凑不出奇数', mk(9, [[2, 5], [4, 12], [6, 20]])],
        ['零价值也能合法装满', mk(6, [[2, 0], [3, 0]])],
        ['单件恰好匹配', mk(15, [[15, 999]])],
        ['单件超重无解', mk(10, [[11, 100]])],
        ['鸡麦金定理不可凑', mk(11, [[3, 10], [7, 20]])],
        ['牺牲单价换恰好填满', mk(12, [[5, 100], [4, 10], [6, 15]])],
        ['高价值防 int 溢出', mk(5000, [[1, 1000000000]])],
        ['大奇数凑不出', mk(4999, [[2, 5], [4, 10], [6, 15], [100, 1000]])],
        ['重 200 与 300 凑 4900', mk(4900, [[200, 1000], [300, 1600]])],
        ['中等规模随机', mk(400, gen(50, 3, 80, 0, 50000))],
        ['较大规模高价值', mk(2000, gen(120, 10, 400, 1, 1000000000))],
        ['稀疏大重不可达', mk(4997, [[10, 100], [20, 200], [50, 600], [100, 1300]])],
        ['满规模压力测试', mk(5000, gen(200, 1, 500, 1, 1000000000))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('knapsack-full-c');
    const mk = (V, coins) => `${coins.length} ${V}\n${coins.join(' ')}`;
    return makeProblem({
      parentSlug: 'knapsack-full',
      partNo: 3,
      grade: 7,
      title: '完全背包：凑出指定金额的方案数',
      desc: '有 n 种面额**互不相同**的硬币，每种硬币数量无限。你要凑出总金额 V，求有多少种不同的**组合**方式（不考虑顺序，例如 `1+2` 与 `2+1` 算同一种方案）。\n\n答案对 `1000000007` 取模。',
      input: '第一行两个整数 n 和 V。\n第二行 n 个互不相同的正整数，表示每种硬币的面额。',
      output: '一行一个整数：凑出金额 V 的组合方案数对 `1000000007` 取模。',
      range: '1 ≤ n ≤ 200，0 ≤ V ≤ 5000，1 ≤ c[i] ≤ 5000。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, 0);
    dp[0] = 1;
    for (int i = 0; i < n; ++i) {
        int c;
        cin >> c;
        for (int j = c; j <= V; ++j) {
            dp[j] += dp[j - c];
            if (dp[j] >= MOD) dp[j] -= MOD;
        }
    }
    cout << dp[V] << '\\n';
    return 0;
}`,
      hints: [
        '初始化 `dp[0] = 1`（什么都不选也算 1 种凑出 0 的方案）。',
        '循环顺序非常关键：**外层枚举硬币，内层正序枚举金额**，这样算出来的是无序组合数（若反过来枚举则会变成有序排列数！）。',
        '每次累加时对 `1000000007` 取模即可，无需担心溢出。',
      ],
      cases: [
        ['经典 1-2-5 凑 5', mk(5, [1, 2, 5])],
        ['无法凑出输出 0', mk(3, [2, 4, 6])],
        ['目标金额为 0', mk(0, [1, 5, 10])],
        ['单面额整除', mk(100, [5])],
        ['单面额不能整除', mk(101, [5])],
        ['凑 10 的常见面额', mk(10, [1, 2, 5, 10])],
        ['大面额全超过 V', mk(10, [11, 20, 50, 100])],
        ['1 到 10 凑 30', mk(30, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])],
        ['触发取模大组合数', mk(300, Array.from({ length: 20 }, (_, i) => i + 1))],
        ['仅含大素数面额', mk(500, [17, 19, 23, 29, 31, 37, 41, 43])],
        ['打乱输入顺序仍相等', mk(100, rng.shuffle([1, 2, 3, 5, 7, 11, 13, 17, 19, 23]))],
        ['中等随机面额', mk(1000, rng.sortedArr(30, 1, 150, true))],
        ['较大规模 1..50 凑 2000', mk(2000, Array.from({ length: 50 }, (_, i) => i + 1))],
        ['大偶数凑奇数', mk(4999, rng.sortedArr(100, 1, 500, true).map((x) => x * 2))],
        ['较大随机面额', mk(3500, rng.sortedArr(100, 1, 400, true))],
        ['满规模压力测试', mk(5000, rng.sortedArr(200, 1, 500, true))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('knapsack-full-d');
    const mk = (V, items) => `${items.length} ${V}\n${items.map((x) => x.join(' ')).join('\n')}`;
    const gen = (n, wLo, wHi, vLo, vHi, cLo, cHi) => Array.from({ length: n }, () => [rng.int(wLo, wHi), rng.int(vLo, vHi), rng.int(cLo, cHi)]);
    return makeProblem({
      parentSlug: 'knapsack-full',
      partNo: 4,
      grade: 7,
      title: '多重背包：二进制拆分求最大价值',
      desc: '有 n 种物资，第 i 种每件重 `w[i]` 千克、价值 `v[i]` 元，**最多可以拿 `c[i]` 件**。一个箱子容量为 V 千克，求能装下的最大总价值。\n\n直接按件数展开复杂度过高，请使用**二进制拆分**将其转化为 O(n log c) 件 01 背包物品求解。',
      input: '第一行两个整数 n 和 V。\n接下来 n 行，每行三个整数 `w[i]`、`v[i]`、`c[i]`。',
      output: '一行一个整数：最大总价值。',
      range: '1 ≤ n ≤ 150，1 ≤ V ≤ 5000，1 ≤ w[i] ≤ 5000，0 ≤ v[i] ≤ 10^6，1 ≤ c[i] ≤ 1000。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, 0);
    for (int i = 0; i < n; ++i) {
        int w, c;
        long long v;
        cin >> w >> v >> c;
        int k = 1;
        while (c > 0) {
            int take = min(k, c);
            long long nw = 1LL * w * take;
            long long nv = v * take;
            if (nw <= V) {
                for (int j = V; j >= (int)nw; --j)
                    if (dp[j - (int)nw] + nv > dp[j]) dp[j] = dp[j - (int)nw] + nv;
            }
            c -= take;
            k <<= 1;
        }
    }
    cout << dp[V] << '\\n';
    return 0;
}`,
      hints: [
        '把数量 `c` 拆成 `1, 2, 4, 8, ..., rem` 若干包（每包当作一个独立的 01 背包物品，重量 `w * take`、价值 `v * take`），这些包能精确组合出 `0..c` 中的任意整数件数！',
        '对拆分后的每一包，按 01 背包**倒序**遍历容量 `j = V .. nw`。',
        '算 `nw = w * take` 时注意防止超过 `V`（甚至用 `long long` 乘法防溢出）。',
      ],
      cases: [
        ['受件数上限约束', mk(10, [[2, 5, 2], [3, 6, 3], [4, 7, 1]])],
        ['全部只能拿一件退化 01', mk(10, [[3, 4, 1], [4, 5, 1], [5, 7, 1], [6, 8, 1]])],
        ['所有物品均超重', mk(4, [[5, 100, 10], [8, 200, 50]])],
        ['大件数单种物品', mk(500, [[3, 7, 1000]])],
        ['恰好拆分 2 的幂次', mk(100, [[2, 3, 15], [3, 5, 31], [5, 9, 63]])],
        ['高件数防超时', mk(5000, [[1, 1000000, 1000], [2, 1999999, 1000]])],
        ['零价值物品干扰', mk(50, [[1, 0, 100], [5, 10, 5], [7, 15, 3]])],
        ['刚好卡满多包拆分', mk(120, [[4, 9, 12], [7, 15, 10], [11, 25, 6]])],
        ['大数量乘重防溢出', mk(100, [[4000, 1000000, 1000], [50, 10000, 10]])],
        ['小规模随机多重', mk(30, gen(12, 1, 15, 1, 100, 1, 10))],
        ['中等规模随机', mk(300, gen(40, 2, 60, 1, 5000, 1, 50))],
        ['中等大件数测试', mk(1000, gen(50, 5, 100, 1, 100000, 200, 1000))],
        ['较大规模混合件数', mk(2000, gen(80, 1, 200, 1, 500000, 1, 500))],
        ['较大容量小物品', mk(4000, gen(60, 1, 50, 1, 1000000, 50, 1000))],
        ['较大容量大件数', mk(4500, gen(100, 10, 300, 1000, 1000000, 500, 1000))],
        ['全一样物品百种', mk(5000, Array.from({ length: 100 }, (_, i) => [10 + (i % 5), 100000 + i * 100, 500]))],
        ['极限件数全满', mk(5000, gen(150, 1, 200, 1, 1000000, 900, 1000))],
        ['满规模压力测试', mk(5000, gen(150, 1, 500, 0, 1000000, 1, 1000))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('knapsack-full-e');
    const mk = (V, items) => `${items.length} ${V}\n${items.map((x) => x.join(' ')).join('\n')}`;
    const genMix = (n, wLo, wHi, vLo, vHi) => Array.from({ length: n }, () => {
      const tp = rng.int(0, 2);
      const c = tp === 0 ? 0 : (tp === 1 ? 1 : rng.int(2, 800));
      return [rng.int(wLo, wHi), rng.int(vLo, vHi), c];
    });
    return makeProblem({
      parentSlug: 'knapsack-full',
      partNo: 5,
      grade: 7,
      title: '混合背包：01、完全与多重物资综合',
      desc: '有 n 种物资，箱子容量为 V 千克。每种物资用三个整数 `w[i]`、`v[i]`、`c[i]` 描述：\n\n- `c[i] = 0`：该物资有**无限件**（完全背包）；\n- `c[i] = 1`：该物资只有**1 件**（01 背包）；\n- `c[i] > 1`：该物资最多有 `c[i]` 件（多重背包）。\n\n求箱子能装下的最大总价值。',
      input: '第一行两个整数 n 和 V。\n接下来 n 行，每行三个整数 `w[i]`、`v[i]`、`c[i]`。',
      output: '一行一个整数：最大总价值。',
      range: '1 ≤ n ≤ 200，1 ≤ V ≤ 5000，1 ≤ w[i] ≤ 5000，0 ≤ v[i] ≤ 10^9，0 ≤ c[i] ≤ 1000。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> dp(V + 1, 0);
    for (int i = 0; i < n; ++i) {
        int w, c;
        long long v;
        cin >> w >> v >> c;
        if (w > V) continue;
        if (c == 0 || 1LL * w * c >= V) {
            for (int j = w; j <= V; ++j)
                if (dp[j - w] + v > dp[j]) dp[j] = dp[j - w] + v;
        } else {
            int k = 1;
            while (c > 0) {
                int take = min(k, c);
                long long nw = 1LL * w * take;
                long long nv = v * take;
                if (nw <= V) {
                    for (int j = V; j >= (int)nw; --j)
                        if (dp[j - (int)nw] + nv > dp[j]) dp[j] = dp[j - (int)nw] + nv;
                }
                c -= take;
                k <<= 1;
            }
        }
    }
    cout << dp[V] << '\\n';
    return 0;
}`,
      hints: [
        '对每种物品分类处理：`c == 0`（或 `w * c >= V`，事实上不可能拿完！）直接按**完全背包正序**转移。',
        '`c == 1` 或其他有限件数按**二进制拆分 + 01 背包倒序**转移。',
        '注意 `v` 可达 `10^9`，拆分后的 `nv = v * take` 和最终答案都必须使用 `long long`。',
      ],
      cases: [
        ['三种类型同场出现', mk(10, [[2, 5, 1], [3, 6, 0], [4, 9, 2]])],
        ['多重实质退化为完全', mk(10, [[3, 5, 10], [4, 6, 5]])],
        ['全部超重输出 0', mk(5, [[6, 10, 0], [7, 20, 1], [8, 30, 5]])],
        ['单种无限防 int 溢出', mk(5000, [[1, 1000000000, 0]])],
        ['仅含 01 物品', mk(20, [[3, 7, 1], [5, 12, 1], [7, 15, 1], [9, 20, 1], [11, 25, 1]])],
        ['仅含完全物品', mk(25, [[4, 9, 0], [6, 14, 0], [7, 17, 0]])],
        ['仅含零价值物品', mk(50, [[1, 0, 0], [2, 0, 1], [3, 0, 50]])],
        ['高单价 1 件+低单价无限', mk(100, [[25, 1000000000, 1], [10, 300000000, 0], [7, 200000000, 3]])],
        ['无限与多重权重互补', mk(100, [[6, 13, 5], [10, 22, 0], [3, 5, 1], [15, 34, 4]])],
        ['拆分大乘积超 V 防溢出', mk(200, [[4000, 1000000000, 1000], [500, 1000000000, 1000], [20, 5, 0]])],
        ['小规模随机混合', mk(40, genMix(15, 1, 20, 1, 500))],
        ['中等规模随机混合', mk(300, genMix(40, 1, 60, 0, 100000))],
        ['中等高价值混合', mk(1000, genMix(60, 5, 150, 1, 1000000000))],
        ['大件数多重占比高', mk(2000, Array.from({ length: 100 }, () => [rng.int(1, 200), rng.int(1, 100000000), rng.int(2, 1000)]))],
        ['半完全半 01 混合', mk(2500, Array.from({ length: 120 }, (_, i) => [rng.int(1, 250), rng.int(1, 1000000000), i % 2 === 0 ? 0 : 1]))],
        ['较大容量混合高权', mk(3500, genMix(140, 1, 300, 1, 1000000000))],
        ['大量小物品压力', mk(4500, genMix(180, 1, 50, 1, 1000000000))],
        ['多重边界 w*c==V', mk(4000, Array.from({ length: 80 }, (_, i) => { const w = 2 * (i + 1); return [w, rng.int(1, 1000000000), Math.floor(4000 / w)]; }))],
        ['极限无限背包压力', mk(5000, Array.from({ length: 200 }, () => [rng.int(1, 300), rng.int(1, 1000000000), 0]))],
        ['满规模综合压力', mk(5000, genMix(200, 1, 500, 0, 1000000000))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 6. dijkstra (grade 7) ----------
function buildDijkstra() {
  const P1 = (() => {
    const rng = makeRng('dijkstra');
    const mk = (n, s, edges) => makeGraphInput(n, edges, String(s));
    return makeProblem({
      parentSlug: 'dijkstra',
      partNo: 1,
      grade: 7,
      title: 'Dijkstra：一圈一圈往外确定',
      desc: '给定一张 n 个点、m 条**非负权有向边**的图和起点 s。请用堆优化 Dijkstra 求出从 s 到 `1..n` 每个点的最短距离。\n\n如果某个点从 s 无法到达，输出 `2147483647`。',
      input: '第一行三个整数 n、m、s。\n接下来 m 行，每行三个整数 u、v、w，表示一条从 u 到 v、权值为 w 的有向边。可能有重边或自环。',
      output: '共 n 行，第 i 行一个整数：s 到 i 的最短距离；不可达输出 `2147483647`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v, s ≤ n，0 ≤ w ≤ 10^9。\n可达距离可能超出 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s;
    if (!(cin >> n >> m >> s)) return 0;
    vector<vector<pair<int, long long>>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
    }
    vector<long long> dist(n + 1, INF);
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<pair<long long, int>>> pq;
    dist[s] = 0;
    pq.push(make_pair(0, s));
    while (!pq.empty()) {
        pair<long long, int> cur = pq.top();
        pq.pop();
        long long d = cur.first;
        int u = cur.second;
        if (d > dist[u]) continue;
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i].first;
            long long nd = d + adj[u][i].second;
            if (nd < dist[v]) {
                dist[v] = nd;
                pq.push(make_pair(nd, v));
            }
        }
    }
    for (int i = 1; i <= n; ++i) {
        if (dist[i] >= INF / 2) cout << 2147483647 << '\\n';
        else cout << dist[i] << '\\n';
    }
    return 0;
}`,
      hints: [
        '使用小根堆维护 `(当前距离, 节点)`，弹出后先判断 `if (d > dist[u]) continue;` 丢弃过时条目。',
        '用 `dist[u] + w < dist[v]` 进行松弛操作，并把新状态压入堆中。',
        '由于单条边权可达 `10^9`，路径和会超出 32 位 `int`，`dist` 与堆第一维必须使用 `long long`；不可达判定应基于 `INF`（如 `4e18`），最后再映射成 `2147483647`。',
      ],
      cases: [
        ['典型有向图', mk(4, 1, [[1, 2, 2], [1, 3, 5], [2, 3, 1], [3, 4, 3]])],
        ['含不可达点', mk(5, 2, [[2, 3, 4], [3, 4, 1], [1, 2, 10]])],
        ['重边与零权边', mk(4, 1, [[1, 2, 10], [1, 2, 2], [2, 3, 0], [3, 4, 0], [1, 1, 5]])],
        ['单点无边', mk(1, 1, [])],
        ['起点全无出边', mk(6, 3, [[1, 2, 1], [4, 5, 2], [5, 6, 3]])],
        ['长链防 int 溢出', mk(20, 1, buildChain(20, 900000000, 1000000000, rng, true))],
        ['反向长链仅自己可达', mk(15, 15, buildChain(15, 1, 10, rng, true))],
        ['星形多边松弛', mk(10, 1, [[1, 2, 100], [1, 3, 1], [3, 2, 1], [1, 4, 50], [2, 4, 1], [4, 5, 10], [2, 5, 3]])],
        ['小规模随机有向', mk(30, rng.int(1, 30), uniqueEdgesDir(rng, 30, 120, 0, 1000))],
        ['中等规模高权图', mk(150, 1, uniqueEdgesDir(rng, 150, 500, 1, 1000000000))],
        ['较大规模稀疏图', mk(500, rng.int(1, 500), uniqueEdgesDir(rng, 500, 900, 0, 100000000))],
        ['千点满规模压力', mk(1000, 1, uniqueEdgesDir(rng, 1000, 1100, 1, 1000000000))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('dijkstra-b');
    const mk = (n, s, t, edges) => makeGraphInput(n, edges, `${s} ${t}`);
    return makeProblem({
      parentSlug: 'dijkstra',
      partNo: 2,
      grade: 7,
      title: 'Dijkstra：双关键字最少距离与最少边数',
      desc: '给定一张 n 个点、m 条**正权有向边**的图，以及起点 s 和终点 t。请你找出从 s 到 t 的最短距离；如果有多条最短路距离相同，则进一步选择**经过边数最少**的那一条。\n\n输出最短距离与最少边数；如果 s 无法到达 t，只输出一行 `-1`。',
      input: '第一行四个整数 n、m、s、t。\n接下来 m 行，每行三个整数 u、v、w，表示一条从 u 到 v、正权值为 w 的有向边。',
      output: '不可达输出 `-1`；否则一行两个整数：最短距离、最少边数。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v, s, t ≤ n，1 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

struct Node {
    long long d;
    int e, u;
    bool operator>(const Node& o) const {
        if (d != o.d) return d > o.d;
        return e > o.e;
    }
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s, t;
    if (!(cin >> n >> m >> s >> t)) return 0;
    vector<vector<pair<int, long long>>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
    }
    vector<long long> dist(n + 1, INF);
    vector<int> edges(n + 1, 1e9);
    priority_queue<Node, vector<Node>, greater<Node>> pq;
    dist[s] = 0;
    edges[s] = 0;
    pq.push(Node{0, 0, s});
    while (!pq.empty()) {
        Node cur = pq.top();
        pq.pop();
        if (cur.d > dist[cur.u] || (cur.d == dist[cur.u] && cur.e > edges[cur.u])) continue;
        for (int i = 0; i < (int)adj[cur.u].size(); ++i) {
            int v = adj[cur.u][i].first;
            long long nd = cur.d + adj[cur.u][i].second;
            int ne = cur.e + 1;
            if (nd < dist[v] || (nd == dist[v] && ne < edges[v])) {
                dist[v] = nd;
                edges[v] = ne;
                pq.push(Node{nd, ne, v});
            }
        }
    }
    if (dist[t] >= INF / 2) cout << -1 << '\\n';
    else cout << dist[t] << ' ' << edges[t] << '\\n';
    return 0;
}`,
      hints: [
        '把距离从单一整数升级为二元组 `(dist, edgeCount)`：先比较距离，距离相等时再比较经过的边数。',
        '小根堆的比较和松弛条件都按同一双关键字顺序写，弹出过时状态时也要同时检查 `(d, e)`。',
        '特判 `s == t` 时距离为 `0`、边数为 `0`；不可达输出 `-1`。',
      ],
      cases: [
        ['同距比较边数', mk(4, 1, 4, [[1, 2, 5], [2, 4, 5], [1, 3, 2], [3, 2, 3], [1, 4, 10]])],
        ['短距离胜过少边数', mk(4, 1, 4, [[1, 4, 10], [1, 2, 3], [2, 3, 3], [3, 4, 3]])],
        ['不可达输出负一', mk(4, 1, 4, [[1, 2, 3], [3, 4, 5]])],
        ['起点等于终点', mk(3, 2, 2, [[1, 2, 5], [2, 3, 7]])],
        ['单点无边', mk(1, 1, 1, [])],
        ['重边取小权', mk(3, 1, 3, [[1, 2, 100], [1, 2, 4], [2, 3, 6], [1, 3, 10]])],
        ['多段同权竞争边数', mk(7, 1, 7, [[1, 2, 2], [2, 3, 2], [3, 4, 2], [1, 4, 6], [4, 5, 3], [5, 7, 3], [4, 6, 1], [6, 7, 5], [4, 7, 6]])],
        ['大权长链防溢出', mk(30, 1, 30, buildChain(30, 900000000, 1000000000, rng, true))],
        ['全等权 1 测试多跳', mk(20, 1, 20, uniqueEdgesDir(rng, 20, 80, 1, 1))],
        ['中等规模小权平局多', mk(80, 1, 80, uniqueEdgesDir(rng, 80, 260, 1, 3))],
        ['中等规模随机高权', mk(150, 1, 150, uniqueEdgesDir(rng, 150, 500, 1, 100000000))],
        ['较大规模仅反向可达', mk(300, 300, 1, buildChain(300, 1, 100, rng, true))],
        ['五百点小权密平局', mk(500, 1, 500, uniqueEdgesDir(rng, 500, 950, 1, 4))],
        ['千点满规模压力', mk(1000, 1, 1000, uniqueEdgesDir(rng, 1000, 1100, 1, 1000000000))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('dijkstra-c');
    const mk = (n, s, t, stops, edges) => `${n} ${edges.length} ${s} ${t} ${stops.length}\n${stops.join(' ')}${edges.length ? '\n' + edgesToStr(edges) : ''}`;
    return makeProblem({
      parentSlug: 'dijkstra',
      partNo: 3,
      grade: 7,
      title: 'Dijkstra：带中转站必经限制的最短路',
      desc: '给定一张 n 个点、m 条**非负权有向边**的图，起点 s、终点 t，以及 k 个指定的**补给站** `c[1..k]`。\n\n要求你从 s 出发到 t，途中**至少经过一个**补给站（起点 s 或终点 t 本身若在补给站列表中也算经过）。求最短路径总长度；若无法满足要求输出 `-1`。',
      input: '第一行五个整数 n、m、s、t、k。\n第二行 k 个整数 `c[1..k]`，表示补给站编号。\n接下来 m 行，每行三个整数 u、v、w，表示一条从 u 到 v、权值为 w 的有向边。',
      output: '一行一个整数：满足必经补给站条件的最短距离；不可达输出 `-1`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ k ≤ n，1 ≤ u, v, s, t, c[i] ≤ n，0 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

vector<long long> dijkstra(int n, int s, const vector<vector<pair<int, long long>>>& adj) {
    vector<long long> dist(n + 1, INF);
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<pair<long long, int>>> pq;
    dist[s] = 0;
    pq.push(make_pair(0, s));
    while (!pq.empty()) {
        pair<long long, int> cur = pq.top();
        pq.pop();
        if (cur.first > dist[cur.second]) continue;
        int u = cur.second;
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i].first;
            long long nd = cur.first + adj[u][i].second;
            if (nd < dist[v]) {
                dist[v] = nd;
                pq.push(make_pair(nd, v));
            }
        }
    }
    return dist;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s, t, k;
    if (!(cin >> n >> m >> s >> t >> k)) return 0;
    vector<int> stops(k);
    for (int i = 0; i < k; ++i) cin >> stops[i];
    vector<vector<pair<int, long long>>> adj(n + 1), radj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
        radj[v].push_back(make_pair(u, w));
    }
    vector<long long> d1 = dijkstra(n, s, adj);
    vector<long long> d2 = dijkstra(n, t, radj);
    long long ans = INF;
    for (int i = 0; i < k; ++i) {
        int c = stops[i];
        if (d1[c] < INF / 2 && d2[c] < INF / 2 && d1[c] + d2[c] < ans) ans = d1[c] + d2[c];
    }
    if (ans >= INF / 2) cout << -1 << '\\n';
    else cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '合法路径一定可以拆成两段：`s → 某个补给站 c → t`。',
        '建正图 `adj` 从 `s` 跑一次 Dijkstra 得 `d1[c]`；再建**反图** `radj`（每条边反向）从 `t` 跑一次 Dijkstra 得 `d2[c]`（即原图 `c → t` 的最短路）。',
        '枚举所有补给站 `c`，取 `min(d1[c] + d2[c])`；若全部不可达输出 `-1`。',
      ],
      cases: [
        ['绕路经过补给站', mk(4, 1, 4, [2], [[1, 4, 2], [1, 2, 5], [2, 4, 6], [1, 3, 1]])],
        ['多补给站择优', mk(5, 1, 5, [2, 4], [[1, 2, 8], [2, 5, 8], [1, 3, 2], [3, 4, 3], [4, 5, 2]])],
        ['起点本身是补给站', mk(3, 1, 3, [1], [[1, 2, 3], [2, 3, 4]])],
        ['补给站不可到达终点', mk(4, 1, 4, [3], [[1, 4, 2], [1, 3, 5]])],
        ['单点自己即补给站', mk(1, 1, 1, [1], [])],
        ['终点本身是补给站', mk(4, 1, 4, [4], [[1, 2, 10], [2, 4, 5]])],
        ['起点等于终点但需绕回补给站', mk(3, 1, 1, [2], [[1, 2, 4], [2, 3, 3], [3, 1, 5]])],
        ['大权双段防溢出', mk(30, 1, 30, [15], buildChain(30, 900000000, 1000000000, rng, true))],
        ['含重边与零权边', mk(5, 1, 5, [3], [[1, 2, 5], [1, 2, 1], [2, 3, 0], [3, 4, 0], [4, 5, 2], [4, 5, 10]])],
        ['补给站孤立不可达', mk(6, 1, 6, [3, 4], [[1, 2, 1], [2, 5, 1], [5, 6, 1]])],
        ['小规模随机有向', mk(25, 1, 25, rng.perm(25).slice(0, 5), uniqueEdgesDir(rng, 25, 90, 0, 500))],
        ['中等随机单补给站', mk(100, 1, 100, [50], uniqueEdgesDir(rng, 100, 350, 1, 10000))],
        ['中等随机多补给站', mk(150, 5, 145, rng.perm(150).slice(0, 20), uniqueEdgesDir(rng, 150, 500, 1, 1000000))],
        ['较大规模仅部分可达', mk(300, 1, 300, rng.perm(300).slice(0, 30), uniqueEdgesDir(rng, 300, 700, 1, 100000000))],
        ['五百点单链中点补给', mk(500, 1, 500, [250], buildChain(500, 1, 1000000, rng, true))],
        ['千点满规模压力', mk(1000, 1, 1000, rng.perm(1000).slice(0, 50), uniqueEdgesDir(rng, 1000, 1100, 1, 1000000000))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('dijkstra-d');
    const mk = (n, s, t, k, edges) => makeGraphInput(n, edges, `${s} ${t} ${k}`);
    return makeProblem({
      parentSlug: 'dijkstra',
      partNo: 4,
      grade: 7,
      title: 'Dijkstra：分层图免单卡最短路',
      desc: '给定一张 n 个点、m 条**非负权无向边**的图，起点 s、终点 t。你手里有 k 张**免单卡**，每走过一条边时可以选择消耗 1 张免单卡，使这条边的费用变为 `0`（免单卡不必用完）。\n\n求从 s 到 t 的最小总费用；如果无法到达输出 `-1`。',
      input: '第一行五个整数 n、m、s、t、k。\n接下来 m 行，每行三个整数 u、v、w，表示一条无向边及费用。',
      output: '一行一个整数：最小总费用；不可达输出 `-1`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，0 ≤ k ≤ 5，1 ≤ u, v, s, t ≤ n，0 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

struct State {
    long long d;
    int u, used;
    bool operator>(const State& o) const {
        return d > o.d;
    }
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s, t, k;
    if (!(cin >> n >> m >> s >> t >> k)) return 0;
    vector<vector<pair<int, long long>>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
        adj[v].push_back(make_pair(u, w));
    }
    vector<vector<long long>> dist(n + 1, vector<long long>(k + 1, INF));
    priority_queue<State, vector<State>, greater<State>> pq;
    dist[s][0] = 0;
    pq.push(State{0, s, 0});
    while (!pq.empty()) {
        State cur = pq.top();
        pq.pop();
        if (cur.d > dist[cur.u][cur.used]) continue;
        for (int i = 0; i < (int)adj[cur.u].size(); ++i) {
            int v = adj[cur.u][i].first;
            long long w = adj[cur.u][i].second;
            if (cur.d + w < dist[v][cur.used]) {
                dist[v][cur.used] = cur.d + w;
                pq.push(State{dist[v][cur.used], v, cur.used});
            }
            if (cur.used < k && cur.d < dist[v][cur.used + 1]) {
                dist[v][cur.used + 1] = cur.d;
                pq.push(State{cur.d, v, cur.used + 1});
            }
        }
    }
    long long ans = INF;
    for (int j = 0; j <= k; ++j)
        if (dist[t][j] < ans) ans = dist[t][j];
    if (ans >= INF / 2) cout << -1 << '\\n';
    else cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '把状态扩维成 `(u, used)`，表示到达节点 `u` 且已经使用了 `used`（`0 ≤ used ≤ k`）张免单卡的最小费用。',
        '每条边 `(u, v, w)` 有两种转移：不用卡 `(u, used) → (v, used)` 代价 `w`；若 `used < k` 可用卡 `(u, used) → (v, used+1)` 代价 `0`。',
        '终点不一定用完所有卡，答案是 `min_{0 ≤ j ≤ k} dist[t][j]`。',
      ],
      cases: [
        ['免掉最贵的一条边', mk(4, 1, 4, 1, [[1, 2, 3], [2, 3, 100], [3, 4, 4]])],
        ['无免单卡退化普通', mk(4, 1, 4, 0, [[1, 2, 3], [2, 3, 100], [3, 4, 4]])],
        ['卡数多于路径边数', mk(3, 1, 3, 5, [[1, 2, 50], [2, 3, 80]])],
        ['不连通输出负一', mk(4, 1, 4, 2, [[1, 2, 10], [3, 4, 10]])],
        ['单点边界', mk(1, 1, 1, 3, [])],
        ['两张卡跳过双高价', mk(6, 1, 6, 2, [[1, 2, 5], [2, 3, 1000], [3, 4, 2], [4, 5, 1000], [5, 6, 3], [1, 6, 50]])],
        ['含重边取较便宜', mk(4, 1, 4, 1, [[1, 2, 100], [1, 2, 2], [2, 3, 500], [3, 4, 3]])],
        ['走更远但少边免单更优', mk(5, 1, 5, 1, [[1, 2, 10], [2, 3, 10], [3, 4, 10], [4, 5, 10], [1, 5, 999999]])],
        ['大权长链防溢出', mk(25, 1, 25, 3, buildChain(25, 900000000, 1000000000, rng))],
        ['五张卡刚好免光', mk(6, 1, 6, 5, buildChain(6, 100000000, 1000000000, rng))],
        ['零权边免费混搭', mk(6, 1, 6, 1, [[1, 2, 0], [2, 3, 50], [3, 4, 0], [4, 5, 60], [5, 6, 0]])],
        ['小规模随机 k=2', mk(25, 1, 25, 2, uniqueEdgesUndir(rng, 25, 70, 1, 1000))],
        ['中等随机 k=3', mk(80, 1, 80, 3, uniqueEdgesUndir(rng, 80, 260, 1, 100000))],
        ['中等非连通图', mk(100, 1, 100, 5, uniqueEdgesUndir(rng, 100, 90, 1, 10000, false))],
        ['较大规模 k=5', mk(250, 1, 250, 5, uniqueEdgesUndir(rng, 250, 650, 1, 100000000))],
        ['五百点高权 k=4', mk(500, 1, 500, 4, uniqueEdgesUndir(rng, 500, 900, 1, 1000000000))],
        ['八百点长链 k=5', mk(800, 1, 800, 5, buildChain(800, 1000000, 1000000000, rng))],
        ['千点满规模 k=5 压力', mk(1000, 1, 1000, 5, uniqueEdgesUndir(rng, 1000, 1050, 1, 1000000000))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('dijkstra-e');
    const mk = (n, edges) => makeGraphInput(n, edges);
    return makeProblem({
      parentSlug: 'dijkstra',
      partNo: 5,
      grade: 7,
      title: 'Dijkstra：严格次短路求解',
      desc: '给定一张 n 个点、m 条**正权无向边**的图（允许重边，无自环）。请找出从点 `1` 到点 `n` 的**严格次短路**长度——即在所有从 `1` 到 `n` 的可重复走点/走边的步行路径中，长度**严格大于**最短路长度的最小值。\n\n如果不存在严格次短路（例如图不连通，或 `1` 没有任何邻边），输出 `-1`。',
      input: '第一行两个整数 n 和 m。\n接下来 m 行，每行三个整数 u、v、w，表示一条无向正权边。',
      output: '一行一个整数：严格次短路长度；不存在输出 `-1`。',
      range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 10000，1 ≤ u, v ≤ n，1 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<pair<int, long long>>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
        adj[v].push_back(make_pair(u, w));
    }
    vector<long long> d1(n + 1, INF), d2(n + 1, INF);
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<pair<long long, int>>> pq;
    d1[1] = 0;
    pq.push(make_pair(0, 1));
    while (!pq.empty()) {
        pair<long long, int> cur = pq.top();
        pq.pop();
        long long d = cur.first;
        int u = cur.second;
        if (d > d2[u]) continue;
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i].first;
            long long nd = d + adj[u][i].second;
            if (nd < d1[v]) {
                swap(d1[v], nd);
                pq.push(make_pair(d1[v], v));
            }
            if (nd > d1[v] && nd < d2[v]) {
                d2[v] = nd;
                pq.push(make_pair(d2[v], v));
            }
        }
    }
    if (d2[n] >= INF / 2) cout << -1 << '\\n';
    else cout << d2[n] << '\\n';
    return 0;
}`,
      hints: [
        '对每个点同时维护最短路 `d1[u]` 和**严格**次短路 `d2[u]`（均初始化为 `INF`，`d1[1] = 0`）。',
        '松弛得到新距离 `nd = d + w` 时：若 `nd < d1[v]` 则交换 `d1[v]` 与 `nd` 并把新 `d1[v]` 入堆；随后若 `d1[v] < nd < d2[v]`（注意严格不等号！），则更新 `d2[v] = nd` 并入堆。',
        '由于是无向正权图且允许来回折返同一条边，只要 `1` 到 `n` 连通且存在任意一条边，就必然能走出严格更长的路；`d > d2[u]` 时跳过即可。',
      ],
      cases: [
        ['经典四点折返', mk(4, [[1, 2, 100], [2, 3, 250], [2, 4, 200], [3, 4, 100]])],
        ['唯一边来回折返三次', mk(2, [[1, 2, 7]])],
        ['不连通输出负一', mk(4, [[1, 2, 5], [3, 4, 8]])],
        ['单点无边无次短', mk(1, [])],
        ['单点带邻边可折返', mk(2, [[1, 2, 5]])],
        ['重边相同不计次短', mk(3, [[1, 2, 5], [1, 2, 5], [2, 3, 5], [2, 3, 5]])],
        ['重边较贵胜过折返', mk(3, [[1, 2, 10], [1, 2, 12], [2, 3, 20]])],
        ['折返小边胜过绕远路', mk(4, [[1, 2, 1], [2, 3, 100], [3, 4, 100], [1, 4, 250]])],
        ['起点终点重合的环', mk(3, [[1, 2, 3], [2, 3, 4], [1, 3, 5]])],
        ['大权长链防溢出', mk(30, buildChain(30, 900000000, 1000000000, rng))],
        ['三元小环竞争次短', mk(3, [[1, 2, 10], [2, 3, 10], [1, 3, 21]])],
        ['双分量含折返无解', mk(6, [[1, 2, 1], [2, 3, 1], [4, 5, 1], [5, 6, 1]])],
        ['小规模随机图', mk(20, uniqueEdgesUndir(rng, 20, 60, 1, 500))],
        ['中等小权平局密集', mk(60, uniqueEdgesUndir(rng, 60, 200, 1, 3))],
        ['中等随机高权图', mk(120, uniqueEdgesUndir(rng, 120, 450, 1, 100000000))],
        ['较大规模非连通', mk(250, uniqueEdgesUndir(rng, 250, 200, 1, 10000, false))],
        ['较大规模长链加捷径', mk(300, [...buildChain(300, 100, 500, rng), [1, 150, 40000], [150, 300, 40000]])],
        ['五百点随机高权', mk(500, uniqueEdgesUndir(rng, 500, 900, 1, 1000000000))],
        ['千点链状折返压力', mk(1000, buildChain(1000, 100000, 1000000000, rng))],
        ['千点满规模压力测试', mk(1000, uniqueEdgesUndir(rng, 1000, 1080, 1, 1000000000))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 7. interval-dp (grade 8) ----------
function buildIntervalDp() {
  const P1 = (() => {
    const rng = makeRng('interval-dp');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'interval-dp',
      partNo: 1,
      grade: 8,
      title: '区间 DP：石子合并',
      desc: '操场边有一排共 n 堆石子，第 i 堆有 `a[i]` 颗。每次只能把**相邻的两堆**合并成一堆，消耗的力气等于这两堆石子数之和。\n\n求把所有石子合并成一堆的**最小**总力气；只有 1 堆时输出 `0`。',
      input: '第一行一个整数 n。\n第二行 n 个正整数 `a[1..n]`。',
      output: '一行一个整数：合并成一堆的最小总力气。',
      range: '1 ≤ n ≤ 150，1 ≤ a[i] ≤ 10^6。\n答案可能超过 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long sum[155], dp[155][155];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        sum[i] = sum[i - 1] + x;
    }
    for (int len = 2; len <= n; ++len) {
        for (int i = 1; i + len - 1 <= n; ++i) {
            int j = i + len - 1;
            dp[i][j] = INF;
            long long w = sum[j] - sum[i - 1];
            for (int k = i; k < j; ++k) {
                long long cand = dp[i][k] + dp[k + 1][j] + w;
                if (cand < dp[i][j]) dp[i][j] = cand;
            }
        }
    }
    cout << (n == 1 ? 0 : dp[1][n]) << '\\n';
    return 0;
}`,
      hints: [
        '令 `dp[i][j]` 表示把第 i 堆到第 j 堆合并成一堆的最小力气；`dp[i][i] = 0`。',
        '按区间长度 `len` 从 `2` 到 `n` 从小到大枚举，再枚举左端点 `i` 与分割点 `k`：`dp[i][j] = min(dp[i][k] + dp[k+1][j] + sum[j] - sum[i-1])`。',
        '用前缀和快速求区间石子总数，并使用 `long long` 防止溢出。',
      ],
      cases: [
        ['经典三堆', mk([1, 2, 3])],
        ['四堆反贪心陷阱', mk([4, 1, 1, 4])],
        ['五堆不等重', mk([1, 3, 5, 2, 4])],
        ['单堆无需合并', mk([999999])],
        ['两堆直接合并', mk([1000000, 1000000])],
        ['全等重八堆', mk(new Array(8).fill(10))],
        ['递增序列', mk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])],
        ['递减序列', mk([10, 9, 8, 7, 6, 5, 4, 3, 2, 1])],
        ['大权防 int 溢出', mk(new Array(40).fill(1000000))],
        ['小规模随机', mk(rng.arr(20, 1, 100))],
        ['中等规模随机', mk(rng.arr(70, 1, 10000))],
        ['满规模压力测试', mk(rng.arr(150, 1, 1000000))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('interval-dp-b');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'interval-dp',
      partNo: 2,
      grade: 8,
      title: '区间 DP：石子合并最大代价',
      desc: '操场边有一排共 n 堆石子，第 i 堆有 `a[i]` 颗。每次只能把**相邻的两堆**合并成一堆，消耗的力气等于这两堆石子数之和。\n\n求把所有石子合并成一堆的**最大**总力气；只有 1 堆时输出 `0`。',
      input: '第一行一个整数 n。\n第二行 n 个正整数 `a[1..n]`。',
      output: '一行一个整数：合并成一堆的最大总力气。',
      range: '1 ≤ n ≤ 150，1 ≤ a[i] ≤ 10^6。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

long long sum[155], dp[155][155];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        sum[i] = sum[i - 1] + x;
    }
    for (int len = 2; len <= n; ++len) {
        for (int i = 1; i + len - 1 <= n; ++i) {
            int j = i + len - 1;
            dp[i][j] = 0;
            long long w = sum[j] - sum[i - 1];
            for (int k = i; k < j; ++k) {
                long long cand = dp[i][k] + dp[k + 1][j] + w;
                if (cand > dp[i][j]) dp[i][j] = cand;
            }
        }
    }
    cout << (n == 1 ? 0 : dp[1][n]) << '\\n';
    return 0;
}`,
      hints: [
        '状态定义与最小代价完全相同，只需把初始化设为 `0`、转移中的 `min` 换成 `max`。',
        '注意最大代价其实总是从两端某一个较重方向一路往另一端吞并得到，也可以用区间 DP 稳妥求解。',
        '数据范围下总代价可达 `10^10` 以上，必须使用 `long long`。',
      ],
      cases: [
        ['经典三堆', mk([1, 2, 3])],
        ['四堆最大合并', mk([4, 1, 1, 4])],
        ['重堆居中', mk([1, 100, 1, 1])],
        ['单堆输出 0', mk([500000])],
        ['两堆边界', mk([3, 7])],
        ['重堆在两端', mk([100, 1, 1, 1, 100])],
        ['全等重七堆', mk(new Array(7).fill(50))],
        ['交替轻重', mk([1, 99, 1, 99, 1, 99])],
        ['大权三十堆防溢出', mk(new Array(30).fill(1000000))],
        ['递增十堆', mk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])],
        ['小规模随机', mk(rng.arr(25, 1, 500))],
        ['中等规模随机', mk(rng.arr(80, 1, 50000))],
        ['极大单点夹小点', mk([...new Array(50).fill(1), 1000000, ...new Array(50).fill(1)])],
        ['满规模压力测试', mk(rng.arr(150, 1, 1000000))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('interval-dp-c');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'interval-dp',
      partNo: 3,
      grade: 8,
      title: '区间 DP：环形石子合并最值',
      desc: '有 n 堆石子**围成一圈**，第 i 堆有 `a[i]` 颗（第 1 堆与第 n 堆相邻）。每次把相邻两堆合并成一堆，力气为两堆石子数之和。\n\n请同时求出把它们合并成一堆的**最小总力气**和**最大总力气**；只有 1 堆时均输出 `0`。',
      input: '第一行一个整数 n。\n第二行 n 个正整数 `a[1..n]`。',
      output: '一行两个整数：最小总力气、最大总力气（空格分隔）。',
      range: '1 ≤ n ≤ 100，1 ≤ a[i] ≤ 10^5。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long a[205], sum[205], dpMin[205][205], dpMax[205][205];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 1; i <= n; ++i) {
        cin >> a[i];
        a[i + n] = a[i];
    }
    if (n == 1) {
        cout << "0 0\\n";
        return 0;
    }
    int m = 2 * n;
    for (int i = 1; i <= m; ++i) sum[i] = sum[i - 1] + a[i];
    for (int len = 2; len <= n; ++len) {
        for (int i = 1; i + len - 1 <= m; ++i) {
            int j = i + len - 1;
            dpMin[i][j] = INF;
            dpMax[i][j] = 0;
            long long w = sum[j] - sum[i - 1];
            for (int k = i; k < j; ++k) {
                long long mn = dpMin[i][k] + dpMin[k + 1][j] + w;
                long long mx = dpMax[i][k] + dpMax[k + 1][j] + w;
                if (mn < dpMin[i][j]) dpMin[i][j] = mn;
                if (mx > dpMax[i][j]) dpMax[i][j] = mx;
            }
        }
    }
    long long ansMin = INF, ansMax = 0;
    for (int i = 1; i <= n; ++i) {
        if (dpMin[i][i + n - 1] < ansMin) ansMin = dpMin[i][i + n - 1];
        if (dpMax[i][i + n - 1] > ansMax) ansMax = dpMax[i][i + n - 1];
    }
    cout << ansMin << ' ' << ansMax << '\\n';
    return 0;
}`,
      hints: [
        '经典「破环成链」技巧：把数组复制一份拼在后面（长度变成 `2n`），那么圆环上任意连续 `n` 堆都对应链上某个区间 `[i, i+n-1]`（`1 ≤ i ≤ n`）。',
        '只需计算长度 `len ≤ n` 的区间即可，同时维护 `dpMin` 和 `dpMax` 两个 DP 表。',
        '最终答案分别取 `min_{1≤i≤n} dpMin[i][i+n-1]` 和 `max_{1≤i≤n} dpMax[i][i+n-1]`。',
      ],
      cases: [
        ['经典四堆环形', mk([4, 5, 9, 4])],
        ['三堆等重环', mk([5, 5, 5])],
        ['两堆直接合', mk([10, 20])],
        ['单堆输出双零', mk([12345])],
        ['一重多轻环', mk([1000, 1, 1, 1, 1, 1])],
        ['两端衔接最优', mk([1, 10, 10, 10, 1])],
        ['交替大小', mk([1, 100, 1, 100, 1, 100])],
        ['递增环', mk([1, 2, 3, 4, 5, 6, 7, 8])],
        ['大权全等环防溢出', mk(new Array(50).fill(100000))],
        ['双峰对称环', mk([50, 1, 1, 50, 1, 1, 50, 1, 1])],
        ['小规模随机', mk(rng.arr(15, 1, 100))],
        ['中规模随机', mk(rng.arr(40, 1, 1000))],
        ['较大规模两值交替', mk(Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? 1 : 99999)))],
        ['较大规模随机', mk(rng.arr(75, 1, 50000))],
        ['满规模全等极值', mk(new Array(100).fill(100000))],
        ['满规模随机压力', mk(rng.arr(100, 1, 100000))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('interval-dp-d');
    const mk = (p) => `${p.length - 1}\n${p.join(' ')}`;
    return makeProblem({
      parentSlug: 'interval-dp',
      partNo: 4,
      grade: 8,
      title: '区间 DP：矩阵链乘法最少标量乘',
      desc: '有 n 个矩阵 `A[1..n]` 依次相乘，其中矩阵 `A[i]` 的维度是 `p[i-1] × p[i]`。矩阵乘法满足结合律，不同的加括号顺序会产生截然不同的标量乘法次数（一个 `a × b` 矩阵乘一个 `b × c` 矩阵需要 `a * b * c` 次标量乘法）。\n\n请你求出计算 `A[1] · A[2] · ... · A[n]` 所需的**最少标量乘法次数**；只有 1 个矩阵时输出 `0`。',
      input: '第一行一个整数 n。\n第二行 `n + 1` 个正整数 `p[0..n]`。',
      output: '一行一个整数：最少标量乘法次数。',
      range: '1 ≤ n ≤ 120，1 ≤ p[i] ≤ 10^4。\n答案可能超过 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long p[125], dp[125][125];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 0; i <= n; ++i) cin >> p[i];
    for (int len = 2; len <= n; ++len) {
        for (int i = 1; i + len - 1 <= n; ++i) {
            int j = i + len - 1;
            dp[i][j] = INF;
            for (int k = i; k < j; ++k) {
                long long cand = dp[i][k] + dp[k + 1][j] + p[i - 1] * p[k] * p[j];
                if (cand < dp[i][j]) dp[i][j] = cand;
            }
        }
    }
    cout << (n == 1 ? 0 : dp[1][n]) << '\\n';
    return 0;
}`,
      hints: [
        '令 `dp[i][j]` 表示计算子链 `A[i]..A[j]` 的最少标量乘法次数，初值 `dp[i][i] = 0`。',
        '枚举最后一次乘法的位置 `k`（`i ≤ k < j`）：左边结果是 `p[i-1] × p[k]`，右边结果是 `p[k] × p[j]`，最后相乘的代价是 `p[i-1] * p[k] * p[j]`。',
        '单个代价 `p[i-1] * p[k] * p[j]` 可达 `10^12`，务必全部用 `long long`。',
      ],
      cases: [
        ['教材经典三矩阵', mk([10, 30, 5, 60])],
        ['四矩阵优化顺序', mk([40, 20, 30, 10, 30])],
        ['单矩阵零次乘法', mk([50, 100])],
        ['两矩阵直接相乘', mk([10000, 10000, 10000])],
        ['方阵全相等', mk(new Array(7).fill(100))],
        ['瘦长与胖矩阵交替', mk([1, 1000, 1, 1000, 1, 1000, 1])],
        ['严格递增维度', mk([1, 2, 4, 8, 16, 32, 64, 128, 256])],
        ['严格递减维度', mk([256, 128, 64, 32, 16, 8, 4, 2, 1])],
        ['极大中间维陷阱', mk([2, 10000, 10000, 2, 10000, 2])],
        ['全 1 维矩阵链', mk(new Array(20).fill(1))],
        ['小规模随机', mk(rng.arr(15, 2, 50))],
        ['中等规模随机', mk(rng.arr(40, 1, 500))],
        ['中等极值方阵', mk(new Array(41).fill(10000))],
        ['较大规模波动维度', mk(Array.from({ length: 71 }, (_, i) => (i % 3 === 0 ? 1 : rng.int(500, 10000))))],
        ['较大规模随机', mk(rng.arr(85, 1, 10000))],
        ['百矩阵随机', mk(rng.arr(101, 10, 10000))],
        ['满规模全最大值防溢出', mk(new Array(121).fill(10000))],
        ['满规模随机压力', mk(rng.arr(121, 1, 10000))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('interval-dp-e');
    const mk = (a) => `${a.length}\n${a.join(' ')}`;
    return makeProblem({
      parentSlug: 'interval-dp',
      partNo: 5,
      grade: 8,
      title: '区间 DP：能量项链最大释放能量',
      desc: '一条环形项链上有 n 颗能量珠，按顺时针给出头标记数组 `a[1..n]`。第 i 颗珠子的头标记为 `a[i]`，尾标记等于下一颗珠子的头标记 `a[i+1]`（第 n 颗的尾标记为 `a[1]`）。\n\n每次可以将两颗相邻的珠子 `(m, r)` 与 `(r, k)` 聚合成一颗 `(m, k)` 的新珠子，同时释放 `m * r * k` 单位的能量。求把所有珠子聚合成最后一颗时，能释放的**最大总能量**。',
      input: '第一行一个整数 n。\n第二行 n 个正整数 `a[1..n]`。',
      output: '一行一个整数：最大总释放能量。',
      range: '2 ≤ n ≤ 100，1 ≤ a[i] ≤ 1000。\n答案可能超出 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

long long a[205], dp[205][205];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 1; i <= n; ++i) {
        cin >> a[i];
        a[i + n] = a[i];
    }
    for (int len = 2; len <= n; ++len) {
        for (int i = 1; i + len - 1 <= 2 * n - 1; ++i) {
            int j = i + len - 1;
            dp[i][j] = 0;
            for (int k = i; k < j; ++k) {
                long long cand = dp[i][k] + dp[k + 1][j] + a[i] * a[k + 1] * a[j + 1];
                if (cand > dp[i][j]) dp[i][j] = cand;
            }
        }
    }
    long long ans = 0;
    for (int i = 1; i <= n; ++i)
        if (dp[i][i + n - 1] > ans) ans = dp[i][i + n - 1];
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '同样使用「破环成链」技巧把 `a` 复制一份接到后面，令 `a[i+n] = a[i]`。',
        '状态 `dp[i][j]` 表示把第 `i` 颗到第 `j` 颗珠子聚合成一颗所释放的最大能量。注意珠子 `k` 的尾标记是 `a[k+1]`，因此区间 `[i, j]` 对应的标记头尾分别是 `a[i]` 和 `a[j+1]`！',
        '分割点 `k`（`i ≤ k < j`）的最后一次聚合释放的能量是 `a[i] * a[k+1] * a[j+1]`；最终取 `max_{1≤i≤n} dp[i][i+n-1]`。',
      ],
      cases: [
        ['NOIP 经典四珠', mk([2, 3, 5, 10])],
        ['两颗珠子仅一种', mk([10, 20])],
        ['三颗珠子选顺序', mk([2, 10, 3])],
        ['全相等四珠', mk([5, 5, 5, 5])],
        ['全 1 珠子', mk(new Array(10).fill(1))],
        ['一大夹多小', mk([1000, 1, 1, 1, 1, 1])],
        ['三大均分环', mk([1000, 1, 1000, 1, 1000, 1])],
        ['递增十珠', mk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])],
        ['旋转输入仍等价', mk([5, 10, 2, 3])],
        ['双峰交替八珠', mk([100, 5, 200, 4, 300, 3, 400, 2])],
        ['两珠极大值', mk([1000, 1000])],
        ['小规模随机', mk(rng.arr(12, 1, 100))],
        ['中规模随机', mk(rng.arr(25, 1, 500))],
        ['中等极值全满', mk(new Array(30).fill(1000))],
        ['较大规模交替', mk(Array.from({ length: 50 }, (_, i) => (i % 2 === 0 ? 1000 : 1)))],
        ['较大规模随机', mk(rng.arr(60, 1, 1000))],
        ['八十珠高波动', mk(rng.arr(80, 100, 1000))],
        ['九十珠随机', mk(rng.arr(90, 1, 1000))],
        ['满规模全千防溢出', mk(new Array(100).fill(1000))],
        ['满规模随机压力', mk(rng.arr(100, 1, 1000))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 8. tree-dp (grade 8) ----------
function buildTreeDp() {
  const P1 = (() => {
    const rng = makeRng('tree-dp');
    const mk = (w, edges) => `${w.length}\n${w.join(' ')}${edges.length ? '\n' + edgesToStr(edges) : ''}`;
    return makeProblem({
      parentSlug: 'tree-dp',
      partNo: 1,
      grade: 8,
      title: '树形 DP：树上最大权独立集',
      desc: '有一棵 n 个节点的树（编号 `1..n`），每个节点 i 有一个权值 `w[i]`（**可正可负**）。请你选出一个节点集合（**允许一个都不选**），要求任意一条边的两个端点不能同时被选中，求选中节点权值之和的最大值。',
      input: '第一行一个整数 n。\n第二行 n 个整数 `w[1..n]`。\n接下来 `n - 1` 行，每行两个整数 u、v，表示一条树边。',
      output: '一行一个整数：最大权独立集的权值和（允许空集，因此最小为 `0`）。',
      range: '1 ≤ n ≤ 1000，−10^9 ≤ w[i] ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> w(n + 1), dp0(n + 1, 0), dp1(n + 1, 0);
    for (int i = 1; i <= n; ++i) cin >> w[i];
    vector<vector<int>> g(n + 1);
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    vector<int> par(n + 1, 0), order, st;
    st.push_back(1);
    par[1] = -1;
    while (!st.empty()) {
        int u = st.back();
        st.pop_back();
        order.push_back(u);
        for (int i = 0; i < (int)g[u].size(); ++i) {
            int v = g[u][i];
            if (v == par[u]) continue;
            par[v] = u;
            st.push_back(v);
        }
    }
    for (int i = (int)order.size() - 1; i >= 0; --i) {
        int u = order[i];
        dp0[u] = 0;
        dp1[u] = w[u];
        for (int j = 0; j < (int)g[u].size(); ++j) {
            int v = g[u][j];
            if (v == par[u]) continue;
            dp0[u] += max(dp0[v], dp1[v]);
            dp1[u] += dp0[v];
        }
    }
    cout << max(dp0[1], dp1[1]) << '\\n';
    return 0;
}`,
      hints: [
        '对每个节点 `u` 定义两个状态：`dp0[u]` 表示**不选 `u`** 时子树最大权值和；`dp1[u]` 表示**选 `u`** 时子树最大权值和。',
        '转移：`dp0[u] = sum(max(dp0[v], dp1[v]))`；`dp1[u] = w[u] + sum(dp0[v])`。',
        '因为允许全不选且 `dp0[1]` 至少能取到 `0`，负数节点自然会被舍弃；建议用迭代后序遍历避免深链爆栈。',
      ],
      cases: [
        ['三点链选两端', mk([10, 1, 10], [[1, 2], [2, 3]])],
        ['选根放弃全部叶子', mk([100, 10, 10, 10], [[1, 2], [1, 3], [1, 4]])],
        ['全负权输出 0', mk([-5, -1, -100, -3], [[1, 2], [2, 3], [3, 4]])],
        ['单点正权', mk([999999999], [])],
        ['单点负权', mk([-999999999], [])],
        ['星形叶子压倒根', mk([50, 20, 20, 20], [[1, 2], [1, 3], [1, 4]])],
        ['正负交替长链', mk(Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? 10 : -5)), rng.tree(12, 'chain'))],
        ['完全二叉树', mk(rng.arr(15, -20, 100), rng.tree(15, 'binary'))],
        ['大权隔点累加防溢出', mk(new Array(20).fill(1000000000), rng.tree(20, 'chain'))],
        ['中等随机树', mk(rng.arr(100, -1000, 1000), rng.tree(100, 'random'))],
        ['五百点深链压力', mk(rng.arr(500, -100000000, 100000000), rng.tree(500, 'chain'))],
        ['千点满规模随机树', mk(rng.arr(1000, -1000000000, 1000000000), rng.tree(1000, 'random'))],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('tree-dp-b');
    const mk = (c, edges) => `${c.length}\n${c.join(' ')}${edges.length ? '\n' + edgesToStr(edges) : ''}`;
    return makeProblem({
      parentSlug: 'tree-dp',
      partNo: 2,
      grade: 8,
      title: '树形 DP：树上最小权点覆盖',
      desc: '有一棵 n 个节点的树，在节点 i 放置一个摄像头的花费为 `c[i]`（非负整数）。要求**每条边的两个端点中至少有一个**放置了摄像头（即覆盖所有边）。\n\n求最小总花费；只有 1 个节点且没有边时输出 `0`。',
      input: '第一行一个整数 n。\n第二行 n 个非负整数 `c[1..n]`。\n接下来 `n - 1` 行，每行两个整数 u、v，表示一条树边。',
      output: '一行一个整数：覆盖所有边的最小总花费。',
      range: '1 ≤ n ≤ 1000，0 ≤ c[i] ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> c(n + 1), dp0(n + 1, 0), dp1(n + 1, 0);
    for (int i = 1; i <= n; ++i) cin >> c[i];
    vector<vector<int>> g(n + 1);
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    vector<int> par(n + 1, 0), order, st;
    st.push_back(1);
    par[1] = -1;
    while (!st.empty()) {
        int u = st.back();
        st.pop_back();
        order.push_back(u);
        for (int i = 0; i < (int)g[u].size(); ++i) {
            int v = g[u][i];
            if (v == par[u]) continue;
            par[v] = u;
            st.push_back(v);
        }
    }
    for (int i = (int)order.size() - 1; i >= 0; --i) {
        int u = order[i];
        dp0[u] = 0;
        dp1[u] = c[u];
        for (int j = 0; j < (int)g[u].size(); ++j) {
            int v = g[u][j];
            if (v == par[u]) continue;
            dp0[u] += dp1[v];
            dp1[u] += min(dp0[v], dp1[v]);
        }
    }
    cout << min(dp0[1], dp1[1]) << '\\n';
    return 0;
}`,
      hints: [
        '对每个节点 `u` 定义：`dp0[u]` 表示**不在 `u` 放**摄像头时覆盖 `u` 子树内所有边的最小花费；`dp1[u]` 表示**在 `u` 放**摄像头的最小花费。',
        '若 `u` 不放，则它的每个子节点 `v` **必须放**（否则边 `(u, v)` 没人看）：`dp0[u] = sum(dp1[v])`。',
        '若 `u` 放，则子节点 `v` 放不放都可以：`dp1[u] = c[u] + sum(min(dp0[v], dp1[v]))`。',
      ],
      cases: [
        ['星形中心更便宜', mk([5, 10, 10, 10], [[1, 2], [1, 3], [1, 4]])],
        ['星形叶子全更便宜', mk([100, 10, 10, 10], [[1, 2], [1, 3], [1, 4]])],
        ['单点无边花费 0', mk([999999999], [])],
        ['两点选较便宜', mk([123, 456], [[1, 2]])],
        ['全零花费', mk(new Array(10).fill(0), rng.tree(10, 'random'))],
        ['四点链选中间两点', mk([10, 1, 1, 10], [[1, 2], [2, 3], [3, 4]])],
        ['等权长链隔一选一', mk(new Array(11).fill(10), rng.tree(11, 'chain'))],
        ['大权长链防溢出', mk(new Array(40).fill(1000000000), rng.tree(40, 'chain'))],
        ['完全二叉树随机', mk(rng.arr(31, 1, 1000), rng.tree(31, 'binary'))],
        ['深树结构随机', mk(rng.arr(80, 0, 50000), rng.tree(80, 'deep'))],
        ['中等随机树', mk(rng.arr(150, 1, 1000000), rng.tree(150, 'random'))],
        ['星形千点中心最贵', mk([1000000000, ...new Array(499).fill(1000000)], rng.tree(500, 'star'))],
        ['千点长链随机', mk(rng.arr(1000, 1, 1000000000), rng.tree(1000, 'chain'))],
        ['千点满规模随机树', mk(rng.arr(1000, 0, 1000000000), rng.tree(1000, 'random'))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('tree-dp-c');
    const mk = (n, edges) => `${n}${edges.length ? '\n' + edgesToStr(edges) : ''}`;
    return makeProblem({
      parentSlug: 'tree-dp',
      partNo: 3,
      grade: 8,
      title: '树形 DP：带权树的直径',
      desc: '给定一棵 n 个节点的无向树，每条边有一个整数权值 `w`（**注意边权可能是负数或零！**）。树上任意两点间的简单路径长度定义为路径上边权之和（允许起点终点相同，长度为 `0`）。\n\n请你使用树形 DP 求出树上最长简单路径的长度（即**带权树的直径**）。注意：存在负权边时「两次 BFS/DFS」的方法会出错！',
      input: '第一行一个整数 n。\n接下来 `n - 1` 行，每行三个整数 u、v、w，表示一条边及边权。',
      output: '一行一个整数：最长简单路径的长度（至少为 `0`）。',
      range: '1 ≤ n ≤ 1000，−10^9 ≤ w ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<vector<pair<int, long long>>> g(n + 1);
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        g[u].push_back(make_pair(v, w));
        g[v].push_back(make_pair(u, w));
    }
    vector<int> par(n + 1, 0), order, st;
    st.push_back(1);
    par[1] = -1;
    while (!st.empty()) {
        int u = st.back();
        st.pop_back();
        order.push_back(u);
        for (int i = 0; i < (int)g[u].size(); ++i) {
            int v = g[u][i].first;
            if (v == par[u]) continue;
            par[v] = u;
            st.push_back(v);
        }
    }
    vector<long long> best(n + 1, 0);
    long long ans = 0;
    for (int i = (int)order.size() - 1; i >= 0; --i) {
        int u = order[i];
        long long mx1 = 0, mx2 = 0;
        for (int j = 0; j < (int)g[u].size(); ++j) {
            int v = g[u][j].first;
            if (v == par[u]) continue;
            long long cand = best[v] + g[u][j].second;
            if (cand > mx1) { mx2 = mx1; mx1 = cand; }
            else if (cand > mx2) { mx2 = cand; }
        }
        best[u] = mx1;
        if (mx1 + mx2 > ans) ans = mx1 + mx2;
    }
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '对每个节点 `u` 维护从 `u` 出发向下延伸的最长链长 `best[u]`（如果不往下走则长度为 `0`）。',
        '扫描 `u` 的每个子节点 `v`，得到候选链长 `cand = best[v] + w(u, v)`，记录最大的两条 `mx1` 和 `mx2`（初值均为 `0`，自动忽略拖后腿的负链）。',
        '经过 `u` 并以其为最高点的最长路径长度为 `mx1 + mx2`，用它更新全局答案 `ans`；`best[u] = mx1` 返回给父节点。',
      ],
      cases: [
        ['正权星形双臂', mk(4, [[1, 2, 5], [1, 3, 7], [1, 4, 3]])],
        ['全负权输出 0', mk(4, [[1, 2, -5], [2, 3, -1], [3, 4, -9]])],
        ['负权桥阻断两次 DFS', mk(6, [[1, 2, 10], [2, 3, 10], [3, 4, -50], [4, 5, 100], [5, 6, 100]])],
        ['单点输出 0', mk(1, [])],
        ['两点负权输出 0', mk(2, [[1, 2, -100]])],
        ['两点正权', mk(2, [[1, 2, 999999999]])],
        ['绕过负权长链选局部', mk(7, [[1, 2, 5], [2, 3, -100], [3, 4, 4], [4, 5, 4], [5, 6, -100], [6, 7, 3]])],
        ['正负相间长链', mk(15, rng.tree(15, 'chain').map(([u, v], i) => [u, v, i % 2 === 0 ? 10 : -3]))],
        ['大权长链防溢出', mk(30, rng.wTree(30, 900000000, 1000000000, 'chain'))],
        ['全零权树', mk(20, rng.wTree(20, 0, 0, 'random'))],
        ['负权叶正权干', mk(25, rng.tree(25, 'binary').map(([u, v]) => [u, v, v > 15 ? -50 : 10]))],
        ['中等规模纯正权', mk(100, rng.wTree(100, 1, 100000, 'random'))],
        ['中等规模正负混合', mk(150, rng.wTree(150, -1000000, 1000000, 'random'))],
        ['深树正负权', mk(400, rng.wTree(400, -10000000, 10000000, 'deep'))],
        ['千点链状正负混合', mk(1000, rng.wTree(1000, -1000000000, 1000000000, 'chain'))],
        ['千点满规模随机', mk(1000, rng.wTree(1000, -1000000000, 1000000000, 'random'))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('tree-dp-d');
    const mk = (n, edges) => `${n}${edges.length ? '\n' + edgesToStr(edges) : ''}`;
    return makeProblem({
      parentSlug: 'tree-dp',
      partNo: 4,
      grade: 8,
      title: '树形 DP：换根求最大距离总和',
      desc: '给定一棵 n 个节点的**正权无向树**。对任意节点 `r`，定义 `S(r)` 为 `r` 到树上所有其他节点的简单路径距离之和。\n\n请你使用**换根 DP** 找出使 `S(r)` **最大**的节点 `r` 以及这个最大值 `S(r)`；如果有多个节点同时达到最大值，输出编号**最小**的那个节点。',
      input: '第一行一个整数 n。\n接下来 `n - 1` 行，每行三个整数 u、v、w，表示一条正权树边。',
      output: '一行两个整数：`r` 与最大距离总和 `S(r)`（空格分隔）。',
      range: '1 ≤ n ≤ 1000，1 ≤ w ≤ 10^9。\n距离总和可能远超 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<vector<pair<int, long long>>> g(n + 1);
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        g[u].push_back(make_pair(v, w));
        g[v].push_back(make_pair(u, w));
    }
    vector<int> par(n + 1, 0), order, st;
    vector<long long> sz(n + 1, 1), down(n + 1, 0), tot(n + 1, 0);
    st.push_back(1);
    par[1] = -1;
    while (!st.empty()) {
        int u = st.back();
        st.pop_back();
        order.push_back(u);
        for (int i = 0; i < (int)g[u].size(); ++i) {
            int v = g[u][i].first;
            if (v == par[u]) continue;
            par[v] = u;
            st.push_back(v);
        }
    }
    for (int i = n - 1; i >= 0; --i) {
        int u = order[i];
        for (int j = 0; j < (int)g[u].size(); ++j) {
            int v = g[u][j].first;
            if (v == par[u]) continue;
            long long w = g[u][j].second;
            sz[u] += sz[v];
            down[u] += down[v] + sz[v] * w;
        }
    }
    tot[1] = down[1];
    for (int i = 0; i < n; ++i) {
        int u = order[i];
        for (int j = 0; j < (int)g[u].size(); ++j) {
            int v = g[u][j].first;
            if (v == par[u]) continue;
            long long w = g[u][j].second;
            tot[v] = tot[u] + (n - 2LL * sz[v]) * w;
        }
    }
    int bestNode = 1;
    for (int i = 2; i <= n; ++i) {
        if (tot[i] > tot[bestNode]) bestNode = i;
    }
    cout << bestNode << ' ' << tot[bestNode] << '\\n';
    return 0;
}`,
      hints: [
        '第一遍自底向上遍历：以 1 为根算出每个子树大小 `sz[u]`，以及子树内所有点到 `u` 的距离总和 `down[u] = sum(down[v] + sz[v] * w)`。',
        '第二遍自顶向下换根：当根从 `u` 移动到子节点 `v` 时，`v` 子树内的 `sz[v]` 个点距离各减少 `w`，其余 `n - sz[v]` 个点距离各增加 `w`，于是 `tot[v] = tot[u] + (n - 2 * sz[v]) * w`。',
        '遍历 `1..n` 取严格更大的 `tot[i]` 即可自动保证平局时选择编号最小的节点。',
      ],
      cases: [
        ['三点链两端并列取小', mk(3, [[1, 2, 5], [2, 3, 5]])],
        ['不对称链右端更大', mk(3, [[1, 2, 2], [2, 3, 10]])],
        ['星形叶子全并列', mk(5, [[1, 2, 7], [1, 3, 7], [1, 4, 7], [1, 5, 7]])],
        ['单点边界', mk(1, [])],
        ['两点并列输出 1', mk(2, [[1, 2, 1000000000]])],
        ['偏心星形选最远叶', mk(5, [[1, 2, 1], [1, 3, 1], [1, 4, 1], [1, 5, 100]])],
        ['Y 字形长臂胜出', mk(7, [[1, 2, 10], [2, 3, 10], [1, 4, 1], [4, 5, 1], [1, 6, 30], [6, 7, 1]])],
        ['完全二叉树等权', mk(15, rng.wTree(15, 5, 5, 'binary'))],
        ['大权长链防溢出', mk(30, rng.wTree(30, 900000000, 1000000000, 'chain'))],
        ['编号乱序重排树', mk(20, rng.shuffle(rng.wTree(20, 1, 1000, 'random')))],
        ['五十点星形大权', mk(50, rng.wTree(50, 100000000, 1000000000, 'star'))],
        ['中等随机树', mk(100, rng.wTree(100, 1, 100000, 'random'))],
        ['二百点深树', mk(200, rng.wTree(200, 1, 10000000, 'deep'))],
        ['三百点链状全最大', mk(300, rng.wTree(300, 1000000000, 1000000000, 'chain'))],
        ['五百点随机大权', mk(500, rng.wTree(500, 1, 1000000000, 'random'))],
        ['八百点二叉树', mk(800, rng.wTree(800, 1, 100000000, 'binary'))],
        ['千点星形高权', mk(1000, rng.wTree(1000, 1, 1000000000, 'star'))],
        ['千点满规模随机', mk(1000, rng.wTree(1000, 1, 1000000000, 'random'))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('tree-dp-e');
    const mk = (k, pairs) => `${pairs.length} ${k}\n${pairs.map((p) => p.join(' ')).join('\n')}`;
    const genCourses = (n, wLo, wHi, style = 'random') => {
      const out = [];
      for (let i = 1; i <= n; i++) {
        let p = 0;
        if (i > 1) {
          if (style === 'chain') p = i - 1;
          else if (style === 'forest') p = rng.bool(0.25) ? 0 : rng.int(1, i - 1);
          else if (style === 'star') p = rng.bool(0.3) ? 0 : 1;
          else p = rng.int(0, i - 1);
        }
        out.push([p, rng.int(wLo, wHi)]);
      }
      return out;
    };
    return makeProblem({
      parentSlug: 'tree-dp',
      partNo: 5,
      grade: 8,
      title: '树形 DP：树上课程选修背包',
      desc: '学校提供 n 门课程（编号 `1..n`）。每门课 i 有一门直接先修课 `p[i]`（`p[i] = 0` 表示没有先修课）和学分 `w[i]`。选修一门课的前提是**必须同时选修它的先修课**（因此所有依赖形成以虚拟课程 `0` 为根的树）。\n\n请你恰好选修 **k 门课程**，求能获得的最大总学分。',
      input: '第一行两个整数 n 和 k。\n接下来 n 行，第 i 行两个整数 `p[i]` 和 `w[i]`，表示课程 i 的先修课编号与学分。',
      output: '一行一个整数：恰好选修 k 门课的最大总学分。',
      range: '1 ≤ k ≤ n ≤ 200，0 ≤ p[i] < i，0 ≤ w[i] ≤ 10^7。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long NEG = -(long long)4e18;
int n, K;
long long w[205], dp[205][205];
int sz[205];
vector<int> g[205];

void dfs(int u) {
    sz[u] = 1;
    dp[u][1] = w[u];
    for (int i = 0; i < (int)g[u].size(); ++i) {
        int v = g[u][i];
        dfs(v);
        int limU = min(sz[u], K);
        int limV = min(sz[v], K);
        long long ndp[205];
        int limNew = min(sz[u] + sz[v], K);
        for (int a = 0; a <= limNew; ++a) ndp[a] = NEG;
        for (int a = 1; a <= limU; ++a) {
            if (dp[u][a] <= NEG / 2) continue;
            if (dp[u][a] > ndp[a]) ndp[a] = dp[u][a];
            for (int b = 1; b <= limV && a + b <= K; ++b) {
                if (dp[v][b] <= NEG / 2) continue;
                long long cand = dp[u][a] + dp[v][b];
                if (cand > ndp[a + b]) ndp[a + b] = cand;
            }
        }
        sz[u] += sz[v];
        for (int a = 0; a <= limNew; ++a) dp[u][a] = ndp[a];
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int k;
    if (!(cin >> n >> k)) return 0;
    K = k + 1;
    for (int i = 0; i <= n; ++i)
        for (int j = 0; j <= K; ++j) dp[i][j] = NEG;
    w[0] = 0;
    for (int i = 1; i <= n; ++i) {
        int p;
        cin >> p >> w[i];
        g[p].push_back(i);
    }
    dfs(0);
    cout << dp[0][K] << '\\n';
    return 0;
}`,
      hints: [
        '引入虚拟根节点 `0`（学分 `w[0] = 0`）把所有无先修课的课程连到 `0` 下，于是问题等价于：在以 `0` 为根的树里选**包含根 `0` 在内共 `K = k + 1` 个节点**的连通块，使学分和最大。',
        '令 `dp[u][j]` 表示在 `u` 子树中选 `j` 个节点（必须含 `u`）的最大总学分。合并子树 `v` 时用临时数组 `ndp` 做类似分组背包的转移，并用 `min(sz[u], K)` 与 `min(sz[v], K)` 控制上界以实现 O(n·k) 复杂度。',
        '注意如果 `w` 较大且 `k` 可达 200，务必使用 `long long` 并将非法状态初始化为 `-4e18`。',
      ],
      cases: [
        ['NOIP 经典选课样例', mk(4, [[2, 2], [0, 1], [0, 4], [2, 1], [0, 7], [0, 6], [2, 2]])],
        ['必须经过低分前置课', mk(3, [[0, 1], [1, 1], [2, 100], [0, 10], [0, 10], [0, 10]])],
        ['全选所有课程', mk(5, [[0, 3], [1, 4], [1, 5], [2, 6], [0, 7]])],
        ['只选一门根课', mk(4, [[0, 10], [1, 1000], [0, 25], [3, 999]])],
        ['单门课程', mk(1, [[0, 10000000]])],
        ['深链必须从头选起', mk(6, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1000]])],
        ['全零学分课程', mk(10, genCourses(10, 0, 0, 'forest'))],
        ['森林多个独立根', mk(12, [[0, 5], [1, 20], [1, 30], [0, 4], [4, 50], [0, 6], [6, 1], [6, 2], [0, 8], [8, 40], [10, 60], [0, 9]])],
        ['高学分长链防溢出', mk(30, genCourses(30, 9000000, 10000000, 'chain'))],
        ['小规模随机森林', mk(8, genCourses(15, 1, 100, 'forest'))],
        ['选一半随机树', mk(15, genCourses(30, 1, 1000, 'random'))],
        ['中等深链 k 小', mk(10, genCourses(50, 1, 10000, 'chain'))],
        ['中等森林半选', mk(40, genCourses(80, 1, 50000, 'forest'))],
        ['星形根加大量叶子', mk(50, genCourses(100, 1, 100000, 'star'))],
        ['较高学分森林', mk(60, genCourses(120, 1, 10000000, 'forest'))],
        ['满树 k=100 压力', mk(100, genCourses(160, 1, 10000000, 'random'))],
        ['深链二百选百', mk(100, genCourses(200, 1, 10000000, 'chain'))],
        ['满规模全选 200', mk(200, genCourses(200, 1, 10000000, 'forest'))],
        ['满规模 k=1', mk(1, genCourses(200, 1, 10000000, 'random'))],
        ['满规模随机压轴', mk(120, genCourses(200, 0, 10000000, 'forest'))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

// ---------- 9. bitmask-dp (grade 8) ----------
function buildBitmaskDp() {
  const P1 = (() => {
    const mk = (n, k) => `${n} ${k}`;
    return makeProblem({
      parentSlug: 'bitmask-dp',
      partNo: 1,
      grade: 8,
      title: '状压 DP：互不侵犯',
      desc: '在一个 `n × n` 的棋盘上摆放恰好 `k` 个国王。国王可以攻击与自己相邻的 **8 个方向**（上下、左右、四个斜角）。要求任意两个国王之间互不攻击。\n\n请你计算一共有多少种合法的摆放方案。',
      input: '一行两个整数 n 和 k。',
      output: '一行一个整数：合法摆放方案数。',
      range: '1 ≤ n ≤ 9，0 ≤ k ≤ n²。\n方案数可能超过 `int`，请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

long long dp[85][512], ndp[85][512];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    int M = 1 << n;
    vector<int> bits(M, 0), masks, cnt;
    for (int s = 1; s < M; ++s) bits[s] = bits[s >> 1] + (s & 1);
    for (int s = 0; s < M; ++s) {
        if (s & (s << 1)) continue;
        masks.push_back(s);
        cnt.push_back(bits[s]);
    }
    int sz = (int)masks.size();
    for (int a = 0; a < sz; ++a)
        if (cnt[a] <= k) dp[cnt[a]][a] = 1;
    for (int row = 2; row <= n; ++row) {
        for (int j = 0; j <= k; ++j)
            for (int a = 0; a < sz; ++a) ndp[j][a] = 0;
        for (int a = 0; a < sz; ++a) {
            int s = masks[a];
            for (int b = 0; b < sz; ++b) {
                int t = masks[b];
                if ((s & t) || ((s << 1) & t) || (s & (t << 1))) continue;
                for (int j = 0; j + cnt[a] <= k; ++j)
                    ndp[j + cnt[a]][a] += dp[j][b];
            }
        }
        for (int j = 0; j <= k; ++j)
            for (int a = 0; a < sz; ++a) dp[j][a] = ndp[j][a];
    }
    long long ans = 0;
    for (int a = 0; a < sz; ++a) ans += dp[k][a];
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '按行逐层状压：用二进制整数 `s` 表示某一行的摆放情况，先预处理出所有行内无相邻 1 的合法状态（`!(s & (s << 1))`）及对应的国王个数。',
        '相邻两行状态 `s` 和 `t` 互不侵犯的充要条件是：`(s & t) == 0 && ((s << 1) & t) == 0 && (s & (t << 1)) == 0`。',
        '用滚动数组 `dp[已放个数][行状态编号]` 转移，最后累加所有终态中恰好放了 `k` 个国王的方案数。',
      ],
      cases: [
        ['三乘三放两个', mk(3, 2)],
        ['经典四乘四放五个', mk(4, 5)],
        ['不放国王唯一解', mk(5, 0)],
        ['一乘一放一个', mk(1, 1)],
        ['二乘二放两个无解', mk(2, 2)],
        ['三乘三满放四个', mk(3, 4)],
        ['四乘四放超过上限', mk(4, 10)],
        ['五乘五放六个', mk(5, 6)],
        ['六乘六放九个', mk(6, 9)],
        ['七乘七放十二个', mk(7, 12)],
        ['八乘八放十四个', mk(8, 14)],
        ['九乘九放十五个', mk(9, 15)],
      ],
    });
  })();

  const P2 = (() => {
    const rng = makeRng('bitmask-dp-b');
    const mk = (mat) => `${mat.length}\n${mat.map((r) => r.join(' ')).join('\n')}`;
    const genMat = (n, wLo, wHi, noProb = 0) => {
      const m = Array.from({ length: n }, () => new Array(n).fill(0));
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (i !== j) m[i][j] = rng.bool(noProb) ? -1 : rng.int(wLo, wHi);
      return m;
    };
    return makeProblem({
      parentSlug: 'bitmask-dp',
      partNo: 2,
      grade: 8,
      title: '状压 DP：旅行商最短回路',
      desc: '有 n 个城市（编号 `0..n-1`），给出一个 `n × n` 的**有向**费用矩阵 `cost`：从城市 `i` 直接前往城市 `j` 的费用为 `cost[i][j]`（若为 `-1` 表示没有直达道路，对角线均为 `0`）。\n\n请你从城市 `0` 出发，**恰好访问每个其他城市一次**，最后返回城市 `0`，求最小总费用。若不存在这样的回路，输出 `-1`。',
      input: '第一行一个整数 n。\n接下来 n 行，每行 n 个整数，表示费用矩阵 `cost`。',
      output: '一行一个整数：最短哈密顿回路总费用；不存在输出 `-1`。',
      range: '2 ≤ n ≤ 14，0 ≤ cost[i][j] ≤ 10^8 或 `cost[i][j] = -1`。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long cost[15][15], dp[1 << 14][14];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 0; i < n; ++i)
        for (int j = 0; j < n; ++j)
            cin >> cost[i][j];
    int M = 1 << n;
    for (int s = 0; s < M; ++s)
        for (int u = 0; u < n; ++u)
            dp[s][u] = INF;
    dp[1][0] = 0;
    for (int s = 1; s < M; ++s) {
        if (!(s & 1)) continue;
        for (int u = 0; u < n; ++u) {
            if (dp[s][u] >= INF) continue;
            for (int v = 0; v < n; ++v) {
                if ((s & (1 << v)) || cost[u][v] == -1) continue;
                int ns = s | (1 << v);
                if (dp[s][u] + cost[u][v] < dp[ns][v]) dp[ns][v] = dp[s][u] + cost[u][v];
            }
        }
    }
    long long ans = INF;
    int full = M - 1;
    for (int u = 1; u < n; ++u) {
        if (dp[full][u] < INF && cost[u][0] != -1) {
            if (dp[full][u] + cost[u][0] < ans) ans = dp[full][u] + cost[u][0];
        }
    }
    if (ans >= INF / 2) cout << -1 << '\\n';
    else cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '令 `dp[mask][u]` 表示已访问集合为 `mask`（一定包含起点 `0`）且当前停在城市 `u` 时的最小费用；初值 `dp[1][0] = 0`。',
        '转移时枚举下一个未访问城市 `v`（且 `cost[u][v] != -1`）：`dp[mask | (1<<v)][v] = min(..., dp[mask][u] + cost[u][v])`。',
        '最终答案是 `min_{u=1..n-1} (dp[(1<<n)-1][u] + cost[u][0])`（注意要求 `cost[u][0] != -1`）。',
      ],
      cases: [
        ['四城不对称有向', mk([[0, 10, 15, 20], [5, 0, 9, 10], [6, 13, 0, 12], [8, 8, 9, 0]])],
        ['缺少回程边无解', mk([[0, 5, -1], [-1, 0, 7], [-1, -1, 0]])],
        ['两城往返', mk([[0, 12345678], [87654321, 0]])],
        ['唯一有向环', mk([[0, 3, -1, -1], [-1, 0, 4, -1], [-1, -1, 0, 5], [6, -1, -1, 0]])],
        ['全零费用回路', mk([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]])],
        ['大权完全图防溢出', mk(genMat(6, 90000000, 100000000, 0))],
        ['稀疏图无解', mk(genMat(7, 1, 100, 0.75))],
        ['非对称五城随机', mk(genMat(5, 1, 50, 0.1))],
        ['八城稀疏连通', mk(genMat(8, 1, 1000, 0.35))],
        ['十城中等完全图', mk(genMat(10, 1, 100000, 0))],
        ['十一城带断边', mk(genMat(11, 1, 500000, 0.2))],
        ['十二城高权完全图', mk(genMat(12, 1000000, 100000000, 0))],
        ['十三城随机断边', mk(genMat(13, 1, 1000000, 0.25))],
        ['十四城满规模压力', mk(genMat(14, 1, 100000000, 0))],
      ],
    });
  })();

  const P3 = (() => {
    const rng = makeRng('bitmask-dp-c');
    const mk = (m, sets) => `${m} ${sets.length}\n${sets.map(([c, elems]) => `${c} ${elems.length}${elems.length ? ' ' + elems.join(' ') : ''}`).join('\n')}`;
    const genSets = (m, n, cLo, cHi, p = 0.28) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const elems = [];
        for (let j = 0; j < m; j++) if (rng.bool(p)) elems.push(j);
        if (elems.length === 0) elems.push(rng.int(0, m - 1));
        out.push([rng.int(cLo, cHi), elems]);
      }
      return out;
    };
    return makeProblem({
      parentSlug: 'bitmask-dp',
      partNo: 3,
      grade: 8,
      title: '状压 DP：最少代价集合覆盖',
      desc: '全集包含 `m` 个元素（编号 `0..m-1`）。现有 `n` 个候选子集，第 i 个子集有一个购买花费 `c[i]`，并覆盖若干指定元素。\n\n请你挑选若干子集，使得它们的并集恰好覆盖全部 `m` 个元素，求**最小总花费**；如果无法覆盖全部元素，输出 `-1`。',
      input: '第一行两个整数 m 和 n。\n接下来 n 行，每行先给出花费 `c[i]` 和元素个数 `cnt`，随后给出 `cnt` 个互不相同的元素编号（均在 `0..m-1` 内）。',
      output: '一行一个整数：覆盖全部元素的最小总花费；无解输出 `-1`。',
      range: '1 ≤ m ≤ 16，1 ≤ n ≤ 40，0 ≤ c[i] ≤ 10^9。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    if (!(cin >> m >> n)) return 0;
    vector<long long> cost(n);
    vector<int> smask(n, 0);
    for (int i = 0; i < n; ++i) {
        int cnt;
        cin >> cost[i] >> cnt;
        int mk = 0;
        for (int j = 0; j < cnt; ++j) {
            int x;
            cin >> x;
            mk |= (1 << x);
        }
        smask[i] = mk;
    }
    int M = 1 << m;
    vector<long long> dp(M, INF);
    dp[0] = 0;
    for (int i = 0; i < n; ++i) {
        int mk = smask[i];
        long long c = cost[i];
        for (int s = 0; s < M; ++s) {
            if (dp[s] >= INF) continue;
            int ns = s | mk;
            if (dp[s] + c < dp[ns]) dp[ns] = dp[s] + c;
        }
    }
    if (dp[M - 1] >= INF / 2) cout << -1 << '\\n';
    else cout << dp[M - 1] << '\\n';
    return 0;
}`,
      hints: [
        '把已覆盖的元素集合压成一个 `0..2^m-1` 的二进制整数 `mask`，每个候选子集也压成一个整数 `smask[i]`。',
        '令 `dp[s]` 表示达到覆盖状态 `s` 的最小总花费，初值 `dp[0] = 0`，其余为 `INF`。',
        '注意集合覆盖是按位或（`s | mk >= s`），所以对每个子集从小到大遍历 `s` 不会漏状态，且重复选择同子集不会更优（花费非负）。',
      ],
      cases: [
        ['重叠小集优于全集', mk(4, [[100, [0, 1, 2, 3]], [20, [0, 1]], [25, [1, 2]], [30, [2, 3]]])],
        ['缺少某元素无解', mk(4, [[5, [0, 1]], [6, [1, 2]], [7, [0, 2]]])],
        ['包含空子集干扰', mk(3, [[0, []], [10, [0, 2]], [12, [1]], [25, [0, 1, 2]]])],
        ['单元素选最便宜', mk(1, [[50, [0]], [3, [0]], [10, [0]]])],
        ['全零花费覆盖', mk(5, [[0, [0, 1]], [0, [2, 3]], [0, [4]]])],
        ['相同集合不同价格', mk(4, [[100, [0, 1]], [10, [0, 1]], [50, [2, 3]], [5, [2, 3]]])],
        ['单元素高价防溢出', mk(16, Array.from({ length: 16 }, (_, i) => [1000000000, [i]]))],
        ['贪心失败经典陷阱', mk(6, [[10, [0, 1, 2, 3]], [6, [0, 1, 2]], [6, [3, 4, 5]], [10, [4, 5]]])],
        ['含重复大集合', mk(8, genSets(8, 20, 1, 500, 0.35))],
        ['缺失最高位无解', mk(12, genSets(11, 25, 1, 1000, 0.3))],
        ['小规模随机覆盖', mk(10, genSets(10, 20, 1, 10000, 0.25))],
        ['中等规模稀疏覆盖', mk(12, genSets(12, 30, 1, 1000000, 0.2))],
        ['十四元中等压力', mk(14, genSets(14, 35, 1, 100000000, 0.22))],
        ['十五元随机集合', mk(15, genSets(15, 38, 1, 1000000000, 0.22))],
        ['十六元高权稀疏', mk(16, [...Array.from({ length: 16 }, (_, i) => [1000000000, [i]]), ...genSets(16, 24, 1, 1000000000, 0.28)])],
        ['十六元满规模压力', mk(16, genSets(16, 40, 0, 1000000000, 0.25))],
      ],
    });
  })();

  const P4 = (() => {
    const rng = makeRng('bitmask-dp-d');
    const mk = (mat) => `${mat.length}\n${mat.map((r) => r.join(' ')).join('\n')}`;
    const genMat = (n, wLo, wHi, noProb = 0) => {
      const m = Array.from({ length: n }, () => new Array(n).fill(0));
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (i !== j) m[i][j] = rng.bool(noProb) ? -1 : rng.int(wLo, wHi);
      return m;
    };
    return makeProblem({
      parentSlug: 'bitmask-dp',
      partNo: 4,
      grade: 8,
      title: '状压 DP：任意起点的最短哈密顿路径',
      desc: '有 n 个节点（编号 `0..n-1`），给出 `n × n` 的**有向**边权矩阵 `dist`（`-1` 表示无边，对角线为 `0`）。你可以从**任意一个节点**出发，**恰好访问每个节点一次**，停在**任意一个节点**（不需要返回起点）。\n\n求这样的哈密顿路径的最小总长度；若不存在，输出 `-1`。只有 1 个节点时输出 `0`。',
      input: '第一行一个整数 n。\n接下来 n 行，每行 n 个整数，表示有向边权矩阵 `dist`。',
      output: '一行一个整数：最短哈密顿路径总长度；不存在输出 `-1`。',
      range: '1 ≤ n ≤ 14，0 ≤ dist[i][j] ≤ 10^8 或 `dist[i][j] = -1`。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long dist[15][15], dp[1 << 14][14];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 0; i < n; ++i)
        for (int j = 0; j < n; ++j)
            cin >> dist[i][j];
    int M = 1 << n;
    for (int s = 0; s < M; ++s)
        for (int u = 0; u < n; ++u)
            dp[s][u] = INF;
    for (int u = 0; u < n; ++u) dp[1 << u][u] = 0;
    for (int s = 1; s < M; ++s) {
        for (int u = 0; u < n; ++u) {
            if (dp[s][u] >= INF) continue;
            for (int v = 0; v < n; ++v) {
                if ((s & (1 << v)) || dist[u][v] == -1) continue;
                int ns = s | (1 << v);
                if (dp[s][u] + dist[u][v] < dp[ns][v]) dp[ns][v] = dp[s][u] + dist[u][v];
            }
        }
    }
    long long ans = INF;
    int full = M - 1;
    for (int u = 0; u < n; ++u)
        if (dp[full][u] < ans) ans = dp[full][u];
    if (ans >= INF / 2) cout << -1 << '\\n';
    else cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '与 TSP 不同的是起点任意、终点任意，且无需回到起点！因此初始化时对**每一个** `u` 都设 `dp[1 << u][u] = 0`。',
        '状态转移完全相同：`dp[s | (1<<v)][v] = min(..., dp[s][u] + dist[u][v])`（仅当 `v` 未访问且 `dist[u][v] != -1`）。',
        '最后对所有终点 `u` 取 `min(dp[(1<<n)-1][u])`；若仍为 `INF` 输出 `-1`。',
      ],
      cases: [
        ['必须选对起点', mk([[0, 100, -1, -1], [-1, 0, 100, -1], [2, -1, 0, -1], [-1, -1, -1, 0]])],
        ['唯一有向链', mk([[0, -1, 5, -1], [-1, 0, -1, -1], [-1, -1, 0, 7], [-1, 3, -1, 0]])],
        ['单点输出 0', mk([[0]])],
        ['两点仅有单向边', mk([[0, -1], [9, 0]])],
        ['两点互不连通', mk([[0, -1], [-1, 0]])],
        ['四点完全不对称', mk([[0, 2, 9, 10], [1, 0, 6, 4], [15, 7, 0, 8], [6, 3, 12, 0]])],
        ['全零权完全图', mk(Array.from({ length: 5 }, () => new Array(5).fill(0)))],
        ['必须从末尾出发', mk((() => { const p = [4, 2, 0, 3, 1]; const m = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => (i === j ? 0 : -1))); for (let i = 0; i < 4; i++) m[p[i]][p[i + 1]] = 10; return m; })())],
        ['大权长链防溢出', mk((() => { const p = rng.perm(10).map((x) => x - 1); const m = Array.from({ length: 10 }, (_, i) => Array.from({ length: 10 }, (_, j) => (i === j ? 0 : -1))); for (let i = 0; i < 9; i++) m[p[i]][p[i + 1]] = 100000000; return m; })())],
        ['稀疏图无解', mk(genMat(8, 1, 100, 0.78))],
        ['七点随机带断边', mk(genMat(7, 1, 500, 0.25))],
        ['九点随机完全', mk(genMat(9, 1, 10000, 0))],
        ['十点高权稀疏', mk(genMat(10, 1, 100000000, 0.3))],
        ['十一点随机', mk(genMat(11, 1, 1000000, 0.15))],
        ['十二点完全高权', mk(genMat(12, 1000000, 100000000, 0))],
        ['十三点随机断边', mk(genMat(13, 1, 1000000, 0.25))],
        ['十四点稀疏有向', mk(genMat(14, 1, 100000000, 0.35))],
        ['十四点满规模完全', mk(genMat(14, 1, 100000000, 0))],
      ],
    });
  })();

  const P5 = (() => {
    const rng = makeRng('bitmask-dp-e');
    const mk = (mat) => `${mat.length}\n${mat.map((r) => r.join(' ')).join('\n')}`;
    const genMat = (n, wLo, wHi, forbidProb = 0) => {
      const m = [];
      for (let i = 0; i < n; i++) {
        const row = [];
        for (let j = 0; j < n; j++) row.push(rng.bool(forbidProb) ? -1 : rng.int(wLo, wHi));
        m.push(row);
      }
      return m;
    };
    return makeProblem({
      parentSlug: 'bitmask-dp',
      partNo: 5,
      grade: 8,
      title: '状压 DP：带禁区的最优指派匹配',
      desc: '有 n 名工人（编号 `0..n-1`）和 n 项任务（编号 `0..n-1`）。给出一个 `n × n` 的代价矩阵 `cost`：指派工人 `i` 完成任务 `j` 的代价为 `cost[i][j]`；如果 `cost[i][j] = -1`，说明工人 `i` **不能**胜任任务 `j`（禁区）。\n\n要求给每名工人恰好分配一项互不相同的任务，求**最小总代价**；若不存在任何合法完美匹配，输出 `-1`。',
      input: '第一行一个整数 n。\n接下来 n 行，每行 n 个整数，表示代价矩阵 `cost`。',
      output: '一行一个整数：最小总指派代价；无解输出 `-1`。',
      range: '1 ≤ n ≤ 16，0 ≤ cost[i][j] ≤ 10^9 或 `cost[i][j] = -1`。\n请使用 `long long`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long cost[17][17], dp[1 << 16];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 0; i < n; ++i)
        for (int j = 0; j < n; ++j)
            cin >> cost[i][j];
    int M = 1 << n;
    for (int s = 0; s < M; ++s) dp[s] = INF;
    dp[0] = 0;
    for (int s = 0; s < M - 1; ++s) {
        if (dp[s] >= INF) continue;
        int i = __builtin_popcount(s);
        for (int j = 0; j < n; ++j) {
            if ((s & (1 << j)) || cost[i][j] == -1) continue;
            int ns = s | (1 << j);
            if (dp[s] + cost[i][j] < dp[ns]) dp[ns] = dp[s] + cost[i][j];
        }
    }
    if (dp[M - 1] >= INF / 2) cout << -1 << '\\n';
    else cout << dp[M - 1] << '\\n';
    return 0;
}`,
      hints: [
        '关键降维观察：如果按工人 `0, 1, ..., n-1` 的顺序依次分配任务，那么当前已被占用的任务集合 `s` 中 `1` 的个数（`popcount(s)`）就**恰好等于**当前待分配的工人编号 `i`！',
        '因此状态只需一维 `dp[s]`，复杂度从 `O(n² · 2^n)` 降到 `O(n · 2^n)`，`n = 16` 时仅约一百万次运算。',
        '枚举尚未占用的任务 `j` 且 `cost[i][j] != -1`，转移 `dp[s | (1<<j)] = min(..., dp[s] + cost[i][j])`；最后检查 `dp[(1<<n)-1]` 是否可达。',
      ],
      cases: [
        ['三乘三经典指派', mk([[9, 2, 7], [6, 4, 3], [5, 8, 1]])],
        ['禁区迫使改派', mk([[1, 100, -1], [100, 1, -1], [-1, 1, 50]])],
        ['霍尔定理不满足无解', mk([[5, -1, -1], [8, -1, -1], [3, 4, 5]])],
        ['单人单任务合法', mk([[999999999]])],
        ['单人单任务禁用', mk([[-1]])],
        ['全禁用无解', mk([[-1, -1, -1], [-1, -1, -1], [-1, -1, -1]])],
        ['全零代价矩阵', mk(Array.from({ length: 6 }, () => new Array(6).fill(0)))],
        ['唯一反斜对角匹配', mk(Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => (i + j === 5 ? 1000000000 : -1))))],
        ['大代价十六人防溢出', mk(Array.from({ length: 16 }, (_, i) => Array.from({ length: 16 }, (_, j) => (i === j ? 1000000000 : -1))))],
        ['四乘四贪心失败陷阱', mk([[1, 2, 100, 100], [1, 100, 2, 100], [100, 1, 100, 2], [100, 100, 1, 2]])],
        ['小规模随机带禁区', mk(genMat(6, 1, 100, 0.35))],
        ['八乘八稀疏无解', mk(genMat(8, 1, 500, 0.72))],
        ['十乘十随机带禁区', mk(genMat(10, 1, 10000, 0.3))],
        ['十二乘十二随机完全', mk(genMat(12, 1, 1000000, 0))],
        ['十三乘十三高权禁区', mk(genMat(13, 1, 1000000000, 0.35))],
        ['十四乘十四稀疏有解', mk((() => { const p = rng.perm(14).map((x) => x - 1); const m = genMat(14, 1, 1000000, 0.65); for (let i = 0; i < 14; i++) m[i][p[i]] = rng.int(1, 1000000); return m; })())],
        ['十五乘十五随机完全', mk(genMat(15, 0, 1000000000, 0))],
        ['十六乘十六稀疏无解', mk(genMat(16, 1, 1000000, 0.78))],
        ['十六乘十六高权禁区', mk((() => { const p = rng.perm(16).map((x) => x - 1); const m = genMat(16, 1, 1000000000, 0.55); for (let i = 0; i < 16; i++) m[i][p[i]] = rng.int(500000000, 1000000000); return m; })())],
        ['十六乘十六满规模压力', mk(genMat(16, 0, 1000000000, 0.1))],
      ],
    });
  })();

  return [P1, P2, P3, P4, P5];
}

module.exports = function build() {
  return [
    ...buildFloydPath(),
    ...buildMstKruskal(),
    ...buildTopoSort(),
    ...buildLisLinear(),
    ...buildKnapsackFull(),
    ...buildDijkstra(),
    ...buildIntervalDp(),
    ...buildTreeDp(),
    ...buildBitmaskDp(),
  ];
};

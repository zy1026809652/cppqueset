/**
 * 第二题内容 · 第二批（第 27–52 关）
 * 规则同第一批：同知识点、换问法，期望输出由 cases() 现算。
 */

const ST = `#include <iostream>
using namespace std;

int main() {
    
    return 0;
}
`;

const S = (arr) => arr.join(' ');

// 简易最小堆，给「合并果子」用
function heapPush(h, v) {
  h.push(v);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p] <= h[i]) break;
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
}
function heapPop(h) {
  const top = h[0];
  const last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1; const r = l + 1;
      let m = i;
      if (l < h.length && h[l] < h[m]) m = l;
      if (r < h.length && h[r] < h[m]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}

module.exports = [
  {
    parent: 'tree-traverse',
    title: '二叉树：前序遍历',
    desc: '上一题写中序，这一题写前序：先访问根，再左子树，再右子树。三个遍历的差别只在访问根的时机。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n接下来 n 行，第 i 行两个整数 lc[i] rc[i]，-1 表示没有孩子。根是 0 号节点。',
    output: '一行 n 个整数：前序遍历的节点编号，用空格隔开。',
    cases: () => {
      const f = (ch) => {
        const out = [];
        const go = (u) => {
          if (u === -1) return;
          out.push(u); go(ch[u][0]); go(ch[u][1]);
        };
        go(0);
        return out.join(' ');
      };
      const mk = (ch) => ({ in: ch.length + '\n' + ch.map((r) => S(r)).join('\n'), out: f(ch) });
      return [mk([[-1, -1], [-1, -1], [-1, -1]]), mk([[1, 2], [-1, -1], [-1, -1]]), mk([[1, 2], [3, -1], [-1, -1], [-1, -1]]), mk([[-1, 1], [-1, 2], [-1, -1]])];
    },
  },
  {
    parent: 'dfs-island',
    title: 'DFS：最大的岛有多大',
    desc: '上一题数岛的数量，这一题找面积最大的那座岛（相连的 1 的个数，上下左右相连算一座）。全是水时输出 0。',
    input: '第一行两个整数 m 和 n，1 ≤ m, n ≤ 100。\n接下来 m 行，每行 n 个 0/1。',
    output: '一行一个整数：最大岛屿的面积。',
    cases: () => {
      const f = (g) => {
        const m = g.length; const n = g[0].length;
        const seen = Array.from({ length: m }, () => new Array(n).fill(false));
        let best = 0;
        const dfs = (x, y) => {
          if (x < 0 || y < 0 || x >= m || y >= n || g[x][y] !== 1 || seen[x][y]) return 0;
          seen[x][y] = true;
          return 1 + dfs(x + 1, y) + dfs(x - 1, y) + dfs(x, y + 1) + dfs(x, y - 1);
        };
        for (let i = 0; i < m; i += 1) for (let j = 0; j < n; j += 1) {
          if (g[i][j] === 1 && !seen[i][j]) best = Math.max(best, dfs(i, j));
        }
        return String(best);
      };
      const mk = (g) => ({ in: g.length + ' ' + g[0].length + '\n' + g.map((r) => S(r)).join('\n'), out: f(g) });
      return [mk([[1, 0], [0, 1]]), mk([[0, 0], [0, 0]]), mk([[1, 1, 0], [0, 1, 0], [1, 0, 1]]), mk([[1]])];
    },
  },
  {
    parent: 'linked-list',
    title: '链表：正中间那个节点',
    desc: '上一题把链表反转，这一题找中间节点：奇数个取正中间，偶数个取偏左的那个。可以用快慢指针，也可以直接按下标取。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n第二行 n 个整数，按顺序给出链表的值。',
    output: '一行一个整数：中间节点的值。',
    cases: () => {
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: String(a[Math.floor((a.length - 1) / 2)]) });
      return [mk([1, 2, 3, 4, 5]), mk([4, 5]), mk([7]), mk([9, 8, 7, 6])];
    },
  },
  {
    parent: 'bigint-add',
    title: '高精度：两个大数相减',
    desc: '上一题做大数加法，这一题做减法，保证被减数不小于减数，所以结果一定非负。按位从后往前减，记得处理借位。',
    input: '一行两个正整数 a 和 b，用空格隔开，保证 b ≤ a，两者的位数都不超过 100 位。',
    output: '一行一个整数，表示 a - b。',
    cases: () => {
      const mk = (a, b) => ({ in: a + ' ' + b, out: String(BigInt(a) - BigInt(b)) });
      return [mk('100', '1'), mk('99', '99'), mk('12345678901234567890', '9876543210987654321'), mk('1000000000000000000000000000000', '1')];
    },
  },
  {
    parent: 'vector-dynamic',
    title: 'vector：把队伍里某个人叫走',
    desc: '上一题往中间插人，这一题反过来：每次把当前队伍第 pos 个人删掉。pos 同样按当时的队伍长度计算。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n第二行 n 个整数，表示队伍。\n第三行一个整数 m，0 ≤ m ≤ 100。\n接下来 m 行，每行一个整数 pos。',
    output: '一行，输出所有删除操作结束后的队伍，用空格隔开。',
    cases: () => {
      const f = (arr, poses) => {
        const q = arr.slice();
        for (const p of poses) q.splice(p - 1, 1);
        return q.join(' ');
      };
      const mk = (arr, poses) => ({
        in: arr.length + '\n' + S(arr) + '\n' + poses.length + (poses.length ? '\n' + poses.join('\n') : ''),
        out: f(arr, poses),
      });
      return [mk([1, 2, 3, 4, 5], [3]), mk([1, 2], []), mk([7, 8, 9], [1, 2]), mk([4, 5, 6], [2, 2])];
    },
  },
  {
    parent: 'heap-priority',
    title: '优先队列：最累的那一次合并',
    desc: '上一题算总体力，这一题只问「所有合并里，最费力的那一次花了多少」。合并策略不变，还是每次取最轻的两堆，只是记录最大值。',
    input: '第一行一个整数 n，1 ≤ n ≤ 10000。\n第二行 n 个整数，表示每堆果子的重量。',
    output: '一行一个整数：单次合并的最大代价；n = 1 时输出 0。',
    cases: () => {
      const f = (arr) => {
        if (arr.length <= 1) return '0';
        const h = [];
        arr.forEach((v) => heapPush(h, v));
        let best = 0;
        while (h.length > 1) {
          const a = heapPop(h); const b = heapPop(h);
          const c = a + b;
          best = Math.max(best, c);
          heapPush(h, c);
        }
        return String(best);
      };
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: f(a) });
      return [mk([1, 2, 3]), mk([5]), mk([4, 4, 4, 4]), mk([10, 1, 1, 1])];
    },
  },
  {
    parent: 'map-count',
    title: 'map：出现最多的那个词',
    desc: '上一题按字典序打印所有词和次数，这一题只输出出现次数最多的那个词；次数相同时取字典序更小的。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n第二行 n 个单词，只含小写字母。',
    output: '一行一个单词：出现次数最多的词（并列取字典序最小）。',
    cases: () => {
      const f = (ws) => {
        const m = new Map();
        ws.forEach((w) => m.set(w, (m.get(w) || 0) + 1));
        let best = ws[0]; let bc = 0;
        for (const [w, c] of m) {
          if (c > bc || (c === bc && w < best)) { best = w; bc = c; }
        }
        return best;
      };
      const mk = (ws) => ({ in: ws.length + '\n' + S(ws), out: f(ws) });
      return [mk(['apple', 'banana', 'apple']), mk(['b', 'a', 'a', 'b']), mk(['solo']), mk(['x', 'y', 'x', 'y', 'z'])];
    },
  },
  {
    parent: 'insert-sort',
    title: '插入排序：相邻两个数最多差多少',
    desc: '上一题输出排好序的数组，这一题在排好序之后再扫一遍，找相邻两个数的最大差值。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n第二行 n 个整数，0 ≤ 每个数 ≤ 100000。',
    output: '一行一个整数：排序后相邻两数的最大差值；只有一个数时输出 0。',
    cases: () => {
      const f = (a) => {
        if (a.length < 2) return '0';
        const s = a.slice().sort((x, y) => x - y);
        let best = 0;
        for (let i = 1; i < s.length; i += 1) best = Math.max(best, s[i] - s[i - 1]);
        return String(best);
      };
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: f(a) });
      return [mk([5, 2, 9, 1, 5]), mk([1]), mk([10, 20, 30]), mk([7, 7, 7])];
    },
  },
  {
    parent: 'merge-count',
    title: '归并排序：有多少对相邻的逆序',
    desc: '上一题数所有逆序对（要做到 O(n log n)），这一题只数「相邻两个人」的逆序：a[i] > a[i+1] 的个数，扫一遍就够。',
    input: '第一行一个整数 n，1 ≤ n ≤ 100000。\n第二行 n 个整数。',
    output: '一行一个整数：满足 a[i] > a[i+1] 的位置个数。',
    cases: () => {
      const f = (a) => {
        let c = 0;
        for (let i = 0; i + 1 < a.length; i += 1) if (a[i] > a[i + 1]) c += 1;
        return String(c);
      };
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: f(a) });
      return [mk([3, 1, 2]), mk([1, 2, 3]), mk([5, 4, 3, 2, 1]), mk([1])];
    },
  },
  {
    parent: 'diff-range',
    title: '差分：全部操作结束后的最大值',
    desc: '上一题求最小值，这一题求最大值。差分数组照样维护，最后还原一遍取最大。',
    input: '第一行两个整数 n 和 m，1 ≤ n, m ≤ 100000。\n接下来 m 行，每行三个整数 l、r、v，表示区间 [l, r] 每个数加 v。',
    output: '一行一个整数：所有操作结束后 n 个格子里的最大值。',
    cases: () => {
      const f = (n, ops) => {
        const d = new Array(n + 2).fill(0);
        for (const [l, r, v] of ops) { d[l] += v; d[r + 1] -= v; }
        let cur = 0; let best = -Infinity;
        for (let i = 1; i <= n; i += 1) { cur += d[i]; best = Math.max(best, cur); }
        return String(best);
      };
      const mk = (n, ops) => ({ in: n + ' ' + ops.length + '\n' + ops.map((o) => S(o)).join('\n'), out: f(n, ops) });
      return [mk(5, [[1, 3, 2], [2, 5, 1]]), mk(3, [[1, 1, -5]]), mk(4, [[1, 4, 7]]), mk(2, [[2, 2, 3], [1, 2, -1]])];
    },
  },
  {
    parent: 'two-pointer',
    title: '双指针：到底存不存在',
    desc: '上一题要输出两个下标，这一题只问存不存在两张位置不同、和等于 t 的卡片，输出 YES 或 NO。',
    input: '第一行两个整数 n 和 t，1 ≤ n ≤ 100000。\n第二行 n 个整数，表示卡片上的数。',
    output: '一行：存在输出 `YES`，否则输出 `NO`。',
    cases: () => {
      const f = (a, t) => {
        const seen = new Set();
        for (const v of a) {
          if (seen.has(t - v)) return 'YES';
          seen.add(v);
        }
        return 'NO';
      };
      const mk = (a, t) => ({ in: a.length + ' ' + t + '\n' + S(a), out: f(a, t) });
      return [mk([1, 2, 3, 4], 5), mk([1, 2, 3], 7), mk([3, 3], 6), mk([5], 10)];
    },
  },
  {
    parent: 'gcd-lcm',
    title: '数论：三个数的最大公约数',
    desc: '上一题算两个数的 gcd 和 lcm，这一题算三个数的 gcd：先求前两个的 gcd，再和第三个求一次。',
    input: '一行三个正整数 a、b、c，1 ≤ 每个数 ≤ 1000000000。',
    output: '一行一个整数：三个数的最大公约数。',
    cases: () => {
      const g = (a, b) => (b === 0 ? a : g(b, a % b));
      return [[12, 18, 30], [7, 13, 29], [100, 250, 1000], [9, 9, 9]]
        .map((v) => ({ in: S(v), out: String(g(g(v[0], v[1]), v[2])) }));
    },
  },
  {
    parent: 'fast-pow',
    title: '数论：a 的 b 次方的个位数',
    desc: '上一题对 p 取模，这一题只看个位数，也就是对 10 取模。b 还是很大，仍然要用快速幂。',
    input: '一行两个整数 a 和 b，1 ≤ a ≤ 1000000000，0 ≤ b ≤ 1000000000。',
    output: '一行一个整数：aᵇ 的个位数字（0 到 9）。',
    cases: () => {
      const f = (a, b) => {
        let base = a % 10; let e = b; let r = 1;
        while (e > 0) {
          if (e & 1) r = (r * base) % 10;
          base = (base * base) % 10;
          e = Math.floor(e / 2);
        }
        return String(r);
      };
      return [[2, 10], [7, 0], [3, 4], [123456789, 1000000000]]
        .map(([a, b]) => ({ in: a + ' ' + b, out: f(a, b) }));
    },
  },
  {
    parent: 'graph-build',
    title: '图的存储：每个点连了几条边',
    desc: '上一题按邻接表输出每个点的邻居，这一题只输出每个点的度数（无向图里连了几条边，自环算 2 次）。',
    input: '第一行两个整数 n 和 m，1 ≤ n ≤ 1000，0 ≤ m ≤ 10000。\n接下来 m 行，每行两个整数 u、v。',
    output: '共 n 行，第 i 行一个整数，表示点 i 的度数。',
    cases: () => {
      const f = (n, es) => {
        const deg = new Array(n + 1).fill(0);
        for (const [u, v] of es) { deg[u] += 1; deg[v] += 1; }
        return deg.slice(1).join('\n');
      };
      const mk = (n, es) => ({ in: n + ' ' + es.length + '\n' + es.map((e) => S(e)).join('\n'), out: f(n, es) });
      return [mk(3, [[1, 2], [2, 3]]), mk(2, []), mk(3, [[1, 1]]), mk(4, [[1, 2], [1, 3], [1, 4]])];
    },
  },
  {
    parent: 'floyd-path',
    title: 'Floyd：有多少对点互相到不了',
    desc: '上一题回答多次最短路询问，这一题只统计「互相到不了」的无序点对数量。跑完 Floyd 扫一遍上三角即可。',
    input: '第一行两个整数 n 和 m，1 ≤ n ≤ 100，0 ≤ m ≤ 10000。\n接下来 m 行，每行两个整数 u、v，表示一条无向边。',
    output: '一行一个整数：互相到不了的无序点对数量。',
    cases: () => {
      const f = (n, es) => {
        const INF = 1e9;
        const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j ? 0 : INF)));
        for (const [u, v] of es) { d[u][v] = 1; d[v][u] = 1; }
        for (let k = 1; k <= n; k += 1) for (let i = 1; i <= n; i += 1) for (let j = 1; j <= n; j += 1) {
          if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
        }
        let cnt = 0;
        for (let i = 1; i <= n; i += 1) for (let j = i + 1; j <= n; j += 1) if (d[i][j] >= INF) cnt += 1;
        return String(cnt);
      };
      const mk = (n, es) => ({ in: n + ' ' + es.length + '\n' + es.map((e) => S(e)).join('\n'), out: f(n, es) });
      return [mk(3, [[1, 2], [2, 3]]), mk(4, [[1, 2]]), mk(1, []), mk(3, [[1, 2], [1, 3], [2, 3]])];
    },
  },
  {
    parent: 'mst-kruskal',
    title: '最小生成树：最贵的那条路',
    desc: '上一题求总造价，这一题求最小生成树里**最贵的一条边**。Kruskal 选边时顺手记录最大值；图不连通仍然输出 -1。',
    input: '第一行两个整数 n 和 m，1 ≤ n ≤ 1000，0 ≤ m ≤ 10000。\n接下来 m 行，每行三个整数 u、v、w。',
    output: '一行一个整数：最小生成树中的最大边权；不连通输出 -1。',
    cases: () => {
      const f = (n, es) => {
        const p = Array.from({ length: n + 1 }, (_, i) => i);
        const find = (x) => (p[x] === x ? x : (p[x] = find(p[x])));
        const sorted = es.slice().sort((a, b) => a[2] - b[2]);
        let used = 0; let mx = 0;
        for (const [u, v, w] of sorted) {
          const a = find(u); const b = find(v);
          if (a === b) continue;
          p[a] = b; used += 1; mx = Math.max(mx, w);
          if (used === n - 1) break;
        }
        return used === n - 1 ? String(mx) : '-1';
      };
      const mk = (n, es) => ({ in: n + ' ' + es.length + '\n' + es.map((e) => S(e)).join('\n'), out: f(n, es) });
      return [mk(3, [[1, 2, 5], [2, 3, 9], [1, 3, 7]]), mk(3, [[1, 2, 1]]), mk(1, []), mk(4, [[1, 2, 3], [3, 4, 8], [2, 3, 5], [1, 4, 20]])];
    },
  },
  {
    parent: 'topo-sort',
    title: '拓扑排序：字典序最小的修课顺序',
    desc: '上一题任意给出一个合法顺序即可，这一题要求字典序最小：每次在所有入度为 0 的点里挑编号最小的那个。',
    input: '第一行两个整数 n 和 m，1 ≤ n ≤ 1000，0 ≤ m ≤ 10000。\n接下来 m 行，每行两个整数 u、v，表示 u 是 v 的先修课。',
    output: '一行 n 个整数：字典序最小的拓扑序；有环输出 -1。',
    cases: () => {
      const f = (n, es) => {
        const deg = new Array(n + 1).fill(0);
        const g = Array.from({ length: n + 1 }, () => []);
        for (const [u, v] of es) { g[u].push(v); deg[v] += 1; }
        const out = [];
        const used = new Array(n + 1).fill(false);
        for (let t = 0; t < n; t += 1) {
          let pick = -1;
          for (let i = 1; i <= n; i += 1) if (!used[i] && deg[i] === 0) { pick = i; break; }
          if (pick < 0) return '-1';
          used[pick] = true; out.push(pick);
          for (const v of g[pick]) deg[v] -= 1;
        }
        return out.join(' ');
      };
      const mk = (n, es) => ({ in: n + ' ' + es.length + '\n' + es.map((e) => S(e)).join('\n'), out: f(n, es) });
      return [mk(3, [[1, 3], [2, 3]]), mk(3, [[1, 2], [2, 3], [3, 1]]), mk(4, []), mk(4, [[1, 2], [1, 3], [2, 4]])];
    },
  },
  {
    parent: 'lis-linear',
    title: '线性 DP：最长不下降子序列',
    desc: '上一题要求严格上升，这一题允许相等：`a[i] <= a[j]` 也能接在后面。判断条件把 `<` 改成 `<=` 即可。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n第二行 n 个整数。',
    output: '一行一个整数：最长不下降子序列的长度。',
    cases: () => {
      const f = (a) => {
        const dp = new Array(a.length).fill(1);
        for (let i = 1; i < a.length; i += 1) {
          for (let j = 0; j < i; j += 1) if (a[j] <= a[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
        }
        return String(a.length ? Math.max(...dp) : 0);
      };
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: f(a) });
      return [mk([1, 3, 2, 4]), mk([5, 5, 5]), mk([3, 1]), mk([1, 2, 2, 3, 3])];
    },
  },
  {
    parent: 'knapsack-full',
    title: '完全背包：每种物资最多带两件',
    desc: '上一题每种物资无限件，这一题每种最多 2 件。把每种物资拆成 2 个独立物品，就回到 01 背包；也可以在内层加一重件数循环。',
    input: '第一行两个整数 n 和 V，1 ≤ n ≤ 100，1 ≤ V ≤ 10000。\n接下来 n 行，每行两个整数 w 和 v。',
    output: '一行一个整数：箱子能装下的最大总价值。',
    cases: () => {
      const f = (V, items) => {
        const dp = new Array(V + 1).fill(0);
        for (const [w, v] of items) {
          for (let copy = 0; copy < 2; copy += 1) {
            for (let j = V; j >= w; j -= 1) dp[j] = Math.max(dp[j], dp[j - w] + v);
          }
        }
        return String(dp[V]);
      };
      const mk = (V, items) => ({ in: items.length + ' ' + V + '\n' + items.map((i) => S(i)).join('\n'), out: f(V, items) });
      return [mk(5, [[2, 3], [3, 4]]), mk(10, [[5, 7]]), mk(3, [[5, 100]]), mk(6, [[2, 5], [3, 5]])];
    },
  },
  {
    parent: 'interval-dp',
    title: '区间 DP：石子合并的最大力气',
    desc: '上一题求最小力气，这一题求最大力气。区间 DP 的写法完全一样，只是把 min 换成 max。',
    input: '第一行一个整数 n，1 ≤ n ≤ 100。\n第二行 n 个整数，表示每堆石子数。',
    output: '一行一个整数：合并成一堆的最大总力气；只有一堆时输出 0。',
    cases: () => {
      const f = (a) => {
        const n = a.length;
        if (n <= 1) return '0';
        const pre = new Array(n + 1).fill(0);
        for (let i = 0; i < n; i += 1) pre[i + 1] = pre[i] + a[i];
        const dp = Array.from({ length: n }, () => new Array(n).fill(0));
        for (let len = 2; len <= n; len += 1) {
          for (let l = 0; l + len - 1 < n; l += 1) {
            const r = l + len - 1;
            for (let k = l; k < r; k += 1) {
              dp[l][r] = Math.max(dp[l][r], dp[l][k] + dp[k + 1][r] + pre[r + 1] - pre[l]);
            }
          }
        }
        return String(dp[0][n - 1]);
      };
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: f(a) });
      return [mk([1, 2, 3]), mk([5]), mk([4, 1, 3]), mk([2, 2, 2, 2])];
    },
  },
  {
    parent: 'tree-dp',
    title: '树形 DP：可以一个都不选',
    desc: '上一题默认至少选一个人，这一题允许谁都不选：如果所有贡献分都是负数，答案就是 0。其余规则不变（相邻的两个人不能同时选）。',
    input: '第一行一个整数 n，1 ≤ n ≤ 10000。\n第二行 n 个整数，表示贡献分（可以是负数）。\n接下来 n-1 行，每行两个整数 u、v，表示一条边。',
    output: '一行一个整数：最大贡献和，最小为 0。',
    cases: () => {
      const f = (w, edges) => {
        const n = w.length;
        const g = Array.from({ length: n + 1 }, () => []);
        for (const [u, v] of edges) { g[u].push(v); g[v].push(u); }
        const seen = new Array(n + 1).fill(false);
        const dfs = (u) => {
          seen[u] = true;
          let take = w[u - 1]; let skip = 0;
          for (const v of g[u]) {
            if (seen[v]) continue;
            const [ct, cs] = dfs(v);
            take += cs;
            skip += Math.max(ct, cs);
          }
          return [take, skip];
        };
        const [a, b] = dfs(1);
        return String(Math.max(0, a, b));
      };
      const mk = (w, es) => ({ in: w.length + '\n' + S(w) + (es.length ? '\n' + es.map((e) => S(e)).join('\n') : ''), out: f(w, es) });
      return [mk([3, 2, 5], [[1, 2], [1, 3]]), mk([-1, -2], [[1, 2]]), mk([1], []), mk([4, -3, 4], [[1, 2], [2, 3]])];
    },
  },
  {
    parent: 'bitmask-dp',
    title: '状压 DP：小棋盘上放国王',
    desc: '上一题棋盘到 10×10，这一题只到 4×4，可以把所有格子压成一个状态直接枚举。答案对 1000000007 取模。',
    input: '一行两个整数 n 和 k，1 ≤ n ≤ 4，0 ≤ k ≤ n²。',
    output: '一行一个整数：恰好放 k 个国王且互不相邻的方案数，对 1000000007 取模。',
    cases: () => {
      const f = (n, k) => {
        const cells = n * n;
        let cnt = 0;
        for (let mask = 0; mask < (1 << cells); mask += 1) {
          let bits = 0;
          for (let i = 0; i < cells; i += 1) if (mask & (1 << i)) bits += 1;
          if (bits !== k) continue;
          let ok = true;
          for (let i = 0; i < cells && ok; i += 1) {
            if (!(mask & (1 << i))) continue;
            const r = Math.floor(i / n); const c = i % n;
            for (const [dr, dc] of [[0, 1], [1, -1], [1, 0], [1, 1]]) {
              const nr = r + dr; const nc = c + dc;
              if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
              if (mask & (1 << (nr * n + nc))) { ok = false; break; }
            }
          }
          if (ok) cnt += 1;
        }
        return String(cnt % 1000000007);
      };
      return [[1, 0], [1, 1], [2, 1], [3, 2]].map(([n, k]) => ({ in: n + ' ' + k, out: f(n, k) }));
    },
  },
  {
    parent: 'dijkstra',
    title: 'Dijkstra：最远的那个点有多远',
    desc: '上一题输出 s 到每个点的距离，这一题只输出「能走到的最远距离」。走不到的点不算；一个点都走不到时输出 0。',
    input: '第一行三个整数 n、m、s，1 ≤ n ≤ 5000，0 ≤ m ≤ 100000。\n接下来 m 行，每行三个整数 u、v、w，表示有向边。',
    output: '一行一个整数：s 能到达的点中，最大的最短距离；没有其它点可达时输出 0。',
    cases: () => {
      const f = (n, s, es) => {
        const g = Array.from({ length: n + 1 }, () => []);
        for (const [u, v, w] of es) g[u].push([v, w]);
        const dist = new Array(n + 1).fill(Infinity);
        const done = new Array(n + 1).fill(false);
        dist[s] = 0;
        for (let it = 0; it < n; it += 1) {
          let u = -1;
          for (let i = 1; i <= n; i += 1) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
          if (u < 0) break;
          done[u] = true;
          for (const [v, w] of g[u]) if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
        }
        let best = 0;
        for (let i = 1; i <= n; i += 1) if (i !== s && dist[i] < Infinity) best = Math.max(best, dist[i]);
        return String(best);
      };
      const mk = (n, s, es) => ({ in: n + ' ' + es.length + ' ' + s + '\n' + es.map((e) => S(e)).join('\n'), out: f(n, s, es) });
      return [mk(3, 1, [[1, 2, 4], [2, 3, 5]]), mk(2, 1, []), mk(3, 1, [[1, 2, 1]]), mk(1, 1, [])];
    },
  },
  {
    parent: 'count-sort',
    title: '计数排序：哪个分数的人最多',
    desc: '上一题输出每个分数有几个人，这一题只输出「人最多的那个分数」以及人数；并列时取分数较小的。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000000。\n第二行 n 个整数，每个在 0 到 100 之间。',
    output: '一行两个整数：人数最多的分数、该分数的人数，用空格隔开。',
    cases: () => {
      const f = (a) => {
        const c = new Array(101).fill(0);
        a.forEach((v) => { c[v] += 1; });
        let score = 0;
        for (let i = 0; i <= 100; i += 1) if (c[i] > c[score]) score = i;
        return score + ' ' + c[score];
      };
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: f(a) });
      return [mk([90, 90, 80]), mk([0]), mk([100, 99, 100, 98]), mk([5, 6, 7, 6, 7])];
    },
  },
  {
    parent: 'tree-orders',
    title: '二叉树：层序遍历',
    desc: '上一题写前中后三种遍历（都是递归），这一题写层序：用队列一行一行往下扫。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n接下来 n 行，第 i 行两个整数 l r，表示 i 号节点的左右孩子编号，0 表示没有。根是 1 号。',
    output: '一行 n 个整数：层序遍历结果，用空格隔开。',
    cases: () => {
      const f = (ch) => {
        const out = [];
        const q = [1];
        while (q.length) {
          const u = q.shift();
          if (u === 0) continue;
          out.push(u);
          q.push(ch[u - 1][0], ch[u - 1][1]);
        }
        return out.join(' ');
      };
      const mk = (ch) => ({ in: ch.length + '\n' + ch.map((r) => S(r)).join('\n'), out: f(ch) });
      return [mk([[2, 3], [0, 0], [0, 0]]), mk([[0, 0]]), mk([[2, 0], [3, 0], [0, 0]]), mk([[2, 3], [4, 0], [0, 0], [0, 0]])];
    },
  },
  {
    parent: 'char-ascii',
    title: '字符统计：出现最多的字母',
    desc: '上一题分四类计数，这一题找出现次数最多的字母（只统计 a~z 和 A~Z，大小写分别算）。并列时输出 ASCII 更小的那个；没有字母输出 -1。',
    input: '一行文本，长度 0 到 1000，可能包含字母、数字、空格和标点。',
    output: '一行一个字符：出现次数最多的字母；没有字母输出 -1。',
    cases: () => {
      const f = (s) => {
        const c = new Array(128).fill(0);
        for (const ch of s) {
          const code = ch.charCodeAt(0);
          if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) c[code] += 1;
        }
        let best = -1;
        for (let i = 0; i < 128; i += 1) if (c[i] > (best < 0 ? 0 : c[best])) best = i;
        return best < 0 ? '-1' : String.fromCharCode(best);
      };
      return ['aab', 'aAbB', '123 !', 'Zebra'].map((s) => ({ in: s, out: f(s) }));
    },
  },
];

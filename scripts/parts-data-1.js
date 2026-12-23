/**
 * 第二题内容 · 第一批（第 1–26 关）
 *
 * 每题 = 同一知识点的「进阶问法」：题意变一点、输出要求变一点，
 * 但用到的语法/算法与主关一致，学生刚学完就能上手。
 *
 * 期望输出一律由 cases() 里的 JS 现算，不手写数字，避免抄错。
 */

const ST = `#include <iostream>
using namespace std;

int main() {
    
    return 0;
}
`;

const S = (arr) => arr.join(' ');

module.exports = [
  {
    parent: 'io-ab',
    title: '输入输出：三个整数求和',
    desc: '上一题读两个数求和，这一题改成三个数。注意读入的顺序和空格，输出仍然只有一个整数。',
    input: '一行三个整数 a、b、c，用空格隔开，每个数的绝对值不超过 1000。',
    output: '一行一个整数，表示 a + b + c。',
    cases: () => [[1, 2, 3], [-5, 5, 0], [1000, -1000, 1000], [7, 8, 9]]
      .map((v) => ({ in: S(v), out: String(v[0] + v[1] + v[2]) })),
  },
  {
    parent: 'order-divmod',
    title: '整除与取余：四位数各位数字之和',
    desc: '上一题拆三位数，这一题拆四位数。多一位就多一次除法，别把千位漏掉。',
    input: '一行一个整数 n，保证 1000 ≤ n ≤ 9999。',
    output: '一行一个整数，表示 n 的千位、百位、十位、个位之和。',
    cases: () => {
      const f = (n) => String(Math.floor(n / 1000) + Math.floor(n / 100) % 10 + Math.floor(n / 10) % 10 + n % 10);
      return [1234, 1000, 9999, 5678].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
  {
    parent: 'branch-grade',
    title: '多分支：等级与是否及格',
    desc: '上一题只输出等级，这一题在同一行再补一个「是否及格」：60 分及以上输出 PASS，否则 FAIL。两个结果用一个空格隔开。',
    input: '一行一个整数 s，表示成绩，保证 0 ≤ s ≤ 100。',
    output: '一行两个部分：等级（A/B/C/D/E）和及格标记（PASS/FAIL），中间用一个空格隔开。',
    cases: () => {
      const f = (s) => {
        const g = s >= 90 ? 'A' : s >= 80 ? 'B' : s >= 70 ? 'C' : s >= 60 ? 'D' : 'E';
        return g + ' ' + (s >= 60 ? 'PASS' : 'FAIL');
      };
      return [95, 85, 60, 59].map((s) => ({ in: String(s), out: f(s) }));
    },
  },
  {
    parent: 'loop-sum',
    title: '循环：1 到 n 的偶数和',
    desc: '上一题把所有数加起来，这一题只加偶数。循环里加一个判断，或者让 i 每次加 2。',
    input: '一行一个整数 n，保证 1 ≤ n ≤ 1000000。',
    output: '一行一个整数，表示 1 到 n 之间所有偶数的和。',
    cases: () => {
      const f = (n) => String(Math.floor(n / 2) * (Math.floor(n / 2) + 1));
      return [10, 1, 100, 7].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
  {
    parent: 'array-max',
    title: '数组：最大值与最小值之差',
    desc: '上一题找最大值和位置，这一题同时找最大值和最小值，输出它们的差。注意所有数可能一样，差是 0。',
    input: '第一行一个整数 n，保证 1 ≤ n ≤ 1000。\n第二行 n 个整数，用空格隔开，每个数的绝对值不超过 100000。',
    output: '一行一个整数，表示这 n 个数中最大值减最小值的结果。',
    cases: () => {
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: String(Math.max(...a) - Math.min(...a)) });
      return [mk([3, 1, 4, 1, 5]), mk([7, 7, 7]), mk([-5]), mk([-3, 9, 0, 9, -7, 2])];
    },
  },
  {
    parent: 'string-palindrome',
    title: '字符串：把整行倒过来输出',
    desc: '上一题判断回文，这一题直接把读到的整行倒序输出。注意这一行可能包含空格，必须用 getline 整行读入。',
    input: '一行字符串，可能包含空格，长度在 1 到 1000 之间。',
    output: '一行，表示把输入整行倒过来之后的结果。',
    cases: () => ['abc', 'ab cd', 'a', '12321'].map((s) => ({ in: s, out: s.split('').reverse().join('') })),
  },
  {
    parent: 'function-prime',
    title: '函数：找最小的质因数',
    desc: '上一题判断质数，这一题找出 n 的最小质因数。质数的最小质因数就是它自己，所以不用特判。',
    input: '一行一个整数 n，保证 2 ≤ n ≤ 1000000000。',
    output: '一行一个整数，表示 n 的最小质因数（能整除 n 的最小质数）。',
    cases: () => {
      const f = (n) => {
        for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return String(d);
        return String(n);
      };
      return [91, 97, 100, 49].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
  {
    parent: 'recursion-fib',
    title: '递归：斐波那契前 n 项之和',
    desc: '上一题求第 n 项，这一题求前 n 项的和。可以一边递推一边累加，注意第 1、2 项都是 1。',
    input: '一行一个整数 n，保证 1 ≤ n ≤ 40。',
    output: '一行一个整数，表示斐波那契数列前 n 项（1, 1, 2, 3, 5, …）的和。',
    cases: () => {
      const f = (n) => {
        let a = 1; let b = 1; let sum = 0;
        for (let i = 1; i <= n; i += 1) {
          sum += a;
          const t = a + b; a = b; b = t;
        }
        return String(sum);
      };
      return [1, 5, 10, 40].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
  {
    parent: 'sort-rank',
    title: '排序：最高分的学号',
    desc: '上一题把所有人排好序输出，这一题只要最高分那一个人的学号。如果最高分有并列，输出学号较小的那个。',
    input: '第一行一个整数 n，保证 1 ≤ n ≤ 1000。\n接下来 n 行，每行两个整数 id 和 score，用空格隔开，id 互不相同。',
    output: '一行一个整数：最高分学生的学号；并列时取学号较小的。',
    cases: () => {
      const f = (rows) => {
        let best = rows[0];
        for (const r of rows) {
          if (r[1] > best[1] || (r[1] === best[1] && r[0] < best[0])) best = r;
        }
        return String(best[0]);
      };
      const mk = (rows) => ({ in: rows.length + '\n' + rows.map((r) => S(r)).join('\n'), out: f(rows) });
      return [mk([[1, 90], [2, 95], [3, 95]]), mk([[7, 60], [3, 60]]), mk([[5, 100]]), mk([[10, 88], [11, 92], [12, 92], [13, 80]])];
    },
  },
  {
    parent: 'binary-search',
    title: '二分：第一个大于 x 的位置',
    desc: '上一题找第一个「不小于」x 的位置，这一题找第一个「大于」x 的位置。边界判断差一个等号，改完拿样例验证一下。',
    input: '第一行两个整数 n 和 x，保证 1 ≤ n ≤ 100000。\n第二行 n 个严格递增的整数。',
    output: '一行一个整数：第一个大于 x 的元素下标（从 1 开始）；不存在输出 -1。',
    cases: () => {
      const f = (arr, x) => {
        const i = arr.findIndex((v) => v > x);
        return String(i < 0 ? -1 : i + 1);
      };
      const mk = (arr, x) => ({ in: arr.length + ' ' + x + '\n' + S(arr), out: f(arr, x) });
      return [mk([1, 2, 3, 4, 5], 3), mk([1, 2, 3, 4, 5], 5), mk([2, 4, 6], 1), mk([5], 4)];
    },
  },
  {
    parent: 'prefix-sum',
    title: '前缀和：输出整个前缀和数组',
    desc: '上一题用前缀和回答区间查询，这一题直接把前缀和数组本身输出来：第 i 个数是前 i 个数的和。',
    input: '第一行一个整数 n，保证 1 ≤ n ≤ 100000。\n第二行 n 个整数，用空格隔开。',
    output: '一行 n 个整数：第 i 个是 a₁ + a₂ + … + aᵢ，用空格隔开。',
    cases: () => {
      const mk = (a) => {
        let s = 0;
        const pre = a.map((v) => { s += v; return s; });
        return { in: a.length + '\n' + S(a), out: S(pre) };
      };
      return [mk([1, 2, 3, 4, 5]), mk([-1, 0, 1]), mk([7]), mk([5, 5, 5, 5])];
    },
  },
  {
    parent: 'stack-bracket',
    title: '栈：括号的最大嵌套深度',
    desc: '上一题只判断是否匹配，这一题要求输出嵌套最深有几层。如果括号本身不匹配，输出 -1。',
    input: '一行字符串，只由 `(`、`)`、`[`、`]`、`{`、`}` 组成，长度 1 到 100000。',
    output: '一行一个整数：括号匹配时输出最大嵌套深度，不匹配输出 -1。',
    cases: () => {
      const f = (s) => {
        const pair = { ')': '(', ']': '[', '}': '{' };
        const st = [];
        let max = 0;
        for (const ch of s) {
          if (ch === '(' || ch === '[' || ch === '{') {
            st.push(ch);
            max = Math.max(max, st.length);
          } else if (!st.length || st.pop() !== pair[ch]) return '-1';
        }
        return st.length ? '-1' : String(max);
      };
      return ['()', '(())', '([])', '(()', '((()))'].map((s) => ({ in: s, out: f(s) }));
    },
  },
  {
    parent: 'dsu-friends',
    title: '并查集：数一数有几个朋友圈',
    desc: '上一题回答「两人是否同圈」，这一题直接输出朋友圈的个数。初始化 n 个集合，每合并成功一次就少一个圈。',
    input: '第一行两个整数 n 和 m，保证 1 ≤ n ≤ 100000，0 ≤ m ≤ 100000。\n接下来 m 行，每行两个整数 a、b，表示 a 和 b 成为朋友。',
    output: '一行一个整数，表示朋友圈的个数。',
    cases: () => {
      const f = (n, edges) => {
        const p = Array.from({ length: n + 1 }, (_, i) => i);
        const find = (x) => (p[x] === x ? x : (p[x] = find(p[x])));
        let cnt = n;
        for (const [a, b] of edges) {
          const ra = find(a); const rb = find(b);
          if (ra !== rb) { p[ra] = rb; cnt -= 1; }
        }
        return String(cnt);
      };
      const mk = (n, edges) => ({ in: n + ' ' + edges.length + '\n' + edges.map((e) => S(e)).join('\n'), out: f(n, edges) });
      return [mk(4, [[1, 2], [3, 4]]), mk(5, []), mk(3, [[1, 2], [2, 3]]), mk(6, [[1, 2], [2, 1]])];
    },
  },
  {
    parent: 'bfs-maze',
    title: 'BFS：迷宫能不能走到',
    desc: '上一题求最少步数，这一题只问「能不能走到」。BFS 照样跑，能碰到终点就输出 YES。',
    input: '第一行两个整数 n 和 m，保证 1 ≤ n, m ≤ 1000。\n接下来 n 行，每行 m 个 0/1，0 表示能走。\n最后一行四个整数 sx sy ex ey，行列从 1 开始。',
    output: '一行：能走到输出 `YES`，走不到输出 `NO`。',
    cases: () => {
      const f = (grid, s, e) => {
        const n = grid.length; const m = grid[0].length;
        const dist = Array.from({ length: n }, () => new Array(m).fill(-1));
        const q = [[s[0] - 1, s[1] - 1]];
        dist[s[0] - 1][s[1] - 1] = 0;
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        while (q.length) {
          const [x, y] = q.shift();
          for (const [dx, dy] of dirs) {
            const nx = x + dx; const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= n || ny >= m) continue;
            if (grid[nx][ny] !== 0 || dist[nx][ny] !== -1) continue;
            dist[nx][ny] = dist[x][y] + 1;
            q.push([nx, ny]);
          }
        }
        return dist[e[0] - 1][e[1] - 1] >= 0 ? 'YES' : 'NO';
      };
      const mk = (grid, s, e) => ({
        in: grid.length + ' ' + grid[0].length + '\n' + grid.map((r) => S(r)).join('\n') + '\n' + S([...s, ...e]),
        out: f(grid, s, e),
      });
      return [
        mk([[0, 0], [0, 0]], [1, 1], [2, 2]),
        mk([[0, 1], [1, 0]], [1, 1], [2, 2]),
        mk([[0, 0, 0], [1, 1, 0], [0, 0, 0]], [1, 1], [3, 3]),
        mk([[0]], [1, 1], [1, 1]),
      ];
    },
  },
  {
    parent: 'dp-pack',
    title: '动态规划：刚好装满背包',
    desc: '上一题不要求装满，这一题要求总重量**刚好等于** W，求最大价值；如果没有任何装法能刚好装满，输出 -1。',
    input: '第一行两个整数 n 和 W，保证 1 ≤ n ≤ 100，1 ≤ W ≤ 200000。\n接下来 n 行，每行两个整数 w 和 v，表示重量和价值。',
    output: '一行一个整数：刚好装满 W 时的最大总价值；装不满输出 -1。',
    cases: () => {
      const f = (W, items) => {
        const dp = new Array(W + 1).fill(-Infinity);
        dp[0] = 0;
        for (const [w, v] of items) {
          for (let j = W; j >= w; j -= 1) {
            if (dp[j - w] !== -Infinity) dp[j] = Math.max(dp[j], dp[j - w] + v);
          }
        }
        return String(dp[W] === -Infinity ? -1 : dp[W]);
      };
      const mk = (W, items) => ({ in: items.length + ' ' + W + '\n' + items.map((i) => S(i)).join('\n'), out: f(W, items) });
      return [
        mk(5, [[2, 3], [3, 4], [5, 6]]),
        mk(5, [[2, 3], [4, 9]]),
        mk(10, [[5, 7], [5, 7], [3, 2]]),
        mk(1, [[2, 100]]),
      ];
    },
  },
  {
    parent: 'base-convert',
    title: '进制转换：十进制转八进制',
    desc: '上一题转二进制，这一题转八进制。除 8 取余、倒着读，n = 0 时同样输出 0。',
    input: '一行一个整数 n，保证 0 ≤ n ≤ 1000000000。',
    output: '一行一个字符串，表示 n 的八进制写法，没有前导零。',
    cases: () => [8, 0, 1000000000, 63].map((n) => ({ in: String(n), out: n.toString(8) })),
  },
  {
    parent: 'bit-trick',
    title: '位运算：最低位的 1',
    desc: '上一题数 1 的个数，这一题只取最低位的那个 1，也就是 `n & -n` 的结果。n = 0 时输出 0。',
    input: '一行一个整数 n，保证 0 ≤ n ≤ 1000000000。',
    output: '一行一个整数：n 的二进制里最低位的 1 所代表的值。',
    cases: () => [6, 0, 8, 1000000000].map((n) => ({ in: String(n), out: String(n === 0 ? 0 : n & -n) })),
  },
  {
    parent: 'enum-chicken',
    title: '枚举：百钱百鸡有几种买法',
    desc: '上一题输出所有方案，这一题只输出方案的个数。枚举的范围不变，把输出改成计数即可。',
    input: '一行一个整数 N，保证 1 ≤ N ≤ 200。N 既是总钱数，也是总只数。',
    output: '一行一个整数，表示满足条件的买法数量；没有方案时输出 0。',
    cases: () => {
      const f = (N) => {
        let cnt = 0;
        for (let x = 0; x <= N; x += 1) {
          for (let y = 0; y <= N - x; y += 1) {
            const z = N - x - y;
            if (z % 3 === 0 && 5 * x + 3 * y + z / 3 === N) cnt += 1;
          }
        }
        return String(cnt);
      };
      return [100, 1, 200, 50].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
  {
    parent: 'simulate-queue',
    title: '模拟：最后一个人什么时候吃完',
    desc: '上一题输出每个人开始打饭的时刻，这一题输出最后一个人**打完**的时刻，也就是所有人时间的总和。',
    input: '第一行一个整数 n，保证 1 ≤ n ≤ 1000。\n第二行 n 个整数 t₁…tₙ，表示每个人打饭需要的时间。',
    output: '一行一个整数：最后一个人打完饭的时刻。',
    cases: () => {
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: String(a.reduce((s, v) => s + v, 0)) });
      return [mk([2, 3, 1]), mk([5]), mk([1, 1, 1, 1]), mk([100, 1, 100])];
    },
  },
  {
    parent: 'struct-sort',
    title: '结构体：按成绩排名次',
    desc: '上一题按成绩降序输出整张成绩单，这一题只输出姓名，顺序不变：成绩高的在前，同分按姓名字典序。',
    input: '第一行一个整数 n，保证 1 ≤ n ≤ 1000。\n接下来 n 行，每行一个字符串（姓名）和一个整数（成绩），用空格隔开。',
    output: '共 n 行，每行一个姓名，按题目要求的顺序输出。',
    cases: () => {
      const mk = (rows) => {
        const sorted = rows.slice().sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]));
        return {
          in: rows.length + '\n' + rows.map((r) => S(r)).join('\n'),
          out: sorted.map((r) => r[0]).join('\n'),
        };
      };
      return [
        mk([['amy', 90], ['bob', 95], ['cat', 90], ['dan', 80]]),
        mk([['zoe', 100], ['al', 100]]),
        mk([['mia', 60]]),
        mk([['ken', 70], ['lee', 70], ['kim', 80]]),
      ];
    },
  },
  {
    parent: 'matrix-transpose',
    title: '二维数组：两条对角线之和',
    desc: '上一题转置矩阵，这一题在矩阵里取两条对角线：主对角线从左上到右下，副对角线从右上到左下，输出它们的和。',
    input: '第一行两个整数 m 和 n，保证 1 ≤ m, n ≤ 100。\n接下来 m 行，每行 n 个整数。',
    output: '一行两个整数：主对角线之和、副对角线之和，用空格隔开。',
    cases: () => {
      const f = (g) => {
        let a = 0; let b = 0;
        const m = g.length; const n = g[0].length;
        for (let i = 0; i < Math.min(m, n); i += 1) a += g[i][i];
        for (let i = 0; i < Math.min(m, n); i += 1) b += g[i][n - 1 - i];
        return a + ' ' + b;
      };
      const mk = (g) => ({ in: g.length + ' ' + g[0].length + '\n' + g.map((r) => S(r)).join('\n'), out: f(g) });
      return [mk([[1, 2], [3, 4]]), mk([[1, 2, 3], [4, 5, 6], [7, 8, 9]]), mk([[1]]), mk([[1, 2, 3], [4, 5, 6]])];
    },
  },
  {
    parent: 'math-func',
    title: '数学函数：两点的曼哈顿距离',
    desc: '上一题算直线距离、要开根号，这一题算曼哈顿距离：横向差加上纵向差，只涉及整数。',
    input: '一行四个整数 x₁ y₁ x₂ y₂，绝对值不超过 10000。',
    output: '一行一个整数，表示 |x₁-x₂| + |y₁-y₂|。',
    cases: () => [[0, 0, 3, 4], [1, 1, 1, 1], [-5, 2, 7, -3], [10000, 10000, -10000, -10000]]
      .map(([a, b, c, d]) => ({ in: S([a, b, c, d]), out: String(Math.abs(a - c) + Math.abs(b - d)) })),
  },
  {
    parent: 'bubble-sort',
    title: '排序：从低到高排成绩',
    desc: '上一题从高到低，这一题反过来从小到大。比较的方向改一下，别把两层循环写反。',
    input: '第一行一个整数 n，1 ≤ n ≤ 1000。\n第二行 n 个整数，0 ≤ 每个数 ≤ 100。',
    output: '一行 n 个整数，从小到大排列，用空格隔开。',
    cases: () => {
      const mk = (a) => ({ in: a.length + '\n' + S(a), out: S(a.slice().sort((x, y) => x - y)) });
      return [mk([90, 70, 85]), mk([5]), mk([1, 2, 3]), mk([3, 1, 2, 1])];
    },
  },
  {
    parent: 'greedy-coin',
    title: '贪心：把钞票张数拆开看',
    desc: '上一题只输出总张数，这一题把每种面额各用几张都输出：100、50、20、10、5、1，共六个数。',
    input: '一行一个整数 N，表示要付的金额，1 ≤ N ≤ 10000。',
    output: '一行六个整数，依次是 100、50、20、10、5、1 元各用几张，用空格隔开。',
    cases: () => {
      const f = (n) => {
        let rest = n;
        return [100, 50, 20, 10, 5, 1].map((d) => {
          const c = Math.floor(rest / d);
          rest -= c * d;
          return c;
        }).join(' ');
      };
      return [6, 123, 99, 10000].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
  {
    parent: 'recurrence-stairs',
    title: '递推：一次可以迈三级',
    desc: '上一题一次只能走 1 级或 2 级，这一题允许一次走 1、2、3 级。递推式变成前三项相加。',
    input: '一行一个整数 n，1 ≤ n ≤ 40。',
    output: '一行一个整数，表示走完 n 级台阶的方案数。',
    cases: () => {
      const f = (n) => {
        const dp = [1, 1, 2];
        for (let i = 3; i <= n; i += 1) dp[i] = dp[i - 1] + dp[i - 2] + dp[i - 3];
        return String(n === 0 ? 1 : dp[n]);
      };
      return [3, 1, 5, 10].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
  {
    parent: 'prime-sieve',
    title: '数论：n 以内最大的素数',
    desc: '上一题数素数个数，这一题找 n 以内最大的那个素数。筛完从 n 往回找第一个没被筛掉的数。',
    input: '一行一个整数 n，2 ≤ n ≤ 1000000。',
    output: '一行一个整数：不超过 n 的最大素数。',
    cases: () => {
      const f = (n) => {
        const mark = new Uint8Array(n + 1);
        for (let i = 2; i * i <= n; i += 1) {
          if (!mark[i]) for (let j = i * i; j <= n; j += i) mark[j] = 1;
        }
        for (let i = n; i >= 2; i -= 1) if (!mark[i]) return String(i);
        return '-1';
      };
      return [10, 2, 100, 999983].map((n) => ({ in: String(n), out: f(n) }));
    },
  },
];

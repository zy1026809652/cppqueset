'use strict';

const { makeRng, makeProblem } = require('./lib');

function fmtArr(a) {
  return a.join(' ');
}

function fmtEdges(edges) {
  return edges.map((e) => e.join(' ')).join('\n');
}

function fmtGrid(g) {
  return g.join('\n');
}

function makeMatrixTree(rng, n, style, wLo, wHi) {
  const edges = wLo === undefined
    ? rng.tree(n, style)
    : rng.wTree(n, wLo, wHi, style);
  return edges;
}

function buildLevel1() {
  const P = [];

  // ---- P1: g8-bitmask-1 (哈密顿路径方案总数计数) ----
  {
    const rng = makeRng('g8-bitmask-1');
    const makeGraphCase = (n, m, forceFull = false, extraEdges = null) => {
      const seen = new Set();
      const edges = [];
      const add = (u, v) => {
        if (u === v) return false;
        const k = `${u}->${v}`;
        if (seen.has(k)) return false;
        seen.add(k);
        edges.push([u, v]);
        return true;
      };
      if (extraEdges) {
        for (const [u, v] of extraEdges) add(u, v);
      } else if (forceFull) {
        for (let u = 1; u <= n; u++)
          for (let v = 1; v <= n; v++) add(u, v);
      } else {
        // Ensure at least one valid Hamiltonian path 1 -> ... -> n on most cases
        const mid = [];
        for (let i = 2; i < n; i++) mid.push(i);
        const ord = [1, ...rng.shuffle(mid), n];
        for (let i = 0; i + 1 < ord.length; i++) add(ord[i], ord[i + 1]);
        let guard = 0;
        const target = Math.min(m, n * (n - 1));
        while (edges.length < target && guard < target * 10 + 100) {
          guard++;
          add(rng.int(1, n), rng.int(1, n));
        }
      }
      return `${n} ${edges.length}\n${edges.length ? fmtEdges(edges) + '\n' : ''}`;
    };

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-1',
      partNo: 1,
      grade: 8,
      title: '状压 DP 高阶实战：哈密顿路径方案总数计数',
      desc: '给定一个包含 `n` 个点（编号 `1` 到 `n`）、`m` 条有向边的简单有向图（无重边、无自环）。\n\n请你计算从起点 `1` 出发、终点为 `n`，且恰好经过图中每个顶点**一次**的有向哈密顿路径的总条数。\n\n两条路径不同，当且仅当它们依次经过的顶点序列不同。答案保证在 64 位有符号整数范围内。',
      input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `u`、`v`，表示存在一条从 `u` 指向 `v` 的有向边。',
      output: '输出一个整数，表示从 `1` 到 `n` 的哈密顿路径总条数。若不存在合法路径，输出 `0`。',
      range: '`2 <= n <= 16`，`0 <= m <= n * (n - 1)`。',
      sampleNotes: [
        '3 个点的链 `1 -> 2 -> 3`，只有 1 条合法路径，答案为 `{{OUT}}`。',
        '3 个点的完全有向图中有 `1 -> 2 -> 3` 这 1 条路径（不能先走 3），答案为 `{{OUT}}`。',
        '4 个点存在两条经由不同顺序访问 `2`、`3` 的路径，答案为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<int> adj(n, 0);
    for (int i = 0; i < m; i++) {
        int u, v;
        cin >> u >> v;
        u--; v--;
        adj[u] |= (1 << v);
    }
    int full = (1 << n) - 1;
    vector<vector<long long> > dp(1 << n, vector<long long>(n, 0));
    dp[1][0] = 1;
    for (int mask = 1; mask <= full; mask++) {
        if (!(mask & 1)) continue;
        for (int u = 0; u < n; u++) {
            long long val = dp[mask][u];
            if (!val) continue;
            int cand = adj[u] & (~mask);
            while (cand) {
                int lb = cand & -cand;
                int v = __builtin_ctz(lb);
                dp[mask | lb][v] += val;
                cand ^= lb;
            }
        }
    }
    cout << dp[full][n - 1] << "\n";
    return 0;
}
`,
      hints: [
        '由于 `n <= 16`，可以用二进制状态 `mask` 表示已经访问过的顶点集合。',
        '设 `dp[mask][u]` 表示已访问集合为 `mask` 且当前停在顶点 `u` 的方案数，初始化 `dp[1][0] = 1`。',
        '用邻接位掩码 `adj[u]` 与 `~mask` 按位与，只枚举可直达且未访问的后继点 `v`，最终答案是 `dp[(1<<n)-1][n-1]`。',
      ],
      cases: [
        ['样例链图', '3 2\n1 2\n2 3'],
        ['样例3点完全图', makeGraphCase(3, 6, true)],
        ['样例4点双路径', '4 6\n1 2\n1 3\n2 3\n3 2\n2 4\n3 4'],
        ['2点直达', '2 1\n1 2'],
        ['2点无边', '2 0'],
        ['不可达终点', '5 4\n1 2\n2 3\n3 4\n4 2'],
        ['5点完全图', makeGraphCase(5, 20, true)],
        ['6点稀疏图', makeGraphCase(6, 12)],
        ['8点完全图', makeGraphCase(8, 56, true)],
        ['10点随机图', makeGraphCase(10, 35)],
        ['12点中密度', makeGraphCase(12, 55)],
        ['15点稠密压测', makeGraphCase(15, 95)],
      ],
    }));
  }

  // ---- P2: g8-bitmask-1-b (骨牌铺满 m×n 棋盘方案数) ----
  {
    P.push(makeProblem({
      parentSlug: 'g8-bitmask-1',
      partNo: 2,
      grade: 8,
      title: '状压 DP 高阶实战：骨牌铺满棋盘方案数',
      desc: '给定一个 `n` 行 `m` 列的矩形棋盘，你有无限多块大小为 `1 × 2` 的多米诺骨牌（可以横放或竖放，不能重叠、不能超出边界）。\n\n请你计算用这些骨牌恰好铺满整个棋盘的不同方案总数，结果对 `1000000007` 取模。',
      input: '一行两个整数 `n` 和 `m`，表示棋盘的行数和列数。',
      output: '输出一个整数，表示铺满方案总数对 `1000000007` 取模的结果。',
      range: '`1 <= n, m <= 12`。',
      sampleNotes: [
        '`2 × 3` 棋盘有 3 种经典铺法，答案为 `{{OUT}}`。',
        '`3 × 3` 棋盘共有 9 个格子（奇数），无法被 `1 × 2` 骨牌铺满，答案为 `{{OUT}}`。',
        '`4 × 4` 棋盘共有 36 种铺法，答案为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MOD = 1000000007;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    if ((n * m) & 1) {
        cout << 0 << "\n";
        return 0;
    }
    if (m > n) swap(n, m);
    int S = 1 << m;
    vector<int> dp(S, 0), ndp(S, 0);
    dp[0] = 1;
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < m; j++) {
            fill(ndp.begin(), ndp.end(), 0);
            int bit = 1 << j;
            for (int mask = 0; mask < S; mask++) {
                int v = dp[mask];
                if (!v) continue;
                if (mask & bit) {
                    int nm = mask ^ bit;
                    ndp[nm] += v;
                    if (ndp[nm] >= MOD) ndp[nm] -= MOD;
                } else {
                    // Place vertical domino covering (i,j) and (i+1,j)
                    int nm = mask | bit;
                    ndp[nm] += v;
                    if (ndp[nm] >= MOD) ndp[nm] -= MOD;
                    // Place horizontal domino covering (i,j) and (i,j+1)
                    if (j + 1 < m && !(mask & (bit << 1))) {
                        int nm2 = mask | (bit << 1);
                        ndp[nm2] += v;
                        if (ndp[nm2] >= MOD) ndp[nm2] -= MOD;
                    }
                }
            }
            dp.swap(ndp);
        }
    }
    cout << dp[0] << "\n";
    return 0;
}
`,
      hints: [
        '如果 `n * m` 为奇数，直接输出 `0`；否则交换使得列数 `m <= n`，把状态空间压到最小 `2^m`。',
        '使用轮廓线 DP（插头 DP 雏形）：按行从上到下、按列从左到右逐格推进，`mask` 的第 `j` 位表示当前处理到 `(i, j)` 时该位置是否已被上一行伸下来的竖骨牌占据。',
        '若当前格已被占据则只需清空第 `j` 位；否则可尝试竖放（置位第 `j` 位）或当右侧空且不越界时横放（置位第 `j+1` 位），最终输出 `dp[0]`。',
      ],
      cases: [
        ['2x3 经典', '2 3'],
        ['3x3 奇数无解', '3 3'],
        ['4x4 标准', '4 4'],
        ['1x2 单块', '1 2'],
        ['1x1 奇数最小', '1 1'],
        ['2x10 斐波那契', '2 10'],
        ['3x6 窄矩形', '3 6'],
        ['4x7 矩形', '4 7'],
        ['5x6 矩形', '5 6'],
        ['6x6 正方', '6 6'],
        ['7x8 矩形', '7 8'],
        ['8x8 经典国际象棋', '8 8'],
        ['10x10 大正方', '10 10'],
        ['12x12 最大压测', '12 12'],
      ],
    }));
  }

  // ---- P3: g8-bitmask-1-c (炮兵阵地) ----
  {
    const rng = makeRng('g8-bitmask-1-c');
    const mkGrid = (r, c, hillProb) => {
      const rows = [];
      for (let i = 0; i < r; i++) {
        let s = '';
        for (let j = 0; j < c; j++) s += rng.bool(hillProb) ? 'H' : 'P';
        rows.push(s);
      }
      return `${r} ${c}\n${fmtGrid(rows)}`;
    };

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-1',
      partNo: 3,
      grade: 8,
      title: '状压 DP 高阶实战：炮兵阵地',
      desc: '在一个 `n × m` 的网格地形中，`P` 表示平原，可以部署炮兵；`H` 表示山地，不能部署炮兵。\n\n每支炮兵部队的攻击范围是沿上下左右四个方向各延伸 2 格（即同一行或同一列中，任意两支炮兵之间至少要相隔 2 个格子，距离至少为 3）。\n\n请你计算最多能同时部署多少支互不误伤的炮兵部队。',
      input: '第一行两个整数 `n` 和 `m`。\n接下来 `n` 行，每行一个长度为 `m` 的字符串，仅由 `P` 和 `H` 组成。',
      output: '输出一个整数，表示最多能部署的炮兵部队数量。',
      range: '`1 <= n <= 100`，`1 <= m <= 10`。',
      sampleNotes: [
        '5×4 地形最优可以部署 6 支炮兵，答案为 `{{OUT}}`。',
        '单行 1×6 最多隔两格放 2 支，答案为 `{{OUT}}`。',
        '全部为山地无法部署任何炮兵，答案为 `{{OUT}}`。',
        '3×3 全平原四角放置并非最优，最多放 3 支，答案为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<int> hill(n, 0);
    for (int i = 0; i < n; i++) {
        string s;
        cin >> s;
        for (int j = 0; j < m; j++) {
            if (s[j] == 'H') hill[i] |= (1 << j);
        }
    }
    vector<int> st, cnt;
    int full = 1 << m;
    for (int s = 0; s < full; s++) {
        if ((s & (s << 1)) || (s & (s << 2))) continue;
        st.push_back(s);
        cnt.push_back(__builtin_popcount(s));
    }
    int K = (int)st.size();
    vector<vector<int> > dp(K, vector<int>(K, -1));
    for (int a = 0; a < K; a++) {
        if (st[a] & hill[0]) continue;
        dp[a][0] = cnt[a];
    }
    if (n == 1) {
        int ans = 0;
        for (int a = 0; a < K; a++) ans = max(ans, dp[a][0]);
        cout << ans << "\n";
        return 0;
    }
    vector<vector<int> > ndp(K, vector<int>(K, -1));
    for (int a = 0; a < K; a++) {
        if (st[a] & hill[1]) continue;
        for (int b = 0; b < K; b++) {
            if (dp[b][0] < 0) continue;
            if (st[a] & st[b]) continue;
            ndp[a][b] = max(ndp[a][b], dp[b][0] + cnt[a]);
        }
    }
    dp.swap(ndp);
    for (int i = 2; i < n; i++) {
        for (int a = 0; a < K; a++) fill(ndp[a].begin(), ndp[a].end(), -1);
        for (int a = 0; a < K; a++) {
            if (st[a] & hill[i]) continue;
            for (int b = 0; b < K; b++) {
                if (st[a] & st[b]) continue;
                int best = -1;
                for (int c = 0; c < K; c++) {
                    if (dp[b][c] < 0) continue;
                    if (st[a] & st[c]) continue;
                    if (dp[b][c] > best) best = dp[b][c];
                }
                if (best >= 0) ndp[a][b] = best + cnt[a];
            }
        }
        dp.swap(ndp);
    }
    int ans = 0;
    for (int a = 0; a < K; a++)
        for (int b = 0; b < K; b++)
            if (dp[a][b] > ans) ans = dp[a][b];
    cout << ans << "\n";
    return 0;
}
`,
      hints: [
        '先预处理所有单行合法状态 `s`：满足 `(s & (s << 1)) == 0` 且 `(s & (s << 2)) == 0`，`m = 10` 时合法状态最多只有 60 个。',
        '每行放置不仅受上一行制约，还受上两行制约，因此设 `dp[i][a][b]` 表示前 `i` 行、第 `i` 行选状态 `a`、第 `i-1` 行选状态 `b` 时的最多炮兵数。',
        '转移时要求 `st[a]` 不与当前行山地冲突，且 `st[a]` 与 `st[b]`、`st[c]` 按位与均为 0；滚动数组可大幅节省内存。',
      ],
      cases: [
        ['经典 5x4', '5 4\nPHPP\nPPHH\nPPPP\nPHPP\nPHHP'],
        ['单行 1x6', '1 6\nPPPPPP'],
        ['全山地', '3 4\nHHHH\nHHHH\nHHHH'],
        ['3x3 全平原', '3 3\nPPP\nPPP\nPPP'],
        ['1x1 平原', '1 1\nP'],
        ['2x10 全平原', '2 10\nPPPPPPPPPP\nPPPPPPPPPP'],
        ['4x8 随机地形', mkGrid(4, 8, 0.3)],
        ['6x7 密集山地', mkGrid(6, 7, 0.55)],
        ['8x10 随机地形', mkGrid(8, 10, 0.25)],
        ['10x10 全平原', mkGrid(10, 10, 0.0)],
        ['15x10 随机地形', mkGrid(15, 10, 0.3)],
        ['25x10 稀疏山地', mkGrid(25, 10, 0.15)],
        ['40x10 混合地形', mkGrid(40, 10, 0.35)],
        ['60x10 大图随机', mkGrid(60, 10, 0.25)],
        ['80x10 高压地形', mkGrid(80, 10, 0.2)],
        ['100x10 最大全平原', mkGrid(100, 10, 0.0)],
      ],
    }));
  }

  // ---- P4: g8-bitmask-1-d (吃奶酪：带截止时间窗巡游) ----
  {
    const rng = makeRng('g8-bitmask-1-d');
    const mkCheese = (n, coordHi, tLo, tHi) => {
      const lines = [String(n)];
      for (let i = 0; i < n; i++) {
        const x = rng.int(-coordHi, coordHi);
        const y = rng.int(-coordHi, coordHi);
        const d = rng.int(tLo, tHi);
        lines.push(`${x} ${y} ${d}`);
      }
      return lines.join('\n');
    };

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-1',
      partNo: 4,
      grade: 8,
      title: '状压 DP 高阶实战：限时吃奶酪巡游',
      desc: '一只小老鼠初始在坐标 `(0, 0)`，时间为 `0`。棋盘上有 `n` 块奶酪，第 `i` 块奶酪位于整点 `(x_i, y_i)`，且必须在时间不超过 `d_i` 时到达才能吃到（若超过 `d_i` 则已变质不能吃）。\n\n小老鼠每次移动使用**曼哈顿距离**：从 `(x_1, y_1)` 到 `(x_2, y_2)` 耗时 `|x_1 - x_2| + |y_1 - y_2|` 秒，吃奶酪不额外耗时。\n\n请你求出小老鼠**最多能吃到多少块奶酪**，以及在吃到最多块奶酪的前提下，**最少花费的总时间**（即吃到最后一块奶酪的时刻）。',
      input: '第一行一个整数 `n`。\n接下来 `n` 行，每行三个整数 `x_i`、`y_i`、`d_i`，分别表示第 `i` 块奶酪的坐标与截止时间。',
      output: '输出两个整数，用空格隔开，分别表示最多吃到的奶酪数量和对应的最少总时间。若一块都吃不到，输出 `0 0`。',
      range: '`1 <= n <= 15`，`-1000 <= x_i, y_i <= 1000`，`0 <= d_i <= 1000000`。',
      sampleNotes: [
        '先去 `(1, 0)`（时刻 1 ≤ 2），再去 `(3, 0)`（时刻 3 ≤ 5），最多吃 2 块，总耗时 3，输出 `{{OUT}}`。',
        '两块奶酪都在截止时间前无法到达，输出 `{{OUT}}`。',
        '三块奶酪中合理安排顺序可全部吃到，输出 `{{OUT}}`。',
        '存在多块奶酪互相抢时间窗，最优只能吃 3 块，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (1LL << 60);

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<int> x(n), y(n);
    vector<long long> d(n);
    for (int i = 0; i < n; i++) cin >> x[i] >> y[i] >> d[i];
    vector<vector<long long> > dist(n, vector<long long>(n, 0));
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            dist[i][j] = llabs((long long)x[i] - x[j]) + llabs((long long)y[i] - y[j]);
    int full = 1 << n;
    vector<vector<long long> > dp(full, vector<long long>(n, INF));
    int bestCnt = 0;
    long long bestTime = 0;
    for (int i = 0; i < n; i++) {
        long long t = llabs((long long)x[i]) + llabs((long long)y[i]);
        if (t <= d[i]) dp[1 << i][i] = t;
    }
    for (int mask = 1; mask < full; mask++) {
        int c = __builtin_popcount(mask);
        for (int u = 0; u < n; u++) {
            long long cur = dp[mask][u];
            if (cur >= INF) continue;
            if (c > bestCnt || (c == bestCnt && cur < bestTime)) {
                bestCnt = c;
                bestTime = cur;
            }
            for (int v = 0; v < n; v++) {
                if (mask & (1 << v)) continue;
                long long nt = cur + dist[u][v];
                if (nt <= d[v] && nt < dp[mask | (1 << v)][v]) {
                    dp[mask | (1 << v)][v] = nt;
                }
            }
        }
    }
    cout << bestCnt << " " << bestTime << "\n";
    return 0;
}
`,
      hints: [
        '没有下界等待时间，只有截止时间 `d_i`：在已吃集合 `mask` 且停在 `u` 相同的情况下，到达时间越早一定越优。',
        '设 `dp[mask][u]` 表示已经吃掉集合 `mask` 中的奶酪且最后停在 `u` 时的最早到达时刻（不可达为无穷大）。',
        '每次从合法状态向未吃奶酪 `v` 转移，仅当 `dp[mask][u] + dist(u, v) <= d[v]` 时更新；最后在所有可达状态中取 `popcount(mask)` 最大且耗时最小者。',
      ],
      cases: [
        ['样例两块可达', '2\n1 0 2\n3 0 5'],
        ['样例全部过期', '2\n5 5 3\n10 0 8'],
        ['样例三块全吃', '3\n0 2 5\n2 2 6\n2 0 10'],
        ['样例抢时间窗', '4\n4 0 5\n0 4 5\n1 1 3\n2 2 7'],
        ['原点奶酪', '1\n0 0 0'],
        ['多原点重叠', '4\n0 0 0\n0 0 1\n1 0 2\n0 1 3'],
        ['5块紧时间窗', mkCheese(5, 10, 5, 25)],
        ['6块宽松时间窗', mkCheese(6, 15, 20, 120)],
        ['8块混合', mkCheese(8, 20, 10, 90)],
        ['9块紧密', mkCheese(9, 25, 10, 75)],
        ['10块大坐标', mkCheese(10, 50, 30, 300)],
        ['11块部分过期', mkCheese(11, 100, 10, 400)],
        ['12块随机', mkCheese(12, 80, 50, 600)],
        ['13块紧凑', mkCheese(13, 60, 40, 450)],
        ['14块混合压测', mkCheese(14, 150, 100, 1500)],
        ['14块宽松全通', mkCheese(14, 100, 5000, 10000)],
        ['15块紧时间窗', mkCheese(15, 200, 100, 1200)],
        ['15块极限满压', mkCheese(15, 1000, 500, 10000)],
      ],
    }));
  }

  // ---- P5: g8-bitmask-1-e (玉米田) ----
  {
    const rng = makeRng('g8-bitmask-1-e');
    const mkField = (r, c, fertileProb) => {
      const rows = [];
      for (let i = 0; i < r; i++) {
        const a = [];
        for (let j = 0; j < c; j++) a.push(rng.bool(fertileProb) ? 1 : 0);
        rows.push(a.join(' '));
      }
      return `${r} ${c}\n${rows.join('\n')}`;
    };

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-1',
      partNo: 5,
      grade: 8,
      title: '状压 DP 高阶实战：玉米田种植方案',
      desc: '农夫有一块 `n × m` 的网格田地，`1` 表示肥沃可以种植玉米，`0` 表示贫瘠不能种植。\n\n要求任意两棵种植的玉米不能在**上下左右**四个方向相邻（但允许一棵也不种，这也算 1 种合法方案）。\n\n请你计算合法种植方案总数，结果对 `1000000007` 取模。',
      input: '第一行两个整数 `n` 和 `m`。\n接下来 `n` 行，每行 `m` 个整数（`0` 或 `1`），描述每块田地的肥沃情况。',
      output: '输出一个整数，表示合法方案总数对 `1000000007` 取模的结果。',
      range: '`1 <= n, m <= 12`。',
      sampleNotes: [
        '2×3 经典样例有 9 种合法方案，答案为 `{{OUT}}`。',
        '全部贫瘠时只能一棵都不种，答案为 `{{OUT}}`。',
        '2×2 全肥沃田地共有 7 种方案（对应 4 点网格图的独立集数），答案为 `{{OUT}}`。',
        '3×3 棋盘格肥沃田地互不相邻，5 格任意选，共 `2^5 = 32` 种，答案为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MOD = 1000000007;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<int> rowMask(n, 0);
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < m; j++) {
            int x;
            cin >> x;
            if (x) rowMask[i] |= (1 << j);
        }
    }
    vector<int> st;
    int full = 1 << m;
    for (int s = 0; s < full; s++) {
        if (!(s & (s << 1))) st.push_back(s);
    }
    int K = (int)st.size();
    vector<vector<int> > compat(K);
    for (int a = 0; a < K; a++) {
        for (int b = 0; b < K; b++) {
            if (!(st[a] & st[b])) compat[a].push_back(b);
        }
    }
    vector<int> dp(K, 0), ndp(K, 0);
    for (int a = 0; a < K; a++) {
        if ((st[a] & rowMask[0]) == st[a]) dp[a] = 1;
    }
    for (int i = 1; i < n; i++) {
        fill(ndp.begin(), ndp.end(), 0);
        for (int a = 0; a < K; a++) {
            if ((st[a] & rowMask[i]) != st[a]) continue;
            long long sum = 0;
            for (int idx = 0; idx < (int)compat[a].size(); idx++) {
                sum += dp[compat[a][idx]];
            }
            ndp[a] = (int)(sum % MOD);
        }
        dp.swap(ndp);
    }
    long long ans = 0;
    for (int a = 0; a < K; a++) ans += dp[a];
    cout << (ans % MOD) << "\n";
    return 0;
}
`,
      hints: [
        '先预处理单行内无左右相邻 `1` 的状态集合 `st`，条件为 `(s & (s << 1)) == 0`；`m = 12` 时仅有 377 个合法状态。',
        '用 `rowMask[i]` 保存第 `i` 行的肥沃格子掩码，状态 `st[a]` 可放到第 `i` 行当且仅当 `(st[a] & rowMask[i]) == st[a]`。',
        '相邻两行不冲突当且仅当 `(st[a] & st[b]) == 0`；预处理每个状态的兼容列表可显著加速转移。',
      ],
      cases: [
        ['2x3 经典样例', '2 3\n1 1 1\n0 1 0'],
        ['全部贫瘠', '2 3\n0 0 0\n0 0 0'],
        ['2x2 全肥沃', '2 2\n1 1\n1 1'],
        ['3x3 棋盘格', '3 3\n1 0 1\n0 1 0\n1 0 1'],
        ['1x1 肥沃', '1 1\n1'],
        ['1x12 全肥沃', mkField(1, 12, 1.0)],
        ['3x4 随机', mkField(3, 4, 0.7)],
        ['4x5 随机', mkField(4, 5, 0.65)],
        ['5x6 随机', mkField(5, 6, 0.8)],
        ['6x6 全肥沃', mkField(6, 6, 1.0)],
        ['7x8 稀疏肥沃', mkField(7, 8, 0.4)],
        ['8x8 密集肥沃', mkField(8, 8, 0.85)],
        ['9x10 随机', mkField(9, 10, 0.7)],
        ['10x10 棋盘格', '10 10\n' + Array.from({ length: 10 }, (_, i) => Array.from({ length: 10 }, (_, j) => (i + j) % 2).join(' ')).join('\n')],
        ['10x11 高密度', mkField(10, 11, 0.8)],
        ['11x11 全肥沃', mkField(11, 11, 1.0)],
        ['12x10 随机', mkField(12, 10, 0.6)],
        ['12x12 稀疏', mkField(12, 12, 0.45)],
        ['12x12 高密度', mkField(12, 12, 0.85)],
        ['12x12 最大全肥沃', mkField(12, 12, 1.0)],
      ],
    }));
  }

  return P;
}

function buildLevel2() {
  const P = [];

  // ---- P1: g8-bitmask-2 (凸多边形最优三角剖分) ----
  {
    const rng = makeRng('g8-bitmask-2');
    const mkPoly = (n, lo, hi) => `${n}\n${fmtArr(rng.arr(n, lo, hi))}`;

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-2',
      partNo: 1,
      grade: 8,
      title: '区间 DP 高阶实战：凸多边形最优三角剖分',
      desc: '给定一个凸 `n` 边形，顶点按顺时针依次编号为 `1` 到 `n`，第 `i` 个顶点的权值为 `a_i`。\n\n我们用 `n - 3` 条互不相交的对角线将它剖分成 `n - 2` 个三角形。每个三角形的权重定义为它三个顶点权值的乘积。\n\n请你求出所有合法三角剖分方案中，三角形权重之和的最小值。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个正整数 `a_1, a_2, ..., a_n`。',
      output: '输出一个整数，表示最小的三角剖分权重之和。',
      range: '`3 <= n <= 60`，`1 <= a_i <= 1000`。',
      sampleNotes: [
        '三角形无需剖分，权重即为 `2 * 3 * 4 = 24`，答案为 `{{OUT}}`。',
        '四边形两种剖分取较小值，答案为 `{{OUT}}`。',
        '六边形经典最小三角剖分，答案为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (1LL << 62);

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    vector<vector<long long> > dp(n, vector<long long>(n, 0));
    for (int len = 3; len <= n; len++) {
        for (int i = 0; i + len - 1 < n; i++) {
            int j = i + len - 1;
            long long best = INF;
            for (int k = i + 1; k < j; k++) {
                long long val = dp[i][k] + dp[k][j] + a[i] * a[k] * a[j];
                if (val < best) best = val;
            }
            dp[i][j] = best;
        }
    }
    cout << dp[0][n - 1] << "\n";
    return 0;
}
`,
      hints: [
        '按边 `(0, n-1)` 所属的三角形切入：枚举该三角形的第三个顶点 `k`（`0 < k < n-1`），多边形被拆成两个独立的子多边形 `[0..k]` 和 `[k..n-1]`。',
        '设 `dp[i][j]` 表示顶点 `i, i+1, ..., j` 组成的凸子多边形的最小剖分代价，长度 `<= 2` 时为 `0`。',
        '按区间长度从小到大枚举，`dp[i][j] = min_{i < k < j} (dp[i][k] + dp[k][j] + a[i] * a[k] * a[j])`，注意使用 `long long`。',
      ],
      cases: [
        ['三角形基础', '3\n2 3 4'],
        ['四边形双选择', '4\n1 3 1 4'],
        ['六边形经典', '6\n1 3 1 4 1 5'],
        ['全1五边形', '5\n1 1 1 1 1'],
        ['递增权值6点', '6\n1 2 3 4 5 6'],
        ['8点随机小权', mkPoly(8, 1, 20)],
        ['12点随机', mkPoly(12, 1, 50)],
        ['18点随机', mkPoly(18, 1, 100)],
        ['25点双峰权值', mkPoly(25, 1, 200)],
        ['35点大权值', mkPoly(35, 100, 1000)],
        ['50点随机', mkPoly(50, 1, 1000)],
        ['60点极限最大权', mkPoly(60, 900, 1000)],
      ],
    }));
  }

  // ---- P2: g8-bitmask-2-b (最少涂色刷次) ----
  {
    const rng = makeRng('g8-bitmask-2-b');

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-2',
      partNo: 2,
      grade: 8,
      title: '区间 DP 高阶实战：最少涂色刷次',
      desc: '有一块初始无色的长条木板，你希望将它涂成目标颜色串 `s`（仅由大写英文字母组成，每个字符代表一种颜色）。\n\n每一次操作，你可以选择一段连续区间 `[l, r]`，把它整体涂成同一种颜色（可以覆盖之前涂上的颜色）。\n\n请你计算至少需要多少次操作才能把木板涂成目标字符串 `s`。',
      input: '一行一个仅包含大写英文字母的字符串 `s`。',
      output: '输出一个整数，表示最少需要的涂色次数。',
      range: '`1 <= |s| <= 100`。',
      sampleNotes: [
        '`RGBGR` 可先整段涂 `R`，再涂中间 `GBG`，最后涂 `B`，共 3 次，答案为 `{{OUT}}`。',
        '`AAABBB` 分别涂两段即可，答案为 `{{OUT}}`。',
        '`ABAC` 需要 3 次操作，答案为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s;
    if (!(cin >> s)) return 0;
    int n = (int)s.size();
    vector<vector<int> > dp(n, vector<int>(n, 0));
    for (int i = 0; i < n; i++) dp[i][i] = 1;
    for (int len = 2; len <= n; len++) {
        for (int i = 0; i + len - 1 < n; i++) {
            int j = i + len - 1;
            if (s[i] == s[j]) {
                dp[i][j] = min(dp[i][j - 1], dp[i + 1][j]);
            } else {
                int best = len;
                for (int k = i; k < j; k++) {
                    best = min(best, dp[i][k] + dp[k + 1][j]);
                }
                dp[i][j] = best;
            }
        }
    }
    cout << dp[0][n - 1] << "\n";
    return 0;
}
`,
      hints: [
        '设 `dp[i][j]` 表示涂好子串 `s[i..j]` 所需的最少刷次，单个字符显然 `dp[i][i] = 1`。',
        '若两端颜色相同（`s[i] == s[j]`），涂 `s[i]` 那一刷可以顺便延伸到 `j`，因此 `dp[i][j] = min(dp[i][j-1], dp[i+1][j])`。',
        '若两端颜色不同，则必须在区间内部某个分界点 `k` 处分成两个独立子区间：`dp[i][j] = min_{i<=k<j} (dp[i][k] + dp[k+1][j])`。',
      ],
      cases: [
        ['样例 RGBGR', 'RGBGR'],
        ['样例 AAABBB', 'AAABBB'],
        ['样例 ABAC', 'ABAC'],
        ['单字符', 'Z'],
        ['全相同长串', 'AAAAAAAAAAAAAAAAAAAA'],
        ['两色交替', 'ABABABABAB'],
        ['嵌套回文', 'ABCDEFFEDCBA'],
        ['3字母15长', rng.str(15, 'ABC')],
        ['4字母25长', rng.str(25, 'ABCD')],
        ['6字母40长', rng.str(40, 'ABCDEF')],
        ['10字母55长', rng.str(55, 'ABCDEFGHIJ')],
        ['26字母70长', rng.str(70, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')],
        ['5字母90长高重复', rng.str(90, 'ABCDE')],
        ['100长极限', rng.str(100, 'ABCDEFGH')],
      ],
    }));
  }

  // ---- P3: g8-bitmask-2-c (关路灯最小能耗) ----
  {
    const rng = makeRng('g8-bitmask-2-c');
    const mkLamps = (n, c, stepHi, pLo, pHi) => {
      const lines = [`${n} ${c}`];
      let pos = rng.int(1, 5);
      for (let i = 0; i < n; i++) {
        if (i > 0) pos += rng.int(1, stepHi);
        lines.push(`${pos} ${rng.int(pLo, pHi)}`);
      }
      return lines.join('\n');
    };

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-2',
      partNo: 3,
      grade: 8,
      title: '区间 DP 高阶实战：关路灯最小能耗',
      desc: '一条笔直街道上共有 `n` 盏路灯，第 `i` 盏路灯位于坐标 `x_i`（严格递增），每秒消耗电能 `w_i`。\n\n时刻 `0` 时，管理员站在第 `c` 盏路灯处并立即将其关闭（关闭不耗时）。管理员每秒可以沿街道移动 1 个单位距离，经过亮着的路灯时会顺手关闭它。\n\n所有路灯都被关闭时停止，总耗电量为每盏灯「功率 × 其被关闭的时刻」之和。请你求出最小总耗电量。',
      input: '第一行两个整数 `n` 和 `c`。\n接下来 `n` 行，每行两个整数 `x_i` 和 `w_i`，保证 `x_i` 严格递增。',
      output: '输出一个整数，表示关闭全部路灯所需的最小总耗电量。',
      range: '`1 <= n <= 60`，`1 <= c <= n`，`0 <= x_i <= 10000`，`1 <= w_i <= 10000`。',
      sampleNotes: [
        '从第 3 盏灯出发，先关 2 再关 4、5 最后关 1 或更优顺序，最小耗电量为 `{{OUT}}`。',
        '只有 1 盏灯，时刻 0 立即关闭，耗电为 `{{OUT}}`。',
        '两盏灯直接走过去关闭，耗电为 `{{OUT}}`。',
        '对称大功率在两侧时需权衡来回距离，最小耗电为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (1LL << 62);

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, c;
    if (!(cin >> n >> c)) return 0;
    vector<long long> x(n + 1, 0), w(n + 1, 0), pre(n + 1, 0);
    for (int i = 1; i <= n; i++) {
        cin >> x[i] >> w[i];
        pre[i] = pre[i - 1] + w[i];
    }
    long long tot = pre[n];
    array<long long, 2> inf2;
    inf2[0] = inf2[1] = INF;
    vector<vector<array<long long, 2> > > dp(n + 1, vector<array<long long, 2> >(n + 1, inf2));
    dp[c][c][0] = dp[c][c][1] = 0;
    for (int len = 2; len <= n; len++) {
        for (int l = 1; l + len - 1 <= n; l++) {
            int r = l + len - 1;
            if (l > c || r < c) continue;
            long long remL = tot - (pre[r] - pre[l]);       // excluding l, while moving from l+1..r to l
            long long remR = tot - (pre[r - 1] - pre[l - 1]); // excluding r, while moving from l..r-1 to r
            long long v0 = INF, v1 = INF;
            v0 = min(v0, dp[l + 1][r][0] + remL * (x[l + 1] - x[l]));
            v0 = min(v0, dp[l + 1][r][1] + remL * (x[r] - x[l]));
            v1 = min(v1, dp[l][r - 1][1] + remR * (x[r] - x[r - 1]));
            v1 = min(v1, dp[l][r - 1][0] + remR * (x[r] - x[l]));
            dp[l][r][0] = v0;
            dp[l][r][1] = v1;
        }
    }
    cout << min(dp[1][n][0], dp[1][n][1]) << "\n";
    return 0;
}
`,
      hints: [
        '最优路径上任何时刻已关闭的路灯必然构成一个包含起点 `c` 的连续区间 `[l, r]`，且管理员停在左端点 `l` 或右端点 `r`。',
        '采用“费用提前计算”技巧：设 `dp[l][r][0/1]` 表示关完 `[l, r]` 后停在 `l` 或 `r` 时，在此期间所有未关闭路灯累计消耗的最小总电量（包括在之后才关闭的灯）。',
        '利用功率前缀和 `pre[]` 可 O(1) 得到区间外未关闭灯的总功率，乘以本次移动距离即可完成转移。',
      ],
      cases: [
        ['经典5灯样例', '5 3\n2 10\n3 10\n5 20\n6 20\n8 30'],
        ['单盏灯', '1 1\n10 500'],
        ['两盏灯', '2 1\n0 100\n7 50'],
        ['四灯权衡', '4 2\n0 100\n10 1\n12 1\n20 100'],
        ['起点最左', mkLamps(6, 1, 10, 1, 50)],
        ['起点最右', mkLamps(6, 6, 10, 1, 50)],
        ['8灯均衡', mkLamps(8, 4, 8, 10, 100)],
        ['12灯随机', mkLamps(12, 6, 15, 1, 200)],
        ['18灯随机', mkLamps(18, 9, 20, 1, 500)],
        ['25灯大间距', mkLamps(25, 13, 100, 1, 1000)],
        ['30灯高功率', mkLamps(30, 15, 50, 500, 5000)],
        ['38灯偏左起点', mkLamps(38, 5, 80, 1, 2000)],
        ['45灯偏右起点', mkLamps(45, 40, 80, 1, 2000)],
        ['52灯混合压测', mkLamps(52, 26, 120, 1, 8000)],
        ['60灯随机极限', mkLamps(60, 30, 150, 1, 10000)],
        ['60灯大功率极限', mkLamps(60, 31, 160, 5000, 10000)],
      ],
    }));
  }

  // ---- P4: g8-bitmask-2-d (戳气球最大硬币收益) ----
  {
    const rng = makeRng('g8-bitmask-2-d');
    const mkBall = (n, lo, hi) => `${n}\n${fmtArr(rng.arr(n, lo, hi))}`;

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-2',
      partNo: 4,
      grade: 8,
      title: '区间 DP 高阶实战：戳气球最大收益',
      desc: '有 `n` 个气球排成一行，编号 `1` 到 `n`，第 `i` 个气球上写着非负整数 `a_i`。\n\n每次你可以戳破一个气球 `i`，获得 `a_{left} × a_i × a_{right}` 枚硬币，其中 `left` 和 `right` 是当前与 `i` 相邻的尚未戳破的气球（如果某侧越界，则视为数字 `1`）。戳破后相邻气球会重新紧挨在一起。\n\n请你计算戳破所有气球能获得的最大硬币总数。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个非负整数 `a_1, a_2, ..., a_n`。',
      output: '输出一个整数，表示能获得的最大硬币总数。',
      range: '`1 <= n <= 100`，`0 <= a_i <= 100`。',
      sampleNotes: [
        '先戳 1、再 5、再 8、最后 3，总收益为 `3*1*5 + 3*5*8 + 1*3*8 + 1*8*1 = 167`，答案为 `{{OUT}}`。',
        '两个气球 `1 5` 先戳 1 得 `1*1*5 + 1*5*1 = 10`，答案为 `{{OUT}}`。',
        '含有 `0` 的气球先戳掉 `0` 不会造成损失，答案为 `{{OUT}}`。',
        '全 `0` 气球收益均为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n + 2, 1);
    for (int i = 1; i <= n; i++) cin >> a[i];
    vector<vector<long long> > dp(n + 2, vector<long long>(n + 2, 0));
    for (int len = 2; len <= n + 1; len++) {
        for (int l = 0; l + len <= n + 1; l++) {
            int r = l + len;
            long long best = 0;
            long long prodLR = a[l] * a[r];
            for (int k = l + 1; k < r; k++) {
                long long v = dp[l][k] + dp[k][r] + prodLR * a[k];
                if (v > best) best = v;
            }
            dp[l][r] = best;
        }
    }
    cout << dp[0][n + 1] << "\n";
    return 0;
}
`,
      hints: [
        '正向思考“先戳哪个”会让两侧相邻关系不断变化；逆向思考“最后戳破区间 `(l, r)` 里的哪个气球 `k`”，左右子区间就彻底互不干扰。',
        '在首尾各补一个虚拟气球 `a[0] = a[n+1] = 1`。',
        '设 `dp[l][r]` 表示戳破开区间 `(l, r)` 内所有气球的最大收益，转移为 `dp[l][r] = max_{l<k<r} (dp[l][k] + dp[k][r] + a[l] * a[k] * a[r])`。',
      ],
      cases: [
        ['经典样例', '4\n3 1 5 8'],
        ['两气球', '2\n1 5'],
        ['含零气球', '5\n4 0 3 0 2'],
        ['全零气球', '4\n0 0 0 0'],
        ['单气球', '1\n7'],
        ['全1十个', '10\n1 1 1 1 1 1 1 1 1 1'],
        ['8个随机', mkBall(8, 1, 20)],
        ['12个含零', mkBall(12, 0, 30)],
        ['18个随机', mkBall(18, 1, 50)],
        ['25个随机', mkBall(25, 0, 80)],
        ['35个随机', mkBall(35, 1, 100)],
        ['45个高值', mkBall(45, 50, 100)],
        ['55个含零', mkBall(55, 0, 100)],
        ['65个随机', mkBall(65, 1, 100)],
        ['75个随机', mkBall(75, 10, 100)],
        ['85个随机', mkBall(85, 0, 100)],
        ['95个随机', mkBall(95, 1, 100)],
        ['100个极限全满', mkBall(100, 90, 100)],
      ],
    }));
  }

  // ---- P5: g8-bitmask-2-e (表达式加括号最值) ----
  {
    const rng = makeRng('g8-bitmask-2-e');
    const mkExpr = (n, lo, hi, mulProb = 0.5) => {
      const toks = [];
      for (let i = 0; i < n; i++) {
        toks.push(String(rng.int(lo, hi)));
        if (i + 1 < n) toks.push(rng.bool(mulProb) ? '*' : '+');
      }
      return `${n}\n${toks.join(' ')}`;
    };

    P.push(makeProblem({
      parentSlug: 'g8-bitmask-2',
      partNo: 5,
      grade: 8,
      title: '区间 DP 高阶实战：表达式加括号最值',
      desc: '给定一个由 `n` 个整数（**可能为负数或零**）和 `n - 1` 个二元运算符（仅含 `+` 和 `*`）交替组成的表达式。\n\n你可以忽略原有运算符优先级，通过任意添加括号来改变计算顺序。\n\n请你分别求出所有合法加括号方案中，表达式能够得到的**最大值**和**最小值**。答案保证在 64 位有符号整数范围内。',
      input: '第一行一个整数 `n`。\n第二行共 `2n - 1` 个由空格隔开的令牌，依次为数字和运算符（`+` 或 `*`）。',
      output: '输出两个整数，用空格隔开，依次为最大值和最小值。',
      range: '`1 <= n <= 15`，每个数字满足 `-5 <= a_i <= 5`。',
      sampleNotes: [
        '`2 + 3 * 4` 有两种结合顺序：`(2+3)*4 = 20` 和 `2+(3*4) = 14`，输出 `{{OUT}}`。',
        '含负数时，两个负数相乘可能产生最大值，输出 `{{OUT}}`。',
        '单个数字只有一种结果，最大值与最小值相等，输出 `{{OUT}}`。',
        '正负混合含乘加，区间合并时需同时维护最大与最小值，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const long long INF = (1LL << 60);

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    vector<char> op(n - 1);
    for (int i = 0; i < n; i++) {
        cin >> a[i];
        if (i + 1 < n) cin >> op[i];
    }
    vector<vector<long long> > mx(n, vector<long long>(n, -INF));
    vector<vector<long long> > mn(n, vector<long long>(n, INF));
    for (int i = 0; i < n; i++) mx[i][i] = mn[i][i] = a[i];
    for (int len = 2; len <= n; len++) {
        for (int i = 0; i + len - 1 < n; i++) {
            int j = i + len - 1;
            long long hi = -INF, lo = INF;
            for (int k = i; k < j; k++) {
                if (op[k] == '+') {
                    hi = max(hi, mx[i][k] + mx[k + 1][j]);
                    lo = min(lo, mn[i][k] + mn[k + 1][j]);
                } else {
                    long long c1 = mx[i][k] * mx[k + 1][j];
                    long long c2 = mx[i][k] * mn[k + 1][j];
                    long long c3 = mn[i][k] * mx[k + 1][j];
                    long long c4 = mn[i][k] * mn[k + 1][j];
                    hi = max(hi, max(max(c1, c2), max(c3, c4)));
                    lo = min(lo, min(min(c1, c2), min(c3, c4)));
                }
            }
            mx[i][j] = hi;
            mn[i][j] = lo;
        }
    }
    cout << mx[0][n - 1] << " " << mn[0][n - 1] << "\n";
    return 0;
}
`,
      hints: [
        '由于数字可能为负数，“两个极小值相乘可能变成极大值”，所以只维护最大值是不够的。',
        '同时设 `mx[i][j]` 和 `mn[i][j]` 表示子表达式 `[i..j]` 通过任意加括号能得到的最大值与最小值。',
        '枚举最后执行的运算符 `op[k]`：若是 `+` 则最大配最大、最小配最小；若是 `*` 则将左右两端的 `{mx, mn}` 两两组合共 4 个乘积取全局最大和最小。',
      ],
      cases: [
        ['基础乘加', '3\n2 + 3 * 4'],
        ['负负得正', '3\n-2 * -3 + -4'],
        ['单数字', '1\n-5'],
        ['正负混合', '4\n-1 + 2 * -3 + 4'],
        ['全加号', '5\n1 + -2 + 3 + -4 + 5'],
        ['全乘号', '5\n-2 * 3 * -4 * 2 * -1'],
        ['含零表达式', '5\n5 * 0 + 3 * -4 + 2'],
        ['6数混合', mkExpr(6, -5, 5, 0.5)],
        ['7数多乘', mkExpr(7, -5, 5, 0.7)],
        ['8数全负', mkExpr(8, -5, -1, 0.5)],
        ['9数混合', mkExpr(9, -5, 5, 0.5)],
        ['10数多加', mkExpr(10, -5, 5, 0.3)],
        ['11数混合', mkExpr(11, -5, 5, 0.6)],
        ['12数全正', mkExpr(12, 1, 5, 0.5)],
        ['12数多负', mkExpr(12, -5, 2, 0.5)],
        ['13数极限乘', mkExpr(13, -5, 5, 0.8)],
        ['14数混合', mkExpr(14, -5, 5, 0.5)],
        ['15数偏正', mkExpr(15, -2, 5, 0.5)],
        ['15数偏负', mkExpr(15, -5, 2, 0.6)],
        ['15数满压混合', mkExpr(15, -5, 5, 0.55)],
      ],
    }));
  }

  return P;
}



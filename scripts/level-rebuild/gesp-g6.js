'use strict';

const { makeProblem, makeRng } = require('./lib');

function gridStr(g) {
  return g.join('\n');
}

function makeCharGrid(rng, r, c, wallProb = 0.25, wallCh = '#', emptyCh = '.') {
  const g = [];
  for (let i = 0; i < r; i++) {
    const row = [];
    for (let j = 0; j < c; j++) row.push(rng.bool(wallProb) ? wallCh : emptyCh);
    g.push(row);
  }
  return g;
}

function edgesStr(edges) {
  return edges.map((e) => e.join(' ')).join('\n');
}

function build() {
  const out = [];

  // =========================================================================
  // 1. g6-bfs-grid-1 (BFS 网格搜索拓展)
  // =========================================================================
  {
    const rng = makeRng('g6-bfs-grid-1-p1');
    const makeKnightCase = (r, c, wallProb, sr, sc, tr, tc) => {
      const g = makeCharGrid(rng, r, c, wallProb, '#', '.');
      g[sr - 1][sc - 1] = '.';
      g[tr - 1][tc - 1] = '.';
      return `${r} ${c} ${sr} ${sc} ${tr} ${tc}\n${g.map((row) => row.join('')).join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-1', partNo: 1, grade: 6,
      title: 'BFS 网格搜索拓展：象棋马的遍历',
      desc: '给定一个 `R × C` 的棋盘，`.` 表示空地，`#` 表示不可落脚的障碍格。一匹中国象棋的马位于起点 `(sr, sc)`，目标是跳到终点 `(tr, tc)`。\n\n马每次按“日”字形向 8 个方向之一跳跃（坐标变化为 `(±1, ±2)` 或 `(±2, ±1)`），可以飞越障碍格，但**不能跳出棋盘边界，也不能落在障碍格 `#` 上**。请使用 BFS 求出从起点到终点的最少跳跃步数；如果无法到达，输出 `-1`。',
      input: '第一行六个整数 `R C sr sc tr tc`（坐标均为 1-based）。\n\n接下来 `R` 行，每行一个长度为 `C` 的字符串（仅含 `.` 和 `#`）。',
      output: '输出一个整数，表示最少跳跃步数；若无法到达，输出 `-1`。',
      range: '`1 ≤ R, C ≤ 50`，`1 ≤ sr, tr ≤ R`，`1 ≤ sc, tc ≤ C`，保证起点和终点均为 `.`。',
      sampleNotes: [
        '3×3 空棋盘从 `(1,1)` 跳到 `(3,3)`，依次经过 `(2,3) -> (3,1) -> (1,2) -> (3,3)` 共需 4 步。',
        '1×1 棋盘起点即终点，最少步数为 0。',
        '2×2 棋盘马无法走出任何合法日字步，输出 -1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int R, C, sr, sc, tr, tc;
    if (!(cin >> R >> C >> sr >> sc >> tr >> tc)) return 0;
    --sr; --sc; --tr; --tc;
    vector<string> g(R);
    for (int i = 0; i < R; ++i) cin >> g[i];
    if (sr == tr && sc == tc) {
        cout << 0 << "\\n";
        return 0;
    }
    const int dr[8] = {-2, -2, -1, -1, 1, 1, 2, 2};
    const int dc[8] = {-1, 1, -2, 2, -2, 2, -1, 1};
    vector<vector<int>> dist(R, vector<int>(C, -1));
    queue<pair<int, int>> q;
    dist[sr][sc] = 0;
    q.push(make_pair(sr, sc));
    while (!q.empty()) {
        pair<int, int> cur = q.front();
        q.pop();
        int r = cur.first, c = cur.second;
        for (int k = 0; k < 8; ++k) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
            if (g[nr][nc] == '#' || dist[nr][nc] != -1) continue;
            dist[nr][nc] = dist[r][c] + 1;
            if (nr == tr && nc == tc) {
                cout << dist[nr][nc] << "\\n";
                return 0;
            }
            q.push(make_pair(nr, nc));
        }
    }
    cout << -1 << "\\n";
    return 0;
}`,
      hints: [
        '准备长度为 8 的方向数组 `dr[8]`、`dc[8]` 表示日字跳跃偏移量。',
        '用 `dist[r][c]` 初始化为 `-1` 同时充当访问标记与最短步数记录。',
        '起点和终点重合时直接输出 `0`；每次出队扩展 8 个方向，只检查目标格是否越界或为 `#`。',
      ],
      cases: [
        ['样例 1：3x3 空棋盘对角跳跃', '3 3 1 1 3 3\n...\n...\n...'],
        ['样例 2：起点即终点', '1 1 1 1 1 1\n.'],
        ['样例 3：2x2 无法跳跃', '2 2 1 1 2 2\n..\n..'],
        ['测试点 4：邻格跳转需多步', '3 3 1 1 1 2\n...\n...\n...'],
        ['测试点 5：飞越一整行障碍', '4 4 1 1 4 4\n....\n####\n....\n....'],
        ['测试点 6：终点四周被封锁', '5 5 1 1 5 5\n.....\n.....\n..#..\n...#.\n.....'],
        ['测试点 7：3x3 中心格不可达', '3 3 1 1 2 2\n...\n...\n...'],
        ['测试点 8：4x6 随机障碍', makeKnightCase(4, 6, 0.2, 1, 1, 4, 6)],
        ['测试点 9：8x8 标准棋盘对角', makeKnightCase(8, 8, 0.15, 1, 1, 8, 8)],
        ['测试点 10：12x12 高密障碍', makeKnightCase(12, 12, 0.45, 2, 2, 11, 11)],
        ['测试点 11：25x25 中等棋盘', makeKnightCase(25, 25, 0.25, 1, 1, 25, 25)],
        ['测试点 12：50x50 大棋盘压测', makeKnightCase(50, 50, 0.2, 1, 1, 50, 50)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-1-p2');
    const makeOrangeCase = (r, c, pEmpty, pRot) => {
      const lines = [`${r} ${c}`];
      for (let i = 0; i < r; i++) {
        const row = [];
        for (let j = 0; j < c; j++) {
          const x = rng.next();
          if (x < pEmpty) row.push('0');
          else if (x < pEmpty + pRot) row.push('2');
          else row.push('1');
        }
        lines.push(row.join(' '));
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-1', partNo: 2, grade: 6,
      title: 'BFS 网格搜索拓展：腐烂果园感染时间',
      desc: '在一个 `R × C` 的果园网格中，每个格子是以下三种状态之一：\n- `0`：空地；\n- `1`：新鲜橘子；\n- `2`：腐烂橘子。\n\n每经过 1 分钟，所有腐烂橘子都会同时向其**上下左右四个相邻格**中的新鲜橘子扩散，使其变腐烂。请使用多源 BFS 求出**所有新鲜橘子都变腐烂的最少分钟数**；若初始就没有新鲜橘子，输出 `0`；若存在永远不会被感染的新鲜橘子，输出 `-1`。',
      input: '第一行两个整数 `R C`。\n\n接下来 `R` 行，每行 `C` 个整数（`0`、`1` 或 `2`），用空格隔开。',
      output: '输出一个整数，表示全部腐烂所需的最少分钟数；无法全部腐烂则输出 `-1`。',
      range: '`1 ≤ R, C ≤ 50`。',
      sampleNotes: [
        '左上角腐烂橘子逐层扩散，第 4 分钟到达右下角新鲜橘子。',
        '左下角新鲜橘子被空地隔开，无法被感染，输出 -1。',
        '网格中没有新鲜橘子，直接输出 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int R, C;
    if (!(cin >> R >> C)) return 0;
    vector<vector<int>> a(R, vector<int>(C));
    vector<vector<int>> dist(R, vector<int>(C, -1));
    queue<pair<int, int>> q;
    int fresh = 0;
    for (int i = 0; i < R; ++i) {
        for (int j = 0; j < C; ++j) {
            cin >> a[i][j];
            if (a[i][j] == 2) {
                dist[i][j] = 0;
                q.push(make_pair(i, j));
            } else if (a[i][j] == 1) {
                ++fresh;
            }
        }
    }
    if (fresh == 0) {
        cout << 0 << "\\n";
        return 0;
    }
    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    int ans = 0;
    while (!q.empty()) {
        pair<int, int> cur = q.front();
        q.pop();
        int r = cur.first, c = cur.second;
        for (int k = 0; k < 4; ++k) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
            if (a[nr][nc] != 1 || dist[nr][nc] != -1) continue;
            dist[nr][nc] = dist[r][c] + 1;
            ans = max(ans, dist[nr][nc]);
            --fresh;
            q.push(make_pair(nr, nc));
        }
    }
    cout << (fresh == 0 ? ans : -1) << "\\n";
    return 0;
}`,
      hints: [
        '初始化时把所有值为 `2` 的腐烂橘子同时入队，距离设为 `0`，形成多源 BFS。',
        '同时统计新鲜橘子总数 `fresh`，每感染一个新鲜橘子就将 `fresh` 减 1 并更新答案最大值。',
        '队列为空后检查 `fresh == 0`，若仍有剩余则返回 `-1`。',
      ],
      cases: [
        ['样例 1：3x3 逐步感染', '3 3\n2 1 1\n1 1 0\n0 1 1'],
        ['样例 2：孤立新鲜橘子', '3 3\n2 1 1\n0 1 1\n1 0 1'],
        ['样例 3：没有新鲜橘子', '1 2\n0 2'],
        ['测试点 4：只有新鲜无腐烂', '2 2\n1 1\n1 1'],
        ['测试点 5：全空地网格', '3 3\n0 0 0\n0 0 0\n0 0 0'],
        ['测试点 6：双源对称扩散', '1 7\n2 1 1 1 1 1 2'],
        ['测试点 7：单行单向传播', '1 8\n2 1 1 1 1 1 1 1'],
        ['测试点 8：4x5 多源随机', makeOrangeCase(4, 5, 0.25, 0.1)],
        ['测试点 9：6x6 稀疏腐烂源', makeOrangeCase(6, 6, 0.1, 0.05)],
        ['测试点 10：8x8 隔断地形', makeOrangeCase(8, 8, 0.45, 0.08)],
        ['测试点 11：12x12 满果园单源', (() => {
          const rows = ['12 12'];
          for (let i = 0; i < 12; i++) {
            const r = [];
            for (let j = 0; j < 12; j++) r.push((i === 5 && j === 5) ? '2' : '1');
            rows.push(r.join(' '));
          }
          return rows.join('\n');
        })()],
        ['测试点 12：15x15 随机感染', makeOrangeCase(15, 15, 0.15, 0.06)],
        ['测试点 13：25x25 多源大网格', makeOrangeCase(25, 25, 0.18, 0.02)],
        ['测试点 14：40x40 全新鲜角源', (() => {
          const rows = ['40 40'];
          for (let i = 0; i < 40; i++) {
            const r = [];
            for (let j = 0; j < 40; j++) r.push((i === 0 && j === 0) ? '2' : '1');
            rows.push(r.join(' '));
          }
          return rows.join('\n');
        })()],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-1-p3');
    const makeTurnGrid = (r, c, wallProb) => {
      const g = makeCharGrid(rng, r, c, wallProb, '#', '.');
      g[0][0] = '.';
      g[r - 1][c - 1] = '.';
      return `${r} ${c}\n${g.map((row) => row.join('')).join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-1', partNo: 3, grade: 6,
      title: 'BFS 网格搜索拓展：零一转向最短路',
      desc: '给定一个 `R × C` 的迷宫网格，`.` 表示通路，`#` 表示墙壁。机器人从起点 `(1, 1)` 出发前往终点 `(R, C)`，每次可向上下左右相邻通路移动一格。\n\n机器人的能耗只计算**转向次数**：\n- 起步第一步可以选择任意方向，代价为 `0`；\n- 后续每一步若与上一步方向**相同**，代价为 `0`；\n- 若与上一步方向**不同**（包括左转、右转或掉头），代价为 `1`。\n\n请使用 **0-1 BFS（双端队列）**求出到达终点的最少转向次数；若终点即起点输出 `0`，若无法到达输出 `-1`。',
      input: '第一行两个整数 `R C`。\n\n接下来 `R` 行，每行一个长度为 `C` 的字符串（仅含 `.` 和 `#`）。',
      output: '输出一个整数，表示最少转向次数；不可达输出 `-1`。',
      range: '`1 ≤ R, C ≤ 60`，保证起点 `(1, 1)` 和终点 `(R, C)` 为 `.`。',
      sampleNotes: [
        '沿第一行向右走到尽头再向下直行，仅转向 1 次。',
        '起终点重合，无需转向，输出 0。',
        '起终点被墙壁完全隔离，输出 -1。',
        '从 `(1,1)` 经第一行向右、再向下、最后向右抵达 `(4,4)`，最少转向 2 次。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

struct State {
    int r, c, d;
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int R, C;
    if (!(cin >> R >> C)) return 0;
    vector<string> g(R);
    for (int i = 0; i < R; ++i) cin >> g[i];
    if (R == 1 && C == 1) {
        cout << 0 << "\\n";
        return 0;
    }
    const int INF = 1e9;
    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    vector<int> dist(R * C * 4, INF);
    auto idx = [&](int r, int c, int d) { return (r * C + c) * 4 + d; };
    deque<State> dq;
    for (int d = 0; d < 4; ++d) {
        dist[idx(0, 0, d)] = 0;
        dq.push_back(State{0, 0, d});
    }
    while (!dq.empty()) {
        State cur = dq.front();
        dq.pop_front();
        int cd = dist[idx(cur.r, cur.c, cur.d)];
        for (int nd = 0; nd < 4; ++nd) {
            int nr = cur.r + dr[nd], nc = cur.c + dc[nd];
            if (nr < 0 || nr >= R || nc < 0 || nc >= C || g[nr][nc] == '#') continue;
            int w = (nd == cur.d) ? 0 : 1;
            int nid = idx(nr, nc, nd);
            if (cd + w < dist[nid]) {
                dist[nid] = cd + w;
                if (w == 0) dq.push_front(State{nr, nc, nd});
                else dq.push_back(State{nr, nc, nd});
            }
        }
    }
    int ans = INF;
    for (int d = 0; d < 4; ++d) ans = min(ans, dist[idx(R - 1, C - 1, d)]);
    cout << (ans == INF ? -1 : ans) << "\\n";
    return 0;
}`,
      hints: [
        '将状态拆分为三元组 `(r, c, dir)`，记录到达 `(r, c)` 且朝向为 `dir` 的最少转向次数。',
        '用 `deque` 实现 0-1 BFS：同方向移动边权为 `0`，松弛后 `push_front`；转向边权为 `1`，松弛后 `push_back`。',
        '初始时将起点 `(0, 0)` 的四个朝向全部设为代价 `0` 并入队，最后取终点四个朝向的最小值。',
      ],
      cases: [
        ['样例 1：L 形直行一次转向', '3 3\n...\n..#\n...'],
        ['样例 2：单格无需转向', '1 1\n.'],
        ['样例 3：墙体阻断不可达', '2 2\n.#\n#.'],
        ['样例 4：S 型通道多次转向', '4 4\n..#.\n#.#.\n#...\n#...'],
        ['测试点 5：直线单行零转向', '1 10\n..........'],
        ['测试点 6：直线单列零转向', '8 1\n.\n.\n.\n.\n.\n.\n.\n.'],
        ['测试点 7：空矩阵只需转一次', '5 7\n' + Array(5).fill('.'.repeat(7)).join('\n')],
        ['测试点 8：蜿蜒蛇形迷宫', '5 5\n.#...\n.#.#.\n.#.#.\n.#.#.\n...#.'],
        ['测试点 9：6x8 随机迷宫', makeTurnGrid(6, 8, 0.25)],
        ['测试点 10：10x10 障碍迷宫', makeTurnGrid(10, 10, 0.28)],
        ['测试点 11：12x12 高密障碍', makeTurnGrid(12, 12, 0.42)],
        ['测试点 12：15x15 中等网格', makeTurnGrid(15, 15, 0.25)],
        ['测试点 13：20x20 稀疏墙', makeTurnGrid(20, 20, 0.15)],
        ['测试点 14：30x30 迷宫', makeTurnGrid(30, 30, 0.25)],
        ['测试点 15：45x45 大网格', makeTurnGrid(45, 45, 0.22)],
        ['测试点 16：60x60 极限压测', makeTurnGrid(60, 60, 0.22)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-1-p4');
    const makeFloodCase = (r, c, wallProb, floods, sr, sc, er, ec) => {
      const g = makeCharGrid(rng, r, c, wallProb, '#', '.');
      for (let i = 0; i < floods; i++) {
        g[rng.int(0, r - 1)][rng.int(0, c - 1)] = 'W';
      }
      g[sr - 1][sc - 1] = 'S';
      g[er - 1][ec - 1] = 'E';
      return `${r} ${c}\n${g.map((row) => row.join('')).join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-1', partNo: 4, grade: 6,
      title: 'BFS 网格搜索拓展：洪涝逃离最迟出发',
      desc: '在一个 `R × C` 的地图中：\n- `.`：普通空地；\n- `#`：高墙，人与洪水都无法进入；\n- `W`：初始洪水源（第 0 分钟即被淹没）；\n- `S`：人员起点（保证唯一）；\n- `E`：安全出口（保证唯一）。\n\n从第 0 分钟起，洪水每分钟向四连通相邻的非 `#` 格扩散。你可以选择在某个非负整数时刻 `t` 从 `S` 出发，之后每分钟向四连通相邻的非 `#` 格移动一格（也可原地停留）。\n\n只要你在**任意时刻到达任意格子（包括 `t` 时刻身处起点 `S` 以及最终到达出口 `E`）**时，你的到达时间**严格小于**洪水到达该格的时间，你就是安全的。\n\n请计算你**最迟**可以在哪个整数时刻 `t ≥ 0` 出发仍能安全抵达 `E`：\n- 如果即使 `t = 0` 也无法安全抵达，输出 `-1`；\n- 如果无论等待多久都能安全抵达（即存在一条永远不会被洪水淹没的路径），输出 `INF`。',
      input: '第一行两个整数 `R C`。\n\n接下来 `R` 行，每行一个长度为 `C` 的字符串（含 `.`、`#`、`W`、`S`、`E`）。',
      output: '输出一个整数 `t`，或 `-1`，或 `INF`。',
      range: '`1 ≤ R, C ≤ 40`，`S` 与 `E` 均唯一且不重合。',
      sampleNotes: [
        '洪水在第 2 分钟淹到起点 S、第 3 分钟淹到终点 E，最迟可在 t=1 出发，于 t=2 到达终点。',
        '高墙把洪水和逃生路径彻底隔开，无论多晚出发都安全，输出 INF。',
        '洪水第 1 分钟就封死唯一通道，即使 t=0 出发也无法逃脱，输出 -1。',
        '没有洪水源时永远安全，输出 INF。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int R, C;
    if (!(cin >> R >> C)) return 0;
    vector<string> g(R);
    const int INF = 1e9;
    vector<vector<int>> ft(R, vector<int>(C, INF));
    queue<pair<int, int>> q;
    int sr = 0, sc = 0, er = 0, ec = 0;
    for (int i = 0; i < R; ++i) {
        cin >> g[i];
        for (int j = 0; j < C; ++j) {
            if (g[i][j] == 'W') {
                ft[i][j] = 0;
                q.push(make_pair(i, j));
            } else if (g[i][j] == 'S') {
                sr = i; sc = j;
            } else if (g[i][j] == 'E') {
                er = i; ec = j;
            }
        }
    }
    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    while (!q.empty()) {
        pair<int, int> cur = q.front();
        q.pop();
        int r = cur.first, c = cur.second;
        for (int k = 0; k < 4; ++k) {
            int nr = r + dr[k], nc = c + dc[k];
            if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
            if (g[nr][nc] == '#' || ft[nr][nc] != INF) continue;
            ft[nr][nc] = ft[r][c] + 1;
            q.push(make_pair(nr, nc));
        }
    }
    auto can = [&](int startT) -> bool {
        if (startT >= ft[sr][sc]) return false;
        vector<vector<int>> pt(R, vector<int>(C, INF));
        queue<pair<int, int>> pq;
        pt[sr][sc] = startT;
        pq.push(make_pair(sr, sc));
        while (!pq.empty()) {
            pair<int, int> cur = pq.front();
            pq.pop();
            int r = cur.first, c = cur.second;
            if (r == er && c == ec) return true;
            for (int k = 0; k < 4; ++k) {
                int nr = r + dr[k], nc = c + dc[k];
                if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
                if (g[nr][nc] == '#' || pt[nr][nc] != INF) continue;
                int nt = pt[r][c] + 1;
                if (nt >= ft[nr][nc]) continue;
                pt[nr][nc] = nt;
                pq.push(make_pair(nr, nc));
            }
        }
        return false;
    };
    if (!can(0)) {
        cout << -1 << "\\n";
        return 0;
    }
    if (can(R * C + 5)) {
        cout << "INF\\n";
        return 0;
    }
    int lo = 0, hi = R * C + 4, ans = 0;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (can(mid)) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
      hints: [
        '先用多源 BFS 从所有 `W` 出发预处理每个格子被洪水淹没的最早时间 `ft[r][c]`（未淹没为 `INF`）。',
        '写判定函数 `can(t)`：从 `S` 以时刻 `t` 出发做 BFS，仅允许进入 `pt + 1 < ft[nr][nc]` 的格子，检查能否到 `E`。',
        '若 `can(0)` 为假输出 `-1`；若 `can(R*C + 5)` 为真说明存在永不被淹的路径，输出 `INF`；否则对 `t` 二分答案。',
      ],
      cases: [
        ['样例 1：有限等待后逃生', '3 3\nW..\n#S.\n#E.'],
        ['样例 2：高墙隔绝永久安全', '3 3\nW#S\n.#.\n.#E'],
        ['样例 3：洪水瞬间封死通道', '2 3\nSW.\n..E'],
        ['样例 4：无洪水源永久安全', '2 2\nS.\n.E'],
        ['测试点 5：必须 t=0 立刻出发', '1 5\nW.S.E'],
        ['测试点 6：双侧夹击仅有一刻窗口', '3 5\nW...W\n..S..\n..E..'],
        ['测试点 7：出口被墙包围不可达', '3 3\nS#E\n.##\nW..'],
        ['测试点 8：刚好同时到达判定失败', '1 4\nWS.E'],
        ['测试点 9：5x5 有限最迟时间', '5 5\nW...#\n..#..\n.S..#\n.##..\n....E'],
        ['测试点 10：6x6 多源洪水', makeFloodCase(6, 6, 0.2, 2, 1, 1, 6, 6)],
        ['测试点 11：8x8 迷宫逃生', makeFloodCase(8, 8, 0.25, 2, 2, 2, 7, 7)],
        ['测试点 12：10x10 墙多有安全区', makeFloodCase(10, 10, 0.35, 1, 1, 1, 10, 10)],
        ['测试点 13：12x12 随机洪涝', makeFloodCase(12, 12, 0.2, 2, 3, 2, 10, 11)],
        ['测试点 14：15x15 单源远距', makeFloodCase(15, 15, 0.15, 1, 1, 15, 15, 1)],
        ['测试点 15：20x20 密集洪水源', makeFloodCase(20, 20, 0.22, 4, 10, 10, 1, 1)],
        ['测试点 16：25x25 走廊地形', makeFloodCase(25, 25, 0.28, 2, 2, 2, 24, 24)],
        ['测试点 17：32x32 大网格', makeFloodCase(32, 32, 0.2, 2, 5, 5, 28, 28)],
        ['测试点 18：40x40 极限压测', makeFloodCase(40, 40, 0.18, 2, 1, 40, 40, 1)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-1-p5');
    const makeSokoban = (r, c, wallProb) => {
      const g = makeCharGrid(rng, r, c, wallProb, '#', '.');
      const coords = [];
      while (coords.length < 3) {
        const x = rng.int(1, r - 2);
        const y = rng.int(1, c - 2);
        if (coords.some((p) => p[0] === x && p[1] === y)) continue;
        coords.push([x, y]);
      }
      g[coords[0][0]][coords[0][1]] = 'S';
      g[coords[1][0]][coords[1][1]] = 'B';
      g[coords[2][0]][coords[2][1]] = 'T';
      return `${r} ${c}\n${g.map((row) => row.join('')).join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-1', partNo: 5, grade: 6,
      title: 'BFS 网格搜索拓展：仓库推箱子最少推次',
      desc: '在一个 `R × C` 的仓库网格中：\n- `#`：墙壁；\n- `.`：空地；\n- `S`：工人起点；\n- `B`：箱子起点；\n- `T`：目标位置。\n\n工人每步可向上下左右移动一格（不能撞墙）。若工人移动的目标格恰好是箱子所在格，则工人可以顺着移动方向将箱子推进一步（前提是箱子前方一格在网格内且不是墙）。\n\n请你使用**四维状态 `(工人行, 工人列, 箱子行, 箱子列)` 的 0-1 BFS**，求出将箱子推到目标格 `T` 所需的**最少推动次数**（工人不推箱子空走的代价为 `0`，推动箱子的代价为 `1`）。如果无法完成，输出 `-1`。',
      input: '第一行两个整数 `R C`。\n\n接下来 `R` 行，每行一个长度为 `C` 的字符串（含 `#`、`.`、`S`、`B`、`T`）。',
      output: '输出一个整数，表示最少推动箱子次数；无法完成输出 `-1`。',
      range: '`1 ≤ R, C ≤ 12`，`S`、`B`、`T` 均唯一且互不重合。',
      sampleNotes: [
        '工人向右推 2 次即可将箱子推到目标格。',
        '箱子位于角落旁且无法被绕到背面，无法推至目标，输出 -1。',
        '工人需要绕行到箱子上方，再向下推动 1 次进目标格。',
        '空旷地图先绕到右侧再向左推 2 次、向上推 1 次，共 3 次。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int R, C;
    if (!(cin >> R >> C)) return 0;
    vector<string> g(R);
    int sr = 0, sc = 0, br = 0, bc = 0, tr = 0, tc = 0;
    for (int i = 0; i < R; ++i) {
        cin >> g[i];
        for (int j = 0; j < C; ++j) {
            if (g[i][j] == 'S') { sr = i; sc = j; }
            else if (g[i][j] == 'B') { br = i; bc = j; }
            else if (g[i][j] == 'T') { tr = i; tc = j; }
        }
    }
    int N = R * C;
    const int INF = 1e9;
    vector<int> dist(N * N, INF);
    auto encode = [&](int p, int b) { return p * N + b; };
    int sp = sr * C + sc, sb = br * C + bc, tb = tr * C + tc;
    dist[encode(sp, sb)] = 0;
    deque<int> dq;
    dq.push_back(encode(sp, sb));
    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    int ans = INF;
    while (!dq.empty()) {
        int st = dq.front();
        dq.pop_front();
        int cd = dist[st];
        if (cd >= ans) continue;
        int p = st / N, b = st % N;
        if (b == tb) {
            ans = cd;
            continue;
        }
        int pr = p / C, pc = p % C;
        int curbr = b / C, curbc = b % C;
        for (int k = 0; k < 4; ++k) {
            int npr = pr + dr[k], npc = pc + dc[k];
            if (npr < 0 || npr >= R || npc < 0 || npc >= C || g[npr][npc] == '#') continue;
            if (npr == curbr && npc == curbc) {
                int nbr = curbr + dr[k], nbc = curbc + dc[k];
                if (nbr < 0 || nbr >= R || nbc < 0 || nbc >= C || g[nbr][nbc] == '#') continue;
                int nst = encode(npr * C + npc, nbr * C + nbc);
                if (cd + 1 < dist[nst]) {
                    dist[nst] = cd + 1;
                    dq.push_back(nst);
                }
            } else {
                int nst = encode(npr * C + npc, b);
                if (cd < dist[nst]) {
                    dist[nst] = cd;
                    dq.push_front(nst);
                }
            }
        }
    }
    cout << (ans == INF ? -1 : ans) << "\\n";
    return 0;
}`,
      hints: [
        '将 `(pr, pc)` 和 `(br, bc)` 分别压成 `0..R*C-1` 的一维编号，状态总数为 `(R*C)^2`。',
        '用双端队列做 0-1 BFS：空走（不碰箱子）边权为 `0`，松弛后 `push_front`；推箱子边权为 `1`，松弛后 `push_back`。',
        '推箱子时需同时判断箱子前方一格不越界且非 `#`，并且若当前距离已达到 `ans` 可直接剪枝。',
      ],
      cases: [
        ['样例 1：直线推两次进目标', '3 5\n#####\n#SB.T\n#####'],
        ['样例 2：贴墙死角无法推动', '3 3\n#S#\n.B.\n#.T'],
        ['样例 3：绕行到上方再推', '4 4\n....\n.SB.\n.#T.\n....'],
        ['样例 4：空地转向推箱', '4 4\nT...\n....\n.B..\n.S..'],
        ['测试点 5：箱子已紧贴目标', '1 3\nSBT'],
        ['测试点 6：必须大圈绕行背面', '5 5\n.....\n.###.\n.#SB.\n.#.T.\n.....'],
        ['测试点 7：经典小仓库关卡', '6 6\n######\n#T...#\n#.##.#\n#..B.#\n#..S.#\n######'],
        ['测试点 8：窄道不可掉头死局', '4 5\n#####\n#T#S#\n#.B.#\n#####'],
        ['测试点 9：单行隔箱反方向无解', '1 5\nT.B.S'],
        ['测试点 10：双格错位推动', '5 5\n#...#\n#.#.#\n#SBT#\n#.#.#\n#...#'],
        ['测试点 11：6x7 绕墙推箱', '6 7\n#######\n#S...T#\n#..#..#\n#.B...#\n#.....#\n#######'],
        ['测试点 12：7x7 空旷仓库', '7 7\n#.....#\n#.S...#\n#..B..#\n#...#.#\n#....T#\n#.....#\n#######'],
        ['测试点 13：7x7 随机障碍 A', makeSokoban(7, 7, 0.2)],
        ['测试点 14：8x8 随机障碍 B', makeSokoban(8, 8, 0.15)],
        ['测试点 15：8x8 经典拐角', '8 8\n########\n#S.....#\n#.#.##.#\n#.#.B..#\n#...#..#\n#.#.#T.#\n#......#\n########'],
        ['测试点 16：9x9 稀疏障碍', makeSokoban(9, 9, 0.12)],
        ['测试点 17：10x10 仓库绕行', '10 10\n##########\n#T.......#\n#.######.#\n#.#....#.#\n#.#.##.#.#\n#...B..#.#\n#.####.#.#\n#....S...#\n#........#\n##########'],
        ['测试点 18：10x10 随机仓库', makeSokoban(10, 10, 0.12)],
        ['测试点 19：11x11 较大空间', '11 11\n###########\n#S........#\n#.###.###.#\n#...#...#.#\n#.#.B.#.#.#\n#.#...#...#\n#.###.###.#\n#.......T.#\n#.........#\n#.........#\n###########'],
        ['测试点 20：12x12 极限空仓', '12 12\n############\n#S.........#\n#..#....#..#\n#..#.B..#..#\n#..#....#..#\n#..........#\n#...####...#\n#..........#\n#..#....#..#\n#..#...T#..#\n#..........#\n############'],
      ],
    }));
  }

  // =========================================================================
  // 2. g6-bfs-grid-2 (DFS 与记忆化拓展)
  // =========================================================================
  {
    const rng = makeRng('g6-bfs-grid-2-p1');
    const makeCellGrid = (r, c, p) => `${r} ${c}\n${makeCharGrid(rng, r, c, p, '*', '.').map((row) => row.join('')).join('\n')}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-2', partNo: 1, grade: 6,
      title: 'DFS 与记忆化拓展：八连通细胞群统计',
      desc: '显微镜视野是一个 `R × C` 的网格，`.` 表示空白，`*` 表示细胞。如果两个细胞在**八个方向**（上下左右以及四个对角线方向）上相邻，它们就属于同一个细胞群。\n\n请统计并输出三个整数：\n1. 细胞群总个数；\n2. 最大细胞群包含的细胞数；\n3. 最小细胞群包含的细胞数。\n\n如果网格中没有任何细胞，输出 `0 0 0`。',
      input: '第一行两个整数 `R C`。\n\n接下来 `R` 行，每行一个长度为 `C` 的字符串（仅含 `.` 和 `*`）。',
      output: '一行三个整数，分别为细胞群总数、最大面积、最小面积。',
      range: '`1 ≤ R, C ≤ 50`。',
      sampleNotes: [
        '左上斜向相连的 3 个 `*` 算作 1 个群，右下角单独 1 个 `*` 为另 1 个群，共 2 群，最大 3 最小 1。',
        '全为空白格，输出 `0 0 0`。',
        '斜对角两个 `*` 按八连通算作同一个群，共 1 群面积 2。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int R, C;
    if (!(cin >> R >> C)) return 0;
    vector<string> g(R);
    for (int i = 0; i < R; ++i) cin >> g[i];
    vector<vector<char>> vis(R, vector<char>(C, 0));
    const int dr[8] = {-1, -1, -1, 0, 0, 1, 1, 1};
    const int dc[8] = {-1, 0, 1, -1, 1, -1, 0, 1};
    int cnt = 0, mx = 0, mn = 1e9;
    for (int i = 0; i < R; ++i) {
        for (int j = 0; j < C; ++j) {
            if (g[i][j] != '*' || vis[i][j]) continue;
            int area = 0;
            vector<pair<int, int>> st;
            st.push_back(make_pair(i, j));
            vis[i][j] = 1;
            while (!st.empty()) {
                pair<int, int> cur = st.back();
                st.pop_back();
                ++area;
                int r = cur.first, c = cur.second;
                for (int k = 0; k < 8; ++k) {
                    int nr = r + dr[k], nc = c + dc[k];
                    if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
                    if (g[nr][nc] != '*' || vis[nr][nc]) continue;
                    vis[nr][nc] = 1;
                    st.push_back(make_pair(nr, nc));
                }
            }
            ++cnt;
            mx = max(mx, area);
            mn = min(mn, area);
        }
    }
    if (cnt == 0) cout << "0 0 0\\n";
    else cout << cnt << " " << mx << " " << mn << "\\n";
    return 0;
}`,
      hints: [
        '使用 8 个方向的偏移数组 `dr[8]`、`dc[8]` 遍历相邻格。',
        '每遇到一个未访问的 `*`，用 DFS（推荐显式栈避免极端爆栈）统计整个连通块面积。',
        '特判 `cnt == 0` 时输出 `0 0 0`，避免最小面积停留在初始极大值。',
      ],
      cases: [
        ['样例 1：斜向连通与孤立细胞', '4 4\n*...\n.*..\n..*.\n*...'],
        ['样例 2：全空白无细胞', '2 3\n...\n...'],
        ['样例 3：对角相连同属一群', '2 2\n*.\n.*'],
        ['测试点 4：全细胞单一群', '3 4\n****\n****\n****'],
        ['测试点 5：棋盘格全连成一片', '4 4\n*.*.\n.*.*\n*.*.\n.*.*'],
        ['测试点 6：三个分离孤岛', '5 5\n*...*\n.....\n..*..\n.....\n*...*'],
        ['测试点 7：1x10 交替细胞', '1 10\n*.*.*..**.'],
        ['测试点 8：6x6 随机 30%', makeCellGrid(6, 6, 0.3)],
        ['测试点 9：10x10 稀疏群落', makeCellGrid(10, 10, 0.2)],
        ['测试点 10：15x15 密集细胞', makeCellGrid(15, 15, 0.55)],
        ['测试点 11：30x30 随机视野', makeCellGrid(30, 30, 0.35)],
        ['测试点 12：50x50 大视野压测', makeCellGrid(50, 50, 0.3)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-2-p2');
    const makeWordCase = (len, count, stepsBack) => {
      const alpha = 'abcdef';
      const begin = rng.str(len, alpha);
      const dict = new Set([begin]);
      let cur = begin;
      for (let i = 0; i < stepsBack; i++) {
        const pos = rng.int(0, len - 1);
        const ch = alpha[rng.int(0, alpha.length - 1)];
        cur = cur.slice(0, pos) + ch + cur.slice(pos + 1);
        dict.add(cur);
      }
      const end = cur;
      while (dict.size < count) {
        dict.add(rng.str(len, alpha));
      }
      dict.delete(begin);
      const arr = rng.shuffle(Array.from(dict));
      return `${begin} ${end} ${arr.length}\n${arr.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-2', partNo: 2, grade: 6,
      title: 'DFS 与记忆化拓展：单词接龙最少变换',
      desc: '给定起始单词 `beginWord`、目标单词 `endWord` 和一个包含 `m` 个等长小写字母单词的词典。\n\n每一步操作，你可以改变当前单词中的**恰好一个字母**，但变换后的新单词必须出现在词典中。请计算从 `beginWord` 变换到 `endWord` 所需的**最少变换次数**。如果 `beginWord == endWord` 输出 `0`；如果无法到达，输出 `-1`。',
      input: '第一行包含两个字符串 `beginWord endWord` 和一个整数 `m`。\n\n接下来 `m` 行，每行一个长度与 `beginWord` 相同的单词（可能包含 `endWord`）。',
      output: '输出一个整数，表示最少变换次数；无法变换到 `endWord` 输出 `-1`。',
      range: '`1 ≤ |beginWord| ≤ 8`，`1 ≤ m ≤ 300`。',
      sampleNotes: [
        '`hit -> hot -> dot -> dog -> cog`，共需要 4 次单字母变换。',
        '`cog` 不在词典中，无法到达，输出 -1。',
        '起始词与目标词相同，无需变换，输出 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string bg, ed;
    int m;
    if (!(cin >> bg >> ed >> m)) return 0;
    vector<string> words(m);
    int edIdx = -1;
    for (int i = 0; i < m; ++i) {
        cin >> words[i];
        if (words[i] == ed) edIdx = i;
    }
    if (bg == ed) {
        cout << 0 << "\\n";
        return 0;
    }
    if (edIdx == -1) {
        cout << -1 << "\\n";
        return 0;
    }
    auto diff1 = [](const string& a, const string& b) {
        int d = 0;
        for (size_t i = 0; i < a.size(); ++i) {
            if (a[i] != b[i] && ++d > 1) return false;
        }
        return d == 1;
    };
    vector<int> dist(m, -1);
    queue<int> q;
    for (int i = 0; i < m; ++i) {
        if (diff1(bg, words[i])) {
            dist[i] = 1;
            if (i == edIdx) {
                cout << 1 << "\\n";
                return 0;
            }
            q.push(i);
        }
    }
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        for (int v = 0; v < m; ++v) {
            if (dist[v] != -1) continue;
            if (diff1(words[u], words[v])) {
                dist[v] = dist[u] + 1;
                if (v == edIdx) {
                    cout << dist[v] << "\\n";
                    return 0;
                }
                q.push(v);
            }
        }
    }
    cout << -1 << "\\n";
    return 0;
}`,
      hints: [
        '先特判 `beginWord == endWord` 返回 `0`，以及 `endWord` 不在词典中返回 `-1`。',
        '写辅助函数 `diff1(a, b)` 判断两个等长单词是否恰好只有一个字符不同。',
        '以所有与 `beginWord` 相差 1 个字符的词典单词作为起点（步数 1）进行 BFS，首次访问到 `endWord` 即是最少次数。',
      ],
      cases: [
        ['样例 1：经典五词接龙', 'hit cog 6\nhot\ndot\ndog\nlot\nlog\ncog'],
        ['样例 2：目标词不在词典', 'hit cog 5\nhot\ndot\ndog\nlot\nlog'],
        ['样例 3：起止单词相同', 'abc abc 2\nabd\nabe'],
        ['测试点 4：一步直达目标', 'cat bat 3\nhat\nbat\ncar'],
        ['测试点 5：词典存在断层', 'aaa zzz 4\naab\naac\nzzx\nzzz'],
        ['测试点 6：双路径取最短', 'aaaa bbbb 6\nbaaa\nbbaa\nbbba\naaba\nabba\nbbbb'],
        ['测试点 7：词典含重复单词', 'aa bb 4\nab\nab\nba\nbb'],
        ['测试点 8：长度 3 随机图 A', makeWordCase(3, 25, 5)],
        ['测试点 9：长度 4 随机图 B', makeWordCase(4, 40, 8)],
        ['测试点 10：长度 4 无解构造', 'aaaa ffff 20\n' + Array.from({ length: 19 }, () => rng.str(4, 'abcd')).concat(['ffff']).join('\n')],
        ['测试点 11：长度 5 随机图 C', makeWordCase(5, 80, 10)],
        ['测试点 12：长度 3 稠密词典', makeWordCase(3, 120, 15)],
        ['测试点 13：长度 6 链式转换', makeWordCase(6, 150, 12)],
        ['测试点 14：长度 4 大词典压测', makeWordCase(4, 250, 20)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-2-p3');
    const makeQueenBoard = (n, obsCount) => {
      const g = Array.from({ length: n }, () => Array(n).fill('.'));
      let placed = 0;
      while (placed < obsCount) {
        const r = rng.int(0, n - 1), c = rng.int(0, n - 1);
        if (g[r][c] === '#') continue;
        g[r][c] = '#';
        placed++;
      }
      return `${n}\n${g.map((row) => row.join('')).join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-2', partNo: 3, grade: 6,
      title: 'DFS 与记忆化拓展：带障碍格的 N 皇后',
      desc: '给定一个 `N × N` 的棋盘，`.` 表示可以放置皇后的空地，`#` 表示不能放置皇后的障碍格。障碍格**不会**阻挡皇后的攻击视线。\n\n请用回溯搜索（DFS）求出在棋盘上放置 `N` 个互不攻击的皇后的合法方案总数（任意两个皇后不能位于同一行、同一列或同一条对角线上）。',
      input: '第一行一个整数 `N`。\n\n接下来 `N` 行，每行一个长度为 `N` 的字符串（仅含 `.` 和 `#`）。',
      output: '输出一个整数，表示合法放置方案总数。',
      range: '`1 ≤ N ≤ 12`。',
      sampleNotes: [
        '经典 4×4 空棋盘有 2 种放置方案。',
        '1×1 空棋盘只有 1 种方案。',
        '第 2 行全被封锁，无法放满 3 个皇后，方案数为 0。',
        '4×4 棋盘 `(1,2)` 有障碍，排除了其中一种经典解，仅剩 1 种。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int N;
int bad[16];
int ans = 0;

void dfs(int r, int col, int d1, int d2) {
    if (r == N) {
        ++ans;
        return;
    }
    int avail = ((1 << N) - 1) & ~(col | d1 | d2 | bad[r]);
    while (avail) {
        int bit = avail & -avail;
        avail -= bit;
        dfs(r + 1, col | bit, (d1 | bit) << 1, (d2 | bit) >> 1);
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    if (!(cin >> N)) return 0;
    for (int i = 0; i < N; ++i) {
        string s;
        cin >> s;
        bad[i] = 0;
        for (int j = 0; j < N; ++j) {
            if (s[j] == '#') bad[i] |= (1 << j);
        }
    }
    dfs(0, 0, 0, 0);
    cout << ans << "\\n";
    return 0;
}`,
      hints: [
        '按行递归放置皇后，每行恰好放 1 个，用位掩码 `col`、`d1`、`d2` 分别记录列、左斜线、右斜线占用情况。',
        '预处理每行障碍掩码 `bad[r]`，该行合法候选位为 `((1<<N)-1) & ~(col | d1 | d2 | bad[r])`。',
        '每次用 `bit = avail & -avail` 取出最低位合法位置进行递归，无需循环枚举整行。',
      ],
      cases: [
        ['样例 1：4x4 经典无障碍', '4\n....\n....\n....\n....'],
        ['样例 2：1x1 单格可放', '1\n.'],
        ['样例 3：某行全障碍无解', '3\n...\n###\n...'],
        ['样例 4：4x4 禁掉一解', '4\n.#..\n....\n....\n....'],
        ['测试点 5：1x1 单格障碍', '1\n#'],
        ['测试点 6：5x5 空棋盘', makeQueenBoard(5, 0)],
        ['测试点 7：6x6 少量障碍', makeQueenBoard(6, 3)],
        ['测试点 8：6x6 空棋盘', makeQueenBoard(6, 0)],
        ['测试点 9：7x7 障碍分布', makeQueenBoard(7, 5)],
        ['测试点 10：8x8 经典无障碍', makeQueenBoard(8, 0)],
        ['测试点 11：8x8 棋盘带障', makeQueenBoard(8, 8)],
        ['测试点 12：9x9 带障棋盘', makeQueenBoard(9, 10)],
        ['测试点 13：10x10 无障碍', makeQueenBoard(10, 0)],
        ['测试点 14：10x10 障碍较密', makeQueenBoard(10, 18)],
        ['测试点 15：11x11 带障棋盘', makeQueenBoard(11, 14)],
        ['测试点 16：12x12 大棋盘压测', makeQueenBoard(12, 16)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-2-p4');
    const makeDagCase = (n, m, vLo, vHi, wLo, wHi) => {
      const vals = rng.arr(n, vLo, vHi);
      const edges = rng.dag(n, m, wLo, wHi);
      return `${n} ${edges.length}\n${vals.join(' ')}${edges.length ? '\n' + edgesStr(edges) : ''}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-2', partNo: 4, grade: 6,
      title: 'DFS 与记忆化拓展：DAG 最长加权链',
      desc: '给定一个有 `n` 个节点、`m` 条有向边的**有向无环图（DAG）**。每个节点 `u` 有权值 `val[u]`，每条有向边 `u → v` 有权值 `w`（点权与边权均可能为负数）。\n\n你可以选择任意节点作为起点、任意节点作为终点（允许只包含 1 个节点，不经过任何边），沿有向边走出一条简单路径。路径的得分为**经过的所有点权之和加上经过的所有边权之和**。请使用记忆化 DFS 求出所有合法路径中的最大得分。',
      input: '第一行两个整数 `n m`。\n\n第二行 `n` 个整数，表示点权 `val[1..n]`。\n\n接下来 `m` 行，每行三个整数 `u v w`，表示一条从 `u` 到 `v` 权值为 `w` 的有向边。',
      output: '输出一个整数，表示最大路径得分。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ m ≤ 2000`，`-10^6 ≤ val[i], w ≤ 10^6`。',
      sampleNotes: [
        '最优路径 `1 -> 2 -> 3`，得分为 `2 + 5 + 3 + 4 + 1 = 15`。',
        '全负权图中单独选择点权最大的节点 2，得分 `-2`。',
        '无边图直接取最大点权 10。',
        '边权为负不划算，单独选起点或终点得到更大值 `10`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
vector<pair<int, long long>> g[MAXN];
long long val[MAXN], dp[MAXN];
char vis[MAXN];

long long dfs(int u) {
    if (vis[u]) return dp[u];
    vis[u] = 1;
    long long best = val[u];
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i].first;
        long long w = g[u][i].second;
        best = max(best, val[u] + w + dfs(v));
    }
    return dp[u] = best;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i) cin >> val[i];
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        g[u].push_back(make_pair(v, w));
    }
    long long ans = -4e18;
    for (int i = 1; i <= n; ++i) {
        ans = max(ans, dfs(i));
    }
    cout << ans << "\\n";
    return 0;
}`,
      hints: [
        '定义 `dp[u]` 为从节点 `u` 出发能获得的最大路径得分，初值为只选 `u` 自身即 `val[u]`。',
        '状态转移：`dp[u] = max(dp[u], val[u] + w + dfs(v))`，枚举 `u` 的所有出边 `u -> v`。',
        '由于点权边权可能为负或恰好为 `0`，必须使用独立的 `vis[u]` 布尔数组做记忆化，答案变量用 `long long`。',
      ],
      cases: [
        ['样例 1：正权链式累加', '3 2\n2 3 1\n1 2 5\n2 3 4'],
        ['样例 2：全负权单点最优', '3 2\n-5 -2 -9\n1 2 -3\n2 3 -1'],
        ['样例 3：零边孤立图', '4 0\n-3 10 4 7'],
        ['样例 4：负边权断开更优', '2 1\n6 10\n1 2 -8'],
        ['测试点 5：单点正权', '1 0\n42'],
        ['测试点 6：双路径分叉择优', '4 4\n1 2 10 3\n1 2 1\n1 3 1\n2 4 1\n3 4 1'],
        ['测试点 7：10 点混合正负', makeDagCase(10, 18, -50, 50, -30, 60)],
        ['测试点 8：20 点纯正权', makeDagCase(20, 40, 1, 100, 1, 100)],
        ['测试点 9：30 点全负权', makeDagCase(30, 60, -100, -1, -100, -1)],
        ['测试点 10：50 点稀疏 DAG', makeDagCase(50, 80, -1000, 1000, -500, 500)],
        ['测试点 11：80 点较密图', makeDagCase(80, 220, -1000, 1000, -1000, 1000)],
        ['测试点 12：120 点大值域', makeDagCase(120, 300, 0, 1000000, 0, 1000000)],
        ['测试点 13：160 点混合权', makeDagCase(160, 400, -100000, 100000, -100000, 100000)],
        ['测试点 14：200 点链状压测', (() => {
          const n = 200;
          const vals = rng.arr(n, -1000, 5000);
          const edges = [];
          for (let i = 1; i < n; i++) edges.push([i, i + 1, rng.int(-500, 2000)]);
          return `${n} ${edges.length}\n${vals.join(' ')}\n${edgesStr(edges)}`;
        })()],
        ['测试点 15：300 点随机 DAG', makeDagCase(300, 600, -10000, 10000, -5000, 5000)],
        ['测试点 16：500 点中等规模', makeDagCase(500, 1000, -50000, 50000, -50000, 50000)],
        ['测试点 17：700 点负正交错', makeDagCase(700, 1200, -1000000, 1000000, -1000000, 1000000)],
        ['测试点 18：900 点极限规模', makeDagCase(900, 1200, 1, 100000, 1, 100000)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-2-p5');
    const makeNumTrans = (s, t, k, hi) => {
      const bans = new Set();
      while (bans.size < k) {
        const x = rng.int(0, hi);
        if (x === s || x === t) continue;
        bans.add(x);
      }
      const arr = Array.from(bans);
      return `${s} ${t} ${arr.length}${arr.length ? '\n' + arr.join(' ') : ''}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-2', partNo: 5, grade: 6,
      title: 'DFS 与记忆化拓展：最少步数数字变换',
      desc: '给定起始整数 `S`、目标整数 `T`，以及 `k` 个**禁止经过**的数字（保证不含 `S` 和 `T`）。\n\n每一步你可以对当前数字 `x` 执行以下 4 种操作之一（结果必须落在 `[0, 100000]` 范围内且不是禁数字）：\n1. `x → x + 1`；\n2. `x → x - 1`；\n3. `x → x × 2`；\n4. `x → x × 3`。\n\n请用 BFS（或带界剪枝搜索）求出从 `S` 变换到 `T` 的最少步数；若无法到达，输出 `-1`。',
      input: '第一行三个整数 `S T k`。\n\n若 `k > 0`，第二行包含 `k` 个整数，表示禁止经过的数字。',
      output: '输出一个整数，表示最少变换步数；不可达输出 `-1`。',
      range: '`0 ≤ S, T ≤ 50000`，`0 ≤ k ≤ 400`，中间数字范围 `[0, 100000]`。',
      sampleNotes: [
        '`2 -> 6 -> 12 -> 13` 只需 3 步（`×3, ×2, +1`）。',
        '`6` 被禁用，改走 `2 -> 4 -> 12 -> 13` 仍需 3 步。',
        '起终点相同，无需操作，输出 0。',
        '`0` 的所有邻接合法数字 `1` 被封死且倍增仍为 `0`，无法到达 `5`，输出 -1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int S, T, k;
    if (!(cin >> S >> T >> k)) return 0;
    const int LIM = 100000;
    vector<char> ban(LIM + 1, 0);
    for (int i = 0; i < k; ++i) {
        int x;
        cin >> x;
        if (x >= 0 && x <= LIM) ban[x] = 1;
    }
    if (S == T) {
        cout << 0 << "\\n";
        return 0;
    }
    vector<int> dist(LIM + 1, -1);
    queue<int> q;
    dist[S] = 0;
    q.push(S);
    while (!q.empty()) {
        int x = q.front();
        q.pop();
        int nd = dist[x] + 1;
        long long cands[4] = {x + 1LL, x - 1LL, x * 2LL, x * 3LL};
        for (int i = 0; i < 4; ++i) {
            long long y = cands[i];
            if (y < 0 || y > LIM || ban[y] || dist[y] != -1) continue;
            dist[y] = nd;
            if (y == T) {
                cout << nd << "\\n";
                return 0;
            }
            q.push((int)y);
        }
    }
    cout << -1 << "\\n";
    return 0;
}`,
      hints: [
        '把 `[0, 100000]` 内的每个整数看作图上的节点，合法操作看作边权为 1 的有向边。',
        '使用 `ban[]` 标记禁止数字，在扩展 `x+1`、`x-1`、`2x`、`3x` 时先判断是否越界、是否被禁、是否已访问。',
        '使用 `long long` 承接 `x * 3` 防止中间结果溢出，首次抵达 `T` 即为最少步数。',
      ],
      cases: [
        ['样例 1：倍增与加一组合', '2 13 0'],
        ['样例 2：禁用关键中转数', '2 13 1\n6'],
        ['样例 3：起终点相等', '17 17 0'],
        ['样例 4：出口被完全封锁', '0 5 1\n1'],
        ['测试点 5：纯减一操作', '20 11 0'],
        ['测试点 6：必须先越过目标再减回', '3 26 1\n9'],
        ['测试点 7：连续乘三高效逼近', '1 81 0'],
        ['测试点 8：禁用 27 强制绕路', '1 81 1\n27'],
        ['测试点 9：目标周边被封仅留一侧', '5 50 2\n49 25'],
        ['测试点 10：禁用关键入口绕路', '10 20 3\n19 21 5'],
        ['测试点 11：中等范围无禁用', '7 1234 0'],
        ['测试点 12：中等范围随机禁用', makeNumTrans(7, 1234, 30, 1500)],
        ['测试点 13：先大后小折返', '31 2000 10\n62 93 124 186 248 666 667 999 1000 1999'],
        ['测试点 14：从大到小只能减', '5000 123 0'],
        ['测试点 15：高密随机禁数', makeNumTrans(12, 9999, 100, 10000)],
        ['测试点 16：跨万级倍增路径', '3 25000 5\n9 27 81 243 729'],
        ['测试点 17：大目标多禁用', makeNumTrans(5, 34567, 150, 35000)],
        ['测试点 18：起点较大靠近上限', makeNumTrans(45000, 49999, 80, 55000)],
        ['测试点 19：禁用目标左右相邻', '1 40000 4\n39999 40001 20000 10000'],
        ['测试点 20：极限压测高禁用数', makeNumTrans(2, 48765, 350, 50000)],
      ],
    }));
  }

  // =========================================================================
  // 3. g6-bfs-grid-3 (背包 DP 进阶)
  // =========================================================================
  {
    const rng = makeRng('g6-bfs-grid-3-p1');
    const makeMinCnt = (n, v, wLo, wHi) => `${n} ${v}\n${rng.arr(n, wLo, wHi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-3', partNo: 1, grade: 6,
      title: '背包 DP 进阶：恰好装满的最少件数',
      desc: '有 `n` 件物品，第 `i` 件物品的重量为 `w[i]`，每件物品**最多只能选择一次**。\n\n给定背包目标容量 `V`，请你求出**恰好装满**容量 `V` 所需的**最少物品件数**。如果无法恰好装满，输出 `-1`。',
      input: '第一行两个整数 `n V`。\n\n第二行 `n` 个正整数 `w[1..n]`。',
      output: '输出一个整数，表示恰好装满的最少件数；无法装满输出 `-1`。',
      range: '`1 ≤ n ≤ 200`，`0 ≤ V ≤ 5000`，`1 ≤ w[i] ≤ 5000`。',
      sampleNotes: [
        '直接选重量为 6 的 1 件即可恰好装满，最少件数为 1。',
        '所有重量均为偶数，无法凑出奇数容量 5，输出 -1。',
        '目标容量为 0 时不选任何物品即可，最少件数为 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    const int INF = 1e9;
    vector<int> dp(V + 1, INF);
    dp[0] = 0;
    for (int i = 0; i < n; ++i) {
        int w;
        cin >> w;
        for (int j = V; j >= w; --j) {
            if (dp[j - w] + 1 < dp[j]) dp[j] = dp[j - w] + 1;
        }
    }
    cout << (dp[V] >= INF ? -1 : dp[V]) << "\\n";
    return 0;
}`,
      hints: [
        '定义 `dp[j]` 为恰好凑出重量 `j` 所需的最少物品件数，除 `dp[0] = 0` 外全部初始化为极大值 `INF`。',
        '01 背包要求内层容量循环**倒序**枚举 `j = V` 到 `w[i]`，保证每件物品只使用一次。',
        '最终若 `dp[V] >= INF` 则输出 `-1`，否则输出 `dp[V]`。',
      ],
      cases: [
        ['样例 1：单件直满最优', '4 6\n1 2 3 6'],
        ['样例 2：奇偶不符无解', '3 5\n2 4 6'],
        ['样例 3：容量为零不选', '3 0\n1 2 3'],
        ['测试点 4：必须选满全部物品', '5 15\n1 2 3 4 5'],
        ['测试点 5：贪心最大失败反例', '4 6\n4 3 3 1'],
        ['测试点 6：大物品超容需忽略', '5 7\n10 12 3 4 7'],
        ['测试点 7：15 件小容量随机', makeMinCnt(15, 25, 1, 10)],
        ['测试点 8：25 件无解奇数', `25 99\n${Array.from({ length: 25 }, () => rng.int(1, 15) * 2).join(' ')}`],
        ['测试点 9：40 件中等容量', makeMinCnt(40, 120, 3, 35)],
        ['测试点 10：80 件随机容量', makeMinCnt(80, 500, 5, 90)],
        ['测试点 11：120 件大物品', makeMinCnt(120, 2000, 10, 400)],
        ['测试点 12：200 件满容量压测', makeMinCnt(200, 5000, 20, 800)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-3-p2');
    const make2DKnap = (n, W, V, wHi, vHi, cHi) => {
      const lines = [`${n} ${W} ${V}`];
      for (let i = 0; i < n; i++) lines.push(`${rng.int(1, wHi)} ${rng.int(1, vHi)} ${rng.int(1, cHi)}`);
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-3', partNo: 2, grade: 6,
      title: '背包 DP 进阶：二维费用双限背包',
      desc: '有 `n` 件物品（每件最多选 1 次），第 `i` 件物品的重量为 `w[i]`、体积为 `v[i]`、价值为 `c[i]`。\n\n你的背包同时受**最大承重 `W`** 和**最大容积 `V`** 两个维度限制。求在不超过这两个限制的前提下，能够装入物品的最大总价值。',
      input: '第一行三个整数 `n W V`。\n\n接下来 `n` 行，每行三个整数 `w[i] v[i] c[i]`。',
      output: '输出一个整数，表示最大总价值。',
      range: '`1 ≤ n ≤ 150`，`1 ≤ W, V ≤ 100`，`1 ≤ w[i], v[i] ≤ 100`，`1 ≤ c[i] ≤ 10^5`。',
      sampleNotes: [
        '选择第 1、3 件物品总重 5、总体积 6、总价值 15，为最优解。',
        '单件物品重量或体积超限，无法装入任何物品，输出 0。',
        '全部物品都能同时放下，总价值 `10 + 20 = 30`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, W, V;
    if (!(cin >> n >> W >> V)) return 0;
    vector<vector<long long>> dp(W + 1, vector<long long>(V + 1, 0));
    for (int i = 0; i < n; ++i) {
        int w, v;
        long long c;
        cin >> w >> v >> c;
        for (int j = W; j >= w; --j) {
            for (int k = V; k >= v; --k) {
                dp[j][k] = max(dp[j][k], dp[j - w][k - v] + c);
            }
        }
    }
    cout << dp[W][V] << "\\n";
    return 0;
}`,
      hints: [
        '把一维容量状态升级为二维数组 `dp[j][k]`，表示承重不超过 `j`、容积不超过 `k` 时的最大价值。',
        '两个容量维度 `j` 和 `k` 都必须**倒序**遍历，确保每件物品至多被选一次。',
        '物品价值累加可能超过 `int`，请使用 `long long` 存储 `dp` 数组。',
      ],
      cases: [
        ['样例 1：双限制权衡选择', '3 5 6\n2 2 6\n3 5 10\n3 4 9'],
        ['样例 2：所有物品均超限', '2 3 3\n4 1 100\n1 4 200'],
        ['样例 3：容量充足全装', '2 10 10\n3 4 10\n5 2 20'],
        ['测试点 4：仅体积成为瓶颈', '4 100 5\n1 2 10\n1 3 15\n1 2 12\n1 4 18'],
        ['测试点 5：仅重量成为瓶颈', '4 5 100\n2 1 10\n3 1 15\n2 1 12\n4 1 18'],
        ['测试点 6：单件大价值决策', '3 10 10\n10 10 100\n5 5 49\n5 5 49'],
        ['测试点 7：10 件随机', make2DKnap(10, 15, 15, 8, 8, 50)],
        ['测试点 8：20 件均衡限制', make2DKnap(20, 25, 25, 10, 10, 100)],
        ['测试点 9：35 件不对称限制', make2DKnap(35, 15, 50, 8, 20, 200)],
        ['测试点 10：50 件中等规模', make2DKnap(50, 40, 40, 15, 15, 500)],
        ['测试点 11：80 件较大价值', make2DKnap(80, 60, 60, 20, 20, 10000)],
        ['测试点 12：100 件随机', make2DKnap(100, 80, 70, 25, 25, 50000)],
        ['测试点 13：120 件大值测试', make2DKnap(120, 90, 90, 20, 20, 100000)],
        ['测试点 14：150 件满限压测', make2DKnap(150, 100, 100, 15, 15, 100000)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-3-p3');
    const makeGroupKnap = (G, V, sLo, sHi, wHi, cHi) => {
      const lines = [`${G} ${V}`];
      for (let g = 0; g < G; g++) {
        const s = rng.int(sLo, sHi);
        lines.push(String(s));
        for (let i = 0; i < s; i++) lines.push(`${rng.int(1, wHi)} ${rng.int(1, cHi)}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-3', partNo: 3, grade: 6,
      title: '背包 DP 进阶：分组互斥选品背包',
      desc: '有 `G` 组物品和一个容量为 `V` 的背包。第 `i` 组包含 `s[i]` 件物品，每件物品有重量 `w` 和价值 `c`。\n\n**每一组中最多只能选择 1 件物品**（也可以一件都不选）。求不超过背包容量 `V` 时能够获得的最大总价值。',
      input: '第一行两个整数 `G V`。\n\n接下来依次描述 `G` 组：每组第一行一个整数 `s[i]`，随后 `s[i]` 行每行两个整数 `w c`。',
      output: '输出一个整数，表示最大总价值。',
      range: '`1 ≤ G ≤ 100`，`1 ≤ V ≤ 2000`，`∑s[i] ≤ 500`，`1 ≤ w ≤ 2000`，`1 ≤ c ≤ 10^6`。',
      sampleNotes: [
        '第 1 组选 `(2, 4)`，第 2 组选 `(3, 5)`，总重 5、总价值 9。',
        '所有物品重量均大于背包容量，输出 0。',
        '只有 1 组时直接选放得下且价值最大的一件，得到 30。',
        '三组中分别取最优组合，总价值 `10 + 15 + 12 = 37`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int G, V;
    if (!(cin >> G >> V)) return 0;
    vector<long long> dp(V + 1, 0);
    for (int g = 0; g < G; ++g) {
        int s;
        cin >> s;
        vector<int> w(s);
        vector<long long> c(s);
        for (int i = 0; i < s; ++i) cin >> w[i] >> c[i];
        for (int j = V; j >= 0; --j) {
            for (int i = 0; i < s; ++i) {
                if (j >= w[i]) dp[j] = max(dp[j], dp[j - w[i]] + c[i]);
            }
        }
    }
    cout << dp[V] << "\\n";
    return 0;
}`,
      hints: [
        '分组背包的循环顺序非常关键：外层枚举组 `g`，中层**倒序**枚举容量 `j = V..0`，内层枚举组内物品 `i`。',
        '把“枚举组内物品”放在容量循环内部，能保证每个容量 `j` 在当前组最多只转移一次（互斥）。',
        '价值使用 `long long` 存储，避免累加溢出。',
      ],
      cases: [
        ['样例 1：双组互斥最优', '2 5\n2\n1 2\n2 4\n2\n3 5\n4 6'],
        ['样例 2：所有物品超容', '2 2\n2\n3 10\n4 20\n1\n5 30'],
        ['样例 3：单组挑最值', '1 10\n3\n4 20\n6 30\n12 100'],
        ['样例 4：三组组合规划', '3 10\n2\n3 10\n5 14\n2\n4 15\n6 18\n2\n3 12\n2 8'],
        ['测试点 5：每组仅 1 件退化 01', '5 10\n1\n2 3\n1\n3 5\n1\n4 7\n1\n5 8\n1\n6 10'],
        ['测试点 6：大组内含干扰项', '3 15\n5\n2 3\n4 8\n6 12\n8 15\n16 99\n4\n3 6\n5 10\n7 13\n9 18\n3\n2 4\n4 9\n6 11'],
        ['测试点 7：6 组随机', makeGroupKnap(6, 20, 2, 4, 10, 50)],
        ['测试点 8：10 组中等容量', makeGroupKnap(10, 50, 2, 5, 18, 100)],
        ['测试点 9：15 组容紧竞争', makeGroupKnap(15, 80, 3, 6, 30, 500)],
        ['测试点 10：20 组随机大值', makeGroupKnap(20, 120, 2, 5, 35, 10000)],
        ['测试点 11：30 组稀疏大容量', makeGroupKnap(30, 300, 3, 6, 80, 50000)],
        ['测试点 12：40 组均衡压测', makeGroupKnap(40, 500, 3, 6, 100, 100000)],
        ['测试点 13：50 组高价值', makeGroupKnap(50, 800, 2, 5, 150, 500000)],
        ['测试点 14：60 组随机', makeGroupKnap(60, 1000, 2, 5, 200, 1000000)],
        ['测试点 15：80 组较大容量', makeGroupKnap(80, 1500, 2, 5, 250, 1000000)],
        ['测试点 16：100 组极限规模', makeGroupKnap(100, 2000, 3, 5, 300, 1000000)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-3-p4');
    const makeDepCase = (nMain, V, pHi, wHi, attachProb = 0.7) => {
      const items = [];
      const mainIds = [];
      for (let i = 0; i < nMain; i++) {
        const id = items.length + 1;
        mainIds.push(id);
        items.push([rng.int(1, pHi), rng.int(1, wHi), 0]);
        const att = rng.bool(attachProb) ? rng.int(1, 2) : 0;
        for (let a = 0; a < att; a++) {
          items.push([rng.int(1, pHi), rng.int(1, wHi), id]);
        }
      }
      return `${V} ${items.length}\n${items.map((x) => x.join(' ')).join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-3', partNo: 4, grade: 6,
      title: '背包 DP 进阶：主附件依赖预算规划',
      desc: '总预算为 `V`，共有 `n` 件候选物品（编号 `1..n`）。第 `i` 件物品有价格 `p[i]`、重要度 `w[i]`（购买它获得的价值为 `p[i] × w[i]`），以及归属编号 `q[i]`：\n- 若 `q[i] = 0`，表示该物品是**主件**；\n- 若 `q[i] > 0`，表示该物品是第 `q[i]` 件主件的**附件**。\n\n购买任何附件前**必须先购买其对应的主件**，且每个主件最多有 **2 个附件**。求在总价格不超过 `V` 的前提下，能获得的最大价值总和。',
      input: '第一行两个整数 `V n`。\n\n接下来 `n` 行，每行三个整数 `p[i] w[i] q[i]`。',
      output: '输出一个整数，表示最大价值总和。',
      range: '`1 ≤ V ≤ 2000`，`1 ≤ n ≤ 60`，`1 ≤ p[i] ≤ 1000`，`1 ≤ w[i] ≤ 5`。',
      sampleNotes: [
        '买主件 1（价格 80，价值 160）及它的两个附件（总价 10+10=20，价值 30+20=50），总价 100 价值 210。',
        '预算 10 不足以买下价格 15 的主件，也不能单买附件，输出 0。',
        '两个主件只能买一个，选性价比更高的第 2 件获得 120。',
        '买主件 1 和附件 2 花费 30 获得 90，比单买主件 3 更优。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int V, n;
    if (!(cin >> V >> n)) return 0;
    vector<int> p(n + 1), w(n + 1), q(n + 1);
    vector<vector<int>> att(n + 1);
    for (int i = 1; i <= n; ++i) {
        cin >> p[i] >> w[i] >> q[i];
        if (q[i] > 0) att[q[i]].push_back(i);
    }
    vector<long long> dp(V + 1, 0);
    for (int i = 1; i <= n; ++i) {
        if (q[i] != 0) continue;
        vector<pair<int, long long>> opts;
        int mp = p[i];
        long long mv = 1LL * p[i] * w[i];
        opts.push_back(make_pair(mp, mv));
        if (att[i].size() >= 1) {
            int a1 = att[i][0];
            opts.push_back(make_pair(mp + p[a1], mv + 1LL * p[a1] * w[a1]));
        }
        if (att[i].size() >= 2) {
            int a1 = att[i][0], a2 = att[i][1];
            opts.push_back(make_pair(mp + p[a2], mv + 1LL * p[a2] * w[a2]));
            opts.push_back(make_pair(mp + p[a1] + p[a2], mv + 1LL * p[a1] * w[a1] + 1LL * p[a2] * w[a2]));
        }
        for (int j = V; j >= 0; --j) {
            for (size_t k = 0; k < opts.size(); ++k) {
                if (j >= opts[k].first) {
                    dp[j] = max(dp[j], dp[j - opts[k].first] + opts[k].second);
                }
            }
        }
    }
    cout << dp[V] << "\\n";
    return 0;
}`,
      hints: [
        '每个主件连同它最多 2 个附件可以转化为一个**分组背包**的物品组。',
        '组内最多只有 4 种互斥选择：仅主件、主件+附件1、主件+附件2、主件+附件1+附件2。',
        '对每个主件组做一次标准的倒序容量分组背包转移即可。',
      ],
      cases: [
        ['样例 1：主件带满双附件', '100 3\n80 2 0\n10 3 1\n10 2 1'],
        ['样例 2：买不起主件不可买附件', '10 2\n15 5 0\n5 5 1'],
        ['样例 3：两主件二选一', '30 2\n25 4 0\n24 5 0'],
        ['样例 4：主附组合胜过单主件', '30 3\n20 2 0\n10 5 1\n28 3 0'],
        ['测试点 5：附件编号靠前测试', '50 3\n10 4 2\n20 3 0\n10 5 2'],
        ['测试点 6：仅含主件退化 01', '60 5\n10 2 0\n20 3 0\n25 4 0\n30 3 0\n15 5 0'],
        ['测试点 7：主件带单个附件', '80 4\n20 2 0\n15 4 1\n30 3 0\n10 5 3'],
        ['测试点 8：4 主件带随机附件', makeDepCase(4, 100, 40, 5, 0.8)],
        ['测试点 9：6 主件预算紧张', makeDepCase(6, 120, 50, 5, 0.9)],
        ['测试点 10：8 主件均衡预算', makeDepCase(8, 250, 80, 5, 0.75)],
        ['测试点 11：10 主件较大预算', makeDepCase(10, 400, 120, 5, 0.8)],
        ['测试点 12：12 主件随机', makeDepCase(12, 500, 150, 5, 0.7)],
        ['测试点 13：14 主件双附密集', makeDepCase(14, 650, 180, 5, 0.95)],
        ['测试点 14：16 主件中等规模', makeDepCase(16, 800, 200, 5, 0.85)],
        ['测试点 15：18 主件大价格', makeDepCase(18, 1200, 350, 5, 0.8)],
        ['测试点 16：20 主件压测 A', makeDepCase(20, 1500, 400, 5, 0.9)],
        ['测试点 17：20 主件压测 B', makeDepCase(20, 1800, 500, 5, 1.0)],
        ['测试点 18：20 主件极限预算', makeDepCase(20, 2000, 600, 5, 0.95)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-3-p5');
    const makeWayCase = (n, V, wLo, wHi, cLo, cHi) => {
      const lines = [`${n} ${V}`];
      for (let i = 0; i < n; i++) lines.push(`${rng.int(wLo, wHi)} ${rng.int(cLo, cHi)}`);
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-3', partNo: 5, grade: 6,
      title: '背包 DP 进阶：最大价值与方案总数',
      desc: '有 `n` 件物品（每件最多选 1 次）和一个容量为 `V` 的背包。第 `i` 件物品重量为 `w[i]`、价值为 `c[i]`。\n\n请同时求出：\n1. 不超过容量 `V` 时能获得的**最大总价值**；\n2. 达到该最大总价值的**不同选法总数**对 `10^9 + 7` 取模（不同物品编号集合视为不同方案；若最大价值为 `0`，不选任何物品也算 1 种合法方案）。',
      input: '第一行两个整数 `n V`。\n\n接下来 `n` 行，每行两个整数 `w[i] c[i]`。',
      output: '输出一行两个整数：最大总价值与最优方案数（mod `10^9 + 7`）。',
      range: '`1 ≤ n ≤ 200`，`1 ≤ V ≤ 2000`，`1 ≤ w[i] ≤ 2000`，`1 ≤ c[i] ≤ 10^6`。',
      sampleNotes: [
        '最大价值为 10，有两种选法：选物品 1 或选物品 2+3。',
        '所有物品超容，只能不选，最大价值 0，方案数 1。',
        '3 件完全相同重量价值的物品任选 2 件，共 3 种方案获得价值 10。',
        '只有 1 种方案能拿到最大价值 12。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, V;
    if (!(cin >> n >> V)) return 0;
    const long long MOD = 1000000007LL;
    vector<long long> dp(V + 1, 0), cnt(V + 1, 1);
    for (int i = 0; i < n; ++i) {
        int w;
        long long c;
        cin >> w >> c;
        for (int j = V; j >= w; --j) {
            long long cand = dp[j - w] + c;
            if (cand > dp[j]) {
                dp[j] = cand;
                cnt[j] = cnt[j - w];
            } else if (cand == dp[j]) {
                cnt[j] = (cnt[j] + cnt[j - w]) % MOD;
            }
        }
    }
    cout << dp[V] << " " << cnt[V] << "\\n";
    return 0;
}`,
      hints: [
        '维护两个数组：`dp[j]` 表示容量不超过 `j` 的最大价值，`cnt[j]` 表示在容量不超过 `j` 时取得 `dp[j]` 的方案数。',
        '初始时所有 `dp[j] = 0`、`cnt[j] = 1`（代表什么都不选的 1 种合法方案）。',
        '转移时若 `dp[j-w] + c > dp[j]` 则替换价值与方案数；若相等则将 `cnt[j-w]` 累加进 `cnt[j]` 并取模。',
      ],
      cases: [
        ['样例 1：双方案同达最大值', '3 5\n5 10\n2 4\n3 6'],
        ['样例 2：全超容空方案唯一', '2 3\n4 10\n5 20'],
        ['样例 3：三选二等价组合', '3 4\n2 5\n2 5\n2 5'],
        ['样例 4：唯一最优解', '3 6\n2 3\n4 9\n5 10'],
        ['测试点 5：全同物品组合数爆发', `20 10\n${Array(20).fill('1 5').join('\n')}`],
        ['测试点 6：全同物品超 int 模数', `40 20\n${Array(40).fill('1 10').join('\n')}`],
        ['测试点 7：大量平局权重', `50 25\n${Array.from({ length: 50 }, () => `${rng.int(1, 3)} ${rng.int(1, 2) * 5}`).join('\n')}`],
        ['测试点 8：单件重量等于总容', '5 10\n10 50\n3 15\n7 35\n4 20\n6 30'],
        ['测试点 9：10 件随机', makeWayCase(10, 30, 2, 10, 1, 20)],
        ['测试点 10：15 件小价值多并列', makeWayCase(15, 40, 2, 8, 1, 5)],
        ['测试点 11：25 件中等容量', makeWayCase(25, 100, 3, 20, 10, 50)],
        ['测试点 12：35 件重复价值', makeWayCase(35, 150, 2, 15, 1, 3)],
        ['测试点 13：50 件随机大价值', makeWayCase(50, 250, 5, 40, 100, 10000)],
        ['测试点 14：60 件多方案取模', makeWayCase(60, 300, 1, 5, 1, 2)],
        ['测试点 15：80 件随机', makeWayCase(80, 500, 10, 60, 1000, 50000)],
        ['测试点 16：100 件大容量', makeWayCase(100, 800, 10, 100, 10000, 500000)],
        ['测试点 17：120 件全同重量测试', `120 600\n${Array.from({ length: 120 }, () => `10 100`).join('\n')}`],
        ['测试点 18：150 件随机压测', makeWayCase(150, 1200, 15, 150, 100, 1000000)],
        ['测试点 19：180 件大值压测', makeWayCase(180, 1600, 20, 200, 500, 1000000)],
        ['测试点 20：200 件极限压测', makeWayCase(200, 2000, 10, 200, 1, 1000000)],
      ],
    }));
  }

  // =========================================================================
  // 4. g6-bfs-grid-4 (树的基础与遍历进阶)
  // =========================================================================
  {
    const rng = makeRng('g6-bfs-grid-4-p1');
    const makeTreeCase = (n, style) => `${n}${n > 1 ? '\n' + edgesStr(rng.tree(n, style)) : ''}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-4', partNo: 1, grade: 6,
      title: '树的基础与遍历进阶：无根树的重心判定',
      desc: '给定一棵包含 `n` 个节点的无根树（节点编号 `1..n`）。删除某个节点 `u` 后，原树会被分割为若干个连通块，记这些连通块中节点数的最大值为 `maxPart(u)`。\n\n**树的重心**定义为使 `maxPart(u)` 达到**最小**的节点。如果存在多个重心，请输出**编号最小**的那一个，以及对应的 `maxPart(u)`。',
      input: '第一行一个整数 `n`。\n\n接下来 `n - 1` 行，每行两个整数 `u v`，表示一条无向树边。',
      output: '输出一行两个整数：最小编号重心 `c` 与对应的 `maxPart(c)`。',
      range: '`1 ≤ n ≤ 1000`。',
      sampleNotes: [
        '4 个点的链中节点 2 与节点 3 的最大连通块都是 2，取编号较小的 2。',
        '星形图的中心节点 1 删去后每个连通块大小都是 1。',
        '单点树删去唯一节点后无剩余连通块，`maxPart = 0`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
vector<int> g[MAXN];
int n, sz[MAXN];
int bestNode = 1, bestVal = 1e9;

void dfs(int u, int p) {
    sz[u] = 1;
    int maxPart = 0;
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i];
        if (v == p) continue;
        dfs(v, u);
        sz[u] += sz[v];
        if (sz[v] > maxPart) maxPart = sz[v];
    }
    int up = n - sz[u];
    if (up > maxPart) maxPart = up;
    if (maxPart < bestVal || (maxPart == bestVal && u < bestNode)) {
        bestVal = maxPart;
        bestNode = u;
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    if (!(cin >> n)) return 0;
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    dfs(1, 0);
    cout << bestNode << " " << bestVal << "\\n";
    return 0;
}`,
      hints: [
        '以任意节点（例如 `1`）为根做一次 DFS，计算每个节点的子树大小 `sz[u]`。',
        '删去 `u` 后产生的连通块包括它的各棵子树 `sz[v]` 以及父节点方向剩余的 `n - sz[u]`。',
        '取所有连通块大小的最大值 `maxPart`，在最小化 `maxPart` 的同时用 `u < bestNode` 保留编号最小者。',
      ],
      cases: [
        ['样例 1：偶数链双重心取小', '4\n1 2\n2 3\n3 4'],
        ['样例 2：星形图中心唯一', '5\n1 2\n1 3\n1 4\n1 5'],
        ['样例 3：单节点树特判', '1'],
        ['测试点 4：两点树双重心', '2\n1 2'],
        ['测试点 5：奇数链单重心', '7\n1 2\n2 3\n3 4\n4 5\n5 6\n6 7'],
        ['测试点 6：完全二叉树结构', makeTreeCase(15, 'binary')],
        ['测试点 7：20 点随机树', makeTreeCase(20, 'random')],
        ['测试点 8：40 点深树', makeTreeCase(40, 'deep')],
        ['测试点 9：80 点链状树', makeTreeCase(80, 'chain')],
        ['测试点 10：150 点随机树', makeTreeCase(150, 'random')],
        ['测试点 11：400 点星形偏置', makeTreeCase(400, 'binary')],
        ['测试点 12：1000 点极限压测', makeTreeCase(1000, 'random')],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-4-p2');
    const makeDiamCase = (n, style) => `${n}${n > 1 ? '\n' + edgesStr(rng.tree(n, style)) : ''}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-4', partNo: 2, grade: 6,
      title: '树的基础与遍历进阶：无权树直径与点对数',
      desc: '给定一棵包含 `n` 个节点的无权无根树，**树的直径**定义为树中最长简单路径所包含的边数 `D`。\n\n请你求出这棵树的直径长度 `D`，以及树上距离**恰好等于 `D`** 的无序点对 `{u, v}`（`u < v`）的总数。若 `n = 1`，输出 `0 0`。',
      input: '第一行一个整数 `n`。\n\n接下来 `n - 1` 行，每行两个整数 `u v`，表示一条无向树边。',
      output: '输出一行两个整数：`D` 与距离恰好为 `D` 的无序点对数。',
      range: '`1 ≤ n ≤ 1000`。',
      sampleNotes: [
        '5 个点的星形图任意两片叶子距离均为 2，共 `C(4, 2) = 6` 对。',
        '链状树最长路径为 `1-4`，长度 3，仅有 1 对端点。',
        '单点树直径 0，无合法点对，输出 `0 0`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
vector<int> g[MAXN];
int maxD[MAXN];
long long cntD[MAXN];
int bestD = 0;
long long bestCnt = 0;

void dfs(int u, int p) {
    maxD[u] = 0;
    cntD[u] = 1;
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i];
        if (v == p) continue;
        dfs(v, u);
        int cand = maxD[u] + maxD[v] + 1;
        if (cand > bestD) {
            bestD = cand;
            bestCnt = cntD[u] * cntD[v];
        } else if (cand == bestD) {
            bestCnt += cntD[u] * cntD[v];
        }
        if (maxD[v] + 1 > maxD[u]) {
            maxD[u] = maxD[v] + 1;
            cntD[u] = cntD[v];
        } else if (maxD[v] + 1 == maxD[u]) {
            cntD[u] += cntD[v];
        }
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    if (n == 1) {
        cout << "0 0\\n";
        return 0;
    }
    dfs(1, 0);
    cout << bestD << " " << bestCnt << "\\n";
    return 0;
}`,
      hints: [
        '在树形 DP 中维护 `maxD[u]`（子树 `u` 中向下最远距离）和 `cntD[u]`（达到该最远距离的叶子数）。',
        '合并子节点 `v` 时，经过边 `(u, v)` 形成的新路径候选长度为 `maxD[u] + maxD[v] + 1`，相应点对数为 `cntD[u] * cntD[v]`。',
        '用乘法统计点对数时记得开 `long long` 防止星形图等情况溢出。',
      ],
      cases: [
        ['样例 1：星形图多对同距', '5\n1 2\n1 3\n1 4\n1 5'],
        ['样例 2：链状树唯一端点对', '4\n1 2\n2 3\n3 4'],
        ['样例 3：单节点特判', '1'],
        ['测试点 4：两点树', '2\n1 2'],
        ['测试点 5：哑铃双星对称', '8\n1 2\n1 3\n1 4\n1 5\n5 6\n5 7\n5 8'],
        ['测试点 6：完全二叉树', makeDiamCase(15, 'binary')],
        ['测试点 7：25 点随机树', makeDiamCase(25, 'random')],
        ['测试点 8：50 点深树', makeDiamCase(50, 'deep')],
        ['测试点 9：100 点星形图', makeDiamCase(100, 'star')],
        ['测试点 10：150 点链状树', makeDiamCase(150, 'chain')],
        ['测试点 11：300 点二叉树', makeDiamCase(300, 'binary')],
        ['测试点 12：500 点随机树', makeDiamCase(500, 'random')],
        ['测试点 13：800 点星形压测', makeDiamCase(800, 'star')],
        ['测试点 14：1000 点极限树', makeDiamCase(1000, 'random')],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-4-p3');
    const makeSubCase = (n, q, wLo, wHi, style) => {
      const w = rng.arr(n, wLo, wHi);
      const edges = rng.tree(n, style);
      const qs = Array.from({ length: q }, () => rng.int(1, n));
      return `${n} ${q}\n${w.join(' ')}${n > 1 ? '\n' + edgesStr(edges) : ''}\n${qs.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-4', partNo: 3, grade: 6,
      title: '树的基础与遍历进阶：子树大小与权值和',
      desc: '给定一棵以 **`1` 号节点为根** 的 `n` 个节点的有根树，每个节点 `i` 有权值 `w[i]`（可为负数）。\n\n随后有 `q` 次查询，每次给出一个节点编号 `u`，请你输出以 `u` 为根的子树包含的**节点总数**以及子树内所有节点的**权值之和**。',
      input: '第一行两个整数 `n q`。\n\n第二行 `n` 个整数，表示点权 `w[1..n]`。\n\n接下来 `n - 1` 行，每行两个整数 `u v`，表示一条无向树边。\n\n接下来 `q` 行，每行一个整数表示查询节点 `u`。',
      output: '共 `q` 行，每行两个整数 `sz[u] sum[u]`。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ q ≤ 300`，`-10^6 ≤ w[i] ≤ 10^6`。',
      sampleNotes: [
        '整棵树大小 4 权值和 5；子树 2 含节点 2、4 权值和 5；叶子节点 3 大小 1 权值 -1。',
        '单点树仅查询节点 1，大小 1 权值 42。',
        '链状树从尾到头子树大小依次为 1、2、3。',
        '星形图根的权值和等于所有节点权值总和。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
vector<int> g[MAXN];
long long w[MAXN], subSum[MAXN];
int sz[MAXN];

void dfs(int u, int p) {
    sz[u] = 1;
    subSum[u] = w[u];
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i];
        if (v == p) continue;
        dfs(v, u);
        sz[u] += sz[v];
        subSum[u] += subSum[v];
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, q;
    if (!(cin >> n >> q)) return 0;
    for (int i = 1; i <= n; ++i) cin >> w[i];
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    dfs(1, 0);
    while (q--) {
        int u;
        cin >> u;
        cout << sz[u] << " " << subSum[u] << "\\n";
    }
    return 0;
}`,
      hints: [
        '从根节点 `1` 开始做一次 DFS，用 `p` 防止往父节点回走。',
        '回溯时把每个子节点 `v` 的 `sz[v]` 和 `subSum[v]` 累加到父节点 `u`。',
        '预处理完成后，每次查询直接 `O(1)` 输出，注意 `subSum` 需用 `long long`。',
      ],
      cases: [
        ['样例 1：含负权一般树', '4 3\n1 2 -1 3\n1 2\n1 3\n2 4\n1\n2\n3'],
        ['样例 2：单点树查询', '1 1\n42\n1'],
        ['样例 3：链状树倒序查', '3 3\n10 20 30\n1 2\n2 3\n3\n2\n1'],
        ['样例 4：星形图多查询', '4 4\n5 -5 10 -10\n1 2\n1 3\n1 4\n1\n2\n3\n4'],
        ['测试点 5：全负权子树', makeSubCase(8, 6, -50, -1, 'random')],
        ['测试点 6：完全二叉树查询', makeSubCase(15, 10, -100, 100, 'binary')],
        ['测试点 7：大数值防溢出', makeSubCase(20, 10, 900000, 1000000, 'chain')],
        ['测试点 8：30 点随机树', makeSubCase(30, 20, -1000, 1000, 'random')],
        ['测试点 9：60 点深树', makeSubCase(60, 30, -5000, 5000, 'deep')],
        ['测试点 10：100 点星形树', makeSubCase(100, 40, -10000, 10000, 'star')],
        ['测试点 11：150 点链状树', makeSubCase(150, 50, -100000, 100000, 'chain')],
        ['测试点 12：250 点二叉树', makeSubCase(250, 80, -1000000, 1000000, 'binary')],
        ['测试点 13：400 点随机树', makeSubCase(400, 120, -100000, 100000, 'random')],
        ['测试点 14：600 点深树', makeSubCase(600, 150, -500000, 500000, 'deep')],
        ['测试点 15：800 点随机树', makeSubCase(800, 200, -1000000, 1000000, 'random')],
        ['测试点 16：1000 点极限压测', makeSubCase(1000, 300, -1000000, 1000000, 'random')],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-4-p4');
    const makeLcaCase = (n, q, style) => {
      const edges = rng.tree(n, style);
      const qs = Array.from({ length: q }, () => `${rng.int(1, n)} ${rng.int(1, n)}`);
      return `${n} ${q}${n > 1 ? '\n' + edgesStr(edges) : ''}\n${qs.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-4', partNo: 4, grade: 6,
      title: '树的基础与遍历进阶：倍增最近公共祖先',
      desc: '给定一棵以 **`1` 号节点为根** 的 `n` 个节点的无权有根树。\n\n随后有 `q` 次在线查询，每次给出两个节点 `u v`，请你使用**倍增法（Binary Lifting）**求出它们的最近公共祖先 `LCA(u, v)`，以及 `u` 和 `v` 在树上的最短路径边数 `dist(u, v)`。',
      input: '第一行两个整数 `n q`。\n\n接下来 `n - 1` 行，每行两个整数 `u v`，表示一条无向树边。\n\n接下来 `q` 行，每行两个整数 `u v`。',
      output: '共 `q` 行，每行两个整数 `LCA(u, v) dist(u, v)`。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ q ≤ 300`。',
      sampleNotes: [
        '4 与 5 的公共祖先为 2、距离为 2；4 与 3 的公共祖先为 1、距离为 3；相同节点 LCA 为自身且距离 0。',
        '单点树只能查询 `(1,1)`，结果 `1 0`。',
        '链状树中祖先关系查询直接得到较浅节点。',
        '星形图中任意不同叶子 LCA 均为 1、距离为 2。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
const int LOG = 11;
vector<int> g[MAXN];
int up[MAXN][LOG], dep[MAXN];

void dfs(int u, int p) {
    up[u][0] = p;
    for (int k = 1; k < LOG; ++k) up[u][k] = up[up[u][k - 1]][k - 1];
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i];
        if (v == p) continue;
        dep[v] = dep[u] + 1;
        dfs(v, u);
    }
}

int lca(int u, int v) {
    if (dep[u] < dep[v]) swap(u, v);
    int diff = dep[u] - dep[v];
    for (int k = 0; k < LOG; ++k) {
        if (diff & (1 << k)) u = up[u][k];
    }
    if (u == v) return u;
    for (int k = LOG - 1; k >= 0; --k) {
        if (up[u][k] != up[v][k]) {
            u = up[u][k];
            v = up[v][k];
        }
    }
    return up[u][0];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, q;
    if (!(cin >> n >> q)) return 0;
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    dfs(1, 0);
    while (q--) {
        int u, v;
        cin >> u >> v;
        int w = lca(u, v);
        int d = dep[u] + dep[v] - 2 * dep[w];
        cout << w << " " << d << "\\n";
    }
    return 0;
}`,
      hints: [
        '维护 `up[u][k]` 表示节点 `u` 向上走 `2^k` 步到达的祖先，`dep[u]` 表示节点深度（根深度 0）。',
        '查询时先把较深节点按 `dep[u]-dep[v]` 的二进制位上跳到同一深度；若相等直接返回，否则从高位到低位同步上跳。',
        '树上两点距离公式为 `dep[u] + dep[v] - 2 * dep[LCA(u, v)]`。',
      ],
      cases: [
        ['样例 1：一般树多组查询', '5 3\n1 2\n1 3\n2 4\n2 5\n4 5\n4 3\n5 5'],
        ['样例 2：单点树查询', '1 2\n1 1\n1 1'],
        ['样例 3：链状树祖孙查询', '5 3\n1 2\n2 3\n3 4\n4 5\n2 5\n1 4\n5 3'],
        ['样例 4：星形图叶子查询', '5 3\n1 2\n1 3\n1 4\n1 5\n2 3\n4 5\n1 5'],
        ['测试点 5：完全二叉树查询', makeLcaCase(15, 15, 'binary')],
        ['测试点 6：随机树 25 点', makeLcaCase(25, 20, 'random')],
        ['测试点 7：深树 50 点', makeLcaCase(50, 30, 'deep')],
        ['测试点 8：链状树 80 点', makeLcaCase(80, 40, 'chain')],
        ['测试点 9：星形树 100 点', makeLcaCase(100, 50, 'star')],
        ['测试点 10：二叉树 150 点', makeLcaCase(150, 80, 'binary')],
        ['测试点 11：随机树 250 点', makeLcaCase(250, 100, 'random')],
        ['测试点 12：深树 350 点', makeLcaCase(350, 120, 'deep')],
        ['测试点 13：链状树 500 点', makeLcaCase(500, 150, 'chain')],
        ['测试点 14：随机树 600 点', makeLcaCase(600, 180, 'random')],
        ['测试点 15：二叉树 700 点', makeLcaCase(700, 200, 'binary')],
        ['测试点 16：深树 850 点', makeLcaCase(850, 250, 'deep')],
        ['测试点 17：链状树 1000 点', makeLcaCase(1000, 300, 'chain')],
        ['测试点 18：随机树 1000 点', makeLcaCase(1000, 300, 'random')],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-4-p5');
    const makeMaxEdgeCase = (n, q, wLo, wHi, style) => {
      const edges = rng.wTree(n, wLo, wHi, style);
      const qs = Array.from({ length: q }, () => `${rng.int(1, n)} ${rng.int(1, n)}`);
      return `${n} ${q}${n > 1 ? '\n' + edgesStr(edges) : ''}\n${qs.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-4', partNo: 5, grade: 6,
      title: '树的基础与遍历进阶：路径最大边权查询',
      desc: '给定一棵包含 `n` 个节点的带权无根树，每条边有正整数边权 `w`。\n\n随后有 `q` 次查询，每次给出两个节点 `u v`，请你使用**倍增法**求出树上从 `u` 到 `v` 的唯一简单路径上的**最大边权**。如果 `u == v`，路径不含任何边，规定输出 `0`。',
      input: '第一行两个整数 `n q`。\n\n接下来 `n - 1` 行，每行三个整数 `u v w`，表示一条边权为 `w` 的无向树边。\n\n接下来 `q` 行，每行两个整数 `u v`。',
      output: '共 `q` 行，每行一个整数表示路径最大边权。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ q ≤ 300`，`1 ≤ w ≤ 10^9`。',
      sampleNotes: [
        '4 到 5 路径经过边权 7 和 2，最大为 7；4 到 3 经过 7、5、9，最大为 9；自身查询输出 0。',
        '单点树只能查询 `(1,1)`，输出 0。',
        '两点树查询返回唯一边权 100。',
        '链状树每段查询返回对应区间边权最大值。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
const int LOG = 11;
vector<pair<int, int>> g[MAXN];
int up[MAXN][LOG], mx[MAXN][LOG], dep[MAXN];

void dfs(int u, int p, int pw) {
    up[u][0] = p;
    mx[u][0] = pw;
    for (int k = 1; k < LOG; ++k) {
        up[u][k] = up[up[u][k - 1]][k - 1];
        mx[u][k] = max(mx[u][k - 1], mx[up[u][k - 1]][k - 1]);
    }
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i].first, w = g[u][i].second;
        if (v == p) continue;
        dep[v] = dep[u] + 1;
        dfs(v, u, w);
    }
}

int queryMax(int u, int v) {
    int ans = 0;
    if (dep[u] < dep[v]) swap(u, v);
    int diff = dep[u] - dep[v];
    for (int k = 0; k < LOG; ++k) {
        if (diff & (1 << k)) {
            ans = max(ans, mx[u][k]);
            u = up[u][k];
        }
    }
    if (u == v) return ans;
    for (int k = LOG - 1; k >= 0; --k) {
        if (up[u][k] != up[v][k]) {
            ans = max(ans, max(mx[u][k], mx[v][k]));
            u = up[u][k];
            v = up[v][k];
        }
    }
    return max(ans, max(mx[u][0], mx[v][0]));
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, q;
    if (!(cin >> n >> q)) return 0;
    for (int i = 0; i < n - 1; ++i) {
        int u, v, w;
        cin >> u >> v >> w;
        g[u].push_back(make_pair(v, w));
        g[v].push_back(make_pair(u, w));
    }
    dfs(1, 0, 0);
    while (q--) {
        int u, v;
        cin >> u >> v;
        cout << queryMax(u, v) << "\\n";
    }
    return 0;
}`,
      hints: [
        '在倍增求 LCA 的同时维护 `mx[u][k]`，表示从 `u` 向上走 `2^k` 步经过的所有边中的最大边权。',
        '预处理递推式为 `mx[u][k] = max(mx[u][k-1], mx[up[u][k-1]][k-1])`。',
        '查询时每当 `u` 或 `v` 向上跳跃，都用对应的 `mx` 更新答案；最后别忘记补上 `mx[u][0]` 和 `mx[v][0]`。',
      ],
      cases: [
        ['样例 1：一般树多查询', '5 3\n1 2 5\n1 3 9\n2 4 7\n2 5 2\n4 5\n4 3\n2 2'],
        ['样例 2：单点树零边', '1 1\n1 1'],
        ['样例 3：双节点唯一边', '2 2\n1 2 100\n1 2\n2 1'],
        ['样例 4：链状树区间最大值', '5 4\n1 2 10\n2 3 50\n3 4 20\n4 5 40\n1 3\n3 5\n1 5\n4 4'],
        ['测试点 5：全相同边权', makeMaxEdgeCase(10, 8, 777, 777, 'random')],
        ['测试点 6：大边权接近上限', makeMaxEdgeCase(12, 10, 900000000, 1000000000, 'binary')],
        ['测试点 7：星形图双边取大', makeMaxEdgeCase(20, 15, 1, 1000, 'star')],
        ['测试点 8：链状树 30 点', makeMaxEdgeCase(30, 20, 1, 5000, 'chain')],
        ['测试点 9：随机树 50 点', makeMaxEdgeCase(50, 30, 1, 100000, 'random')],
        ['测试点 10：深树 80 点', makeMaxEdgeCase(80, 40, 1, 1000000, 'deep')],
        ['测试点 11：二叉树 120 点', makeMaxEdgeCase(120, 60, 1, 10000000, 'binary')],
        ['测试点 12：随机树 180 点', makeMaxEdgeCase(180, 80, 1, 100000000, 'random')],
        ['测试点 13：链状树 250 点', makeMaxEdgeCase(250, 100, 1, 1000000000, 'chain')],
        ['测试点 14：星形树 350 点', makeMaxEdgeCase(350, 120, 1, 1000000000, 'star')],
        ['测试点 15：深树 500 点', makeMaxEdgeCase(500, 150, 1, 1000000000, 'deep')],
        ['测试点 16：随机树 650 点', makeMaxEdgeCase(650, 180, 1, 1000000000, 'random')],
        ['测试点 17：二叉树 800 点', makeMaxEdgeCase(800, 220, 1, 1000000000, 'binary')],
        ['测试点 18：链状树 950 点', makeMaxEdgeCase(950, 260, 1, 1000000000, 'chain')],
        ['测试点 19：随机树 1000 点 A', makeMaxEdgeCase(1000, 300, 1, 1000000000, 'random')],
        ['测试点 20：深树 1000 点 B', makeMaxEdgeCase(1000, 300, 1, 1000000000, 'deep')],
      ],
    }));
  }

  // =========================================================================
  // 5. g6-bfs-grid-5 (线性与状态机 DP)
  // =========================================================================
  {
    const rng = makeRng('g6-bfs-grid-5-p1');
    const makeRobCase = (n, lo, hi) => `${n}\n${rng.arr(n, lo, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-5', partNo: 1, grade: 6,
      title: '线性与状态机 DP：环形房屋最大收益',
      desc: '一条环形街道上有 `n` 间房屋（编号 `1..n`），第 `i` 间房屋内有价值 `a[i]` 的财宝。由于街道呈环形，**第 `1` 间与第 `n` 间房屋也视为相邻**。\n\n你不能同时进入任意两间相邻的房屋，请问在遵守规则的前提下，最多可以获得多少财宝？',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个非负整数 `a[1..n]`。',
      output: '输出一个整数，表示最大总收益。',
      range: '`1 ≤ n ≤ 2000`，`0 ≤ a[i] ≤ 10^9`。',
      sampleNotes: [
        '第 1 间与第 3 间相邻，只能选择价值最大的第 2 间，收益 3。',
        '选择第 1 间和第 3 间获得 `1 + 3 = 4`。',
        '仅 1 间房屋时无相邻限制，直接拿取 7。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long solveLinear(const vector<long long>& a, int l, int r) {
    long long prev2 = 0, prev1 = 0;
    for (int i = l; i <= r; ++i) {
        long long cur = max(prev1, prev2 + a[i]);
        prev2 = prev1;
        prev1 = cur;
    }
    return prev1;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    if (n == 1) {
        cout << a[0] << "\\n";
        return 0;
    }
    long long ans = max(solveLinear(a, 0, n - 2), solveLinear(a, 1, n - 1));
    cout << ans << "\\n";
    return 0;
}`,
      hints: [
        '环形约束意味着第 `1` 间和第 `n` 间不能同时被选中，因此拆成两个线性子问题。',
        '分别求区间 `[1, n-1]`（不选第 `n` 间）和 `[2, n]`（不选第 `1` 间）的打家劫舍最大值，再取二者较大值。',
        '特判 `n == 1` 直接输出 `a[0]`，并用 `long long` 防止总收益溢出。',
      ],
      cases: [
        ['样例 1：三屋环形取最大', '3\n2 3 2'],
        ['样例 2：四屋隔一取值', '4\n1 2 3 1'],
        ['样例 3：单屋特判', '1\n7'],
        ['测试点 4：双屋取较优', '2\n10 25'],
        ['测试点 5：全零收益', '6\n0 0 0 0 0 0'],
        ['测试点 6：首尾极大互斥', '5\n100 1 1 1 99'],
        ['测试点 7：10 屋随机', makeRobCase(10, 1, 50)],
        ['测试点 8：25 屋大波动', makeRobCase(25, 0, 1000)],
        ['测试点 9：60 屋均衡值', makeRobCase(60, 10, 100)],
        ['测试点 10：200 屋大值域', makeRobCase(200, 0, 1000000000)],
        ['测试点 11：800 屋随机', makeRobCase(800, 0, 1000000000)],
        ['测试点 12：2000 屋满规模', makeRobCase(2000, 500000000, 1000000000)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-5-p2');
    const makeEditCase = (la, lb, alpha) => `${rng.str(la, alpha)}\n${rng.str(lb, alpha)}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-5', partNo: 2, grade: 6,
      title: '线性与状态机 DP：字符串最少编辑距离',
      desc: '给定两个仅含小写英文字母的字符串 `A` 和 `B`。你可以对字符串 `A` 执行以下三种操作，每次操作代价均为 `1`：\n1. 在任意位置**插入**一个字符；\n2. **删除**任意一个字符；\n3. 将任意一个字符**替换**为另一个字符。\n\n请用动态规划求出将 `A` 变换为 `B` 所需的**最少操作次数**。',
      input: '第一行一个字符串 `A`。\n\n第二行一个字符串 `B`。',
      output: '输出一个整数，表示最少编辑距离。',
      range: '`1 ≤ |A|, |B| ≤ 500`。',
      sampleNotes: [
        '`horse -> rorse -> rose -> ros`，共 3 次操作。',
        '两字符串完全相同，编辑距离为 0。',
        '经典用例 `intention -> execution` 最少需要 5 次编辑操作。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string A, B;
    if (!(cin >> A >> B)) return 0;
    int n = (int)A.size(), m = (int)B.size();
    vector<int> prev(m + 1), cur(m + 1);
    for (int j = 0; j <= m; ++j) prev[j] = j;
    for (int i = 1; i <= n; ++i) {
        cur[0] = i;
        for (int j = 1; j <= m; ++j) {
            if (A[i - 1] == B[j - 1]) cur[j] = prev[j - 1];
            else cur[j] = min(prev[j - 1], min(prev[j], cur[j - 1])) + 1;
        }
        prev.swap(cur);
    }
    cout << prev[m] << "\\n";
    return 0;
}`,
      hints: [
        '定义 `dp[i][j]` 为把 `A` 的前 `i` 个字符变成 `B` 的前 `j` 个字符的最少操作次数。',
        '边界：`dp[i][0] = i`（全删），`dp[0][j] = j`（全插）。',
        '若 `A[i-1] == B[j-1]` 则 `dp[i][j] = dp[i-1][j-1]`；否则取替换、删除、插入三者最小值加 1（可用滚动数组省空间）。',
      ],
      cases: [
        ['样例 1：经典 horse 到 ros', 'horse\nros'],
        ['样例 2：完全相同串', 'algorithm\nalgorithm'],
        ['样例 3：经典 intention 转换', 'intention\nexecution'],
        ['测试点 4：单字符替换', 'a\nb'],
        ['测试点 5：完全无公共字符', 'aaaa\nbbbb'],
        ['测试点 6：长度悬殊纯插入', 'a\nabcdefghij'],
        ['测试点 7：反转字符串', 'abcdefg\ngfedcba'],
        ['测试点 8：20x25 小字母表', makeEditCase(20, 25, 'abc')],
        ['测试点 9：40x35 中字母表', makeEditCase(40, 35, 'abcdef')],
        ['测试点 10：80x80 随机全字母', makeEditCase(80, 80, 'abcdefghijklmnopqrstuvwxyz')],
        ['测试点 11：150x120 相似构造', (() => {
          const base = rng.str(140, 'abcd');
          let b = base;
          for (let i = 0; i < 20; i++) {
            const p = rng.int(0, b.length - 1);
            b = b.slice(0, p) + 'e' + b.slice(p + 1);
          }
          return `${base}\n${b}`;
        })()],
        ['测试点 12：250x250 随机', makeEditCase(250, 250, 'abcde')],
        ['测试点 13：380x400 较大规模', makeEditCase(380, 400, 'abcdefg')],
        ['测试点 14：500x500 极限压测', makeEditCase(500, 500, 'abcdefghij')],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-5-p3');
    const makeLcsCase = (la, lb, alpha) => `${rng.str(la, alpha)}\n${rng.str(lb, alpha)}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-5', partNo: 3, grade: 6,
      title: '线性与状态机 DP：最长公共子序列长度',
      desc: '给定两个仅含英文字母的字符串 `A` 和 `B`（区分大小写）。\n\n子序列是指从原字符串中删除零个或多个字符但不改变其余字符相对顺序所得到的新字符串。请你使用动态规划求出 `A` 和 `B` 的**最长公共子序列（LCS）的长度**。',
      input: '第一行一个字符串 `A`。\n\n第二行一个字符串 `B`。',
      output: '输出一个整数，表示最长公共子序列长度。',
      range: '`1 ≤ |A|, |B| ≤ 800`。',
      sampleNotes: [
        '最长公共子序列为 `ace`，长度为 3。',
        '两个字符串没有共同字符，长度为 0。',
        '完全相同的字符串 LCS 等于其自身长度 4。',
        '区分大小写时 `AbCd` 与 `aBcD` 无任何相同字符，长度为 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string A, B;
    if (!(cin >> A >> B)) return 0;
    int n = (int)A.size(), m = (int)B.size();
    vector<int> prev(m + 1, 0), cur(m + 1, 0);
    for (int i = 1; i <= n; ++i) {
        for (int j = 1; j <= m; ++j) {
            if (A[i - 1] == B[j - 1]) cur[j] = prev[j - 1] + 1;
            else cur[j] = max(prev[j], cur[j - 1]);
        }
        prev.swap(cur);
    }
    cout << prev[m] << "\\n";
    return 0;
}`,
      hints: [
        '定义 `dp[i][j]` 为 `A[0..i-1]` 与 `B[0..j-1]` 的最长公共子序列长度。',
        '若 `A[i-1] == B[j-1]`，则 `dp[i][j] = dp[i-1][j-1] + 1`；否则取 `max(dp[i-1][j], dp[i][j-1])`。',
        '注意本题区分大小写，使用滚动数组可以将空间优化到 `O(|B|)`。',
      ],
      cases: [
        ['样例 1：经典子序列 ace', 'abcde\nace'],
        ['样例 2：无公共字符', 'abc\ndef'],
        ['样例 3：完全相同串', 'zxyw\nzxyw'],
        ['样例 4：大小写敏感判零', 'AbCd\naBcD'],
        ['测试点 5：单字符匹配', 'x\naxbxc'],
        ['测试点 6：重复字符密集', 'aaaaabbbbb\nbbbaaaaa'],
        ['测试点 7：反转字符串', 'abcdefghij\njihgfedcba'],
        ['测试点 8：20x25 小字母表', makeLcsCase(20, 25, 'abc')],
        ['测试点 9：40x50 含大小写', makeLcsCase(40, 50, 'abAB')],
        ['测试点 10：80x80 随机全字母', makeLcsCase(80, 80, 'abcdef')],
        ['测试点 11：150x160 相似串', (() => {
          const base = rng.str(150, 'abcd');
          const b = base.split('').filter(() => rng.bool(0.75)).join('') + rng.str(30, 'abcd');
          return `${base}\n${b}`;
        })()],
        ['测试点 12：250x250 二元串', makeLcsCase(250, 250, '01'.replace('01', 'ab'))],
        ['测试点 13：380x400 混合串', makeLcsCase(380, 400, 'abcdeABC')],
        ['测试点 14：500x500 随机', makeLcsCase(500, 500, 'abcdef')],
        ['测试点 15：650x650 随机', makeLcsCase(650, 650, 'abcdefgh')],
        ['测试点 16：800x800 极限压测', makeLcsCase(800, 800, 'abcdefghij')],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-5-p4');
    const makeWildMatch = (len, starCnt, qCnt, alpha, forceYes) => {
      const s = rng.str(len, alpha);
      let p = '';
      if (forceYes) {
        let idx = 0;
        while (idx < len) {
          if (rng.bool(starCnt / len)) {
            const skip = rng.int(0, Math.min(8, len - idx));
            p += '*';
            idx += skip;
          } else if (rng.bool(qCnt / len)) {
            p += '?';
            idx++;
          } else {
            p += s[idx];
            idx++;
          }
        }
        if (p === '') p = '*';
      } else {
        p = s.split('').map((ch) => (rng.bool(0.08) ? '*' : (rng.bool(0.08) ? '?' : ch))).join('');
        const pos = rng.int(0, p.length - 1);
        const bad = alpha[(alpha.indexOf(s[pos % s.length]) + 1) % alpha.length];
        p = p.slice(0, pos) + bad + p.slice(pos + 1);
        if (!p.includes(bad)) p += bad;
        p = p.replace(/\*/g, () => (rng.bool(0.7) ? '' : '*'));
        if (p === '') p = bad;
      }
      return `${s}\n${p}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-5', partNo: 4, grade: 6,
      title: '线性与状态机 DP：通配符动态匹配',
      desc: '给定一个文本串 `S`（仅含小写英文字母）和一个模式串 `P`（含小写英文字母、`?` 和 `*`）。\n\n通配符规则如下：\n- `?` 可以匹配**恰好一个**任意字符；\n- `*` 可以匹配**零个或多个**任意字符（包括空串）。\n\n请你使用动态规划判断模式串 `P` 能否**完整匹配整个文本串 `S`**，能则输出 `YES`，否则输出 `NO`。',
      input: '第一行一个非空字符串 `S`。\n\n第二行一个非空字符串 `P`。',
      output: '输出 `YES` 或 `NO`。',
      range: '`1 ≤ |S|, |P| ≤ 500`。',
      sampleNotes: [
        '`*` 匹配空串或任意子串，因此 `a*b` 完整匹配 `acccb`。',
        '`?` 必须匹配恰好 1 个字符，`a?c` 不能匹配 `ac`。',
        '连续 `***` 与单个 `*` 等价，可以匹配任意字符串。',
        '`a*b*c` 无法匹配以 `d` 结尾的 `abbd`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string S, P;
    if (!(cin >> S >> P)) return 0;
    int n = (int)S.size(), m = (int)P.size();
    vector<vector<char>> dp(n + 1, vector<char>(m + 1, 0));
    dp[0][0] = 1;
    for (int j = 1; j <= m; ++j) {
        if (P[j - 1] == '*') dp[0][j] = dp[0][j - 1];
    }
    for (int i = 1; i <= n; ++i) {
        for (int j = 1; j <= m; ++j) {
            if (P[j - 1] == '*') {
                dp[i][j] = (dp[i - 1][j] || dp[i][j - 1]) ? 1 : 0;
            } else if (P[j - 1] == '?' || P[j - 1] == S[i - 1]) {
                dp[i][j] = dp[i - 1][j - 1];
            }
        }
    }
    cout << (dp[n][m] ? "YES\\n" : "NO\\n");
    return 0;
}`,
      hints: [
        '定义 `dp[i][j]` 表示 `S` 的前 `i` 个字符能否被 `P` 的前 `j` 个字符完整匹配。',
        '初始化 `dp[0][0] = true`；对于 `i = 0`，只有前缀全是 `*` 才能使 `dp[0][j] = true`。',
        '若 `P[j-1] == \'*\'`，则 `dp[i][j] = dp[i-1][j] || dp[i][j-1]`（分别表示 `*` 匹配至少 1 字符或空串）。',
      ],
      cases: [
        ['样例 1：星号匹配多字符', 'acccb\na*b'],
        ['样例 2：问号不能匹配空', 'ac\na?c'],
        ['样例 3：全星号万能匹配', 'hello\n***'],
        ['样例 4：末尾字符不匹配', 'abbd\na*b*c'],
        ['测试点 5：星号匹配空串', 'ab\na*b'],
        ['测试点 6：连续问号等长匹配', 'xyz\n???'],
        ['测试点 7：问号长度不符', 'xyz\n??'],
        ['测试点 8：首尾星号子串定位', 'xxabcxx\n*abc*'],
        ['测试点 9：经典回溯爆炸反例 NO', 'a'.repeat(40) + 'b\n' + '*a'.repeat(12) + '*c'],
        ['测试点 10：经典回溯爆炸反例 YES', 'a'.repeat(40) + 'b\n' + '*a'.repeat(12) + '*b'],
        ['测试点 11：30 长随机匹配 YES', makeWildMatch(30, 4, 3, 'abc', true)],
        ['测试点 12：40 长随机失配 NO', 'abc'.repeat(15) + 'z\n*ab*ab*ab*y'],
        ['测试点 13：80 长多通配符 YES', makeWildMatch(80, 10, 8, 'abcd', true)],
        ['测试点 14：120 长后缀失配 NO', rng.str(120, 'abc') + 'x\n*' + rng.str(10, 'ab') + '*z'],
        ['测试点 15：200 长匹配 YES', makeWildMatch(200, 20, 15, 'abcde', true)],
        ['测试点 16：300 长极端星号 NO', 'a'.repeat(300) + '\n' + 'a*'.repeat(60) + 'b'],
        ['测试点 17：400 长多问号 YES', makeWildMatch(400, 30, 40, 'abcdef', true)],
        ['测试点 18：500 长极限压测', 'ab'.repeat(250) + '\n' + '*ab*'.repeat(40) + '*'],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-5-p5');
    const makeStockCase = (n, lo, hi) => `${n}\n${rng.arr(n, lo, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-5', partNo: 5, grade: 6,
      title: '线性与状态机 DP：含冷冻期股票交易',
      desc: '给定连续 `n` 天某只股票的价格 `p[1..n]`。你可以完成尽可能多次买卖，但须遵守以下规则：\n- 同一天内**最多只能持有一股**股票（再次买入前必须先卖出）；\n- 卖出股票后的**次日为冷冻期**，冷冻期内不能买入股票（但可以在后天及以后再次买入）；\n- 交易无手续费。\n\n请使用状态机 DP 计算可以获得的最大总利润。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个非负整数 `p[1..n]`。',
      output: '输出一个整数，表示最大总利润。',
      range: '`1 ≤ n ≤ 2000`，`0 ≤ p[i] ≤ 10^9`。',
      sampleNotes: [
        '第 1 天买、第 2 天卖（利润 1），第 3 天冷冻，第 4 天买、第 5 天卖（利润 2），总利润 3。',
        '只有 1 天无法完成买卖，利润为 0。',
        '价格严格递减，不进行任何交易，利润 0。',
        '第 1 天买第 3 天卖利润 4，总比其他方案更优。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> p(n);
    for (int i = 0; i < n; ++i) cin >> p[i];
    long long hold = -p[0];
    long long sold = -4000000000000000000LL;
    long long rest = 0;
    for (int i = 1; i < n; ++i) {
        long long nHold = max(hold, rest - p[i]);
        long long nSold = hold + p[i];
        long long nRest = max(rest, sold);
        hold = nHold;
        sold = nSold;
        rest = nRest;
    }
    cout << max(sold, rest) << "\\n";
    return 0;
}`,
      hints: [
        '每天结束时有三种互斥状态：`hold`（持股）、`sold`（当天刚卖出，明天处于冷冻期）、`rest`（未持股且非冷冻期，明天可买）。',
        '转移方程：`hold\' = max(hold, rest - p[i])`；`sold\' = hold + p[i]`；`rest\' = max(rest, sold)`。',
        '初始第 1 天 `hold = -p[0], sold = -INF, rest = 0`，答案取最后一天 `max(sold, rest)`，全程用 `long long`。',
      ],
      cases: [
        ['样例 1：经典冷冻期交易', '5\n1 2 3 0 2'],
        ['样例 2：单天无交易', '1\n100'],
        ['样例 3：单调递减零利润', '5\n9 7 5 3 1'],
        ['样例 4：三天单调递增', '3\n1 2 5'],
        ['测试点 5：全相等价格', '6\n50 50 50 50 50 50'],
        ['测试点 6：双波峰隔冷冻期', '6\n1 5 2 8 1 9'],
        ['测试点 7：连续大幅震荡', '8\n1 10 2 20 3 30 4 40'],
        ['测试点 8：零元购入极高卖出', '4\n0 1000000000 0 1000000000'],
        ['测试点 9：10 天随机', makeStockCase(10, 0, 100)],
        ['测试点 10：20 天随机', makeStockCase(20, 0, 500)],
        ['测试点 11：40 天先跌后涨', (() => {
          const a = [];
          for (let i = 0; i < 20; i++) a.push(1000 - i * 40);
          for (let i = 0; i < 20; i++) a.push(200 + i * 50);
          return `40\n${a.join(' ')}`;
        })()],
        ['测试点 12：60 天随机大价', makeStockCase(60, 0, 100000)],
        ['测试点 13：100 天锯齿波', `100\n${Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? rng.int(0, 100) : rng.int(900, 1000))).join(' ')}`],
        ['测试点 14：200 天随机', makeStockCase(200, 0, 10000000)],
        ['测试点 15：350 天随机', makeStockCase(350, 0, 100000000)],
        ['测试点 16：500 天大值域', makeStockCase(500, 0, 1000000000)],
        ['测试点 17：800 天随机', makeStockCase(800, 0, 1000000000)],
        ['测试点 18：1200 天随机', makeStockCase(1200, 0, 1000000000)],
        ['测试点 19：1600 天极端震荡', `1600\n${Array.from({ length: 1600 }, (_, i) => (i % 3 === 0 ? 0 : 1000000000)).join(' ')}`],
        ['测试点 20：2000 天极限压测', makeStockCase(2000, 0, 1000000000)],
      ],
    }));
  }

  // =========================================================================
  // 6. g6-bfs-grid-6 (图论基础与判定)
  // =========================================================================
  {
    const rng = makeRng('g6-bfs-grid-6-p1');
    const makeBipGraph = (n, m) => {
      const side = Array.from({ length: n + 1 }, () => rng.int(0, 1));
      const seen = new Set();
      const edges = [];
      let guard = 0;
      while (edges.length < m && guard < m * 20 + 200) {
        guard++;
        const u = rng.int(1, n), v = rng.int(1, n);
        if (u === v || side[u] === side[v]) continue;
        const k = u < v ? `${u}-${v}` : `${v}-${u}`;
        if (seen.has(k)) continue;
        seen.add(k);
        edges.push([u, v]);
      }
      return `${n} ${edges.length}${edges.length ? '\n' + edgesStr(edges) : ''}`;
    };
    const makeNonBipGraph = (n, m) => {
      const edges = rng.graph(n, m, { connected: false });
      const seen = new Set(edges.map(([u, v]) => (u < v ? `${u}-${v}` : `${v}-${u}`)));
      const a = 1, b = 2, c = Math.min(n, 3);
      for (const [u, v] of [[a, b], [b, c], [a, c]]) {
        const k = u < v ? `${u}-${v}` : `${v}-${u}`;
        if (!seen.has(k) && u !== v) { seen.add(k); edges.push([u, v]); }
      }
      return `${n} ${edges.length}\n${edgesStr(edges)}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-6', partNo: 1, grade: 6,
      title: '图论基础与判定：二分图染色与计数',
      desc: '给定一个包含 `n` 个点、`m` 条边的无向简单图（图可能**不连通**）。\n\n如果可以将所有节点染成黑、白两色，使得任意一条边的两个端点颜色不同，则该图为**二分图**。请判断它是否为二分图：\n- 若不是，输出 `NO`；\n- 若是，第一行输出 `YES`，第二行输出在所有合法染色方案中，**黑色节点总数的最大值**（每个连通块可独立决定哪一侧染成黑色）。',
      input: '第一行两个整数 `n m`。\n\n接下来 `m` 行，每行两个整数 `u v`，表示一条无向边。',
      output: '若不是二分图，输出 `NO`；否则输出两行：第一行 `YES`，第二行一个整数表示最大黑色节点数。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ m ≤ 2000`。',
      sampleNotes: [
        '4 个点构成偶环，是二分图，两侧各 2 点，最大黑点数为 2。',
        '3 个点构成奇环（三角形），不是二分图，输出 NO。',
        '零边图每个孤立点都可染黑，共 5 个黑点。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> g(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    vector<int> col(n + 1, -1);
    int maxBlack = 0;
    for (int s = 1; s <= n; ++s) {
        if (col[s] != -1) continue;
        int cnt[2] = {0, 0};
        queue<int> q;
        col[s] = 0;
        cnt[0] = 1;
        q.push(s);
        while (!q.empty()) {
            int u = q.front();
            q.pop();
            for (size_t i = 0; i < g[u].size(); ++i) {
                int v = g[u][i];
                if (col[v] == -1) {
                    col[v] = col[u] ^ 1;
                    ++cnt[col[v]];
                    q.push(v);
                } else if (col[v] == col[u]) {
                    cout << "NO\\n";
                    return 0;
                }
            }
        }
        maxBlack += max(cnt[0], cnt[1]);
    }
    cout << "YES\\n" << maxBlack << "\\n";
    return 0;
}`,
      hints: [
        '图可能不连通，外层必须循环枚举所有节点 `1..n`，对未染色节点启动 BFS 染色。',
        '每条边若两端颜色相同则立即判定非二分图并输出 `NO`。',
        '每个连通块分别统计两种颜色的数量 `cnt[0]` 和 `cnt[1]`，将 `max(cnt[0], cnt[1])` 累加得到最大黑点数。',
      ],
      cases: [
        ['样例 1：偶环二分图', '4 4\n1 2\n2 3\n3 4\n4 1'],
        ['样例 2：奇环非二分图', '3 3\n1 2\n2 3\n3 1'],
        ['样例 3：零边全孤立点', '5 0'],
        ['测试点 4：非连通含奇环', '6 5\n1 2\n4 5\n5 6\n6 4\n2 3'],
        ['测试点 5：非连通纯二分', '7 5\n1 2\n1 3\n4 5\n5 6\n6 7'],
        ['测试点 6：星形图全叶染黑', '6 5\n1 2\n1 3\n1 4\n1 5\n1 6'],
        ['测试点 7：15 点随机二分', makeBipGraph(15, 25)],
        ['测试点 8：30 点随机非二分', makeNonBipGraph(30, 50)],
        ['测试点 9：80 点随机二分', makeBipGraph(80, 180)],
        ['测试点 10：200 点树必二分', `200 199\n${edgesStr(rng.tree(200, 'random'))}`],
        ['测试点 11：500 点含奇环', makeNonBipGraph(500, 900)],
        ['测试点 12：1000 点二分压测', makeBipGraph(1000, 1800)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-6-p2');
    const makeEulerCircuit = (n, extraWalk) => {
      const edges = [];
      let cur = 1;
      for (let i = 0; i < extraWalk; i++) {
        let nxt = rng.int(1, n);
        if (nxt === cur && n > 1) nxt = (cur % n) + 1;
        edges.push([cur, nxt]);
        cur = nxt;
      }
      if (cur !== 1) edges.push([cur, 1]);
      return `${n} ${edges.length}\n${edgesStr(edges)}`;
    };
    const makeEulerPath = (n, extraWalk) => {
      const edges = [];
      let cur = 1;
      for (let i = 0; i < extraWalk; i++) {
        let nxt = rng.int(1, n);
        if (nxt === cur && n > 1) nxt = (cur % n) + 1;
        edges.push([cur, nxt]);
        cur = nxt;
      }
      if (cur === 1) edges.push([1, 2]);
      return `${n} ${edges.length}\n${edgesStr(edges)}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-6', partNo: 2, grade: 6,
      title: '图论基础与判定：无向图欧拉性判定',
      desc: '给定一个包含 `n` 个点、`m` 条边的无向图（**允许存在重边、自环和孤立点**）。\n\n请你判断该图是否存在欧拉回路或欧拉路径（经过每条边恰好一次）：\n- 若存在**欧拉回路**（起终点相同），输出 `CIRCUIT`（若 `m = 0` 也规定输出 `CIRCUIT`）；\n- 若不存在欧拉回路，但存在**欧拉路径**（起终点不同），输出 `PATH`；\n- 否则输出 `NONE`。',
      input: '第一行两个整数 `n m`。\n\n接下来 `m` 行，每行两个整数 `u v`，表示一条无向边。',
      output: '输出 `CIRCUIT`、`PATH` 或 `NONE`。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ m ≤ 2000`。',
      sampleNotes: [
        '三角形所有点度数为 2 且连通，存在欧拉回路，输出 CIRCUIT。',
        '3 个点的链仅端点 1 与 3 的度数为奇数（均为 1），存在欧拉路径，输出 PATH。',
        '两条边分散在两个独立连通块中，既无回路也无路径，输出 NONE。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int fa[1005];
int findp(int x) { return fa[x] == x ? x : fa[x] = findp(fa[x]); }
void unite(int a, int b) {
    a = findp(a); b = findp(b);
    if (a != b) fa[a] = b;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    if (m == 0) {
        cout << "CIRCUIT\\n";
        return 0;
    }
    for (int i = 1; i <= n; ++i) fa[i] = i;
    vector<int> deg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        ++deg[u];
        ++deg[v];
        unite(u, v);
    }
    int root = -1;
    int odd = 0;
    for (int i = 1; i <= n; ++i) {
        if (deg[i] == 0) continue;
        if (root == -1) root = findp(i);
        else if (findp(i) != root) {
            cout << "NONE\\n";
            return 0;
        }
        if (deg[i] & 1) ++odd;
    }
    if (odd == 0) cout << "CIRCUIT\\n";
    else if (odd == 2) cout << "PATH\\n";
    else cout << "NONE\\n";
    return 0;
}`,
      hints: [
        '使用并查集判断所有度数 `> 0` 的顶点（即有边相连的点，忽略孤立点）是否处于同一连通块。',
        '每读入一条边 `(u, v)` 都执行 `deg[u]++` 和 `deg[v]++`，这样自环会自动给度数加 2，完全符合欧拉图定义。',
        '连通前提下：奇度点个数 `0` → `CIRCUIT`，`2` → `PATH`，其他情况 → `NONE`。',
      ],
      cases: [
        ['样例 1：三角形欧拉回路', '3 3\n1 2\n2 3\n3 1'],
        ['样例 2：链状欧拉路径', '3 2\n1 2\n2 3'],
        ['样例 3：不连通双边无解', '4 2\n1 2\n3 4'],
        ['测试点 4：零边特判回路', '5 0'],
        ['测试点 5：单点自环回路', '3 1\n2 2'],
        ['测试点 6：双点重边回路', '2 2\n1 2\n1 2'],
        ['测试点 7：双点三重边路径', '2 3\n1 2\n1 2\n1 2'],
        ['测试点 8：四个奇度点无解', '4 3\n1 2\n1 3\n1 4'],
        ['测试点 9：两分离偶环不连通', '6 6\n1 2\n2 3\n3 1\n4 5\n5 6\n6 4'],
        ['测试点 10：随机回路 20 点', makeEulerCircuit(20, 60)],
        ['测试点 11：随机路径 30 点', makeEulerPath(30, 80)],
        ['测试点 12：随机无解 50 点', `50 120\n${edgesStr(rng.graph(50, 120, { connected: true }))}`],
        ['测试点 13：大回路 400 点', makeEulerCircuit(400, 1200)],
        ['测试点 14：大路径 800 点', makeEulerPath(800, 1500)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-6-p3');
    const makeDag = (n, m) => {
      const edges = rng.dag(n, m);
      return `${n} ${edges.length}${edges.length ? '\n' + edgesStr(edges) : ''}`;
    };
    const makeCyclic = (n, m) => {
      const edges = rng.dag(n, Math.max(0, m - 1));
      const a = rng.int(1, n - 1), b = rng.int(a + 1, n);
      edges.push([b, a]);
      return `${n} ${edges.length}\n${edgesStr(edges)}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-6', partNo: 3, grade: 6,
      title: '图论基础与判定：有向图环路检测',
      desc: '给定一个包含 `n` 个点、`m` 条边的有向图（允许存在自环、重边及不连通分量）。\n\n请你使用**拓扑排序（Kahn 算法）**或三色 DFS 判断图中是否存在**至少一个有向环**。存在有向环输出 `YES`，无环（即为 DAG）输出 `NO`。',
      input: '第一行两个整数 `n m`。\n\n接下来 `m` 行，每行两个整数 `u v`，表示一条从 `u` 指向 `v` 的有向边。',
      output: '存在有向环输出 `YES`，否则输出 `NO`。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ m ≤ 2000`。',
      sampleNotes: [
        '`1 -> 2 -> 3 -> 1` 形成有向环，输出 YES。',
        '所有边都从编号小指向编号大，无环，输出 NO。',
        '存在自环 `2 -> 2`，视为长度为 1 的有向环，输出 YES。',
        '无任何边，不存在环，输出 NO。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> g(n + 1);
    vector<int> indeg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        ++indeg[v];
    }
    queue<int> q;
    for (int i = 1; i <= n; ++i) {
        if (indeg[i] == 0) q.push(i);
    }
    int visited = 0;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        ++visited;
        for (size_t i = 0; i < g[u].size(); ++i) {
            int v = g[u][i];
            if (--indeg[v] == 0) q.push(v);
        }
    }
    cout << (visited < n ? "YES\\n" : "NO\\n");
    return 0;
}`,
      hints: [
        '使用 Kahn 拓扑排序可以完全避免递归栈溢出，且天然支持重边、自环与不连通图。',
        '初始把所有入度为 `0` 的节点入队，不断弹出并把出边指向节点的入度减 1，若减到 `0` 就入队。',
        '最后检查出队节点总数 `visited`：若 `visited < n` 说明存在无法消除的环，输出 `YES`，否则 `NO`。',
      ],
      cases: [
        ['样例 1：三点有向环', '3 3\n1 2\n2 3\n3 1'],
        ['样例 2：链式 DAG 无环', '4 3\n1 2\n2 3\n3 4'],
        ['样例 3：含自环有向图', '3 1\n2 2'],
        ['样例 4：零边无环图', '5 0'],
        ['测试点 5：两点互指成环', '2 2\n1 2\n2 1'],
        ['测试点 6：重边但无环', '3 4\n1 2\n1 2\n2 3\n1 3'],
        ['测试点 7：非连通局部成环', '6 5\n1 2\n2 3\n4 5\n5 6\n6 4'],
        ['测试点 8：菱形 DAG 无环', '4 4\n1 2\n1 3\n2 4\n3 4'],
        ['测试点 9：15 点随机 DAG', makeDag(15, 30)],
        ['测试点 10：25 点含回边成环', makeCyclic(25, 45)],
        ['测试点 11：60 点随机 DAG', makeDag(60, 120)],
        ['测试点 12：120 点长环', (() => {
          const n = 120;
          const edges = [];
          for (let i = 1; i < n; i++) edges.push([i, i + 1]);
          edges.push([n, 1]);
          return `${n} ${edges.length}\n${edgesStr(edges)}`;
        })()],
        ['测试点 13：250 点随机 DAG', makeDag(250, 500)],
        ['测试点 14：400 点局部有环', makeCyclic(400, 800)],
        ['测试点 15：700 点 DAG 压测', makeDag(700, 1400)],
        ['测试点 16：1000 点极限有环', makeCyclic(1000, 1800)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-6-p4');
    const makeBridgeCase = (n, m, connected = false, multiProb = 0) => {
      const edges = rng.graph(n, m, { connected });
      if (multiProb > 0 && edges.length > 0) {
        const extra = Math.max(1, Math.floor(edges.length * multiProb));
        for (let i = 0; i < extra && edges.length < 2000; i++) {
          const e = edges[rng.int(0, edges.length - 1)];
          edges.push([e[0], e[1]]);
        }
      }
      return `${n} ${edges.length}${edges.length ? '\n' + edgesStr(edges) : ''}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-6', partNo: 4, grade: 6,
      title: '图论基础与判定：无向图割边数量统计',
      desc: '给定一个包含 `n` 个点、`m` 条边的无向图（可能**不连通**，可能包含**重边**，不含自环）。\n\n如果删除某一条边后，图中原本连通的两个端点变得不再连通（即连通块数量增加），则称这条边为**桥（割边）**。注意：如果两个端点之间存在重边，则这些重边均**不是**割边。\n\n请你使用 **Tarjan 算法**求出图中割边的总数量。',
      input: '第一行两个整数 `n m`。\n\n接下来 `m` 行，每行两个整数 `u v`，表示一条无向边。',
      output: '输出一个整数，表示割边（桥）的总数。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ m ≤ 2000`。',
      sampleNotes: [
        '4 个点的链所有 3 条边都是割边。',
        '三角形任意删一条边仍连通，割边数为 0。',
        '重边 `(1,2)` 互相替代不是割边，只有 `(2,3)` 是割边。',
        '两个三角形之间由一条桥边 `(3,4)` 相连，割边数为 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
vector<pair<int, int>> g[MAXN];
int dfn[MAXN], low[MAXN], timerCnt = 0, bridges = 0;

void tarjan(int u, int inEdge) {
    dfn[u] = low[u] = ++timerCnt;
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i].first, id = g[u][i].second;
        if (id == inEdge) continue;
        if (!dfn[v]) {
            tarjan(v, id);
            low[u] = min(low[u], low[v]);
            if (low[v] > dfn[u]) ++bridges;
        } else {
            low[u] = min(low[u], dfn[v]);
        }
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= m; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(make_pair(v, i));
        g[v].push_back(make_pair(u, i));
    }
    for (int i = 1; i <= n; ++i) {
        if (!dfn[i]) tarjan(i, -1);
    }
    cout << bridges << "\\n";
    return 0;
}`,
      hints: [
        '用时间戳 `dfn[u]` 和最小可达时间戳 `low[u]` 进行 Tarjan DFS；由于图可能不连通，需遍历所有未访问起点。',
        '为正确处理重边，必须记录**来边编号** `inEdge` 而非父节点编号，遇到另一条重边时照常更新 `low[u]`。',
        '对树边 `(u, v)`，当且仅当 `low[v] > dfn[u]` 时该边是割边（桥）。',
      ],
      cases: [
        ['样例 1：链状图全为割边', '4 3\n1 2\n2 3\n3 4'],
        ['样例 2：三角形无割边', '3 3\n1 2\n2 3\n3 1'],
        ['样例 3：重边消除桥属性', '3 3\n1 2\n1 2\n2 3'],
        ['样例 4：双环桥接结构', '6 7\n1 2\n2 3\n3 1\n3 4\n4 5\n5 6\n6 4'],
        ['测试点 5：零边无割边', '5 0'],
        ['测试点 6：单边即桥', '2 1\n1 2'],
        ['测试点 7：双点重边无桥', '2 2\n1 2\n1 2'],
        ['测试点 8：非连通含孤桥', '7 5\n1 2\n2 3\n3 1\n4 5\n6 7'],
        ['测试点 9：15 点随机图', makeBridgeCase(15, 22, true, 0)],
        ['测试点 10：25 点带重边', makeBridgeCase(25, 35, false, 0.25)],
        ['测试点 11：50 点树全为桥', `50 49\n${edgesStr(rng.tree(50, 'random'))}`],
        ['测试点 12：80 点随机稀疏', makeBridgeCase(80, 95, false, 0.1)],
        ['测试点 13：150 点稠密无桥', makeBridgeCase(150, 450, true, 0)],
        ['测试点 14：250 点带重边', makeBridgeCase(250, 320, false, 0.2)],
        ['测试点 15：400 点随机稀疏', makeBridgeCase(400, 480, false, 0.05)],
        ['测试点 16：600 点链式压测', `600 599\n${edgesStr(rng.tree(600, 'chain'))}`],
        ['测试点 17：800 点随机图', makeBridgeCase(800, 1000, false, 0.1)],
        ['测试点 18：1000 点极限规模', makeBridgeCase(1000, 1300, false, 0.1)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-6-p5');
    const makeCutCase = (n, m, connected = false) => {
      const edges = rng.graph(n, m, { connected });
      return `${n} ${edges.length}${edges.length ? '\n' + edgesStr(edges) : ''}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-6', partNo: 5, grade: 6,
      title: '图论基础与判定：无向图割点数量与和',
      desc: '给定一个包含 `n` 个点、`m` 条边的无向图（可能**不连通**，可能包含重边或自环）。\n\n如果删除某个节点（及其所有关联边）后，图中连通块的数量**严格增加**，则称该节点为**割点（关节点）**。\n\n请你使用 **Tarjan 算法**求出图中所有割点的**数量**以及这些割点的**编号之和**（若没有割点，输出 `0 0`）。',
      input: '第一行两个整数 `n m`。\n\n接下来 `m` 行，每行两个整数 `u v`，表示一条无向边。',
      output: '输出一行两个整数：割点数量与割点编号之和。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ m ≤ 2000`。',
      sampleNotes: [
        '4 个点的链中节点 2 与 3 是割点，共 2 个，编号和 5。',
        '三角形无割点，输出 `0 0`。',
        '星形图只有中心节点 1 是割点，编号和 1。',
        '两个三角形共享节点 3，只有 3 是割点，编号和 3。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
vector<int> g[MAXN];
int dfn[MAXN], low[MAXN], timerCnt = 0;
char isCut[MAXN];

void tarjan(int u, bool isRoot) {
    dfn[u] = low[u] = ++timerCnt;
    int child = 0;
    for (size_t i = 0; i < g[u].size(); ++i) {
        int v = g[u][i];
        if (!dfn[v]) {
            ++child;
            tarjan(v, false);
            low[u] = min(low[u], low[v]);
            if (!isRoot && low[v] >= dfn[u]) isCut[u] = 1;
        } else {
            low[u] = min(low[u], dfn[v]);
        }
    }
    if (isRoot && child >= 2) isCut[u] = 1;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        if (u == v) continue;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    for (int i = 1; i <= n; ++i) {
        if (!dfn[i]) tarjan(i, true);
    }
    int cnt = 0;
    long long sumId = 0;
    for (int i = 1; i <= n; ++i) {
        if (isCut[i]) {
            ++cnt;
            sumId += i;
        }
    }
    cout << cnt << " " << sumId << "\\n";
    return 0;
}`,
      hints: [
        '根节点判定规则与非根节点不同：DFS 树根节点 `u` 当且仅当有 **至少 2 棵 DFS 子树**（`child >= 2`）时才是割点。',
        '非根节点 `u` 只要存在一个孩子 `v` 满足 `low[v] >= dfn[u]`，就是割点。',
        '同一个割点可能被多个孩子满足条件，因此要用布尔数组 `isCut[u]` 去重后再统计数量与编号和。',
      ],
      cases: [
        ['样例 1：链状图双割点', '4 3\n1 2\n2 3\n3 4'],
        ['样例 2：三角形无割点', '3 3\n1 2\n2 3\n3 1'],
        ['样例 3：星形图中心割点', '5 4\n1 2\n1 3\n1 4\n1 5'],
        ['样例 4：蝴蝶结共享割点', '5 6\n1 2\n2 3\n3 1\n3 4\n4 5\n5 3'],
        ['测试点 5：零边无割点', '5 0'],
        ['测试点 6：单边无割点', '2 1\n1 2'],
        ['测试点 7：带自环和重边', '4 6\n1 1\n1 2\n1 2\n2 3\n3 4\n4 4'],
        ['测试点 8：非连通多分块', '8 6\n1 2\n2 3\n4 5\n5 6\n6 7\n7 5'],
        ['测试点 9：6x6 完全图无割点', (() => {
          const e = [];
          for (let i = 1; i <= 6; i++) for (let j = i + 1; j <= 6; j++) e.push([i, j]);
          return `6 ${e.length}\n${edgesStr(e)}`;
        })()],
        ['测试点 10：15 点随机图', makeCutCase(15, 22, true)],
        ['测试点 11：25 点树形结构', `25 24\n${edgesStr(rng.tree(25, 'random'))}`],
        ['测试点 12：40 点随机稀疏', makeCutCase(40, 50, false)],
        ['测试点 13：80 点随机图', makeCutCase(80, 100, false)],
        ['测试点 14：150 点稠密图', makeCutCase(150, 400, true)],
        ['测试点 15：250 点随机图', makeCutCase(250, 320, false)],
        ['测试点 16：400 点链式压测', `400 399\n${edgesStr(rng.tree(400, 'chain'))}`],
        ['测试点 17：550 点随机稀疏', makeCutCase(550, 700, false)],
        ['测试点 18：700 点二叉树', `700 699\n${edgesStr(rng.tree(700, 'binary'))}`],
        ['测试点 19：850 点随机图', makeCutCase(850, 1100, false)],
        ['测试点 20：1000 点极限规模', makeCutCase(1000, 1300, false)],
      ],
    }));
  }

  // =========================================================================
  // 7. g6-bfs-grid-7 (六级综合算法专题)
  // =========================================================================
  {
    const rng = makeRng('g6-bfs-grid-7-p1');
    const makeKmpCase = (tLen, pLen, alpha, plant = true) => {
      const p = rng.str(pLen, alpha);
      let t = rng.str(tLen, alpha);
      if (plant && tLen >= pLen) {
        const cnt = rng.int(1, Math.max(1, Math.min(5, Math.floor(tLen / pLen))));
        for (let i = 0; i < cnt; i++) {
          const pos = rng.int(0, tLen - pLen);
          t = t.slice(0, pos) + p + t.slice(pos + pLen);
        }
      }
      return `${t}\n${p}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-7', partNo: 1, grade: 6,
      title: '六级综合算法专题：KMP 模式匹配定位',
      desc: '给定文本串 `T` 和模式串 `P`（均仅含小写英文字母）。请使用 **KMP 算法**统计模式串 `P` 在 `T` 中**所有出现位置的总数**（允许重叠出现），并输出**第一次出现的 1-based 起始位置**。\n\n如果 `P` 在 `T` 中从未出现，输出 `0 -1`。',
      input: '第一行文本串 `T`。\n\n第二行模式串 `P`。',
      output: '输出一行两个整数：出现总次数与首次出现位置（1-based）；未出现输出 `0 -1`。',
      range: '`1 ≤ |T|, |P| ≤ 5000`。',
      sampleNotes: [
        '`aba` 在 `ababa` 中重叠出现 2 次，起点分别为 1 和 3，首次位置为 1。',
        '`xyz` 未在 `abcdef` 中出现，输出 `0 -1`。',
        '单字符模式串在 `aaaaa` 中共出现 5 次，首次位置为 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string T, P;
    if (!(cin >> T >> P)) return 0;
    int n = (int)T.size(), m = (int)P.size();
    vector<int> pi(m, 0);
    for (int i = 1; i < m; ++i) {
        int j = pi[i - 1];
        while (j > 0 && P[i] != P[j]) j = pi[j - 1];
        if (P[i] == P[j]) ++j;
        pi[i] = j;
    }
    int cnt = 0, firstPos = -1;
    int j = 0;
    for (int i = 0; i < n; ++i) {
        while (j > 0 && T[i] != P[j]) j = pi[j - 1];
        if (T[i] == P[j]) ++j;
        if (j == m) {
            ++cnt;
            if (firstPos == -1) firstPos = i - m + 2;
            j = pi[j - 1];
        }
    }
    cout << cnt << " " << firstPos << "\\n";
    return 0;
}`,
      hints: [
        '先预处理模式串 `P` 的前缀函数 `pi[i]`，表示 `P[0..i]` 最长相等真前后缀的长度。',
        '匹配过程中每当 `j == m`（完整匹配），记录次数与首次 1-based 位置 `i - m + 2`，并令 `j = pi[j - 1]` 以支持重叠匹配。',
        '若模式串长度大于文本串或循环结束 `cnt == 0`，自然输出 `0 -1`。',
      ],
      cases: [
        ['样例 1：允许重叠匹配', 'ababa\naba'],
        ['样例 2：未找到模式串', 'abcdef\nxyz'],
        ['样例 3：全同字符计数', 'aaaaa\na'],
        ['测试点 4：模式串比文本长', 'abc\nabcd'],
        ['测试点 5：全同长重叠', 'a'.repeat(100) + '\n' + 'a'.repeat(20)],
        ['测试点 6：失配于最后一个字符', 'a'.repeat(50) + 'b\n' + 'a'.repeat(15) + 'b'],
        ['测试点 7：周期串重叠匹配', 'abababababab\nabab'],
        ['测试点 8：随机小串植入', makeKmpCase(60, 5, 'ab', true)],
        ['测试点 9：随机中串无命中', makeKmpCase(200, 12, 'abcdef', false)],
        ['测试点 10：千级二元重叠压测', 'ab'.repeat(500) + '\n' + 'ab'.repeat(50)],
        ['测试点 11：3000 长退化反例', 'a'.repeat(2999) + 'b\n' + 'a'.repeat(500) + 'b'],
        ['测试点 12：5000 长极限压测', makeKmpCase(5000, 80, 'abc', true)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-7-p2');
    const makeBstCase = (n, order = 'random') => {
      let arr = rng.sortedArr(n, 1, 1000000000, true);
      if (order === 'random') arr = rng.shuffle(arr);
      else if (order === 'desc') arr = arr.reverse();
      return `${n}\n${arr.join(' ')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-7', partNo: 2, grade: 6,
      title: '六级综合算法专题：二叉搜索树深度之和',
      desc: '有一棵初始为空的二叉搜索树（BST）。依次插入 `n` 个**互不相同**的整数 `a[1..n]`：\n- 若树为空，新节点作为根节点，深度为 `1`；\n- 否则从根节点出发比较：比当前节点小则向左子树走，比当前节点大则向右子树走，直到找到空位插入，新节点深度等于其父节点深度加 `1`。\n\n请计算插入全部 `n` 个节点后，**所有节点的深度之和**以及**整棵树的最大深度**。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个互不相同的整数 `a[1..n]`。',
      output: '输出一行两个整数：深度之和与最大深度。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ a[i] ≤ 10^9`。',
      sampleNotes: [
        '根为 5（深度 1），左子 3（深度 2），右子 7（深度 2），2 和 4 均在 3 下（深度 3）。深度和 `1+2+2+3+3=11`，最大深度 3。',
        '严格递增序列退化为右斜链，深度分别为 `1, 2, 3, 4`，深度和 10，最大深度 4。',
        '单节点深度和为 1，最大深度为 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    int val, l, r;
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<Node> tr(n + 1);
    int root = 0, idx = 0;
    long long sumDep = 0;
    int maxDep = 0;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        ++idx;
        tr[idx].val = x;
        tr[idx].l = tr[idx].r = 0;
        if (root == 0) {
            root = idx;
            sumDep += 1;
            maxDep = 1;
            continue;
        }
        int cur = root, dep = 1;
        while (true) {
            ++dep;
            if (x < tr[cur].val) {
                if (tr[cur].l == 0) { tr[cur].l = idx; break; }
                cur = tr[cur].l;
            } else {
                if (tr[cur].r == 0) { tr[cur].r = idx; break; }
                cur = tr[cur].r;
            }
        }
        sumDep += dep;
        if (dep > maxDep) maxDep = dep;
    }
    cout << sumDep << " " << maxDep << "\\n";
    return 0;
}`,
      hints: [
        '使用数组模拟二叉搜索树节点 `{val, l, r}`，采用迭代循环插入以避免极端斜链爆栈。',
        '每向下一层深度 `dep` 加 1，找到空位置挂接后立即累加进 `sumDep` 并更新 `maxDep`。',
        '当 `n = 1000` 退化为斜链时深度之和约为 `500500`，推荐使用 `long long` 存 `sumDep`。',
      ],
      cases: [
        ['样例 1：平衡五节点树', '5\n5 3 7 2 4'],
        ['样例 2：升序退化斜链', '4\n10 20 30 40'],
        ['样例 3：单节点特判', '1\n99'],
        ['测试点 4：降序退化左链', '5\n50 40 30 20 10'],
        ['测试点 5：完全平衡七节点', '7\n4 2 6 1 3 5 7'],
        ['测试点 6：交替锯齿插入', '8\n1 100 2 99 3 98 4 97'],
        ['测试点 7：15 节点随机', makeBstCase(15, 'random')],
        ['测试点 8：40 节点随机', makeBstCase(40, 'random')],
        ['测试点 9：80 节点升序链', makeBstCase(80, 'asc')],
        ['测试点 10：150 节点随机', makeBstCase(150, 'random')],
        ['测试点 11：300 节点降序链', makeBstCase(300, 'desc')],
        ['测试点 12：500 节点随机', makeBstCase(500, 'random')],
        ['测试点 13：800 节点随机', makeBstCase(800, 'random')],
        ['测试点 14：1000 节点极限斜链', makeBstCase(1000, 'asc')],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-7-p3');
    const makeXorCase = (n, k, hi) => `${n} ${k}\n${rng.arr(n, 0, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-7', partNo: 3, grade: 6,
      title: '六级综合算法专题：定长滑动窗口最大异或',
      desc: '给定一个长度为 `n` 的非负整数数组 `a[1..n]` 和一个窗口长度 `k`（`1 ≤ k ≤ n`）。\n\n请你使用**滑动窗口**（维护窗口内元素的按位异或值）求出所有长度为 `k` 的连续子数组中，**子数组按位异或和的最大值**。',
      input: '第一行两个整数 `n k`。\n\n第二行 `n` 个非负整数 `a[1..n]`。',
      output: '输出一个整数，表示最大定长窗口异或和。',
      range: '`1 ≤ k ≤ n ≤ 2000`，`0 ≤ a[i] ≤ 10^9`。',
      sampleNotes: [
        '长度为 2 的窗口异或依次为 `3^5=6`、`5^2=7`、`2^7=5`，最大值为 7。',
        '窗口长度为 1 时直接取数组最大值 9。',
        '窗口长度等于数组长度时输出所有元素的总异或和 `1^2^3 = 0`。',
        '相同元素成对抵消，`4^4=0`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<unsigned int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    unsigned int cur = 0;
    for (int i = 0; i < k; ++i) cur ^= a[i];
    unsigned int ans = cur;
    for (int i = k; i < n; ++i) {
        cur ^= a[i - k];
        cur ^= a[i];
        if (cur > ans) ans = cur;
    }
    cout << ans << "\\n";
    return 0;
}`,
      hints: [
        '利用异或的自反性 `x ^ x == 0`：窗口右移一格时，只需异或掉移出的左端点 `a[i-k]` 并异或进新右端点 `a[i]`。',
        '也可以用前缀异或 `px[i] = px[i-1] ^ a[i]` 计算窗口值 `px[i] ^ px[i-k]`。',
        '建议使用 `unsigned int` 存储异或值，保证处理接近 `10^9` 的整数时不会发生符号位问题。',
      ],
      cases: [
        ['样例 1：双元素窗口异或', '4 2\n3 5 2 7'],
        ['样例 2：单元素窗口取最大', '5 1\n2 9 4 1 6'],
        ['样例 3：全数组单一窗口', '3 3\n1 2 3'],
        ['样例 4：全相同偶数窗口归零', '4 2\n4 4 4 4'],
        ['测试点 5：全零数组', '6 3\n0 0 0 0 0 0'],
        ['测试点 6：全相同奇数窗口', '5 3\n7 7 7 7 7'],
        ['测试点 7：10 元素随机小值', makeXorCase(10, 4, 31)],
        ['测试点 8：20 元素窗口 5', makeXorCase(20, 5, 255)],
        ['测试点 9：40 元素大值域', makeXorCase(40, 8, 1000000)],
        ['测试点 10：80 元素窗口 1', makeXorCase(80, 1, 1000000000)],
        ['测试点 11：120 元素满窗', makeXorCase(120, 120, 1000000000)],
        ['测试点 12：200 元素随机', makeXorCase(200, 17, 1000000000)],
        ['测试点 13：400 元素随机', makeXorCase(400, 55, 1000000000)],
        ['测试点 14：700 元素大窗口', makeXorCase(700, 350, 1000000000)],
        ['测试点 15：1200 元素随机', makeXorCase(1200, 100, 1000000000)],
        ['测试点 16：2000 元素极限压测', makeXorCase(2000, 123, 1000000000)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-7-p4');
    const makeDelEdgeCase = (n, m, q, connected = true) => {
      const edges = rng.graph(n, m, { connected });
      const actualM = edges.length;
      const actualQ = Math.min(q, actualM);
      const delIds = rng.shuffle(Array.from({ length: actualM }, (_, i) => i + 1)).slice(0, actualQ);
      return `${n} ${actualM} ${actualQ}\n${edgesStr(edges)}\n${delIds.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-7', partNo: 4, grade: 6,
      title: '六级综合算法专题：离线删边维护连通块',
      desc: '给定一个包含 `n` 个点、`m` 条边的无向简单图（边按输入顺序编号 `1..m`）。\n\n接下来依次执行 `q` 次删边操作：每次删除一条编号为 `e_i` 的边（保证每条被删边互不相同）。请你输出**每次删边完成后**，图中当前存在的**连通块总个数**。\n\n提示：将所有删边操作**离线倒序**处理，转化为逐条加边并用并查集维护连通块个数。',
      input: '第一行三个整数 `n m q`。\n\n接下来 `m` 行，每行两个整数 `u v`，表示第 `i` 条边。\n\n接下来 `q` 行，每行一个整数 `e_i`，表示依次删除的边编号。',
      output: '共 `q` 行，每行一个整数，表示第 `i` 次删边后的连通块个数。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ m ≤ 2000`，`1 ≤ q ≤ min(m, 500)`。',
      sampleNotes: [
        '删第 1 条边后连通块变 2；删第 3 条边后变 3；删第 2 条边后全部孤立变 4。',
        '三角形删第 1 条边后仍连通（1 块），再删第 2 条边后只剩 1 条边和 1 个孤立点（2 块）。',
        '删去唯一一条桥边 `(2,3)` 后一分为二变 2 块。',
        '删除非桥边不改变连通块数量，保持 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int fa[1005];
int findp(int x) { return fa[x] == x ? x : fa[x] = findp(fa[x]); }

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m, q;
    if (!(cin >> n >> m >> q)) return 0;
    vector<pair<int, int>> edges(m + 1);
    for (int i = 1; i <= m; ++i) cin >> edges[i].first >> edges[i].second;
    vector<int> del(q);
    vector<char> removed(m + 1, 0);
    for (int i = 0; i < q; ++i) {
        cin >> del[i];
        removed[del[i]] = 1;
    }
    for (int i = 1; i <= n; ++i) fa[i] = i;
    int comps = n;
    auto unite = [&](int u, int v) {
        u = findp(u); v = findp(v);
        if (u != v) {
            fa[u] = v;
            --comps;
        }
    };
    for (int i = 1; i <= m; ++i) {
        if (!removed[i]) unite(edges[i].first, edges[i].second);
    }
    vector<int> ans(q);
    for (int i = q - 1; i >= 0; --i) {
        ans[i] = comps;
        unite(edges[del[i]].first, edges[del[i]].second);
    }
    for (int i = 0; i < q; ++i) cout << ans[i] << "\\n";
    return 0;
}`,
      hints: [
        '并查集擅长加边合并而不擅长删边，因此先标记所有即将被删的边，只把**未被删除的边**加入初始并查集。',
        '从后往前遍历删边序列 `i = q-1` 到 `0`：先记录当前 `comps` 作为 `ans[i]`（即删去第 `i` 条边之后的状态），再把边 `del[i]` 加回来。',
        '每次合并两个不同连通块时将 `comps` 减 1，最后正序输出 `ans[0..q-1]`。',
      ],
      cases: [
        ['样例 1：链式逐边断开', '4 3 3\n1 2\n2 3\n3 4\n1\n3\n2'],
        ['样例 2：三角形连删两边', '3 3 2\n1 2\n2 3\n3 1\n1\n2'],
        ['样例 3：桥边断开分裂', '4 3 1\n1 2\n2 3\n3 4\n2'],
        ['样例 4：删冗余环边不变', '4 4 1\n1 2\n2 3\n3 4\n4 1\n4'],
        ['测试点 5：初始已不连通', '6 3 3\n1 2\n3 4\n5 6\n1\n2\n3'],
        ['测试点 6：星形图全删光', '6 5 5\n1 2\n1 3\n1 4\n1 5\n1 6\n5\n4\n3\n2\n1'],
        ['测试点 7：15 点随机删边', makeDelEdgeCase(15, 22, 12, true)],
        ['测试点 8：25 点非连通图', makeDelEdgeCase(25, 30, 18, false)],
        ['测试点 9：40 点随机删光', makeDelEdgeCase(40, 39, 39, true)],
        ['测试点 10：60 点稀疏图', makeDelEdgeCase(60, 80, 40, false)],
        ['测试点 11：100 点稠密图', makeDelEdgeCase(100, 220, 60, true)],
        ['测试点 12：150 点随机图', makeDelEdgeCase(150, 250, 80, false)],
        ['测试点 13：250 点随机图', makeDelEdgeCase(250, 400, 120, true)],
        ['测试点 14：400 点随机图', makeDelEdgeCase(400, 600, 180, false)],
        ['测试点 15：550 点随机图', makeDelEdgeCase(550, 900, 250, true)],
        ['测试点 16：700 点稀疏图', makeDelEdgeCase(700, 1100, 300, false)],
        ['测试点 17：850 点大规模', makeDelEdgeCase(850, 1400, 400, true)],
        ['测试点 18：1000 点极限压测', makeDelEdgeCase(1000, 1800, 500, false)],
      ],
    }));
  }

  {
    const rng = makeRng('g6-bfs-grid-7-p5');
    const makeParityCase = (n, m, lieProb = 0.15) => {
      const truth = Array.from({ length: n + 1 }, () => rng.int(0, 1));
      const lines = [`${n} ${m}`];
      for (let i = 0; i < m; i++) {
        const u = rng.int(1, n), v = rng.int(1, n);
        let c = truth[u] ^ truth[v];
        if (rng.bool(lieProb)) c ^= 1;
        lines.push(`${u} ${v} ${c}`);
      }
      return lines.join('\n');
    };
    const makeConsistentCase = (n, m) => makeParityCase(n, m, 0);
    out.push(makeProblem({
      parentSlug: 'g6-bfs-grid-7', partNo: 5, grade: 6,
      title: '六级综合算法专题：带权并查集奇偶约束',
      desc: '有 `n` 个未知的布尔变量 `x_1, x_2, …, x_n`（取值均为 `0` 或 `1`）。依次给出 `m` 条约束，每条约束形如 `u v c`：\n- `c = 0` 表示 `x_u` 与 `x_v` **相等**（即 `x_u ⊕ x_v = 0`）；\n- `c = 1` 表示 `x_u` 与 `x_v` **不同**（即 `x_u ⊕ x_v = 1`）。\n\n请你按输入顺序逐条判定：如果当前约束与**先前已被接受的所有合法约束**发生矛盾，则判定其为“矛盾约束”并**忽略它**（不加入关系图）；否则接受它。\n\n请输出矛盾约束的**总个数**，以及**第一条矛盾约束的 1-based 编号**（若无矛盾则输出 `0 -1`）。',
      input: '第一行两个整数 `n m`。\n\n接下来 `m` 行，每行三个整数 `u v c`（`c ∈ {0, 1}`）。',
      output: '输出一行两个整数：矛盾约束总数与第一条矛盾约束的编号（无矛盾输出 `0 -1`）。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ m ≤ 1500`。',
      sampleNotes: [
        '前 2 条推出 `x_1 != x_3`，第 3 条声称 `x_1 == x_3` 矛盾并忽略，共 1 条，首次为第 3 条。',
        '所有约束彼此一致，输出 `0 -1`。',
        '自反约束 `1 1 1` 声称 `x_1 != x_1` 直接矛盾，编号为 1。',
        '第 3 条忽略后第 4 条与前两条合法约束仍兼容，故仅 1 条矛盾。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int fa[1005], rel[1005];

int findp(int x) {
    if (fa[x] == x) return x;
    int root = findp(fa[x]);
    rel[x] ^= rel[fa[x]];
    return fa[x] = root;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 1; i <= n; ++i) {
        fa[i] = i;
        rel[i] = 0;
    }
    int badCnt = 0, firstBad = -1;
    for (int i = 1; i <= m; ++i) {
        int u, v, c;
        cin >> u >> v >> c;
        int ru = findp(u), rv = findp(v);
        if (ru == rv) {
            if ((rel[u] ^ rel[v]) != c) {
                ++badCnt;
                if (firstBad == -1) firstBad = i;
            }
        } else {
            fa[ru] = rv;
            rel[ru] = rel[u] ^ rel[v] ^ c;
        }
    }
    cout << badCnt << " " << firstBad << "\\n";
    return 0;
}`,
      hints: [
        '带权并查集维护 `rel[x] = x_x ^ x_{fa[x]}`，表示节点 `x` 与父节点的异或关系。',
        '路径压缩时必须先递归找到根 `root = findp(fa[x])`，再更新 `rel[x] ^= rel[fa[x]]`，最后令 `fa[x] = root`。',
        '合并两个不同集合 `ru` 与 `rv` 时，`fa[ru] = rv` 且 `rel[ru] = rel[u] ^ rel[v] ^ c`；同集合时直接检查 `(rel[u] ^ rel[v]) == c` 即可。',
      ],
      cases: [
        ['样例 1：奇偶环产生矛盾', '3 3\n1 2 1\n2 3 0\n1 3 0'],
        ['样例 2：全部约束一致', '4 3\n1 2 1\n2 3 1\n1 3 0'],
        ['样例 3：自反约束直接矛盾', '3 2\n1 1 1\n2 2 0'],
        ['样例 4：忽略假话后继续判定', '3 4\n1 2 1\n2 3 1\n1 3 1\n1 3 0'],
        ['测试点 5：全相等链式一致', '6 5\n1 2 0\n2 3 0\n3 4 0\n4 5 0\n1 5 0'],
        ['测试点 6：连续自反假话', '2 4\n1 1 1\n2 2 1\n1 2 0\n1 2 1'],
        ['测试点 7：10 点偶环无矛盾', '10 10\n1 2 1\n2 3 1\n3 4 1\n4 5 1\n5 6 1\n6 7 1\n7 8 1\n8 9 1\n9 10 1\n10 1 1'],
        ['测试点 8：9 点奇环末条矛盾', '9 9\n1 2 1\n2 3 1\n3 4 1\n4 5 1\n5 6 1\n6 7 1\n7 8 1\n8 9 1\n9 1 1'],
        ['测试点 9：15 点随机 25 约束', makeParityCase(15, 25, 0.2)],
        ['测试点 10：25 点完全一致', makeConsistentCase(25, 60)],
        ['测试点 11：40 点高假话率', makeParityCase(40, 100, 0.4)],
        ['测试点 12：60 点低假话率', makeParityCase(60, 150, 0.08)],
        ['测试点 13：100 点随机约束', makeParityCase(100, 250, 0.15)],
        ['测试点 14：150 点完全一致', makeConsistentCase(150, 400)],
        ['测试点 15：250 点随机约束', makeParityCase(250, 500, 0.2)],
        ['测试点 16：400 点高假话率', makeParityCase(400, 750, 0.35)],
        ['测试点 17：550 点随机约束', makeParityCase(550, 950, 0.12)],
        ['测试点 18：700 点完全一致', makeConsistentCase(700, 1100)],
        ['测试点 19：850 点随机约束', makeParityCase(850, 1300, 0.18)],
        ['测试点 20：1000 点极限压测', makeParityCase(1000, 1500, 0.2)],
      ],
    }));
  }

  return out;
}

module.exports = build;

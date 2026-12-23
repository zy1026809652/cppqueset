'use strict';

/**
 * 第 14–26 关「第三题」的参考解与数据生成器。
 * 用法：node scripts/gen-c-data.js scripts/c-solvers-2.js
 */

const solvers = [];
const add = (slug, gen, solve) => solvers.push({ slug, gen, solve });

/* ------------------------------------------------------------------ */
/* 14. bfs-maze-c —— 走到最近的出口                                    */
/* ------------------------------------------------------------------ */

const bfsSolve = (stdin) => {
  const lines = stdin.replace(/\r\n/g, '\n').trim().split('\n');
  const [n, m] = lines[0].trim().split(/\s+/).map(Number);
  const grid = [];
  let sr = 0;
  let sc = 0;
  for (let r = 0; r < n; r += 1) {
    const row = lines[1 + r].trim().split('');
    for (let c = 0; c < m; c += 1) {
      if (row[c] === 'S') {
        sr = r;
        sc = c;
      }
    }
    grid.push(row);
  }
  const dist = Array.from({ length: n }, () => new Array(m).fill(-1));
  dist[sr][sc] = 0;
  const queue = [[sr, sc]];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let head = 0; head < queue.length; head += 1) {
    const [r, c] = queue[head];
    if (grid[r][c] === 'E') return String(dist[r][c]);
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= n || nc < 0 || nc >= m) continue;
      if (grid[nr][nc] === '#') continue;
      if (dist[nr][nc] !== -1) continue;
      dist[nr][nc] = dist[r][c] + 1;
      queue.push([nr, nc]);
    }
  }
  return '-1';
};

const BFS_DIMS = [
  [3, 3], [3, 4], [4, 3], [4, 4], [4, 5], [5, 4], [5, 5], [5, 6],
  [6, 5], [6, 6], [1, 5], [5, 1], [2, 6], [6, 2], [7, 5], [5, 7],
  [8, 6], [6, 8], [9, 9], [10, 10], [12, 9], [15, 15], [20, 20], [30, 30],
];

const bfsGen = (i) => {
  if (i === 0) return '2 2\nS.\n.E\n';
  if (i === 1) return '2 2\nS#\n#E\n';

  const [n, m] = BFS_DIMS[(i * 7) % BFS_DIMS.length];
  const variant = n >= 3 && m >= 5 ? i % 3 : 0;
  const g = Array.from({ length: n }, () => new Array(m).fill('.'));
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < m; c += 1) {
      if (r === 0 && c === 0) continue;
      if ((r * 3 + c * 5 + i * 2) % 7 === 0) g[r][c] = '#';
    }
  }
  // variant 1：中间竖一道墙，只留一个缺口（一定走得通）
  // variant 2：中间竖一道满墙（起点被隔死，走不通）
  let wallCol = -1;
  if (variant > 0) {
    wallCol = Math.floor(m / 2);
    for (let r = 0; r < n; r += 1) g[r][wallCol] = '#';
    if (variant === 1) g[i % n][wallCol] = '.';
  }
  // i % 5 === 0 时只留一个远处出口，逼出一条较长的最短路
  const candidates = i % 5 === 0
    ? [[n - 1, m - 1]]
    : [[n - 1, m - 1], [0, m - 1], [Math.floor(n / 2), Math.floor(m / 2)]];
  const exits = [];
  for (const [r, c] of candidates) {
    if (r === 0 && c === 0) continue;
    if (c === wallCol) continue;
    if (exits.some(([a, b]) => a === r && b === c)) continue;
    exits.push([r, c]);
    if (exits.length >= 2) break;
  }
  for (const [r, c] of exits) g[r][c] = 'E';
  g[0][0] = 'S';
  return `${n} ${m}\n${g.map((row) => row.join('')).join('\n')}\n`;
};

add('bfs-maze-c', bfsGen, bfsSolve);

/* ------------------------------------------------------------------ */
/* 15. dp-pack-c —— 01 背包（卡车装货）                                */
/* ------------------------------------------------------------------ */

const dpSolve = (stdin) => {
  const nums = stdin.trim().split(/\s+/).map(Number);
  const n = nums[0];
  const W = nums[1];
  const dp = new Array(W + 1).fill(0);
  let p = 2;
  for (let k = 0; k < n; k += 1) {
    const w = nums[p];
    const v = nums[p + 1];
    p += 2;
    for (let j = W; j >= w; j -= 1) {
      const cand = dp[j - w] + v;
      if (cand > dp[j]) dp[j] = cand;
    }
  }
  return String(dp[W]);
};

const dpGen = (i) => {
  if (i === 0) return '3 5\n2 3\n3 4\n4 5\n';
  if (i === 1) return '2 3\n1 5\n3 9\n';
  if (i % 7 === 0) {
    // 边界：所有货物都比载重大，一件也装不下，答案是 0
    const lines = ['6 5'];
    for (let k = 0; k < 6; k += 1) lines.push(`${6 + k} ${100 + k * 37}`);
    return `${lines.join('\n')}\n`;
  }
  const n = 4 + (i % 8);
  const W = 6 + ((i * 7) % 95);
  const lines = [`${n} ${W}`];
  for (let k = 0; k < n; k += 1) {
    const w = 1 + ((i * 3 + k * 5) % 18);
    const v = 1 + ((i * 11 + k * 17) % 1000);
    lines.push(`${w} ${v}`);
  }
  return `${lines.join('\n')}\n`;
};

add('dp-pack-c', dpGen, dpSolve);

/* ------------------------------------------------------------------ */
/* 16. base-convert-c —— 二进制转十进制                                */
/* ------------------------------------------------------------------ */

const b2dSolve = (stdin) => {
  const s = stdin.trim();
  let ans = 0n;
  for (const ch of s) ans = ans * 2n + (ch === '1' ? 1n : 0n);
  return ans.toString();
};

const b2dGen = (i) => {
  if (i === 0) return '1010\n';
  if (i === 1) return '0\n';
  const len = 3 + (((i - 2) * 7) % 58);
  let s = '1';
  for (let j = 1; j < len; j += 1) {
    s += (j * (i + 3) + i) % 3 === 0 ? '1' : '0';
  }
  return `${s}\n`;
};

add('base-convert-c', b2dGen, b2dSolve);

/* ------------------------------------------------------------------ */
/* 17. bit-trick-c —— 两个数二进制有多少位不同                          */
/* ------------------------------------------------------------------ */

const bitSolve = (stdin) => {
  const [a, b] = stdin.trim().split(/\s+/).map(Number);
  let c = a ^ b;
  let cnt = 0;
  while (c) {
    c &= c - 1;
    cnt += 1;
  }
  return String(cnt);
};

const bitGen = (i) => {
  if (i === 0) return '5 3\n';
  if (i === 1) return '0 0\n';
  const a = (i * 1234567) % 1000000001;
  const b = (i * 7654321 + 17) % 1000000001;
  return `${a} ${b}\n`;
};

add('bit-trick-c', bitGen, bitSolve);

/* ------------------------------------------------------------------ */
/* 18. enum-chicken-c —— 1/2/5 元凑 n 元的方案数                       */
/* ------------------------------------------------------------------ */

const coinSolve = (stdin) => {
  const n = Number(stdin.trim());
  let ways = 0;
  for (let five = 0; five * 5 <= n; five += 1) {
    const rest = n - five * 5;
    ways += Math.floor(rest / 2) + 1;
  }
  return String(ways);
};

const coinGen = (i) => {
  if (i === 0) return '5\n';
  if (i === 1) return '3\n';
  return `${2 + ((i * 7) % 199)}\n`;
};

add('enum-chicken-c', coinGen, coinSolve);

/* ------------------------------------------------------------------ */
/* 19. simulate-queue-c —— 带到达时间的排队                            */
/* ------------------------------------------------------------------ */

const queueSolve = (stdin) => {
  const lines = stdin.replace(/\r\n/g, '\n').trim().split('\n');
  const n = Number(lines[0].trim());
  const t = lines[1].trim().split(/\s+/).map(Number);
  const a = lines[2].trim().split(/\s+/).map(Number);
  const out = [];
  let now = 0;
  for (let i = 0; i < n; i += 1) {
    const start = Math.max(a[i], now);
    out.push(start);
    now = start + t[i];
  }
  return out.join(' ');
};

const queueGen = (i) => {
  if (i === 0) return '3\n2 3 1\n0 0 0\n';
  if (i === 1) return '3\n2 3 4\n0 5 6\n';
  const n = 2 + (i % 9);
  const t = [];
  const a = [];
  for (let k = 0; k < n; k += 1) t.push(1 + ((i * 3 + k * 7) % 100));
  let cur = (i * 13) % 20;
  for (let k = 0; k < n; k += 1) {
    cur += (i * 5 + k * 3) % 10;
    a.push(cur);
  }
  return `${n}\n${t.join(' ')}\n${a.join(' ')}\n`;
};

add('simulate-queue-c', queueGen, queueSolve);

/* ------------------------------------------------------------------ */
/* 20. struct-sort-c —— 按三门总分排名                                 */
/* ------------------------------------------------------------------ */

const NAMES = [
  'amy', 'bob', 'cat', 'dan', 'eve', 'fox', 'gus', 'hal', 'ivy', 'jon',
  'kim', 'lee', 'mia', 'ned', 'oli', 'pat', 'quin', 'ray', 'sam', 'tia',
  'uma', 'vic', 'wes', 'xan', 'yan', 'zoe',
];

const structSolve = (stdin) => {
  const lines = stdin.replace(/\r\n/g, '\n').trim().split('\n');
  const n = Number(lines[0].trim());
  const list = [];
  for (let k = 0; k < n; k += 1) {
    const parts = lines[1 + k].trim().split(/\s+/);
    const total = Number(parts[1]) + Number(parts[2]) + Number(parts[3]);
    list.push({ name: parts[0], total });
  }
  list.sort((x, y) => (x.total !== y.total ? y.total - x.total : x.name < y.name ? -1 : 1));
  return list.map((s) => `${s.name} ${s.total}`).join('\n');
};

const structGen = (i) => {
  if (i === 0) {
    return '4\namy 90 90 90\nbob 95 80 70\ncat 90 90 80\ndan 80 80 80\n';
  }
  if (i === 1) {
    return '3\nzoe 100 100 90\nal 90 100 100\nbo 100 90 90\n';
  }
  const n = 5 + (i % 6);
  const lines = [String(n)];
  for (let k = 0; k < n; k += 1) {
    const name = NAMES[(i * 3 + k) % NAMES.length];
    const s1 = (i * 17 + k * 23) % 101;
    const s2 = (i * 29 + k * 31) % 101;
    const s3 = (i * 41 + k * 37) % 101;
    lines.push(`${name} ${s1} ${s2} ${s3}`);
  }
  return `${lines.join('\n')}\n`;
};

add('struct-sort-c', structGen, structSolve);

/* ------------------------------------------------------------------ */
/* 21. matrix-transpose-c —— 每列的最大值                              */
/* ------------------------------------------------------------------ */

const matrixSolve = (stdin) => {
  const nums = stdin.trim().split(/\s+/).map(Number);
  const m = nums[0];
  const n = nums[1];
  const a = [];
  let p = 2;
  for (let r = 0; r < m; r += 1) {
    const row = [];
    for (let c = 0; c < n; c += 1) row.push(nums[p + c]);
    p += n;
    a.push(row);
  }
  const out = [];
  for (let c = 0; c < n; c += 1) {
    let best = -1000000000;
    for (let r = 0; r < m; r += 1) if (a[r][c] > best) best = a[r][c];
    out.push(best);
  }
  return out.join(' ');
};

const matrixGen = (i) => {
  if (i === 0) return '2 2\n1 2\n3 4\n';
  if (i === 1) return '2 3\n-5 0 7\n-1 2 3\n';
  const m = 1 + (i % 10);
  const n = 1 + ((i * 3) % 10);
  const lines = [`${m} ${n}`];
  for (let r = 0; r < m; r += 1) {
    const row = [];
    for (let c = 0; c < n; c += 1) row.push(((i * 397 + r * 53 + c * 31 + 500) % 2001) - 1000);
    lines.push(row.join(' '));
  }
  return `${lines.join('\n')}\n`;
};

add('matrix-transpose-c', matrixGen, matrixSolve);

/* ------------------------------------------------------------------ */
/* 22. math-func-c —— 三角形周长（保留 3 位小数）                      */
/* ------------------------------------------------------------------ */

const triSolve = (stdin) => {
  const [x1, y1, x2, y2, x3, y3] = stdin.trim().split(/\s+/).map(Number);
  const d = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
  const sum = d(x1, y1, x2, y2) + d(x2, y2, x3, y3) + d(x3, y3, x1, y1);
  return sum.toFixed(3);
};

const triGen = (i) => {
  if (i === 0) return '0 0 3 0 0 4\n';
  if (i === 1) return '0 0 0 0 0 0\n';
  const v = (mul, add) => ((i * mul + add) % 201) - 100;
  return `${v(37, 0)} ${v(53, 11)} ${v(71, 23)} ${v(97, 37)} ${v(113, 41)} ${v(131, 59)}\n`;
};

add('math-func-c', triGen, triSolve);

/* ------------------------------------------------------------------ */
/* 23. bubble-sort-c —— 冒泡排序的交换次数                             */
/* ------------------------------------------------------------------ */

const bubbleCountSolve = (stdin) => {
  const lines = stdin.replace(/\r\n/g, '\n').trim().split('\n');
  const nums = lines[1].trim().split(/\s+/).map(Number);
  let swaps = 0;
  for (let i = 0; i < nums.length; i += 1) {
    for (let j = 0; j + 1 < nums.length - i; j += 1) {
      if (nums[j] > nums[j + 1]) {
        const tmp = nums[j];
        nums[j] = nums[j + 1];
        nums[j + 1] = tmp;
        swaps += 1;
      }
    }
  }
  return String(swaps);
};

const bubbleCountGen = (i) => {
  if (i === 0) return '3\n90 70 85\n';
  if (i === 1) return '1\n5\n';
  if (i % 9 === 0) {
    // 边界：满规模 1000 个分数，答案接近五十万
    const arr = [];
    for (let k = 0; k < 1000; k += 1) arr.push((k * 37 + 11) % 101);
    return `1000\n${arr.join(' ')}\n`;
  }
  const n = 2 + (i % 9);
  const arr = [];
  for (let k = 0; k < n; k += 1) arr.push((i * 17 + k * 29) % 101);
  return `${n}\n${arr.join(' ')}\n`;
};

add('bubble-sort-c', bubbleCountGen, bubbleCountSolve);

/* ------------------------------------------------------------------ */
/* 24. greedy-coin-c —— 找零最少张数                                   */
/* ------------------------------------------------------------------ */

const changeSolve = (stdin) => {
  let rest = 100 - Number(stdin.trim());
  let cnt = 0;
  for (const coin of [50, 20, 10, 5, 1]) {
    cnt += Math.floor(rest / coin);
    rest %= coin;
  }
  return String(cnt);
};

const changeGen = (i) => {
  if (i === 0) return '94\n';
  if (i === 1) return '100\n';
  return `${2 + ((i * 7) % 99)}\n`;
};

add('greedy-coin-c', changeGen, changeSolve);

/* ------------------------------------------------------------------ */
/* 25. recurrence-stairs-c —— 2×n 骨牌铺法                             */
/* ------------------------------------------------------------------ */

const tileSolve = (stdin) => {
  const n = Number(stdin.trim());
  let a = 1;
  let b = 2;
  if (n === 1) return '1';
  for (let k = 3; k <= n; k += 1) {
    const c = a + b;
    a = b;
    b = c;
  }
  return String(b);
};

const tileGen = (i) => {
  if (i === 0) return '3\n';
  if (i === 1) return '1\n';
  return `${2 + (i % 39)}\n`;
};

add('recurrence-stairs-c', tileGen, tileSolve);

/* ------------------------------------------------------------------ */
/* 26. prime-sieve-c —— 素数的和                                       */
/* ------------------------------------------------------------------ */

const primeSumSolve = (stdin) => {
  const n = Number(stdin.trim());
  const composite = new Uint8Array(n + 1);
  let sum = 0;
  for (let k = 2; k <= n; k += 1) {
    if (composite[k]) continue;
    sum += k;
    for (let j = k * 2; j <= n; j += k) composite[j] = 1;
  }
  return String(sum);
};

const primeSumGen = (i) => {
  if (i === 0) return '10\n';
  if (i === 1) return '2\n';
  if (i === 2) return '1000000\n'; // 上界：和超出 int，考验 long long
  if (i === 3) return '999979\n'; // 上界附近的素数
  return `${999979 - (((i - 4) % 56) * 16001)}\n`;
};

add('prime-sieve-c', primeSumGen, primeSumSolve);

module.exports = { solvers };

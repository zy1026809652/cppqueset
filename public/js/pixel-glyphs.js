/**
 * pixel-glyphs.js —— 关卡砖块的 16×16 像素画图标
 *
 * 为什么单独一层：
 *   地图上每一块砖的图形 = 这一关要解决的具体任务，不是「按主题发一张通用图」。
 *   以前除了最早 58 关，后面的 GESP 关没有专属图形，会集体落到同一个循环箭头 /
 *   九宫格上；而且整套图是圆头描边矢量线，放在 macOS 液态玻璃砖上有很强的
 *   「UI 图标」感，和少儿编程闯关的像素游戏气质不搭。
 *
 * 这里把每关画成一枚 16×16 的像素印章：
 *   · 只用整格方块（crispEdges），没有圆角、没有抗锯齿 → 真像素风；
 *   · 每个 slug 一张专属图，图形直接对应题面要做的事：
 *       判断质数 = 放大镜里的 P、斐波那契 = 回旋螺线、问候 N 次 = N 的对话气泡、
 *       k 的倍数之和 = k× 加一排倍数块、星号阶梯 = 台阶 + 星、季节判断 = 四格四季 …
 *   · GESP 1~8 级按每题真实题型（乘 / 带余除法、最大值 / 求和、求和 / 转置、
 *     查值 / 下界、最短路 / 连通块、最短路 / 路径计数、旅行商 / 偶数子集）分别出图。
 *
 * 输出压缩成两条 SVG path：主色 + 42% 透明度的暗部，整张 116 关地图只多约 10KB DOM。
 * 调用方只要把 cx, cy, size, color 传进来，颜色跟随砖块状态（已过 / 可闯 / 未解锁）。
 */

const W = 16;
const newGrid = () => Array.from({ length: W }, () => new Uint8Array(W));

const put = (g, x, y, v = 1) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && x < W && y >= 0 && y < W) g[y][x] = v;
};
const rect = (g, x, y, w, h, v = 1) => {
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) put(g, x + i, y + j, v);
};
const frame = (g, x, y, w, h, v = 1) => {
  rect(g, x, y, w, 1, v); rect(g, x, y + h - 1, w, 1, v);
  rect(g, x, y, 1, h, v); rect(g, x + w - 1, y, 1, h, v);
};
const line = (g, x0, y0, x1, y1, v = 1) => {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard += 1) {
    put(g, x0, y0, v);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
};
const dashed = (g, x0, y0, x1, y1, v = 2) => {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy; let i = 0;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  for (let guard = 0; guard < 64; guard += 1) {
    if (i % 3 !== 2) put(g, x0, y0, v);
    i += 1;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
};
const disc = (g, cx, cy, r, v = 1) => {
  for (let y = 0; y < W; y += 1) for (let x = 0; x < W; x += 1) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    if (dx * dx + dy * dy <= r * r) put(g, x, y, v);
  }
};
const ring = (g, cx, cy, r, w = 1.4, v = 1) => {
  for (let y = 0; y < W; y += 1) for (let x = 0; x < W; x += 1) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(d - r) <= w / 2 + 0.2) put(g, x, y, v);
  }
};
const arrowH = (g, xa, xb, y, v = 1) => {
  line(g, xa, y, xb, y, v);
  const d = xb >= xa ? 1 : -1;
  put(g, xb - d, y - 1, v); put(g, xb - d, y + 1, v);
};
const arrowV = (g, x, ya, yb, v = 1) => {
  line(g, x, ya, x, yb, v);
  const d = yb >= ya ? 1 : -1;
  put(g, x - 1, yb - d, v); put(g, x + 1, yb - d, v);
};
const paste = (g, rows, ox = 0, oy = 0) => {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i += 1) {
      const ch = row[i];
      if (ch === '#') put(g, ox + i, oy + j, 1);
      else if (ch === 'o') put(g, ox + i, oy + j, 2);
    }
  });
};

/* 3×5 像素字：数字、运算符和少量字母，够画题面里的关键符号 */
const FONT = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['###', '#..', '#..', '#..', '###'], D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['###', '#..', '#.#', '#.#', '###'], H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'], J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['###', '#.#', '#.#', '#.#', '###'], P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['###', '#.#', '#.#', '###', '..#'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['###', '#..', '###', '..#', '###'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  k: ['#..', '#.#', '##.', '#.#', '#.#'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '..#', '..#'],
  8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
  '+': ['...', '.#.', '###', '.#.', '...'], '-': ['...', '...', '###', '...', '...'],
  '×': ['...', '#.#', '.#.', '#.#', '...'], '÷': ['.#.', '...', '###', '...', '.#.'],
  '/': ['..#', '..#', '.#.', '#..', '#..'], '=': ['...', '###', '...', '###', '...'],
  '?': ['###', '..#', '.#.', '...', '.#.'], '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  '%': ['#.#', '..#', '.#.', '#..', '#.#'], '<': ['..#', '.#.', '#..', '.#.', '..#'],
  '>': ['#..', '.#.', '..#', '.#.', '#..'], ':': ['...', '.#.', '...', '.#.', '...'],
  '.': ['...', '...', '...', '...', '.#.'],
};

function text(g, str, x, y, sc = 1, v = 1) {
  let cx = x;
  for (const ch of String(str)) {
    if (ch === ' ') { cx += 4 * sc; continue; }
    const gl = FONT[ch] || FONT[ch.toUpperCase()];
    if (gl) {
      const gw = gl[0].length;
      for (let r = 0; r < 5; r += 1) for (let c = 0; c < gw; c += 1) {
        if (gl[r][c] === '#') {
          for (let dy = 0; dy < sc; dy += 1) for (let dx = 0; dx < sc; dx += 1) put(g, cx + c * sc + dx, y + r * sc + dy, v);
        }
      }
      cx += (gw + 1) * sc;
    } else {
      cx += 4 * sc;
    }
  }
}

/* 像素星芒 / 对勾：用于「最大值、星号阶梯、最短确认」 */
const SPARK = ['..#..', '.###.', '#####', '.###.', '..#..'];
const CHECK = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];
const spark = (g, x, y, v = 1) => paste(g, SPARK.map((r) => r.replace(/#/g, v === 2 ? 'o' : '#')), x, y);
const check = (g, x, y, v = 1) => paste(g, CHECK.map((r) => r.replace(/#/g, v === 2 ? 'o' : '#')), x, y);

/* ------------------------------------------------------------ 共用构图 */

function paintMaze(g) {
  // 4×4 格：实心块是可行走的路，空心框是墙 —— 一眼看出「在格子里找路」
  const path = new Set(['0,0', '1,0', '1,1', '2,1', '2,2', '3,2', '3,3']);
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) {
    const x = 1 + c * 4, y = 1 + r * 4;
    if (path.has(`${c},${r}`)) rect(g, x, y, 3, 3, 1);
    else frame(g, x, y, 3, 3, 2);
  }
}

function paintBackpack(g, v = 1) {
  frame(g, 2, 6, 12, 9, v);
  rect(g, 3, 9, 10, 1, v);            // 包盖折线
  rect(g, 7, 9, 2, 3, v);             // 扣带
  rect(g, 6, 2, 4, 1, v);             // 提手
  put(g, 5, 3, v); put(g, 10, 3, v); put(g, 5, 4, v); put(g, 10, 4, v);
  put(g, 5, 5, v); put(g, 10, 5, v);
}

function paintMatrixTranspose(g) {
  // 左：2 列 × 3 行；右：3 列 × 2 行；上方一支箭头表示转过去
  arrowH(g, 2, 13, 1, 1);
  for (const x of [1, 4]) for (const y of [4, 7, 10]) rect(g, x, y, 2, 2, 1);
  for (const x of [8, 11, 14]) for (const y of [5, 8]) rect(g, x, y, 2, 2, 1);
}

function paintBsearch(g) {
  // 5 个格子，中间那块就是 mid；下面两支箭头从两头收到它
  for (const x of [1, 4, 7, 10, 13]) {
    if (x === 7) rect(g, x, 2, 2, 4, 1); else rect(g, x, 3, 2, 3, 2);
  }
  arrowH(g, 1, 6, 11, 1);
  arrowH(g, 14, 9, 11, 1);
  rect(g, 7, 8, 2, 2, 1);
}

function paintShortest(g) {
  const pts = [[3, 12], [6, 5], [11, 4], [13, 12]];
  dashed(g, 3, 12, 13, 12, 2);
  dashed(g, 3, 12, 11, 4, 2);
  line(g, 3, 12, 6, 5, 1); line(g, 6, 5, 11, 4, 1); line(g, 11, 4, 13, 12, 1);
  pts.forEach(([x, y]) => disc(g, x + 0.5, y + 0.5, 1.6, 1));
}

function paintSubsetEven(g) {
  for (const [i, x] of [1, 5, 9, 13].entries()) rect(g, x, 1, 3, 3, i < 2 ? 1 : 2);
  check(g, 4, 8, 1);
}

/* ------------------------------------------------------------ 116 张图 */

const ART = {
  /* ===== 基础 1~14 ===== */
  'io-ab': (g) => {
    frame(g, 1, 4, 5, 8, 1); frame(g, 10, 4, 5, 8, 1);
    text(g, '1', 2, 5, 1, 1); text(g, '2', 11, 5, 1, 1);
    arrowH(g, 6, 9, 8, 1);
  },
  'order-divmod': (g) => {
    text(g, '+', 5, 3, 2, 1);
    text(g, '1', 1, 1, 1, 1); text(g, '2', 12, 1, 1, 1); text(g, '3', 12, 10, 1, 1);
  },
  'branch-grade': (g) => {
    frame(g, 1, 1, 14, 14, 2);
    text(g, 'A', 5, 3, 2, 1);
  },
  'loop-sum': (g) => {
    ring(g, 8, 8, 5.4, 1.6, 1);
    text(g, '+', 5, 3, 2, 1);
  },
  'array-max': (g) => {
    rect(g, 1, 10, 3, 4, 2); rect(g, 5, 8, 3, 6, 2);
    rect(g, 9, 6, 3, 8, 1); rect(g, 13, 9, 3, 5, 2);
    rect(g, 0, 14, 16, 1, 2);
    spark(g, 8, 0, 1);
  },
  'string-palindrome': (g) => {
    text(g, 'A', 1, 4, 2, 1); text(g, 'A', 9, 4, 2, 1);
    for (let y = 1; y < 15; y += 2) put(g, 7, y, 2);
  },
  'function-prime': (g) => {
    ring(g, 7, 7, 4.6, 1.6, 1);
    text(g, 'P', 6, 5, 1, 1);
    line(g, 10, 10, 14, 14, 1); line(g, 11, 10, 14, 13, 1);
  },
  'recursion-fib': (g) => {
    line(g, 1, 2, 13, 2, 1); line(g, 13, 2, 13, 13, 1); line(g, 13, 13, 2, 13, 1);
    line(g, 2, 13, 2, 4, 1); line(g, 2, 4, 10, 4, 1); line(g, 10, 4, 10, 10, 1);
    line(g, 10, 10, 5, 10, 1); line(g, 5, 10, 5, 7, 1); line(g, 5, 7, 8, 7, 1); put(g, 8, 8, 1);
  },
  'for-greet': (g) => {
    frame(g, 1, 0, 14, 12, 1);
    put(g, 1, 0, 0); put(g, 14, 0, 0); put(g, 1, 11, 0); put(g, 14, 11, 0);
    put(g, 2, 1, 2); put(g, 13, 1, 2); put(g, 2, 10, 2); put(g, 13, 10, 2);
    rect(g, 3, 12, 4, 1, 1); rect(g, 3, 13, 3, 1, 1); rect(g, 3, 14, 2, 1, 1);
    text(g, 'N', 4, 1, 2, 1);
  },
  'for-sumk': (g) => {
    text(g, 'k', 1, 1, 2, 1); text(g, '×', 9, 1, 2, 1);
    for (const x of [1, 5, 9, 12]) rect(g, x, 12, 3, 3, 1);
  },
  'for-stairs': (g) => {
    rect(g, 1, 11, 4, 4, 1); rect(g, 5, 8, 4, 7, 1); rect(g, 9, 5, 4, 10, 1);
    spark(g, 10, 0, 1);
  },
  'branch-season': (g) => {
    // 左上太阳、右上雪花、左下叶子、右下雨滴 —— 四格各占一个季节
    disc(g, 4, 4, 2, 1);
    for (const [dx, dy] of [[0, -3.6], [0, 3.6], [-3.6, 0], [3.6, 0]]) put(g, 4 + dx, 4 + dy, 1);
    put(g, 12, 1, 1); put(g, 12, 2, 1); put(g, 12, 3, 1); put(g, 10, 4, 1); put(g, 11, 4, 1); put(g, 12, 4, 1); put(g, 13, 4, 1); put(g, 14, 4, 1); put(g, 12, 5, 1); put(g, 12, 6, 1);
    put(g, 10, 2, 1); put(g, 14, 2, 1); put(g, 10, 6, 1); put(g, 14, 6, 1);
    paste(g, ['..#..', '.###.', '#####', '.###.', '..#..'], 2, 10);
    put(g, 4, 14, 1);
    put(g, 12, 10, 1); put(g, 11, 11, 1); put(g, 12, 11, 1); put(g, 13, 11, 1);
    put(g, 11, 12, 1); put(g, 12, 12, 1); put(g, 13, 12, 1); put(g, 12, 13, 1); put(g, 12, 14, 1);
  },
  'loop-table': (g) => {
    frame(g, 1, 1, 14, 14, 1);
    for (const x of [5, 10]) rect(g, x, 2, 1, 13, 2);
    for (const y of [5, 10]) rect(g, 2, y, 13, 1, 2);
    for (let i = 0; i < 5; i += 1) {
      rect(g, 5 + i, 5 + i, 2, 1, 1); rect(g, 5 + i, 9 - i, 2, 1, 1);
    }
  },
  'loop-countdown': (g) => {
    paste(g, [
      '.....####.....',
      '....######....',
      '...##....##...',
      '...##.##.##...',
      '...##.##.##...',
      '..###.##.###..',
      '..###.##.###..',
      '..###.##.###..',
      '.###..##..###.',
      '.###..##..###.',
      '.#.#..##..#.#.',
      '##...####...##',
      '#....####....#',
      '......##......',
    ], 1, 0);
    put(g, 6, 14, 2); put(g, 7, 14, 2); put(g, 8, 14, 2); put(g, 9, 14, 2);
    put(g, 7, 15, 2); put(g, 8, 15, 2);
  },

  /* ===== 基础算法 15~17 ===== */
  'sort-rank': (g) => {
    rect(g, 5, 1, 6, 14, 2); rect(g, 0, 6, 5, 9, 2); rect(g, 11, 8, 5, 7, 2);
    text(g, '1', 5, 2, 2, 1); text(g, '2', 1, 8, 1, 1); text(g, '3', 12, 10, 1, 1);
  },
  'binary-search': (g) => { paintBsearch(g); },
  'prefix-sum': (g) => {
    text(g, '+', 0, 0, 2, 1);
    rect(g, 3, 12, 3, 3, 1); rect(g, 6, 9, 3, 6, 1);
    rect(g, 9, 6, 3, 9, 1); rect(g, 12, 3, 3, 12, 1);
  },

  /* ===== 数据结构 18~19 ===== */
  'stack-bracket': (g) => {
    rect(g, 1, 2, 1, 12, 1); rect(g, 1, 2, 4, 1, 1); rect(g, 1, 13, 4, 1, 1);
    rect(g, 14, 2, 1, 12, 1); rect(g, 11, 2, 4, 1, 1); rect(g, 11, 13, 4, 1, 1);
    rect(g, 6, 4, 7, 2, 1); rect(g, 6, 7, 7, 2, 1); rect(g, 6, 10, 7, 2, 1);
  },
  'dsu-friends': (g) => {
    for (let y = 0; y < W; y += 1) for (let x = 0; x < W; x += 1) {
      const d1 = Math.hypot(x + 0.5 - 5.5, y + 0.5 - 8);
      const d2 = Math.hypot(x + 0.5 - 10.5, y + 0.5 - 8);
      if (d1 <= 4.4 && d2 <= 4.4) put(g, x, y, 1);
      else if (Math.abs(d1 - 4.4) <= 0.9 || Math.abs(d2 - 4.4) <= 0.9) put(g, x, y, 2);
    }
  },

  /* ===== 图论 20 ===== */
  'bfs-maze': (g) => { paintMaze(g); },

  /* ===== 动态规划 21 ===== */
  'dp-pack': (g) => { paintBackpack(g, 1); },

  /* ===== 拓展 22~45 ===== */
  'base-convert': (g) => {
    text(g, '1010', 0, 1, 1, 1);
    arrowV(g, 7, 7, 9, 1);
    text(g, '10', 4, 11, 1, 1);
  },
  'bit-trick': (g) => {
    for (const [i, x] of [1, 5, 9, 13].entries()) {
      if (i === 1) frame(g, x, 0, 3, 3, 2); else rect(g, x, 0, 3, 3, 1);
    }
    text(g, '3', 5, 6, 2, 1);
  },
  'enum-chicken': (g) => {
    ring(g, 8, 7, 6.1, 1.6, 1);
    text(g, '100', 3, 5, 1, 1);
    // 鸡冠 + 两只脚：把「一百枚钱」和「百只鸡」绑在同一枚币上
    put(g, 6, 0, 1); put(g, 8, 0, 1); put(g, 10, 0, 1);
    rect(g, 5, 13, 1, 2, 1); rect(g, 4, 14, 2, 1, 1);
    rect(g, 10, 13, 1, 2, 1); rect(g, 10, 14, 2, 1, 1);
  },
  'simulate-queue': (g) => {
    arrowH(g, 1, 13, 4, 1);
    for (const [i, x] of [1, 5, 9, 13].entries()) rect(g, x, 8, 3, 5, i === 0 ? 1 : 2);
    rect(g, 0, 14, 16, 1, 2);
  },
  'struct-sort': (g) => {
    frame(g, 1, 1, 10, 14, 1);
    rect(g, 3, 4, 6, 1, 2); rect(g, 3, 7, 4, 1, 2); rect(g, 3, 10, 6, 1, 2);
    arrowV(g, 13, 12, 2, 1);
  },
  'matrix-transpose': (g) => { paintMatrixTranspose(g); },
  'math-func': (g) => {
    disc(g, 4, 11, 1.7, 1); disc(g, 12, 4, 1.7, 1);
    dashed(g, 4, 11, 12, 4, 2);
    text(g, 'D', 7, 1, 1, 1);
  },
  'bubble-sort': (g) => {
    ring(g, 4, 11, 2.2, 1.4, 2);
    ring(g, 8, 8, 2.8, 1.6, 1);
    ring(g, 12, 4, 3, 1.6, 1);
    put(g, 11, 2, 1); put(g, 12, 2, 1); put(g, 11, 3, 1);
  },
  'greedy-coin': (g) => {
    disc(g, 2, 3, 1.5, 2); disc(g, 2, 8, 1.5, 2); disc(g, 2, 13, 1.5, 2);
    arrowH(g, 5, 7, 8, 1);
    ring(g, 11.5, 8, 4.4, 1.8, 1);
    text(g, '1', 10, 6, 1, 1);
  },
  'recurrence-stairs': (g) => {
    rect(g, 1, 11, 3, 4, 1); rect(g, 4, 8, 3, 7, 1); rect(g, 7, 5, 3, 10, 1);
    arrowV(g, 12, 13, 2, 1);
  },
  'prime-sieve': (g) => {
    paste(g, [
      'o.o.o.o.o.o.',
      '............',
      '############',
      '.##########.',
      '..########..',
      '...######...',
      '....####....',
      '.....##.....',
      '......#.....',
    ], 2, 2);
    put(g, 8, 13, 1); put(g, 6, 14, 1); put(g, 10, 14, 1);
  },
  'tree-traverse': (g) => {
    line(g, 8, 5, 4, 7, 1); line(g, 8, 5, 12, 7, 1);
    line(g, 4, 10, 2, 11, 1); line(g, 4, 10, 6, 11, 1);
    line(g, 12, 10, 10, 11, 1); line(g, 12, 10, 14, 11, 1);
    disc(g, 8, 3, 2, 1); disc(g, 4, 8, 2, 1); disc(g, 12, 8, 2, 1);
    for (const [x, y] of [[2, 12], [6, 12], [10, 12], [14, 12]]) disc(g, x + 0.5, y + 0.5, 1.2, 2);
  },
  'dfs-island': (g) => {
    for (let y = 0; y < W; y += 1) for (let x = 0; x < W; x += 1) {
      const dx = (x + 0.5 - 8) / 5, dy = (y + 0.5 - 9.5) / 2.4;
      if (dx * dx + dy * dy <= 1) put(g, x, y, 1);
    }
    rect(g, 9, 2, 1, 5, 1); rect(g, 10, 2, 3, 2, 1);
    for (let x = 0; x < 16; x += 1) if (x % 4 < 2) { put(g, x, 13, 2); put(g, x, 15, 2); }
  },
  'linked-list': (g) => {
    for (const x of [1, 6, 11]) frame(g, x, 4, 3, 7, 1);
    put(g, 4, 7, 1); put(g, 5, 7, 1); put(g, 4, 6, 1); put(g, 4, 8, 1);
    put(g, 9, 7, 1); put(g, 10, 7, 1); put(g, 9, 6, 1); put(g, 9, 8, 1);
    arrowH(g, 13, 2, 13, 1);
  },
  'bigint-add': (g) => {
    text(g, '999', 1, 1, 1, 1); text(g, '+', 13, 1, 1, 2);
    arrowV(g, 7, 7, 9, 1);
    text(g, '1000', 0, 11, 1, 1);
  },
  'vector-dynamic': (g) => {
    rect(g, 1, 4, 3, 3, 1); rect(g, 5, 4, 3, 3, 1); rect(g, 12, 4, 3, 3, 1);
    arrowV(g, 9, 7, 9, 1);
    rect(g, 8, 11, 3, 3, 2);
  },
  'heap-priority': (g) => {
    spark(g, 6, 1, 1);
    line(g, 8, 6, 5, 8, 1); line(g, 8, 6, 11, 8, 1);
    disc(g, 4, 9, 2.2, 1); disc(g, 12, 9, 2.2, 1);
    disc(g, 8, 13, 1.6, 2);
  },
  'map-count': (g) => {
    for (const [n, y] of [[1, 2], [2, 6], [3, 10]]) {
      rect(g, 1, y, 3, 3, 1);
      for (let k = 0; k < n; k += 1) rect(g, 7 + k * 3, y, 2, 4, 1);
    }
  },
  'insert-sort': (g) => {
    rect(g, 1, 6, 1, 8, 1); rect(g, 3, 6, 1, 8, 1);
    rect(g, 5, 6, 1, 8, 1); rect(g, 7, 6, 1, 8, 1);
    rect(g, 9, 6, 1, 8, 1); rect(g, 11, 6, 1, 8, 1);
    rect(g, 9, 1, 4, 4, 2);
    arrowV(g, 11, 5, 5, 1);
  },
  'merge-count': (g) => {
    for (const y of [1, 4, 7]) rect(g, 1, y, 2, 2, 2);
    for (const y of [10, 13]) rect(g, 1, y, 2, 2, 1);
    arrowH(g, 5, 8, 8, 1);
    for (const y of [1, 4, 7, 10, 13]) rect(g, 11, y, 2, 2, 1);
  },
  'diff-range': (g) => {
    for (const [i, x] of [1, 4, 7, 10, 13].entries()) rect(g, x, 8, 2, 2, i >= 1 && i <= 3 ? 1 : 2);
    rect(g, 4, 4, 8, 1, 1); put(g, 4, 5, 1); put(g, 11, 5, 1);
    text(g, '+', 6, 11, 1, 1);
  },
  'two-pointer': (g) => {
    arrowH(g, 1, 6, 8, 1);
    arrowH(g, 14, 9, 8, 1);
    rect(g, 7, 6, 2, 5, 2);
  },
  'gcd-lcm': (g) => {
    for (let y = 0; y < W; y += 1) for (let x = 0; x < W; x += 1) {
      const d1 = Math.hypot(x + 0.5 - 6, y + 0.5 - 8);
      const d2 = Math.hypot(x + 0.5 - 10, y + 0.5 - 8);
      if (d1 <= 4.4 && d2 <= 4.4) put(g, x, y, 1);
      else if (Math.abs(d1 - 4.4) <= 0.9 || Math.abs(d2 - 4.4) <= 0.9) put(g, x, y, 2);
    }
  },
  'fast-pow': (g) => {
    paste(g, [
      '.....####.',
      '....####..',
      '...####...',
      '..####....',
      '.########.',
      '.....###..',
      '....###...',
      '...###....',
      '..###.....',
      '.###......',
      '.##.......',
    ], 3, 2);
    spark(g, 1, 1, 1);
  },

  /* ===== 图论 46~49 ===== */
  'graph-build': (g) => {
    for (const y of [2, 7, 12]) rect(g, 1, y, 2, 2, 2);
    const nodes = [[13, 2], [13, 7], [13, 12]];
    line(g, 3, 3, 12, 2, 1); line(g, 3, 3, 12, 7, 1);
    line(g, 3, 8, 12, 7, 1); line(g, 3, 13, 12, 2, 2); line(g, 3, 13, 12, 12, 1);
    nodes.forEach(([x, y]) => disc(g, x + 0.5, y + 0.5, 1.8, 1));
  },
  'floyd-path': (g) => {
    const pts = [[8, 2], [2, 12], [14, 12]];
    line(g, 8, 2, 2, 12, 1); line(g, 8, 2, 14, 12, 1); line(g, 2, 12, 14, 12, 1);
    pts.forEach(([x, y]) => disc(g, x + 0.5, y + 0.5, 2, 1));
    put(g, 8, 9, 2); put(g, 8, 10, 2);
  },
  'mst-kruskal': (g) => {
    const pts = [[8, 2], [2, 7], [14, 7], [8, 13]];
    line(g, 8, 2, 2, 7, 1); line(g, 8, 2, 14, 7, 1); line(g, 2, 7, 8, 13, 1);
    dashed(g, 2, 7, 14, 7, 2);
    pts.forEach(([x, y]) => disc(g, x + 0.5, y + 0.5, 1.8, 1));
  },
  'topo-sort': (g) => {
    frame(g, 1, 1, 4, 3, 2); frame(g, 11, 1, 4, 3, 2);
    arrowH(g, 3, 6, 8, 1); arrowH(g, 12, 9, 8, 1);
    rect(g, 6, 11, 4, 4, 1);
  },

  /* ===== DP 50~54 & 最短路 55 ===== */
  'lis-linear': (g) => {
    const pts = [[2, 13], [5, 11], [8, 8], [11, 5], [14, 2]];
    for (let i = 1; i < pts.length; i += 1) dashed(g, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 2);
    pts.forEach(([x, y]) => disc(g, x + 0.5, y + 0.5, 1.5, 1));
  },
  'knapsack-full': (g) => {
    frame(g, 2, 6, 12, 9, 1);
    rect(g, 6, 2, 4, 1, 1); put(g, 5, 3, 1); put(g, 10, 3, 1); put(g, 5, 4, 1); put(g, 10, 4, 1); put(g, 5, 5, 1); put(g, 10, 5, 1);
    ring(g, 6, 10.5, 2.2, 1.3, 1); ring(g, 10, 10.5, 2.2, 1.3, 1);
  },
  'interval-dp': (g) => {
    rect(g, 2, 14, 12, 1, 2);
    disc(g, 2, 13, 1.5, 1); disc(g, 14, 13, 1.5, 1);
    for (let x = 2; x <= 14; x += 1) {
      const t = (x - 8) / 6;
      if (Math.abs(t) <= 1) put(g, x, Math.round(13 - Math.sqrt(Math.max(0, 1 - t * t)) * 6), 1);
    }
    for (let y = 8; y <= 12; y += 2) put(g, 8, y, 1);
  },
  'tree-dp': (g) => {
    line(g, 8, 4, 4, 6, 2); line(g, 8, 4, 12, 6, 2);
    line(g, 4, 9, 2, 11, 2); line(g, 4, 9, 6, 11, 2);
    line(g, 12, 9, 10, 11, 2); line(g, 12, 9, 14, 11, 2);
    ring(g, 8, 2.5, 1.7, 1.4, 2);
    disc(g, 4, 8, 2, 1); disc(g, 12, 8, 2, 1);
    for (const [x, y] of [[2, 12], [6, 12], [10, 12], [14, 12]]) disc(g, x + 0.5, y + 0.5, 1.2, 2);
  },
  'bitmask-dp': (g) => {
    for (const x of [1, 5, 9, 13]) for (const y of [1, 5, 9, 13]) put(g, x + 1, y + 1, 2);
    for (const [x, y] of [[1, 1], [9, 9]]) {
      rect(g, x, y, 1, 3, 1); rect(g, x + 2, y, 1, 3, 1);
      put(g, x + 1, y, 1); put(g, x + 1, y + 1, 1); rect(g, x, y + 2, 3, 1, 1);
    }
  },
  'dijkstra': (g) => {
    ring(g, 4, 11, 3.2, 1.2, 2); ring(g, 4, 11, 5.8, 1.2, 2);
    line(g, 5, 10, 11, 5, 1);
    disc(g, 4, 11, 1.8, 1); disc(g, 12, 4, 1.8, 1);
  },

  /* ===== 排序 / 树 / 字符 56~58 ===== */
  'count-sort': (g) => {
    rect(g, 0, 14, 16, 1, 2);
    rect(g, 1, 10, 3, 4, 1); rect(g, 5, 6, 3, 8, 1); rect(g, 9, 8, 3, 6, 1); rect(g, 12, 4, 3, 10, 1);
    put(g, 2, 8, 2); put(g, 6, 4, 2); put(g, 10, 6, 2); put(g, 13, 2, 2);
  },
  'tree-orders': (g) => {
    line(g, 8, 3, 4, 5, 1); line(g, 8, 3, 12, 5, 1);
    disc(g, 8, 2, 1.7, 1); disc(g, 4, 6, 1.9, 1); disc(g, 12, 6, 1.9, 1);
    text(g, '123', 2, 10, 1, 1);
  },
  'char-ascii': (g) => {
    text(g, 'A', 0, 3, 2, 1);
    put(g, 6, 8, 1); put(g, 7, 8, 1); put(g, 8, 8, 1); put(g, 7, 7, 1); put(g, 7, 9, 1);
    text(g, '65', 9, 6, 1, 1);
  },

  /* ===== GESP 1：四则运算 ===== */
  mul: (g) => {
    text(g, '×', 5, 3, 2, 1);
    text(g, '2', 1, 1, 1, 1); text(g, '3', 12, 10, 1, 1);
  },
  divmod: (g) => {
    text(g, '÷', 5, 3, 2, 1);
    text(g, '7', 1, 1, 1, 1); text(g, '2', 12, 10, 1, 1);
  },

  /* ===== GESP 2：数组最值 / 求和 ===== */
  'array-sum': (g) => {
    text(g, '+', 5, 1, 2, 1);
    for (const x of [1, 5, 9, 12]) rect(g, x, 12, 3, 3, 1);
  },

  /* ===== GESP 3/4：矩阵求和 / 转置 ===== */
  'matrix-sum': (g) => {
    frame(g, 1, 1, 14, 14, 2);
    rect(g, 5, 2, 1, 13, 2); rect(g, 10, 2, 1, 13, 2);
    rect(g, 2, 5, 13, 1, 2); rect(g, 2, 10, 13, 1, 2);
    text(g, '+', 5, 3, 2, 1);
  },

  /* ===== GESP 5：二分查找 / 下界 ===== */
  lowerbound: (g) => {
    rect(g, 1, 10, 2, 4, 2); rect(g, 4, 8, 2, 6, 2); rect(g, 7, 6, 2, 8, 1);
    rect(g, 10, 4, 2, 10, 2); rect(g, 13, 2, 2, 12, 2);
    rect(g, 6, 1, 4, 1, 1); put(g, 7, 2, 1); put(g, 8, 2, 1); put(g, 7, 3, 1); put(g, 8, 3, 1);
  },

  /* ===== GESP 6：迷宫 / 连通块 ===== */
  islands: (g) => {
    for (let y = 0; y < W; y += 1) for (let x = 0; x < W; x += 1) {
      const a = ((x + 0.5 - 4.5) / 3.3) ** 2 + ((y + 0.5 - 5) / 1.8) ** 2;
      const ah = (x + 0.5 - 4) ** 2 + (y + 0.5 - 4) ** 2;
      const b = ((x + 0.5 - 11) / 3.5) ** 2 + ((y + 0.5 - 10.5) / 1.9) ** 2;
      const bh = (x + 0.5 - 10.5) ** 2 + (y + 0.5 - 9.3) ** 2;
      if (a <= 1 || ah <= 1.8 || b <= 1 || bh <= 1.7) put(g, x, y, 1);
    }
    for (const y of [12, 14]) for (let x = 0; x < 16; x += 1) if (x % 4 < 2) put(g, x, y, 2);
    put(g, 15, 8, 2); put(g, 0, 2, 2);
  },

  /* ===== GESP 7：最短路 / 路径计数 ===== */
  shortest: (g) => { paintShortest(g); },
  'path-count': (g) => {
    line(g, 8, 3, 3, 8, 1); line(g, 3, 8, 8, 13, 1);
    line(g, 8, 3, 13, 8, 1); line(g, 13, 8, 8, 13, 1);
    line(g, 4, 8, 12, 8, 2);
    for (const [x, y] of [[8, 2], [2, 8], [14, 8], [8, 13]]) disc(g, x + 0.5, y + 0.5, 1.6, 1);
  },

  /* ===== GESP 8：状压（旅行商）/ 偶数子集 ===== */
  tsp: (g) => {
    const pts = [[8, 2], [13, 6], [11, 12], [4, 12], [2, 6]];
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      line(g, a[0], a[1], b[0], b[1], 1);
    }
    pts.forEach(([x, y]) => disc(g, x + 0.5, y + 0.5, 1.6, 1));
  },
  'subset-even': (g) => { paintSubsetEven(g); },

  transpose: (g) => { paintMatrixTranspose(g); },
  bsearch: (g) => { paintBsearch(g); },

  /* ===== 兜底 ===== */
  question: (g) => {
    frame(g, 1, 1, 14, 14, 2);
    text(g, '?', 5, 3, 2, 1);
  },
};

/* ------------------------------------------------------------ 关卡 → 图形 */

/* GESP 1~8 每类的奇数题 / 偶数题是两种不同任务（见 content/gesp 生成器），分别配图 */
/* 每道 GESP 专项关映射到语义匹配且相邻不重复的 16×16 像素印章 */
const GESP_EXACT = {
  'g1-arith-1': 'math-func',        // 温度换算
  'g1-arith-2': 'order-divmod',     // 分钟累加求时刻
  'g1-arith-3': 'matrix-sum',       // 矩形周长与面积
  'g1-arith-4': 'divmod',           // 奇偶与三五公倍数
  'g1-arith-5': 'for-sumk',         // 正负零三类计数
  'g1-arith-6': 'string-palindrome',// 数位拆解回文
  'g1-arith-7': 'loop-table',       // 嵌套循环矩形边框
  'g1-arith-8': 'greedy-coin',      // 购物满减最优付款
  'g2-array-basic-1': 'array-max',        // 严格次大值
  'g2-array-basic-2': 'array-sum',        // 奇偶分组输出
  'g2-array-basic-3': 'count-sort',       // 桶计数直方统计
  'g2-array-basic-4': 'char-ascii',       // 大小写字母互换
  'g2-array-basic-5': 'two-pointer',      // 子序列顺序判定
  'g2-array-basic-6': 'transpose',        // 矩形顺时针旋转 90 度
  'g2-array-basic-7': 'simulate-queue',   // 开关灯状态模拟
  'g2-array-basic-8': 'enum-chicken',     // 勾股三元组枚举
  'g3-matrix-1': 'base-convert',     // 十六进制转十进制
  'g3-matrix-2': 'bit-trick',        // 二的整数次幂掩码
  'g3-matrix-3': 'prefix-sum',       // 区间偶数计数前缀和
  'g3-matrix-4': 'two-pointer',      // 有序数组去重
  'g3-matrix-5': 'gcd-lcm',          // 区间因数最多
  'g3-matrix-6': 'for-stairs',       // 杨辉三角第 N 行
  'g3-matrix-7': 'recursion-fib',    // 汉诺塔第 K 步
  'g3-matrix-8': 'sort-rank',        // 版本号排序
  'g4-matrix-1': 'struct-sort',      // 多关键字竞赛排名
  'g4-matrix-2': 'recurrence-stairs',// 杨辉三角斜线路径
  'g4-matrix-3': 'diff-range',       // 二维前缀与差分
  'g4-matrix-4': 'bigint-add',       // 高精度大数除法
  'g4-matrix-5': 'map-count',        // STL 集合查询
  'g4-matrix-6': 'subset-even',      // 递归排列组合
  'g4-matrix-7': 'greedy-coin',      // 快递双指针装箱
  'g5-bsearch-1': 'bsearch',         // 二分答案：木材加工
  'g5-bsearch-2': 'lowerbound',      // 并行打印最短时间
  'g5-bsearch-3': 'greedy-coin',     // 贪心分糖果
  'g5-bsearch-4': 'stack-bracket',   // 单调栈
  'g5-bsearch-5': 'prime-sieve',     // 欧拉筛素数和
  'g5-bsearch-6': 'merge-count',     // 分治求极值
  'g5-bsearch-7': 'linked-list',     // 双栈模拟队列
  'g5-bsearch-8': 'vector-dynamic',  // 线性探测哈希
  'g6-bfs-grid-1': 'bfs-maze',       // 象棋马的遍历
  'g6-bfs-grid-2': 'dfs-island',     // 八连通细胞群
  'g6-bfs-grid-3': 'knapsack-full',  // 背包恰好装满
  'g6-bfs-grid-4': 'tree-traverse',  // 无根树重心
  'g6-bfs-grid-5': 'lis-linear',     // 环形房屋状态机 DP
  'g6-bfs-grid-6': 'graph-build',    // 二分图染色
  'g6-bfs-grid-7': 'string-palindrome', // KMP 模式匹配
  'g7-dijkstra-1': 'shortest',
  'g7-dijkstra-2': 'dijkstra',
  'g7-dijkstra-3': 'path-count',
  'g7-dijkstra-4': 'floyd-path',
  'g7-dijkstra-5': 'mst-kruskal',
  'g7-dijkstra-6': 'topo-sort',
  'g8-bitmask-1': 'tsp',
  'g8-bitmask-2': 'bitmask-dp',
  'g8-bitmask-3': 'subset-even',
  'g8-bitmask-4': 'interval-dp',
  'g8-bitmask-5': 'tree-dp',
  'g8-bitmask-6': 'fast-pow',
};

const GESP_RULES = [
  ['g1-arith', (n) => GESP_EXACT['g1-arith-' + n] || (n % 2 ? 'mul' : 'divmod')],
  ['g2-array-basic', (n) => GESP_EXACT['g2-array-basic-' + n] || (n % 2 ? 'array-max' : 'array-sum')],
  ['g3-matrix', (n) => GESP_EXACT['g3-matrix-' + n] || (n % 2 ? 'matrix-sum' : 'transpose')],
  ['g4-matrix', (n) => GESP_EXACT['g4-matrix-' + n] || (n % 2 ? 'matrix-sum' : 'transpose')],
  ['g5-bsearch', (n) => GESP_EXACT['g5-bsearch-' + n] || (n % 2 ? 'bsearch' : 'lowerbound')],
  ['g6-bfs-grid', (n) => GESP_EXACT['g6-bfs-grid-' + n] || (n % 2 ? 'maze' : 'islands')],
  ['g7-dijkstra', (n) => GESP_EXACT['g7-dijkstra-' + n] || (n % 2 ? 'shortest' : 'path-count')],
  ['g8-bitmask', (n) => GESP_EXACT['g8-bitmask-' + n] || (n % 2 ? 'tsp' : 'subset-even')],
];

/* 老关卡的 slug 都在 ART 里；万一以后新加关只填了题面，按关键词兜底 */
const FALLBACK = [
  [/质数|素数|公约|数论|筛/, 'function-prime'],
  [/斐波那契|递归/, 'recursion-fib'],
  [/乘法口诀/, 'loop-table'],
  [/倒计时|倒数/, 'loop-countdown'],
  [/星号|阶梯/, 'for-stairs'],
  [/季节|天气/, 'branch-season'],
  [/问候/, 'for-greet'],
  [/转置|矩阵/, 'matrix-transpose'],
  [/二分|查找/, 'bsearch'],
  [/最短路/, 'shortest'],
  [/背包/, 'dp-pack'],
  [/排序/, 'bubble-sort'],
  [/树/, 'tree-traverse'],
  [/字符串|回文|字符/, 'string-palindrome'],
  [/数组/, 'array-max'],
  [/循环|求和|和/, 'loop-sum'],
  [/输入输出/, 'io-ab'],
  [/分支|条件/, 'branch-grade'],
];

export function pixelArtFor(lv) {
  if (typeof lv === 'string') {
    if (ART[lv]) return lv;
  } else if (lv && lv.slug && ART[lv.slug]) {
    return lv.slug;
  }
  const slug = (typeof lv === 'string' ? lv : (lv && lv.slug) || '').toLowerCase();
  for (const [prefix, pick] of GESP_RULES) {
    if (slug.startsWith(prefix)) {
      const m = /-(\d+)$/.exec(slug);
      return pick(m ? Number(m[1]) : 1);
    }
  }
  // 有题面时先按题面关键词判（GESP 题面里写明了乘 / 商和余数 / 转置 / 连通块…）
  const statement = (lv && typeof lv === 'object' && lv.statementMd) || '';
  if (statement) {
    if (/转置/.test(statement)) return 'transpose';
    if (/商和余数|÷/.test(statement)) return 'divmod';
    if (/a\s*×\s*b|a\s*\*\s*b/.test(statement)) return 'mul';
    if (/连通块/.test(statement)) return 'islands';
    if (/最少步数/.test(statement)) return 'maze';
    if (/多少条长度等于最短路/.test(statement)) return 'path-count';
    if (/走遍所有点/.test(statement)) return 'tsp';
    if (/子集的和是偶数/.test(statement)) return 'subset-even';
  }
  const words = `${slug} ${(lv && lv.title) || ''} ${(lv && lv.topic) || ''}`;
  for (const [re, id] of FALLBACK) if (re.test(words)) return id;
  return 'question';
}

/* ------------------------------------------------------------ 输出 SVG */

function runsPath(g, v) {
  let d = '';
  for (let y = 0; y < W; y += 1) {
    let x = 0;
    while (x < W) {
      if (g[y][x] !== v) { x += 1; continue; }
      const x0 = x;
      while (x < W && g[y][x] === v) x += 1;
      const w = x - x0;
      d += `M${x0} ${y}h${w}v1h-${w}z`;
    }
  }
  return d;
}

const cache = new Map();
function artPaths(id) {
  if (cache.has(id)) return cache.get(id);
  const g = newGrid();
  (ART[id] || ART.question)(g);
  const out = { main: runsPath(g, 1), dim: runsPath(g, 2) };
  cache.set(id, out);
  return out;
}

/**
 * @param {string} id   像素图 id（一般就是关卡 slug / GESP 图形名）
 * @param {number} cx   中心 x（SVG 坐标）
 * @param {number} cy   中心 y
 * @param {number} size 图形边长（px）
 * @param {string} color 主色
 */
export function pixelGlyphSVG(id, cx, cy, size, color) {
  const p = artPaths(id);
  const k = size / W;
  const tx = (cx - 8 * k).toFixed(2);
  const ty = (cy - 8 * k).toFixed(2);
  return `<g class="tile-glyph px-glyph" transform="translate(${tx},${ty}) scale(${k.toFixed(4)})" shape-rendering="crispEdges" aria-hidden="true">`
    + (p.dim ? `<path d="${p.dim}" fill="${color}" fill-opacity=".42"/>` : '')
    + (p.main ? `<path d="${p.main}" fill="${color}"/>` : '')
    + '</g>';
}

/** 测试 / 预览用：导出单张 16×16 图 */
export function pixelArtGrid(id) {
  const g = newGrid();
  (ART[id] || ART.question)(g);
  return g;
}

export const PIXEL_ART_IDS = Object.keys(ART);

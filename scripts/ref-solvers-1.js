/**
 * ref-solvers-1.js —— 第 1–26 关的参考解法 + 输入生成器
 *
 * 用途：给每道题补足 10 个样例。样例的期望输出必须绝对正确，
 * 所以先用 solve() 跑一遍现成的 6 个测试点；全部对上才允许生成新样例。
 *
 * 约定：
 *   gen(i) -> string   第 i 组新输入（i 从 0 开始）
 *   solve(stdin) -> string  标准答案
 */

// 固定种子的伪随机，保证每次生成结果一致，便于复现
let seed = 20261123;
function rnd() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
function nums(s) { return String(s).trim().split(/\s+/).map(Number); }
function lines(s) { return String(s).replace(/\r/g, '').split('\n'); }

const L = [];
const add = (slug, gen, solve) => L.push({ slug, gen, solve });

add('io-ab',
  (i) => `${i === 0 ? 0 : ri(-1000, 1000)} ${i === 1 ? 0 : ri(-1000, 1000)}`,
  (s) => { const [a, b] = nums(s); return String(a + b); });

add('order-divmod',
  (i) => String(i === 0 ? 100 : i === 1 ? 999 : ri(100, 999)),
  (s) => {
    const n = nums(s)[0];
    return String(Math.floor(n / 100) + Math.floor(n / 10) % 10 + n % 10);
  });

add('branch-grade',
  () => String(ri(0, 100)),
  (s) => {
    const g = nums(s)[0];
    return g >= 90 ? 'A' : g >= 80 ? 'B' : g >= 70 ? 'C' : g >= 60 ? 'D' : 'E';
  });

add('loop-sum',
  (i) => String(i === 0 ? 1 : i === 1 ? 1000000 : ri(1, 1000)),
  (s) => {
    const n = nums(s)[0];
    return String((n * (n + 1)) / 2);
  });

add('array-max',
  (i) => {
    const n = i === 0 ? 1 : ri(1, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(i === 1 ? ri(-5, 5) : ri(-100000, 100000));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s);
    const a = nums(rows[1]);
    let mx = a[0]; let pos = 1;
    for (let i = 1; i < a.length; i += 1) if (a[i] > mx) { mx = a[i]; pos = i + 1; }
    return `${mx} ${pos}`;
  });

add('string-palindrome',
  (i) => {
    const pool = 'abcde 12';
    if (i === 0) return 'a';
    if (i === 1) return 'abba';
    let s = '';
    const n = ri(2, 10);
    for (let k = 0; k < n; k += 1) s += pool[Math.floor(rnd() * pool.length)];
    return s.trim() || 'a';
  },
  (s) => {
    const t = String(s).replace(/\r/g, '');
    const arr = t.split('');
    while (arr.length && arr[arr.length - 1] === '\n') arr.pop();
    const str = arr.join('');
    return str === str.split('').reverse().join('') ? 'YES' : 'NO';
  });

add('function-prime',
  (i) => String(i === 0 ? 1 : i === 1 ? 2 : i === 2 ? 1000000000 : ri(2, 100000)),
  (s) => {
    const n = nums(s)[0];
    if (n < 2) return 'NO';
    for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return 'NO';
    return 'YES';
  });

add('recursion-fib',
  (i) => String(i === 0 ? 1 : i === 1 ? 40 : ri(1, 40)),
  (s) => {
    const n = nums(s)[0];
    let a = 1; let b = 1;
    for (let i = 2; i <= n; i += 1) { const t = a + b; a = b; b = t; }
    return String(n === 1 ? 1 : a);
  });

add('sort-rank',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const rows = [`${n}`];
    const used = new Set();
    for (let k = 0; k < n; k += 1) {
      let id = ri(1, 1000);
      while (used.has(id)) id = ri(1, 1000);
      used.add(id);
      rows.push(`${id} ${i === 1 ? 100 : ri(0, 100)}`);
    }
    return rows.join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const n = Number(rows[0]);
    const arr = [];
    for (let i = 1; i <= n; i += 1) {
      const [id, score] = nums(rows[i]);
      arr.push([id, score]);
    }
    arr.sort((a, b) => (b[1] - a[1]) || (a[0] - b[0]));
    return arr.map((x) => x[0]).join(' ');
  });

add('binary-search',
  (i) => {
    const n = ri(1, 10);
    const a = [];
    let cur = ri(0, 5);
    for (let k = 0; k < n; k += 1) { cur += ri(1, 9); a.push(cur); }
    const x = i === 0 ? a[0] - 1 : i === 1 ? a[n - 1] + 1 : ri(1, a[n - 1] + 3);
    return `${n} ${x}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s);
    const [n, x] = nums(rows[0]);
    const a = nums(rows[1]);
    for (let i = 0; i < n; i += 1) if (a[i] >= x) return String(i + 1);
    return '-1';
  });

add('prefix-sum',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(-20, 20));
    const q = i === 1 ? 1 : ri(2, 5);
    const qs = [];
    for (let k = 0; k < q; k += 1) {
      const l = ri(1, n); const r = ri(l, n);
      qs.push(`${l} ${r}`);
    }
    return `${n}\n${a.join(' ')}\n${q}\n${qs.join('\n')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const n = Number(rows[0]);
    const a = nums(rows[1]);
    const q = Number(rows[2]);
    const pre = [0];
    for (let i = 0; i < n; i += 1) pre.push(pre[i] + a[i]);
    const out = [];
    for (let k = 0; k < q; k += 1) {
      const [l, r] = nums(rows[3 + k]);
      out.push(String(pre[r] - pre[l - 1]));
    }
    return out.join('\n');
  });

add('stack-bracket',
  (i) => {
    const pool = '()[]{}';
    if (i === 0) return '()';
    if (i === 1) return '(]';
    let s = '';
    const n = ri(2, 10);
    for (let k = 0; k < n; k += 1) s += pool[Math.floor(rnd() * pool.length)];
    return s;
  },
  (s) => {
    const t = String(s).replace(/[\r\n]/g, '');
    const st = [];
    const pair = { ')': '(', ']': '[', '}': '{' };
    for (const ch of t) {
      if (ch === '(' || ch === '[' || ch === '{') st.push(ch);
      else if (!st.length || st.pop() !== pair[ch]) return 'NO';
    }
    return st.length ? 'NO' : 'YES';
  });

add('dsu-friends',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const m = i === 1 ? 0 : ri(0, 4);
    const es = [];
    for (let k = 0; k < m; k += 1) es.push(`${ri(1, n)} ${ri(1, n)}`);
    const q = ri(1, 4);
    const qs = [];
    for (let k = 0; k < q; k += 1) qs.push(`${ri(1, n)} ${ri(1, n)}`);
    return [`${n} ${m}`, ...es, `${q}`, ...qs].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m] = nums(rows[0]);
    const p = Array.from({ length: n + 1 }, (_, i) => i);
    const find = (x) => (p[x] === x ? x : (p[x] = find(p[x])));
    for (let k = 0; k < m; k += 1) {
      const [a, b] = nums(rows[1 + k]);
      const ra = find(a); const rb = find(b);
      if (ra !== rb) p[ra] = rb;
    }
    const q = Number(rows[1 + m]);
    const out = [];
    for (let k = 0; k < q; k += 1) {
      const [a, b] = nums(rows[2 + m + k]);
      out.push(find(a) === find(b) ? 'YES' : 'NO');
    }
    return out.join('\n');
  });

add('bfs-maze',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 5);
    const m = i === 0 ? 1 : ri(2, 5);
    const g = [];
    for (let r = 0; r < n; r += 1) {
      const row = [];
      for (let c = 0; c < m; c += 1) row.push(i === 1 ? 0 : (rnd() < 0.25 ? 1 : 0));
      g.push(row);
    }
    g[0][0] = 0; g[n - 1][m - 1] = 0;
    const sx = 1; const sy = 1; const ex = n; const ey = m;
    return [`${n} ${m}`, ...g.map((r) => r.join(' ')), `${sx} ${sy} ${ex} ${ey}`].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m] = nums(rows[0]);
    const g = [];
    for (let r = 0; r < n; r += 1) g.push(nums(rows[1 + r]));
    const [sx, sy, ex, ey] = nums(rows[1 + n]);
    const dist = Array.from({ length: n }, () => new Array(m).fill(-1));
    const q = [[sx - 1, sy - 1]];
    dist[sx - 1][sy - 1] = 0;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let h = 0; h < q.length; h += 1) {
      const [x, y] = q[h];
      for (const [dx, dy] of dirs) {
        const nx = x + dx; const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= m) continue;
        if (g[nx][ny] !== 0 || dist[nx][ny] !== -1) continue;
        dist[nx][ny] = dist[x][y] + 1;
        q.push([nx, ny]);
      }
    }
    return String(dist[ex - 1][ey - 1]);
  });

add('dp-pack',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 6);
    const W = i === 1 ? 1 : ri(5, 20);
    const items = [];
    for (let k = 0; k < n; k += 1) items.push(`${ri(1, W + 2)} ${ri(1, 30)}`);
    return [`${n} ${W}`, ...items].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, W] = nums(rows[0]);
    const dp = new Array(W + 1).fill(0);
    for (let k = 0; k < n; k += 1) {
      const [w, v] = nums(rows[1 + k]);
      for (let j = W; j >= w; j -= 1) dp[j] = Math.max(dp[j], dp[j - w] + v);
    }
    return String(dp[W]);
  });

add('base-convert',
  (i) => String(i === 0 ? 0 : i === 1 ? 1000000000 : ri(1, 1000)),
  (s) => {
    const n = Number(String(s).trim());
    return n.toString(2);
  });

add('bit-trick',
  (i) => String(i === 0 ? 0 : i === 1 ? 1000000000 : ri(1, 100000)),
  (s) => {
    let n = Number(String(s).trim());
    let c = 0;
    while (n > 0) { c += n & 1; n = Math.floor(n / 2); }
    return String(c);
  });

add('enum-chicken',
  (i) => String(i === 0 ? 1 : i === 1 ? 200 : ri(1, 200)),
  (s) => {
    const N = Number(String(s).trim());
    const out = [];
    for (let x = 0; x <= N; x += 1) {
      for (let y = 0; y <= N - x; y += 1) {
        const z = N - x - y;
        if (z % 3 !== 0) continue;
        if (5 * x + 3 * y + z / 3 === N) out.push(`${x} ${y} ${z}`);
      }
    }
    return out.join('\n');
  });

add('simulate-queue',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const t = [];
    for (let k = 0; k < n; k += 1) t.push(ri(1, 100));
    return `${n}\n${t.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const t = nums(rows[1]);
    let cur = 0;
    const out = [];
    for (const v of t) { out.push(String(cur)); cur += v; }
    return out.join(' ');
  });

add('struct-sort',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 6);
    const used = new Set();
    const rows = [`${n}`];
    const names = ['amy', 'bob', 'cat', 'dan', 'eve', 'fay', 'gus', 'hal'];
    for (let k = 0; k < n; k += 1) {
      let nm = pick(names);
      while (used.has(nm)) nm = pick(names) + k;
      used.add(nm);
      rows.push(`${nm} ${i === 1 ? 100 : ri(0, 100)}`);
    }
    return rows.join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const n = Number(rows[0]);
    const a = [];
    for (let i = 1; i <= n; i += 1) {
      const parts = rows[i].trim().split(/\s+/);
      a.push([parts[0], Number(parts[1])]);
    }
    a.sort((x, y) => (y[1] - x[1]) || x[0].localeCompare(y[0]));
    return a.map((x) => `${x[0]} ${x[1]}`).join('\n');
  });

add('matrix-transpose',
  (i) => {
    const m = i === 0 ? 1 : ri(2, 4);
    const n = i === 0 ? 1 : ri(2, 4);
    const rows = [`${m} ${n}`];
    for (let r = 0; r < m; r += 1) {
      const row = [];
      for (let c = 0; c < n; c += 1) row.push(ri(-20, 20));
      rows.push(row.join(' '));
    }
    return rows.join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [m, n] = nums(rows[0]);
    const g = [];
    for (let r = 0; r < m; r += 1) g.push(nums(rows[1 + r]));
    const out = [];
    for (let c = 0; c < n; c += 1) {
      const row = [];
      for (let r = 0; r < m; r += 1) row.push(g[r][c]);
      out.push(row.join(' '));
    }
    return out.join('\n');
  });

add('math-func',
  (i) => {
    if (i === 0) return '0 0 0 0';
    return `${ri(-100, 100)} ${ri(-100, 100)} ${ri(-100, 100)} ${ri(-100, 100)}`;
  },
  (s) => {
    const [a, b, c, d] = nums(s);
    const dist = Math.sqrt((a - c) ** 2 + (b - d) ** 2);
    return dist.toFixed(2);
  });

add('bubble-sort',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(i === 1 ? ri(0, 3) : ri(0, 100));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    return nums(rows[1]).slice().sort((x, y) => y - x).join(' ');
  });

add('greedy-coin',
  (i) => String(i === 0 ? 1 : i === 1 ? 10000 : ri(1, 999)),
  (s) => {
    let n = Number(String(s).trim());
    let c = 0;
    for (const d of [100, 50, 20, 10, 5, 1]) { c += Math.floor(n / d); n %= d; }
    return String(c);
  });

add('recurrence-stairs',
  (i) => String(i === 0 ? 1 : i === 1 ? 40 : ri(1, 40)),
  (s) => {
    const n = Number(String(s).trim());
    let a = 1; let b = 2;
    if (n === 1) return '1';
    for (let i = 3; i <= n; i += 1) { const t = a + b; a = b; b = t; }
    return String(b);
  });

add('prime-sieve',
  (i) => String(i === 0 ? 2 : i === 1 ? 1000000 : ri(2, 2000)),
  (s) => {
    const n = Number(String(s).trim());
    const mark = new Uint8Array(n + 1);
    let c = 0;
    for (let i = 2; i <= n; i += 1) {
      if (mark[i]) continue;
      c += 1;
      for (let j = i * i; j <= n; j += i) mark[j] = 1;
    }
    return String(c);
  });

module.exports = { solvers: L, helpers: { ri, rnd, nums, lines } };

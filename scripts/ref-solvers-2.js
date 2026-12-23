/**
 * ref-solvers-2.js —— 第 27–52 关的参考解法 + 输入生成器
 * 约定同 ref-solvers-1.js：gen(i) 生成输入，solve(stdin) 给标准答案。
 */
let seed = 771013;
function rnd() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function nums(s) { return String(s).trim().split(/\s+/).map(Number); }
function lines(s) { return String(s).replace(/\r/g, '').split('\n'); }

const L = [];
const add = (slug, gen, solve) => L.push({ slug, gen, solve });

// 生成一棵随机合法二叉树：返回 [lc, rc]（0 基，-1 表示空），根固定 0
function randTree(n) {
  const lc = new Array(n).fill(-1);
  const rc = new Array(n).fill(-1);
  for (let i = 1; i < n; i += 1) {
    let p = ri(0, i - 1);
    let guard = 0;
    while (lc[p] !== -1 && rc[p] !== -1 && guard < 50) { p = ri(0, i - 1); guard += 1; }
    if (lc[p] === -1) lc[p] = i; else rc[p] = i;
  }
  return [lc, rc];
}

add('tree-traverse',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 7);
    const [lc, rc] = randTree(n);
    return [`${n}`, ...lc.map((v, k) => `${v} ${rc[k]}`)].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const n = Number(rows[0]);
    const lc = []; const rc = [];
    for (let i = 0; i < n; i += 1) { const [a, b] = nums(rows[1 + i]); lc.push(a); rc.push(b); }
    const out = [];
    const go = (u) => { if (u === -1) return; go(lc[u]); out.push(u); go(rc[u]); };
    go(0);
    return out.join(' ');
  });

add('dfs-island',
  (i) => {
    const m = i === 0 ? 1 : ri(2, 6);
    const n = i === 0 ? 1 : ri(2, 6);
    const g = [];
    for (let r = 0; r < m; r += 1) {
      const row = [];
      for (let c = 0; c < n; c += 1) row.push(i === 1 ? 0 : (rnd() < 0.45 ? 1 : 0));
      g.push(row);
    }
    return [`${m} ${n}`, ...g.map((r) => r.join(' '))].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [m, n] = nums(rows[0]);
    const g = [];
    for (let r = 0; r < m; r += 1) g.push(nums(rows[1 + r]));
    const seen = Array.from({ length: m }, () => new Array(n).fill(false));
    const dfs = (x, y) => {
      if (x < 0 || y < 0 || x >= m || y >= n || g[x][y] !== 1 || seen[x][y]) return;
      seen[x][y] = true;
      dfs(x + 1, y); dfs(x - 1, y); dfs(x, y + 1); dfs(x, y - 1);
    };
    let c = 0;
    for (let r = 0; r < m; r += 1) for (let cc = 0; cc < n; cc += 1) {
      if (g[r][cc] === 1 && !seen[r][cc]) { c += 1; dfs(r, cc); }
    }
    return String(c);
  });

add('linked-list',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(0, 99));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    return nums(rows[1]).slice().reverse().join(' ');
  });

add('bigint-add',
  (i) => {
    const mk = (len) => {
      let out = String(ri(1, 9));
      for (let k = 1; k < len; k += 1) out += String(ri(0, 9));
      return out;
    };
    if (i === 0) return '1 1';
    return `${mk(ri(1, 30))} ${mk(ri(1, 30))}`;
  },
  (s) => {
    const [a, b] = String(s).trim().split(/\s+/);
    return String(BigInt(a) + BigInt(b));
  });

add('vector-dynamic',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 6);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(0, 50));
    const m = i === 1 ? 0 : ri(1, 4);
    const ops = [];
    let len = n;
    for (let k = 0; k < m; k += 1) {
      const pos = ri(1, len + 1);
      ops.push(`${pos} ${ri(0, 50)}`);
      len += 1;
    }
    return [`${n}`, a.join(' '), String(m), ...ops].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const a = nums(rows[1]);
    const m = Number(rows[2]);
    for (let k = 0; k < m; k += 1) {
      const [pos, val] = nums(rows[3 + k]);
      a.splice(pos - 1, 0, val);
    }
    return a.join(' ');
  });

add('heap-priority',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 7);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(1, 30));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const h = nums(rows[1]).slice().sort((x, y) => x - y);
    if (h.length <= 1) return '0';
    let total = 0;
    // 小数据下用有序数组模拟堆足够
    while (h.length > 1) {
      h.sort((x, y) => x - y);
      const a = h.shift(); const b = h.shift();
      total += a + b;
      h.push(a + b);
    }
    return String(total);
  });

add('map-count',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const pool = ['apple', 'banana', 'cat', 'dog', 'eve'];
    const ws = [];
    for (let k = 0; k < n; k += 1) ws.push(pool[Math.floor(rnd() * pool.length)]);
    return `${n}\n${ws.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const ws = rows[1].trim().split(/\s+/);
    const m = new Map();
    ws.forEach((w) => m.set(w, (m.get(w) || 0) + 1));
    return [...m.keys()].sort().map((w) => `${w} ${m.get(w)}`).join('\n');
  });

add('insert-sort',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(i === 1 ? ri(0, 2) : ri(0, 100));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    return nums(rows[1]).slice().sort((x, y) => x - y).join(' ');
  });

add('merge-count',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(0, 20));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const a = nums(rows[1]);
    let c = 0;
    for (let i = 0; i < a.length; i += 1) {
      for (let j = i + 1; j < a.length; j += 1) if (a[i] > a[j]) c += 1;
    }
    return String(c);
  });

add('diff-range',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const m = i === 1 ? 1 : ri(1, 5);
    const ops = [];
    for (let k = 0; k < m; k += 1) {
      const l = ri(1, n); const r = ri(l, n);
      ops.push(`${l} ${r} ${ri(-10, 10)}`);
    }
    return [`${n} ${m}`, ...ops].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m] = nums(rows[0]);
    const d = new Array(n + 2).fill(0);
    for (let k = 0; k < m; k += 1) {
      const [l, r, v] = nums(rows[1 + k]);
      d[l] += v; d[r + 1] -= v;
    }
    let cur = 0;
    let best = Infinity;
    for (let i = 1; i <= n; i += 1) { cur += d[i]; best = Math.min(best, cur); }
    return String(best);
  });

add('two-pointer',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(0, 20));
    a.sort((x, y) => x - y);
    let t;
    if (i === 0) t = a[0] * 2;
    else {
      const x = ri(0, n - 1); const y = ri(0, n - 1);
      t = a[x] + a[y];
    }
    return `${n} ${t}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, t] = nums(rows[0]);
    const a = nums(rows[1]);
    let l = 0; let r = n - 1;
    while (l < r) {
      const sum = a[l] + a[r];
      if (sum === t) return `YES ${l + 1} ${r + 1}`;
      if (sum < t) l += 1; else r -= 1;
    }
    return 'NO';
  });

add('gcd-lcm',
  (i) => (i === 0 ? '1 1' : `${ri(1, 200)} ${ri(1, 200)}`),
  (s) => {
    const [a, b] = nums(s).map(BigInt);
    const g = (x, y) => (y === 0n ? x : g(y, x % y));
    const gg = g(a, b);
    return `${gg}\n${(a / gg) * b}`;
  });

add('fast-pow',
  (i) => (i === 0 ? '7 0 1' : `${ri(1, 1000)} ${ri(0, 1000)} ${ri(1, 1000)}`),
  (s) => {
    const [a, b, p] = nums(s).map(BigInt);
    let base = a % p; let e = b; let r = 1n % p;
    while (e > 0n) {
      if (e & 1n) r = (r * base) % p;
      base = (base * base) % p;
      e /= 2n;
    }
    return String(r);
  });

add('graph-build',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 6);
    const m = i === 1 ? 0 : ri(1, 8);
    const es = [];
    for (let k = 0; k < m; k += 1) es.push(`${ri(1, n)} ${ri(1, n)}`);
    return [`${n} ${m}`, ...es].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m] = nums(rows[0]);
    const g = Array.from({ length: n + 1 }, () => []);
    for (let k = 0; k < m; k += 1) {
      const [u, v] = nums(rows[1 + k]);
      g[u].push(v);
      if (v !== u) g[v].push(u);   // 自环只记一次，重边仍原样保留
    }
    return g.slice(1).map((a) => a.sort((x, y) => x - y).join(' ')).join('\n');
  });

add('floyd-path',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 5);
    const m = i === 1 ? 0 : ri(1, 6);
    const es = [];
    for (let k = 0; k < m; k += 1) es.push(`${ri(1, n)} ${ri(1, n)} ${ri(1, 20)}`);
    const q = ri(1, 4);
    const qs = [];
    for (let k = 0; k < q; k += 1) qs.push(`${ri(1, n)} ${ri(1, n)}`);
    return [`${n} ${m}`, ...es, `${q}`, ...qs].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m] = nums(rows[0]);
    const INF = Infinity;
    const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j ? 0 : INF)));
    for (let k = 0; k < m; k += 1) {
      const [u, v, w] = nums(rows[1 + k]);
      if (w < d[u][v]) d[u][v] = w;
    }
    for (let k = 1; k <= n; k += 1) for (let i = 1; i <= n; i += 1) for (let j = 1; j <= n; j += 1) {
      if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
    }
    const q = Number(rows[1 + m]);
    const out = [];
    for (let k = 0; k < q; k += 1) {
      const [a, b] = nums(rows[2 + m + k]);
      out.push(d[a][b] === INF ? '-1' : String(d[a][b]));
    }
    return out.join('\n');
  });

add('mst-kruskal',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 6);
    const m = i === 1 ? 0 : ri(1, 9);
    const es = [];
    for (let k = 0; k < m; k += 1) es.push(`${ri(1, n)} ${ri(1, n)} ${ri(1, 20)}`);
    return [`${n} ${m}`, ...es].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m] = nums(rows[0]);
    const p = Array.from({ length: n + 1 }, (_, i) => i);
    const find = (x) => (p[x] === x ? x : (p[x] = find(p[x])));
    const es = [];
    for (let k = 0; k < m; k += 1) es.push(nums(rows[1 + k]));
    es.sort((a, b) => a[2] - b[2]);
    let total = 0; let used = 0;
    for (const [u, v, w] of es) {
      const a = find(u); const b = find(v);
      if (a === b) continue;
      p[a] = b; total += w; used += 1;
    }
    return used === n - 1 ? String(total) : '-1';
  });

add('topo-sort',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 6);
    const m = i === 1 ? 0 : ri(1, 6);
    const es = [];
    for (let k = 0; k < m; k += 1) {
      const u = ri(1, n); const v = ri(1, n);
      if (u !== v) es.push(`${u} ${v}`);
    }
    return [`${n} ${es.length}`, ...es].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m] = nums(rows[0]);
    const g = Array.from({ length: n + 1 }, () => []);
    const deg = new Array(n + 1).fill(0);
    for (let k = 0; k < m; k += 1) {
      const [u, v] = nums(rows[1 + k]);
      g[u].push(v); deg[v] += 1;
    }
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
  });

add('lis-linear',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 8);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(1, 20));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const a = nums(rows[1]);
    const dp = new Array(a.length).fill(1);
    for (let i = 1; i < a.length; i += 1) {
      for (let j = 0; j < i; j += 1) if (a[j] < a[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
    }
    return String(a.length ? Math.max(...dp) : 0);
  });

add('knapsack-full',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 5);
    const V = i === 1 ? 1 : ri(5, 20);
    const items = [];
    for (let k = 0; k < n; k += 1) items.push(`${ri(1, V + 2)} ${ri(1, 20)}`);
    return [`${n} ${V}`, ...items].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, V] = nums(rows[0]);
    const dp = new Array(V + 1).fill(0);
    for (let k = 0; k < n; k += 1) {
      const [w, v] = nums(rows[1 + k]);
      for (let j = w; j <= V; j += 1) dp[j] = Math.max(dp[j], dp[j - w] + v);
    }
    return String(dp[V]);
  });

add('interval-dp',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 7);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(ri(1, 20));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const a = nums(rows[1]);
    const n = a.length;
    if (n <= 1) return '0';
    const pre = [0];
    for (let i = 0; i < n; i += 1) pre.push(pre[i] + a[i]);
    const dp = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let len = 2; len <= n; len += 1) {
      for (let l = 0; l + len - 1 < n; l += 1) {
        const r = l + len - 1;
        dp[l][r] = Infinity;
        for (let k = l; k < r; k += 1) {
          dp[l][r] = Math.min(dp[l][r], dp[l][k] + dp[k + 1][r] + pre[r + 1] - pre[l]);
        }
      }
    }
    return String(dp[0][n - 1]);
  });

add('tree-dp',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 7);
    const w = [];
    for (let k = 0; k < n; k += 1) w.push(ri(0, 20));
    const es = [];
    for (let k = 2; k <= n; k += 1) es.push(`${ri(1, k - 1)} ${k}`);
    return [`${n}`, w.join(' '), ...es].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const n = Number(rows[0]);
    const w = nums(rows[1]);
    const g = Array.from({ length: n + 1 }, () => []);
    for (let k = 2; k <= n; k += 1) {
      const [u, v] = nums(rows[k]);
      g[u].push(v); g[v].push(u);
    }
    // 迭代版树形 DP：先按 BFS 排出父子顺序，再倒序合并，避免 n=10000 时爆栈
    const parent = new Array(n + 1).fill(0);
    const order = [];
    const stack = [1];
    parent[1] = -1;
    while (stack.length) {
      const u = stack.pop();
      order.push(u);
      for (const v of g[u]) {
        if (parent[v] !== 0) continue;
        parent[v] = u;
        stack.push(v);
      }
    }
    const take = new Array(n + 1).fill(0);
    const skip = new Array(n + 1).fill(0);
    for (let i = order.length - 1; i >= 0; i -= 1) {
      const u = order[i];
      take[u] = w[u - 1];
      skip[u] = 0;
      for (const v of g[u]) {
        if (parent[v] !== u) continue;
        take[u] += skip[v];
        skip[u] += Math.max(take[v], skip[v]);
      }
    }
    return String(Math.max(0, take[1], skip[1]));
  });

add('bitmask-dp',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 4);
    const k = i === 1 ? 0 : ri(0, Math.min(n * n, 5));
    return `${n} ${k}`;
  },
  (s) => {
    const [n, k] = nums(s);
    const masks = [];
    for (let m = 0; m < (1 << n); m += 1) if ((m & (m << 1)) === 0) masks.push(m);
    const bits = (m) => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
    // dp[rows][kings] 累加
    let dp = new Map([[0, 1]]); // key: mask*100+kings → 简化用二维数组
    let cur = new Array((1 << n)).fill(null).map(() => new Array(k + 1).fill(0n));
    for (const m of masks) { const c = bits(m); if (c <= k) cur[m][c] = 1n; }
    for (let r = 1; r < n; r += 1) {
      const nxt = new Array((1 << n)).fill(null).map(() => new Array(k + 1).fill(0n));
      for (const a of masks) {
        for (const b of masks) {
          if ((a & b) || ((a << 1) & b) || ((a >> 1) & b)) continue;
          const cb = bits(b);
          for (let t = 0; t + cb <= k; t += 1) {
            if (cur[a][t]) nxt[b][t + cb] += cur[a][t];
          }
        }
      }
      cur = nxt;
    }
    let ans = 0n;
    for (const m of masks) ans += cur[m][k] || 0n;
    return String(ans);
  });

add('dijkstra',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 5);
    const m = i === 1 ? 0 : ri(1, 6);
    const s = ri(1, n);
    const es = [];
    for (let k = 0; k < m; k += 1) es.push(`${ri(1, n)} ${ri(1, n)} ${ri(1, 20)}`);
    return [`${n} ${m} ${s}`, ...es].join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const [n, m, start] = nums(rows[0]);
    const g = Array.from({ length: n + 1 }, () => []);
    for (let k = 0; k < m; k += 1) {
      const [u, v, w] = nums(rows[1 + k]);
      g[u].push([v, w]);
    }
    const dist = new Array(n + 1).fill(Infinity);
    const done = new Array(n + 1).fill(false);
    dist[start] = 0;
    for (let it = 0; it < n; it += 1) {
      let u = -1;
      for (let i = 1; i <= n; i += 1) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0) break;
      done[u] = true;
      for (const [v, w] of g[u]) if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
    }
    const out = [];
    for (let i = 1; i <= n; i += 1) out.push(dist[i] === Infinity ? '2147483647' : String(dist[i]));
    return out.join('\n');
  });

add('count-sort',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 12);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(i === 1 ? ri(0, 1) : ri(0, 100));
    return `${n}\n${a.join(' ')}`;
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const a = nums(rows[1]);
    const c = new Array(101).fill(0);
    a.forEach((v) => { c[v] += 1; });
    return c.map((v, i) => `${i} ${v}`).join('\n');
  });

add('tree-orders',
  (i) => {
    const n = i === 0 ? 1 : ri(2, 7);
    // 1 基，-1 表示空
    const l = new Array(n + 1).fill(-1);
    const r = new Array(n + 1).fill(-1);
    for (let v = 2; v <= n; v += 1) {
      let p = ri(1, v - 1);
      let guard = 0;
      while (l[p] !== -1 && r[p] !== -1 && guard < 50) { p = ri(1, v - 1); guard += 1; }
      if (l[p] === -1) l[p] = v; else r[p] = v;
    }
    const rows = [`${n}`];
    for (let v = 1; v <= n; v += 1) rows.push(`${l[v]} ${r[v]}`);
    return rows.join('\n');
  },
  (s) => {
    const rows = lines(s).filter((x) => x.trim());
    const n = Number(rows[0]);
    const l = []; const r = [];
    for (let i = 1; i <= n; i += 1) { const [a, b] = nums(rows[i]); l.push(a); r.push(b); }
    const pre = []; const ino = []; const post = [];
    const go = (u) => {
      if (u === -1) return;
      pre.push(u); go(l[u - 1]); ino.push(u); go(r[u - 1]); post.push(u);
    };
    go(1);
    return [pre.join(' '), ino.join(' '), post.join(' ')].join('\n');
  });

add('char-ascii',
  (i) => {
    const pool = 'abZ1 9!中文.,';
    if (i === 0) return '   ';
    if (i === 1) return 'a';
    let s = '';
    const n = ri(3, 20);
    for (let k = 0; k < n; k += 1) s += pool[Math.floor(rnd() * pool.length)];
    return s;
  },
  (s) => {
    const t = String(s).replace(/\r/g, '').replace(/\n$/, '');
    let letters = 0; let digits = 0; let spaces = 0; let other = 0;
    for (const ch of t) {
      const c = ch.charCodeAt(0);
      if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) letters += 1;
      else if (c >= 48 && c <= 57) digits += 1;
      else if (ch === ' ') spaces += 1;
      else if (ch === '\n' || ch === '\r') { /* 行尾不算字符 */ }
      else other += 1;
    }
    return [letters, digits, spaces, other].join('\n');
  });

module.exports = { solvers: L };

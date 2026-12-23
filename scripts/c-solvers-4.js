'use strict';

const solvers = [];
const add = (slug, gen, solve) => solvers.push({ slug, gen, solve });

/* ---------------- 40 graph-build-c：有向边 → 出边表 ---------------- */
add('graph-build-c',
  (i) => {
    if (i === 0) return '3 2\n1 2\n2 3\n';
    if (i === 1) return '2 0\n';
    const n = 4 + (i % 9);
    const m = i * 2;
    const lines = [];
    for (let k = 0; k < m; k += 1) {
      const u = 1 + ((k + i) % n);
      const v = 1 + ((k * 3 + i) % n);
      lines.push(`${u} ${v}`);
    }
    return `${n} ${m}\n${lines.join('\n')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = t[p++];
    const m = t[p++];
    const adj = Array.from({ length: n + 1 }, () => []);
    for (let k = 0; k < m; k += 1) {
      const u = t[p++];
      const v = t[p++];
      adj[u].push(v);
    }
    const out = [];
    for (let i = 1; i <= n; i += 1) out.push([adj[i].length, ...adj[i]].join(' '));
    return out.join('\n');
  });

/* ---------------- 41 floyd-path-c：有向图直径 ---------------- */
add('floyd-path-c',
  (i) => {
    if (i === 0) return '3 3\n1 2 1\n2 3 1\n1 3 5\n';
    if (i === 1) return '1 0\n';
    if (i === 2) return '4 0\n';
    const n = 3 + (i % 8);
    const lines = [];
    for (let k = 1; k < n; k += 1) lines.push(`${k} ${k + 1} ${1 + ((k * 3 + i) % 5)}`);
    const extra = 2 + (i % 9);
    for (let k = 0; k < extra; k += 1) {
      const u = 1 + ((k * 7 + i) % n);
      const v = 1 + ((k * 3 + i * 2) % n);
      const w = 1 + ((k * 5 + i) % 9);
      lines.push(`${u} ${v} ${w}`);
    }
    return `${n} ${lines.length}\n${lines.join('\n')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = t[p++];
    const m = t[p++];
    const INF = 1e15;
    const d = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r === c ? 0 : INF)));
    for (let k = 0; k < m; k += 1) {
      const u = t[p++] - 1;
      const v = t[p++] - 1;
      const w = t[p++];
      if (w < d[u][v]) d[u][v] = w;
    }
    for (let k = 0; k < n; k += 1) {
      for (let i2 = 0; i2 < n; i2 += 1) {
        if (d[i2][k] >= INF) continue;
        for (let j = 0; j < n; j += 1) {
          if (d[k][j] >= INF) continue;
          if (d[i2][k] + d[k][j] < d[i2][j]) d[i2][j] = d[i2][k] + d[k][j];
        }
      }
    }
    let best = -1;
    for (let i2 = 0; i2 < n; i2 += 1) {
      for (let j = 0; j < n; j += 1) {
        if (i2 === j) continue;
        if (d[i2][j] < INF && d[i2][j] > best) best = d[i2][j];
      }
    }
    return String(best);
  });

/* ---------------- 42 mst-kruskal-c：输出被选中的边编号 ---------------- */
add('mst-kruskal-c',
  (i) => {
    if (i === 0) return '3 3\n1 2 1\n2 3 2\n1 3 3\n';
    if (i === 1) return '2 1\n1 2 5\n';
    const n = 3 + (i % 6);
    const broken = i % 5 === 0;
    const edges = [];
    for (let k = 1; k < n; k += 1) {
      if (broken && k === n - 1) continue;
      edges.push([k, k + 1, 1 + ((k * 3 + i) % 4)]);
    }
    const extra = 1 + (i % 6);
    for (let k = 0; k < extra; k += 1) {
      const u = 1 + ((k * 7 + i) % n);
      const v = 1 + ((k * 3 + i * 2) % n);
      edges.push([u, v, 1 + ((k * 5 + i) % 4)]);
    }
    const lines = edges.map(([u, v, w]) => `${u} ${v} ${w}`);
    return `${n} ${lines.length}\n${lines.join('\n')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = t[p++];
    const m = t[p++];
    const edges = [];
    for (let k = 0; k < m; k += 1) {
      const u = t[p++];
      const v = t[p++];
      const w = t[p++];
      edges.push({ u, v, w, id: k + 1 });
    }
    edges.sort((a, b) => (a.w - b.w) || (a.id - b.id));
    const fa = Array.from({ length: n + 1 }, (_, k) => k);
    const find = (x) => {
      let r = x;
      while (fa[r] !== r) r = fa[r];
      while (fa[x] !== r) { const nx = fa[x]; fa[x] = r; x = nx; }
      return r;
    };
    const picked = [];
    for (const e of edges) {
      if (picked.length === n - 1) break;
      const a = find(e.u);
      const b = find(e.v);
      if (a === b) continue;
      fa[a] = b;
      picked.push(e.id);
    }
    if (picked.length < n - 1) return '-1';
    picked.sort((a, b) => a - b);
    return picked.join(' ');
  });

/* ---------------- 43 topo-sort-c：每个点的最早学期 ---------------- */
add('topo-sort-c',
  (i) => {
    const n = 3 + (i % 8);
    const edges = [];
    for (let k = 2; k <= n; k += 1) {
      const p = 1 + ((k * 7 + i * 3) % (k - 1));
      edges.push([p, k]);
    }
    const extra = i % 5;
    for (let k = 0; k < extra; k += 1) {
      const u = 1 + ((k * 3 + i) % (n - 1));
      const v = u + 1 + ((k + i) % (n - u));
      edges.push([u, v]);
    }
    if (i % 4 === 2) edges.push([n, 1]);
    const lines = edges.map(([u, v]) => `${u} ${v}`);
    return `${n} ${lines.length}\n${lines.join('\n')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = t[p++];
    const m = t[p++];
    const adj = Array.from({ length: n + 1 }, () => []);
    const indeg = new Array(n + 1).fill(0);
    for (let k = 0; k < m; k += 1) {
      const u = t[p++];
      const v = t[p++];
      adj[u].push(v);
      indeg[v] += 1;
    }
    const lvl = new Array(n + 1).fill(0);
    const q = [];
    for (let u = 1; u <= n; u += 1) if (indeg[u] === 0) q.push(u);
    let head = 0;
    let seen = 0;
    while (head < q.length) {
      const u = q[head++];
      seen += 1;
      for (const v of adj[u]) {
        if (lvl[u] + 1 > lvl[v]) lvl[v] = lvl[u] + 1;
        indeg[v] -= 1;
        if (indeg[v] === 0) q.push(v);
      }
    }
    if (seen < n) return '-1';
    const out = [];
    for (let u = 1; u <= n; u += 1) out.push(String(lvl[u]));
    return out.join('\n');
  });

/* ---------------- 44 lis-linear-c：以每个位置结尾的 LIS 长度 ---------------- */
add('lis-linear-c',
  (i) => {
    if (i === 0) return '5\n1 3 2 4 5\n';
    if (i === 1) return '1\n7\n';
    const n = 2 + (i % 9);
    const a = [];
    if (i % 4 === 0) {
      for (let k = 0; k < n; k += 1) a.push((i % 11) - 5);
      return `${n}\n${a.join(' ')}\n`;
    }
    for (let k = 0; k < n; k += 1) a.push(((k * 37 + i * 11) % 21) - 10);
    a[n - 1] = i % 1001;
    return `${n}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    const n = t[0];
    const a = t.slice(1, 1 + n);
    const f = new Array(n).fill(1);
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < i; j += 1) {
        if (a[j] < a[i] && f[j] + 1 > f[i]) f[i] = f[j] + 1;
      }
    }
    return f.join(' ');
  });

/* ---------------- 45 knapsack-full-c：恰好装满的完全背包 ---------------- */
add('knapsack-full-c',
  (i) => {
    if (i === 0) return '2 10\n3 4\n5 8\n';
    if (i === 1) return '1 5\n2 3\n';
    const n = 2 + (i % 5);
    const V = 10 + i;
    const evenOnly = i % 3 === 0;
    const lines = [];
    for (let k = 0; k < n; k += 1) {
      const w = evenOnly ? 2 * (1 + ((k * 3 + i) % 4)) : 1 + ((k * 3 + i) % 8);
      const v = 1 + ((k * 11 + i * 3) % 50);
      lines.push(`${w} ${v}`);
    }
    return `${n} ${V}\n${lines.join('\n')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = t[p++];
    const V = t[p++];
    const items = [];
    for (let k = 0; k < n; k += 1) {
      const w = t[p++];
      const v = t[p++];
      items.push([w, v]);
    }
    const NEG = -1e18;
    const dp = new Array(V + 1).fill(NEG);
    dp[0] = 0;
    for (const [w, v] of items) {
      for (let j = w; j <= V; j += 1) {
        if (dp[j - w] === NEG) continue;
        if (dp[j - w] + v > dp[j]) dp[j] = dp[j - w] + v;
      }
    }
    return dp[V] === NEG ? '-1' : String(dp[V]);
  });

/* ---------------- 46 interval-dp-c：环形石子合并 ---------------- */
add('interval-dp-c',
  (i) => {
    if (i === 0) return '3\n1 2 3\n';
    if (i === 1) return '1\n5\n';
    const n = 2 + (i % 29);
    const a = [];
    if (i % 4 === 0) {
      const c = 1 + (i % 9);
      for (let k = 0; k < n; k += 1) a.push(c);
      return `${n}\n${a.join(' ')}\n`;
    }
    for (let k = 0; k < n; k += 1) a.push((k * 13 + i * 7) % 101);
    a[n - 1] = i % 1001;
    return `${n}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    const n = t[0];
    const raw = t.slice(1, 1 + n);
    if (n === 1) return '0';
    const a = raw.concat(raw);
    const m = 2 * n;
    const pre = new Array(m + 1).fill(0);
    for (let i = 0; i < m; i += 1) pre[i + 1] = pre[i] + a[i];
    const INF = Number.MAX_SAFE_INTEGER;
    const dp = Array.from({ length: m }, () => new Array(m).fill(0));
    for (let len = 2; len <= n; len += 1) {
      for (let i = 0; i + len - 1 < m; i += 1) {
        const j = i + len - 1;
        let best = INF;
        for (let k = i; k < j; k += 1) {
          const cand = dp[i][k] + dp[k + 1][j];
          if (cand < best) best = cand;
        }
        dp[i][j] = best + (pre[j + 1] - pre[i]);
      }
    }
    let ans = INF;
    for (let s = 0; s < n; s += 1) if (dp[s][s + n - 1] < ans) ans = dp[s][s + n - 1];
    return String(ans);
  });

/* ---------------- 47 tree-dp-c：最小权点覆盖 ---------------- */
add('tree-dp-c',
  (i) => {
    if (i === 0) return '3\n10 1 10\n1 2\n2 3\n';
    if (i === 1) return '1\n7\n';
    const n = 2 + (i % 29);
    const w = [];
    for (let k = 0; k < n; k += 1) w.push(1 + ((k * 17 + i * 3) % 100));
    w[n - 1] = 1 + (i % 10000);
    const e = [];
    for (let k = 2; k <= n; k += 1) {
      const p = 1 + ((k * 13 + i * 5) % (k - 1));
      e.push(`${p} ${k}`);
    }
    return `${n}\n${w.join(' ')}\n${e.join('\n')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = t[p++];
    const w = new Array(n + 1).fill(0);
    for (let k = 1; k <= n; k += 1) w[k] = t[p++];
    const adj = Array.from({ length: n + 1 }, () => []);
    for (let k = 0; k < n - 1; k += 1) {
      const u = t[p++];
      const v = t[p++];
      adj[u].push(v);
      adj[v].push(u);
    }
    const parent = new Array(n + 1).fill(0);
    const order = [1];
    parent[1] = -1;
    for (let idx = 0; idx < order.length; idx += 1) {
      const u = order[idx];
      for (const v of adj[u]) {
        if (v === parent[u]) continue;
        parent[v] = u;
        order.push(v);
      }
    }
    const dp0 = new Array(n + 1).fill(0);
    const dp1 = new Array(n + 1).fill(0);
    for (let idx = order.length - 1; idx >= 0; idx -= 1) {
      const u = order[idx];
      dp1[u] = w[u];
      dp0[u] = 0;
      for (const v of adj[u]) {
        if (v === parent[u]) continue;
        dp1[u] += Math.min(dp0[v], dp1[v]);
        dp0[u] += dp1[v];
      }
    }
    return String(Math.min(dp0[1], dp1[1]));
  });

/* ---------------- 48 bitmask-dp-c：棋盘上最多放几个 ---------------- */
add('bitmask-dp-c',
  (i) => {
    if (i === 0) return '1 1\n';
    if (i === 10) return '10 10\n';
    const n = 1 + (i % 10);
    const m = 1 + ((i * 3) % 10);
    return `${n} ${m}\n`;
  },
  (stdin) => {
    const [n, m] = stdin.trim().split(/\s+/).map(Number);
    const full = 1 << m;
    const ok = [];
    const bits = [];
    for (let s = 0; s < full; s += 1) {
      if (s & (s << 1)) continue;
      ok.push(s);
      let c = 0;
      for (let b = 0; b < m; b += 1) if (s & (1 << b)) c += 1;
      bits.push(c);
    }
    let dp = new Array(full).fill(-1);
    for (let x = 0; x < ok.length; x += 1) dp[ok[x]] = bits[x];
    for (let row = 2; row <= n; row += 1) {
      const nd = new Array(full).fill(-1);
      for (let x = 0; x < ok.length; x += 1) {
        const s = ok[x];
        for (let y = 0; y < ok.length; y += 1) {
          const t = ok[y];
          if (dp[t] < 0) continue;
          if (s & t) continue;
          if ((s << 1) & t) continue;
          if (s & (t << 1)) continue;
          if (dp[t] + bits[x] > nd[s]) nd[s] = dp[t] + bits[x];
        }
      }
      dp = nd;
    }
    let ans = 0;
    for (let s = 0; s < full; s += 1) if (dp[s] > ans) ans = dp[s];
    return String(ans);
  });

/* ---------------- 49 dijkstra-c：最短距离 + 最少边数 ---------------- */
add('dijkstra-c',
  (i) => {
    if (i === 0) return '3 2 1 3\n1 2 1\n2 3 2\n';
    if (i === 1) return '3 1 1 3\n1 2 1\n';
    if (i === 2) return '2 2 1 1\n1 2 5\n2 1 5\n';
    const n = 3 + (i % 6);
    const broken = i % 5 === 0;
    const edges = [];
    for (let k = 1; k < n; k += 1) {
      if (broken && k === 1) continue;
      edges.push([k, k + 1, 1 + ((k * 3 + i) % 4)]);
    }
    const extra = 1 + (i % 5);
    for (let k = 0; k < extra; k += 1) {
      const u = 1 + ((k * 7 + i) % n);
      const v = 1 + ((k * 3 + i * 2) % n);
      if (broken && u === 1) continue;
      edges.push([u, v, 1 + ((k * 5 + i) % 9)]);
    }
    const lines = edges.map(([u, v, w]) => `${u} ${v} ${w}`);
    return `${n} ${lines.length} 1 ${n}\n${lines.join('\n')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = t[p++];
    const m = t[p++];
    const s = t[p++];
    const target = t[p++];
    const g = Array.from({ length: n + 1 }, () => []);
    for (let k = 0; k < m; k += 1) {
      const u = t[p++];
      const v = t[p++];
      const w = t[p++];
      g[u].push([v, w]);
    }
    const INF = Number.MAX_SAFE_INTEGER;
    const d = new Array(n + 1).fill(INF);
    const ec = new Array(n + 1).fill(INF);
    const done = new Array(n + 1).fill(false);
    d[s] = 0;
    ec[s] = 0;
    for (let it = 0; it < n; it += 1) {
      let u = 0;
      for (let v = 1; v <= n; v += 1) {
        if (done[v]) continue;
        if (d[v] === INF) continue;
        if (u === 0 || d[v] < d[u] || (d[v] === d[u] && ec[v] < ec[u])) u = v;
      }
      if (u === 0) break;
      done[u] = true;
      for (const [v, w] of g[u]) {
        const nd = d[u] + w;
        const ne = ec[u] + 1;
        if (nd < d[v] || (nd === d[v] && ne < ec[v])) {
          d[v] = nd;
          ec[v] = ne;
        }
      }
    }
    if (d[target] === INF) return '-1';
    return `${d[target]}\n${ec[target]}`;
  });

/* ---------------- 50 count-sort-c：第 k 小的分数 ---------------- */
add('count-sort-c',
  (i) => {
    if (i === 0) return '5 1\n90 70 90 60 80\n';
    if (i === 1) return '1 1\n100\n';
    const n = 5 + (i % 20);
    const k = 1 + (i % n);
    const a = [];
    if (i % 4 === 0) {
      const v = i % 101;
      for (let j = 0; j < n; j += 1) a.push(v);
      return `${n} ${k}\n${a.join(' ')}\n`;
    }
    for (let j = 0; j < n; j += 1) a.push((j * 37 + i * 11) % 101);
    a[0] = i % 101;
    return `${n} ${k}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    const n = t[0];
    const k = t[1];
    const cnt = new Array(101).fill(0);
    for (let j = 0; j < n; j += 1) cnt[t[2 + j]] += 1;
    let acc = 0;
    for (let score = 0; score <= 100; score += 1) {
      acc += cnt[score];
      if (acc >= k) return String(score);
    }
    return '-1';
  });

/* ---------------- 51 tree-orders-c：前序 + 中序 → 后序 ---------------- */
add('tree-orders-c',
  (i) => {
    let seed = 12345 + i * 7919;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const n = 1 + (i % 30);
    const lab = [];
    for (let k = 1; k <= n; k += 1) lab.push(k);
    for (let k = n - 1; k > 0; k -= 1) {
      const j = Math.floor(rnd() * (k + 1));
      const tmp = lab[k];
      lab[k] = lab[j];
      lab[j] = tmp;
    }
    const ino = [];
    const pre = [];
    let next = 0;
    const build = (cnt) => {
      if (cnt <= 0) return 0;
      const id = lab[next];
      next += 1;
      pre.push(id);
      const leftCnt = Math.floor(rnd() * cnt);
      build(leftCnt);
      ino.push(id);
      build(cnt - 1 - leftCnt);
      return id;
    };
    build(n);
    return `${n}\n${pre.join(' ')}\n${ino.join(' ')}\n`;
  },
  (stdin) => {
    const t = stdin.trim().split(/\s+/).map(Number);
    const n = t[0];
    const pre = t.slice(1, 1 + n);
    const ino = t.slice(1 + n, 1 + 2 * n);
    const pos = new Map();
    for (let i = 0; i < n; i += 1) pos.set(ino[i], i);
    const post = [];
    const rec = (pl, pr, il, ir) => {
      if (pl > pr) return;
      const root = pre[pl];
      const k = pos.get(root);
      const leftSize = k - il;
      rec(pl + 1, pl + leftSize, il, k - 1);
      rec(pl + leftSize + 1, pr, k + 1, ir);
      post.push(root);
    };
    rec(0, n - 1, 0, n - 1);
    return post.join(' ');
  });

/* ---------------- 52 char-ascii-c：十个数字字符各出现几次 ---------------- */
add('char-ascii-c',
  (i) => {
    if (i === 0) return 'abc123\n';
    if (i === 1) return '0\n';
    const chars = 'abcXYZ019!?,.-+ ';
    const len = 1 + ((i * 11) % 98);
    let s = '';
    for (let k = 0; k < len; k += 1) s += chars[(k * k * 3 + k * 7 + i) % chars.length];
    s += String(i % 10);
    return `${s}\n`;
  },
  (stdin) => {
    const line = stdin.split('\n')[0];
    const cnt = new Array(10).fill(0);
    for (const ch of line) {
      if (ch >= '0' && ch <= '9') cnt[ch.charCodeAt(0) - 48] += 1;
    }
    return cnt.join('\n');
  });

module.exports = { solvers };

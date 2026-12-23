/**
 * parts-extra.js —— 52 道「第二题」的参考解法 + 输入生成器
 *
 * 第二题的内容是脚本生成的，原来只有 4 个测试点（2 样例 + 2 判题）。
 * 这里给每题再补 8 个「展示用样例」，让每道题都有 10 个样例。
 *
 * 与主关一样：先用现成的 4 个测试点校验 solve()，对不上就不生成。
 */
let seed = 424242;
function rnd() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function nums(s) { return String(s).trim().split(/\s+/).map(Number); }
function lines(s) { return String(s).replace(/\r/g, '').split('\n'); }

const L = [];
const add = (slug, gen, solve) => L.push({ slug: slug + '-b', gen, solve });

add('io-ab', () => `${ri(-1000, 1000)} ${ri(-1000, 1000)} ${ri(-1000, 1000)}`,
  (s) => { const [a, b, c] = nums(s); return String(a + b + c); });

add('order-divmod', () => String(ri(1000, 9999)),
  (s) => {
    const n = nums(s)[0];
    return String(Math.floor(n / 1000) + Math.floor(n / 100) % 10 + Math.floor(n / 10) % 10 + n % 10);
  });

add('branch-grade', () => String(ri(0, 100)),
  (s) => {
    const g = nums(s)[0];
    const lv = g >= 90 ? 'A' : g >= 80 ? 'B' : g >= 70 ? 'C' : g >= 60 ? 'D' : 'E';
    return `${lv} ${g >= 60 ? 'PASS' : 'FAIL'}`;
  });

add('loop-sum', () => String(ri(1, 200)),
  (s) => {
    const n = nums(s)[0];
    const k = Math.floor(n / 2);
    return String(k * (k + 1));
  });

add('array-max', () => {
  const n = ri(1, 8);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(-50, 50));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]);
  return String(Math.max(...a) - Math.min(...a));
});

add('string-palindrome', () => {
  const pool = 'abc XY';
  let out = '';
  const n = ri(2, 10);
  for (let i = 0; i < n; i += 1) out += pool[Math.floor(rnd() * pool.length)];
  return out || 'a';
}, (s) => String(s).replace(/\r/g, '').replace(/\n$/, '').split('').reverse().join(''));

add('function-prime', () => String(ri(2, 5000)),
  (s) => {
    const n = nums(s)[0];
    for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return String(d);
    return String(n);
  });

add('recursion-fib', () => String(ri(1, 40)),
  (s) => {
    const n = nums(s)[0];
    let a = 1; let b = 1; let sum = 0;
    for (let i = 1; i <= n; i += 1) { sum += a; const t = a + b; a = b; b = t; }
    return String(sum);
  });

add('sort-rank', () => {
  const n = ri(2, 8);
  const rows = [`${n}`];
  const used = new Set();
  for (let i = 0; i < n; i += 1) {
    let id = ri(1, 500);
    while (used.has(id)) id = ri(1, 500);
    used.add(id);
    rows.push(`${id} ${ri(50, 100)}`);
  }
  return rows.join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const n = Number(rows[0]);
  let best = null;
  for (let i = 1; i <= n; i += 1) {
    const [id, sc] = nums(rows[i]);
    if (!best || sc > best[1] || (sc === best[1] && id < best[0])) best = [id, sc];
  }
  return String(best[0]);
});

add('binary-search', () => {
  const n = ri(2, 8);
  const a = [];
  let cur = ri(0, 3);
  for (let i = 0; i < n; i += 1) { cur += ri(1, 6); a.push(cur); }
  return `${n} ${ri(0, cur + 2)}\n${a.join(' ')}`;
}, (s) => {
  const rows = lines(s);
  const [n, x] = nums(rows[0]);
  const a = nums(rows[1]);
  for (let i = 0; i < n; i += 1) if (a[i] > x) return String(i + 1);
  return '-1';
});

add('prefix-sum', () => {
  const n = ri(2, 8);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(-20, 20));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]);
  let sum = 0;
  return a.map((v) => { sum += v; return sum; }).join(' ');
});

add('stack-bracket', () => {
  const pool = '()[]{}';
  let out = '';
  const n = ri(2, 10);
  for (let i = 0; i < n; i += 1) out += pool[Math.floor(rnd() * pool.length)];
  return out;
}, (s) => {
  const t = String(s).replace(/[\r\n]/g, '');
  const st = [];
  const pair = { ')': '(', ']': '[', '}': '{' };
  let max = 0;
  for (const ch of t) {
    if (ch === '(' || ch === '[' || ch === '{') { st.push(ch); max = Math.max(max, st.length); }
    else if (!st.length || st.pop() !== pair[ch]) return '-1';
  }
  return st.length ? '-1' : String(max);
});

add('dsu-friends', () => {
  const n = ri(2, 8);
  const m = ri(0, 5);
  const es = [];
  for (let i = 0; i < m; i += 1) es.push(`${ri(1, n)} ${ri(1, n)}`);
  return [`${n} ${m}`, ...es].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m] = nums(rows[0]);
  const p = Array.from({ length: n + 1 }, (_, i) => i);
  const find = (x) => (p[x] === x ? x : (p[x] = find(p[x])));
  let cnt = n;
  for (let i = 0; i < m; i += 1) {
    const [a, b] = nums(rows[1 + i]);
    const ra = find(a); const rb = find(b);
    if (ra !== rb) { p[ra] = rb; cnt -= 1; }
  }
  return String(cnt);
});

add('bfs-maze', () => {
  const n = ri(2, 5); const m = ri(2, 5);
  const g = [];
  for (let r = 0; r < n; r += 1) {
    const row = [];
    for (let c = 0; c < m; c += 1) row.push(rnd() < 0.3 ? 1 : 0);
    g.push(row);
  }
  g[0][0] = 0; g[n - 1][m - 1] = 0;
  return [`${n} ${m}`, ...g.map((r) => r.join(' ')), `1 1 ${n} ${m}`].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m] = nums(rows[0]);
  const g = [];
  for (let r = 0; r < n; r += 1) g.push(nums(rows[1 + r]));
  const dist = Array.from({ length: n }, () => new Array(m).fill(-1));
  const q = [[0, 0]];
  dist[0][0] = 0;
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
  return dist[n - 1][m - 1] >= 0 ? 'YES' : 'NO';
});

add('dp-pack', () => {
  const n = ri(1, 5); const W = ri(3, 15);
  const items = [];
  for (let i = 0; i < n; i += 1) items.push(`${ri(1, W + 2)} ${ri(1, 20)}`);
  return [`${n} ${W}`, ...items].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, W] = nums(rows[0]);
  const dp = new Array(W + 1).fill(-Infinity);
  dp[0] = 0;
  for (let i = 0; i < n; i += 1) {
    const [w, v] = nums(rows[1 + i]);
    for (let j = W; j >= w; j -= 1) if (dp[j - w] !== -Infinity) dp[j] = Math.max(dp[j], dp[j - w] + v);
  }
  return String(dp[W] === -Infinity ? -1 : dp[W]);
});

add('base-convert', () => String(ri(0, 5000)),
  (s) => Number(String(s).trim()).toString(8));

add('bit-trick', () => String(ri(0, 100000)),
  (s) => {
    const n = Number(String(s).trim());
    return String(n === 0 ? 0 : n & -n);
  });

add('enum-chicken', () => String(ri(1, 200)),
  (s) => {
    const N = Number(String(s).trim());
    let c = 0;
    for (let x = 0; x <= N; x += 1) {
      for (let y = 0; y <= N - x; y += 1) {
        const z = N - x - y;
        if (z % 3 === 0 && 5 * x + 3 * y + z / 3 === N) c += 1;
      }
    }
    return String(c);
  });

add('simulate-queue', () => {
  const n = ri(1, 8);
  const t = [];
  for (let i = 0; i < n; i += 1) t.push(ri(1, 50));
  return `${n}\n${t.join(' ')}`;
}, (s) => String(nums(lines(s)[1]).reduce((a, b) => a + b, 0)));

add('struct-sort', () => {
  const n = ri(2, 6);
  const rows = [`${n}`];
  const names = ['amy', 'bob', 'cat', 'dan', 'eve', 'fay'];
  for (let i = 0; i < n; i += 1) rows.push(`${names[i]} ${ri(50, 100)}`);
  return rows.join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const n = Number(rows[0]);
  const a = [];
  for (let i = 1; i <= n; i += 1) {
    const [nm, sc] = rows[i].trim().split(/\s+/);
    a.push([nm, Number(sc)]);
  }
  a.sort((x, y) => (y[1] - x[1]) || x[0].localeCompare(y[0]));
  return a.map((x) => x[0]).join('\n');
});

add('matrix-transpose', () => {
  const m = ri(1, 4); const n = ri(1, 4);
  const rows = [`${m} ${n}`];
  for (let r = 0; r < m; r += 1) {
    const row = [];
    for (let c = 0; c < n; c += 1) row.push(ri(-9, 9));
    rows.push(row.join(' '));
  }
  return rows.join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [m, n] = nums(rows[0]);
  const g = [];
  for (let r = 0; r < m; r += 1) g.push(nums(rows[1 + r]));
  let a = 0; let b = 0;
  for (let i = 0; i < Math.min(m, n); i += 1) { a += g[i][i]; b += g[i][n - 1 - i]; }
  return `${a} ${b}`;
});

add('math-func', () => `${ri(-50, 50)} ${ri(-50, 50)} ${ri(-50, 50)} ${ri(-50, 50)}`,
  (s) => {
    const [a, b, c, d] = nums(s);
    return String(Math.abs(a - c) + Math.abs(b - d));
  });

add('bubble-sort', () => {
  const n = ri(1, 8);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(0, 100));
  return `${n}\n${a.join(' ')}`;
}, (s) => nums(lines(s)[1]).slice().sort((a, b) => a - b).join(' '));

add('greedy-coin', () => String(ri(1, 5000)),
  (s) => {
    let n = Number(String(s).trim());
    let out = [];
    for (const d of [100, 50, 20, 10, 5, 1]) { out.push(Math.floor(n / d)); n %= d; }
    return out.join(' ');
  });

add('recurrence-stairs', () => String(ri(1, 40)),
  (s) => {
    const n = Number(String(s).trim());
    const dp = [1, 1, 2];
    for (let i = 3; i <= n; i += 1) dp[i] = dp[i - 1] + dp[i - 2] + dp[i - 3];
    return String(dp[n]);
  });

add('prime-sieve', () => String(ri(2, 3000)),
  (s) => {
    const n = Number(String(s).trim());
    const mark = new Uint8Array(n + 1);
    for (let i = 2; i * i <= n; i += 1) if (!mark[i]) for (let j = i * i; j <= n; j += i) mark[j] = 1;
    for (let i = n; i >= 2; i -= 1) if (!mark[i]) return String(i);
    return '-1';
  });

// ---------- 27–52 ----------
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

add('tree-traverse', () => {
  const n = ri(2, 7);
  const [lc, rc] = randTree(n);
  return [`${n}`, ...lc.map((v, i) => `${v} ${rc[i]}`)].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const n = Number(rows[0]);
  const lc = []; const rc = [];
  for (let i = 0; i < n; i += 1) { const [a, b] = nums(rows[1 + i]); lc.push(a); rc.push(b); }
  const out = [];
  const go = (u) => { if (u === -1) return; out.push(u); go(lc[u]); go(rc[u]); };
  go(0);
  return out.join(' ');
});

add('dfs-island', () => {
  const m = ri(2, 6); const n = ri(2, 6);
  const g = [];
  for (let r = 0; r < m; r += 1) {
    const row = [];
    for (let c = 0; c < n; c += 1) row.push(rnd() < 0.5 ? 1 : 0);
    g.push(row);
  }
  return [`${m} ${n}`, ...g.map((r) => r.join(' '))].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [m, n] = nums(rows[0]);
  const g = [];
  for (let r = 0; r < m; r += 1) g.push(nums(rows[1 + r]));
  const seen = Array.from({ length: m }, () => new Array(n).fill(false));
  let best = 0;
  const dfs = (x, y) => {
    if (x < 0 || y < 0 || x >= m || y >= n || g[x][y] !== 1 || seen[x][y]) return 0;
    seen[x][y] = true;
    return 1 + dfs(x + 1, y) + dfs(x - 1, y) + dfs(x, y + 1) + dfs(x, y - 1);
  };
  for (let r = 0; r < m; r += 1) for (let c = 0; c < n; c += 1) {
    if (g[r][c] === 1 && !seen[r][c]) best = Math.max(best, dfs(r, c));
  }
  return String(best);
});

add('linked-list', () => {
  const n = ri(1, 9);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(0, 99));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]);
  return String(a[Math.floor((a.length - 1) / 2)]);
});

add('bigint-add', () => {
  const mk = (len) => {
    let out = String(ri(1, 9));
    for (let i = 1; i < len; i += 1) out += String(ri(0, 9));
    return out;
  };
  let a = mk(ri(2, 25));
  let b = mk(ri(1, 20));
  if (BigInt(a) < BigInt(b)) { const t = a; a = b; b = t; }
  return `${a} ${b}`;
}, (s) => {
  const [a, b] = String(s).trim().split(/\s+/);
  return String(BigInt(a) - BigInt(b));
});

add('vector-dynamic', () => {
  const n = ri(2, 6);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(0, 50));
  const m = ri(1, 3);
  const ops = [];
  let len = n;
  for (let i = 0; i < m; i += 1) { ops.push(String(ri(1, len))); len -= 1; }
  return [`${n}`, a.join(' '), String(m), ...ops].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const a = nums(rows[1]);
  const m = Number(rows[2]);
  for (let i = 0; i < m; i += 1) a.splice(Number(rows[3 + i]) - 1, 1);
  return a.join(' ');
});

add('heap-priority', () => {
  const n = ri(2, 7);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(1, 30));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const h = nums(lines(s)[1]);
  let best = 0;
  while (h.length > 1) {
    h.sort((a, b) => a - b);
    const a = h.shift(); const b = h.shift();
    best = Math.max(best, a + b);
    h.push(a + b);
  }
  return String(best);
});

add('map-count', () => {
  const n = ri(2, 8);
  const pool = ['ant', 'bee', 'cow', 'dog'];
  const ws = [];
  for (let i = 0; i < n; i += 1) ws.push(pool[Math.floor(rnd() * pool.length)]);
  return `${n}\n${ws.join(' ')}`;
}, (s) => {
  const ws = lines(s)[1].trim().split(/\s+/);
  const m = new Map();
  ws.forEach((w) => m.set(w, (m.get(w) || 0) + 1));
  let best = null; let bc = 0;
  for (const [w, c] of m) if (c > bc || (c === bc && w < best)) { best = w; bc = c; }
  return best;
});

add('insert-sort', () => {
  const n = ri(2, 8);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(0, 50));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]).slice().sort((x, y) => x - y);
  let best = 0;
  for (let i = 1; i < a.length; i += 1) best = Math.max(best, a[i] - a[i - 1]);
  return String(best);
});

add('merge-count', () => {
  const n = ri(2, 9);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(0, 15));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]);
  let c = 0;
  for (let i = 0; i + 1 < a.length; i += 1) if (a[i] > a[i + 1]) c += 1;
  return String(c);
});

add('diff-range', () => {
  const n = ri(2, 8); const m = ri(1, 5);
  const ops = [];
  for (let i = 0; i < m; i += 1) {
    const l = ri(1, n); const r = ri(l, n);
    ops.push(`${l} ${r} ${ri(-10, 10)}`);
  }
  return [`${n} ${m}`, ...ops].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m] = nums(rows[0]);
  const d = new Array(n + 2).fill(0);
  for (let i = 0; i < m; i += 1) {
    const [l, r, v] = nums(rows[1 + i]);
    d[l] += v; d[r + 1] -= v;
  }
  let cur = 0; let best = -Infinity;
  for (let i = 1; i <= n; i += 1) { cur += d[i]; best = Math.max(best, cur); }
  return String(best);
});

add('two-pointer', () => {
  const n = ri(2, 8);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(0, 20));
  a.sort((x, y) => x - y);
  const t = a[ri(0, n - 1)] + a[ri(0, n - 1)];
  return `${n} ${t}\n${a.join(' ')}`;
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, t] = nums(rows[0]);
  const a = nums(rows[1]);
  const seen = new Set();
  for (const v of a) { if (seen.has(t - v)) return 'YES'; seen.add(v); }
  return 'NO';
});

add('gcd-lcm', () => `${ri(1, 300)} ${ri(1, 300)} ${ri(1, 300)}`,
  (s) => {
    const [a, b, c] = nums(s);
    const g = (x, y) => (y === 0 ? x : g(y, x % y));
    return String(g(g(a, b), c));
  });

add('fast-pow', () => `${ri(1, 1000)} ${ri(0, 1000)}`,
  (s) => {
    const [a, b] = nums(s);
    let base = a % 10; let e = b; let r = 1;
    while (e > 0) { if (e & 1) r = (r * base) % 10; base = (base * base) % 10; e >>= 1; }
    return String(r);
  });

add('graph-build', () => {
  const n = ri(2, 6); const m = ri(0, 7);
  const es = [];
  for (let i = 0; i < m; i += 1) es.push(`${ri(1, n)} ${ri(1, n)}`);
  return [`${n} ${m}`, ...es].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m] = nums(rows[0]);
  const deg = new Array(n + 1).fill(0);
  for (let i = 0; i < m; i += 1) {
    const [u, v] = nums(rows[1 + i]);
    deg[u] += 1; deg[v] += 1;
  }
  return deg.slice(1).join('\n');
});

add('floyd-path', () => {
  const n = ri(2, 5); const m = ri(1, 6);
  const es = [];
  for (let i = 0; i < m; i += 1) es.push(`${ri(1, n)} ${ri(1, n)}`);
  return [`${n} ${m}`, ...es].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m] = nums(rows[0]);
  const INF = 1e9;
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j ? 0 : INF)));
  for (let i = 0; i < m; i += 1) {
    const [u, v] = nums(rows[1 + i]);
    d[u][v] = 1; d[v][u] = 1;
  }
  for (let k = 1; k <= n; k += 1) for (let i = 1; i <= n; i += 1) for (let j = 1; j <= n; j += 1) {
    if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  }
  let c = 0;
  for (let i = 1; i <= n; i += 1) for (let j = i + 1; j <= n; j += 1) if (d[i][j] >= INF) c += 1;
  return String(c);
});

add('mst-kruskal', () => {
  const n = ri(2, 6); const m = ri(1, 9);
  const es = [];
  for (let i = 0; i < m; i += 1) es.push(`${ri(1, n)} ${ri(1, n)} ${ri(1, 20)}`);
  return [`${n} ${m}`, ...es].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m] = nums(rows[0]);
  const p = Array.from({ length: n + 1 }, (_, i) => i);
  const find = (x) => (p[x] === x ? x : (p[x] = find(p[x])));
  const es = [];
  for (let i = 0; i < m; i += 1) es.push(nums(rows[1 + i]));
  es.sort((a, b) => a[2] - b[2]);
  let used = 0; let mx = 0;
  for (const [u, v, w] of es) {
    const a = find(u); const b = find(v);
    if (a === b) continue;
    p[a] = b; used += 1; mx = Math.max(mx, w);
  }
  return used === n - 1 ? String(mx) : '-1';
});

add('topo-sort', () => {
  const n = ri(2, 6); const m = ri(0, 6);
  const es = [];
  for (let i = 0; i < m; i += 1) {
    const u = ri(1, n); const v = ri(1, n);
    if (u !== v) es.push(`${u} ${v}`);
  }
  return [`${n} ${es.length}`, ...es].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m] = nums(rows[0]);
  const g = Array.from({ length: n + 1 }, () => []);
  const deg = new Array(n + 1).fill(0);
  for (let i = 0; i < m; i += 1) {
    const [u, v] = nums(rows[1 + i]);
    g[u].push(v); deg[v] += 1;
  }
  const out = []; const used = new Array(n + 1).fill(false);
  for (let t = 0; t < n; t += 1) {
    let pick = -1;
    for (let i = 1; i <= n; i += 1) if (!used[i] && deg[i] === 0) { pick = i; break; }
    if (pick < 0) return '-1';
    used[pick] = true; out.push(pick);
    for (const v of g[pick]) deg[v] -= 1;
  }
  return out.join(' ');
});

add('lis-linear', () => {
  const n = ri(2, 9);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(1, 15));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]);
  const dp = new Array(a.length).fill(1);
  for (let i = 1; i < a.length; i += 1) {
    for (let j = 0; j < i; j += 1) if (a[j] <= a[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
  }
  return String(Math.max(...dp));
});

add('knapsack-full', () => {
  const n = ri(1, 5); const V = ri(4, 20);
  const items = [];
  for (let i = 0; i < n; i += 1) items.push(`${ri(1, V + 1)} ${ri(1, 20)}`);
  return [`${n} ${V}`, ...items].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, V] = nums(rows[0]);
  const dp = new Array(V + 1).fill(0);
  for (let i = 0; i < n; i += 1) {
    const [w, v] = nums(rows[1 + i]);
    for (let c = 0; c < 2; c += 1) for (let j = V; j >= w; j -= 1) dp[j] = Math.max(dp[j], dp[j - w] + v);
  }
  return String(dp[V]);
});

add('interval-dp', () => {
  const n = ri(2, 7);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(1, 20));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]);
  const n = a.length;
  const pre = [0];
  for (let i = 0; i < n; i += 1) pre.push(pre[i] + a[i]);
  const dp = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let len = 2; len <= n; len += 1) {
    for (let l = 0; l + len - 1 < n; l += 1) {
      const r = l + len - 1;
      for (let k = l; k < r; k += 1) dp[l][r] = Math.max(dp[l][r], dp[l][k] + dp[k + 1][r] + pre[r + 1] - pre[l]);
    }
  }
  return String(dp[0][n - 1]);
});

add('tree-dp', () => {
  const n = ri(2, 7);
  const w = [];
  for (let i = 0; i < n; i += 1) w.push(ri(-3, 20));
  const es = [];
  for (let v = 2; v <= n; v += 1) es.push(`${ri(1, v - 1)} ${v}`);
  return [`${n}`, w.join(' '), ...es].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const n = Number(rows[0]);
  const w = nums(rows[1]);
  const g = Array.from({ length: n + 1 }, () => []);
  for (let v = 2; v <= n; v += 1) {
    const [u, x] = nums(rows[v]);
    g[u].push(x); g[x].push(u);
  }
  const parent = new Array(n + 1).fill(0);
  const order = []; const st = [1]; parent[1] = -1;
  while (st.length) {
    const u = st.pop(); order.push(u);
    for (const v of g[u]) if (parent[v] === 0) { parent[v] = u; st.push(v); }
  }
  const take = new Array(n + 1).fill(0);
  const skip = new Array(n + 1).fill(0);
  for (let i = order.length - 1; i >= 0; i -= 1) {
    const u = order[i];
    take[u] = w[u - 1]; skip[u] = 0;
    for (const v of g[u]) {
      if (parent[v] !== u) continue;
      take[u] += skip[v];
      skip[u] += Math.max(take[v], skip[v]);
    }
  }
  return String(Math.max(0, take[1], skip[1]));
});

add('bitmask-dp', () => `${ri(1, 4)} ${ri(0, 4)}`,
  (s) => {
    const [n, k] = nums(s);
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
  });

add('dijkstra', () => {
  const n = ri(2, 5); const m = ri(0, 6); const s0 = ri(1, n);
  const es = [];
  for (let i = 0; i < m; i += 1) es.push(`${ri(1, n)} ${ri(1, n)} ${ri(1, 20)}`);
  return [`${n} ${m} ${s0}`, ...es].join('\n');
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const [n, m, start] = nums(rows[0]);
  const g = Array.from({ length: n + 1 }, () => []);
  for (let i = 0; i < m; i += 1) {
    const [u, v, w] = nums(rows[1 + i]);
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
  let best = 0;
  for (let i = 1; i <= n; i += 1) if (i !== start && dist[i] < Infinity) best = Math.max(best, dist[i]);
  return String(best);
});

add('count-sort', () => {
  const n = ri(2, 10);
  const a = [];
  for (let i = 0; i < n; i += 1) a.push(ri(0, 100));
  return `${n}\n${a.join(' ')}`;
}, (s) => {
  const a = nums(lines(s)[1]);
  const c = new Array(101).fill(0);
  a.forEach((v) => { c[v] += 1; });
  let score = 0;
  for (let i = 0; i <= 100; i += 1) if (c[i] > c[score]) score = i;
  return `${score} ${c[score]}`;
});

add('tree-orders', () => {
  const n = ri(2, 7);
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
}, (s) => {
  const rows = lines(s).filter((x) => x.trim());
  const n = Number(rows[0]);
  const l = []; const r = [];
  for (let i = 1; i <= n; i += 1) { const [a, b] = nums(rows[i]); l.push(a); r.push(b); }
  // 注意：第二题这关约定「0 表示没有孩子」，和主关的 -1 不同
  const out = []; const q = [1];
  for (let h = 0; h < q.length; h += 1) {
    const u = q[h];
    if (!u) continue;
    out.push(u);
    q.push(l[u - 1], r[u - 1]);
  }
  return out.join(' ');
});

add('char-ascii', () => {
  const pool = 'abZ3 7 !x';
  let out = '';
  const n = ri(3, 15);
  for (let i = 0; i < n; i += 1) out += pool[Math.floor(rnd() * pool.length)];
  return out;
}, (s) => {
  const t = String(s).replace(/\r/g, '').replace(/\n$/, '');
  const c = new Array(128).fill(0);
  for (const ch of t) {
    const code = ch.charCodeAt(0);
    if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) c[code] += 1;
  }
  let best = -1;
  for (let i = 0; i < 128; i += 1) if (c[i] > (best < 0 ? 0 : c[best])) best = i;
  return best < 0 ? '-1' : String.fromCharCode(best);
});

module.exports = { solvers: L };

'use strict';
/**
 * c-solvers-3.js —— 第 27~39 关「第三题」的造数据 + 参考解
 *
 * 每个 solver 导出 { slug, gen, solve }：
 *   gen(i)  第 i 组输入（i=0/1 是手算得出来的小例子，i>=2 覆盖边界）
 *   solve() 只依赖 stdin 的确定性参考解
 */

const solvers = [];
const add = (slug, gen, solve) => solvers.push({ slug, gen, solve });

/* 确定性伪随机：同一个 seed 永远得到同一串数 */
const mulberry = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const randInt = (rnd, lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

const sortedRandom = (rnd, len, lo, hi) => {
  const a = [];
  for (let k = 0; k < len; k += 1) a.push(randInt(rnd, lo, hi));
  a.sort((x, y) => x - y);
  return a;
};

/* ---------------- 27 二叉树：后序遍历 ---------------- */

const treeComplete = (n) => {
  const lines = [String(n)];
  for (let k = 0; k < n; k += 1) {
    const l = 2 * k + 1 < n ? 2 * k + 1 : -1;
    const r = 2 * k + 2 < n ? 2 * k + 2 : -1;
    lines.push(`${l} ${r}`);
  }
  return lines.join('\n') + '\n';
};

const treeChain = (n, side) => {
  const lines = [String(n)];
  for (let k = 0; k < n; k += 1) {
    const next = k + 1 < n ? k + 1 : -1;
    lines.push(side === 'L' ? `${next} -1` : `-1 ${next}`);
  }
  return lines.join('\n') + '\n';
};

add('tree-traverse-c',
  (i) => {
    if (i === 0) return '1\n-1 -1\n';
    if (i === 1) return '3\n1 2\n-1 -1\n-1 -1\n';
    if (i === 2) return treeChain(6, 'L');
    if (i === 3) return treeChain(6, 'R');
    if (i === 4) return treeComplete(200);
    return treeComplete(Math.min(200, 8 + i));
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    const n = tok[0];
    const lc = new Array(n);
    const rc = new Array(n);
    for (let k = 0; k < n; k += 1) {
      lc[k] = tok[1 + 2 * k];
      rc[k] = tok[2 + 2 * k];
    }
    const out = [];
    const stack = [[0, 0]];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const v = top[0];
      if (top[1] === 0) {
        top[1] = 1;
        if (lc[v] !== -1) stack.push([lc[v], 0]);
      } else if (top[1] === 1) {
        top[1] = 2;
        if (rc[v] !== -1) stack.push([rc[v], 0]);
      } else {
        out.push(v);
        stack.pop();
      }
    }
    return `${out.join(' ')}\n`;
  });

/* ---------------- 28 DFS：数被围住的湖 ---------------- */

add('dfs-island-c',
  (i) => {
    if (i === 0) return '1 1\n0\n';
    if (i === 1) return '3 3\n1 1 1\n1 0 1\n1 1 1\n';
    if (i === 2) return `3 4\n${'0 0 0 0\n'.repeat(3)}`;
    if (i === 3) return `4 3\n${'1 1 1\n'.repeat(4)}`;
    const rnd = mulberry(1000 + i * 77);
    let m;
    let n;
    if (i === 4) {
      m = 44;
      n = 44;
    } else {
      m = 3 + (i % 8);
      n = 3 + ((i * 5) % 8);
    }
    const rows = [];
    for (let x = 0; x < m; x += 1) {
      const row = [];
      for (let y = 0; y < n; y += 1) row.push(rnd() < 0.45 ? 1 : 0);
      rows.push(row.join(' '));
    }
    return `${m} ${n}\n${rows.join('\n')}\n`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    const m = tok[0];
    const n = tok[1];
    let p = 2;
    const g = [];
    for (let x = 0; x < m; x += 1) {
      const row = [];
      for (let y = 0; y < n; y += 1) {
        row.push(tok[p]);
        p += 1;
      }
      g.push(row);
    }
    const seen = Array.from({ length: m }, () => new Array(n).fill(false));
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let ans = 0;
    for (let sx = 0; sx < m; sx += 1) {
      for (let sy = 0; sy < n; sy += 1) {
        if (g[sx][sy] !== 0 || seen[sx][sy]) continue;
        seen[sx][sy] = true;
        const q = [[sx, sy]];
        let escape = false;
        while (q.length) {
          const [x, y] = q.pop();
          if (x === 0 || y === 0 || x === m - 1 || y === n - 1) escape = true;
          for (const [dx, dy] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < m && ny >= 0 && ny < n && !seen[nx][ny] && g[nx][ny] === 0) {
              seen[nx][ny] = true;
              q.push([nx, ny]);
            }
          }
        }
        if (!escape) ans += 1;
      }
    }
    return `${ans}\n`;
  });

/* ---------------- 29 链表：合并两条有序链表 ---------------- */

add('linked-list-c',
  (i) => {
    if (i === 0) return '1 1\n1\n2\n';
    if (i === 1) return '3 2\n1 3 5\n2 4\n';
    if (i === 2) return `4 4\n${'1 1 1 1\n'.repeat(2)}`;
    if (i === 3) return '5 3\n10 20 30 40 50\n1 2 3\n';
    if (i === 4) return '4 5\n100 200 300 400\n1 2 3 4 5\n';
    const rnd = mulberry(7000 + i * 131);
    const n = i === 5 ? 200 : randInt(rnd, 1, 12);
    const m = i === 5 ? 200 : randInt(rnd, 1, 12);
    const a = sortedRandom(rnd, n, -50, 50);
    const b = sortedRandom(rnd, m, -50, 50);
    return `${n} ${m}\n${a.join(' ')}\n${b.join(' ')}\n`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = tok[p];
    const m = tok[p + 1];
    p += 2;
    const a = tok.slice(p, p + n);
    p += n;
    const b = tok.slice(p, p + m);
    const out = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] <= b[j]) {
        out.push(a[i]);
        i += 1;
      } else {
        out.push(b[j]);
        j += 1;
      }
    }
    while (i < n) {
      out.push(a[i]);
      i += 1;
    }
    while (j < m) {
      out.push(b[j]);
      j += 1;
    }
    return `${out.join(' ')}\n`;
  });

/* ---------------- 30 高精度：两个大数相乘 ---------------- */

const bigNumber = (rnd, len, headFixed) => {
  let s = headFixed || String(randInt(rnd, 1, 9));
  for (let k = 1; k < len; k += 1) s += String(randInt(rnd, 0, 9));
  return s;
};

add('bigint-add-c',
  (i) => {
    if (i === 0) return '12 3\n';
    if (i === 1) return '99 99\n';
    if (i === 2) return `1 ${'9'.repeat(100)}\n`;
    if (i === 3) return `${'9'.repeat(100)} ${'9'.repeat(100)}\n`;
    if (i === 4) return `1000000 5000\n`;
    const rnd = mulberry(3300 + i * 97);
    const len1 = 1 + ((i * 7) % 100);
    const len2 = 1 + ((i * 13 + 5) % 100);
    return `${bigNumber(rnd, len1)} ${bigNumber(rnd, len2)}\n`;
  },
  (stdin) => {
    const [a, b] = stdin.trim().split(/\s+/);
    return `${(BigInt(a) * BigInt(b)).toString()}\n`;
  });

/* ---------------- 31 vector：点名到队首 ---------------- */

add('vector-dynamic-c',
  (i) => {
    if (i === 0) return '3\n1 2 3\n0\n';
    if (i === 1) return '5\n1 2 3 4 5\n2\n4\n2\n';
    if (i === 2) return '1\n7\n1\n1\n';
    if (i === 3) return '4\n5 5 5 5\n3\n2\n3\n4\n';
    if (i === 4) {
      const rnd = mulberry(4400);
      const n = 1000;
      const a = [];
      for (let k = 0; k < n; k += 1) a.push(randInt(rnd, 0, 1000));
      const ops = [];
      for (let k = 0; k < 100; k += 1) ops.push(randInt(rnd, 1, n));
      return `${n}\n${a.join(' ')}\n${ops.length}\n${ops.join('\n')}\n`;
    }
    const rnd = mulberry(4400 + i * 17);
    const n = randInt(rnd, 1, 10);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(randInt(rnd, 0, 20));
    const m = randInt(rnd, 0, 5);
    const ops = [];
    for (let k = 0; k < m; k += 1) ops.push(randInt(rnd, 1, n));
    return `${n}\n${a.join(' ')}\n${m}\n${ops.map((x) => `${x}\n`).join('')}`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = tok[p];
    p += 1;
    const arr = tok.slice(p, p + n);
    p += n;
    const m = tok[p];
    p += 1;
    for (let k = 0; k < m; k += 1) {
      const pos = tok[p];
      p += 1;
      const [v] = arr.splice(pos - 1, 1);
      arr.unshift(v);
    }
    return `${arr.join(' ')}\n`;
  });

/* ---------------- 32 优先队列：石头相减 ---------------- */

add('heap-priority-c',
  (i) => {
    if (i === 0) return '1\n7\n';
    if (i === 1) return '2\n5 3\n';
    if (i === 2) return '3\n1 1 1\n';
    if (i === 3) return '4\n10 1 1 1\n';
    if (i === 4) {
      const rnd = mulberry(5500);
      const n = 2000;
      const a = [];
      for (let k = 0; k < n; k += 1) a.push(randInt(rnd, 1, 1000000));
      return `${n}\n${a.join(' ')}\n`;
    }
    const rnd = mulberry(5500 + i * 31);
    const n = randInt(rnd, 1, 15);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(randInt(rnd, 1, 30));
    return `${n}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    const n = tok[0];
    const h = tok.slice(1, 1 + n).sort((x, y) => x - y);
    while (h.length > 1) {
      const x = h.pop();
      const y = h.pop();
      const d = x - y;
      let lo = 0;
      let hi = h.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (h[mid] <= d) lo = mid + 1;
        else hi = mid;
      }
      h.splice(lo, 0, d);
    }
    return `${h[0]}\n`;
  });

/* ---------------- 33 map：只出现一次的词 ---------------- */

const WORDS = ['apple', 'banana', 'cherry', 'date', 'elder', 'fig', 'grape', 'honey',
  'iris', 'jam', 'kiwi', 'lemon', 'mango', 'nut', 'olive', 'pear', 'quince'];

add('map-count-c',
  (i) => {
    if (i === 0) return '1\nhello\n';
    if (i === 1) return '2\na a\n';
    if (i === 2) return '4\nb a a b\n';
    if (i === 3) return '6\nzz yy zz aa bb aa\n';
    if (i === 4) {
      const rnd = mulberry(6600);
      const n = 1000;
      const ws = [];
      for (let k = 0; k < n; k += 1) ws.push(WORDS[randInt(rnd, 0, 5)]);
      return `${n}\n${ws.join(' ')}\n`;
    }
    const rnd = mulberry(6600 + i * 29);
    const n = randInt(rnd, 1, 12);
    const ws = [];
    for (let k = 0; k < n; k += 1) ws.push(WORDS[randInt(rnd, 0, 6)]);
    return `${n}\n${ws.join(' ')}\n`;
  },
  (stdin) => {
    const parts = stdin.trim().split(/\s+/);
    const n = Number(parts[0]);
    const cnt = new Map();
    for (let k = 0; k < n; k += 1) {
      const w = parts[1 + k];
      cnt.set(w, (cnt.get(w) || 0) + 1);
    }
    const once = [...cnt.entries()].filter(([, c]) => c === 1).map(([w]) => w).sort();
    return once.length ? `${once.join(' ')}\n` : 'NONE\n';
  });

/* ---------------- 34 插入排序：移动次数 ---------------- */

add('insert-sort-c',
  (i) => {
    if (i === 0) return '1\n5\n';
    if (i === 1) return '2\n2 1\n';
    if (i === 2) return '5\n1 2 3 4 5\n';
    if (i === 3) return '5\n5 4 3 2 1\n';
    if (i === 4) return `6\n${'7 7 7 7 7 7'}\n`;
    if (i === 5) {
      const rnd = mulberry(7700);
      const n = 2000;
      const a = [];
      for (let k = 0; k < n; k += 1) a.push(randInt(rnd, 0, 1000000000));
      return `${n}\n${a.join(' ')}\n`;
    }
    const rnd = mulberry(7700 + i * 41);
    const n = randInt(rnd, 1, 14);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(randInt(rnd, 0, 20));
    return `${n}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    const n = tok[0];
    const a = tok.slice(1, 1 + n);
    let cnt = 0;
    for (let i = 1; i < n; i += 1) {
      let j = i;
      while (j > 0 && a[j - 1] > a[j]) {
        const t = a[j];
        a[j] = a[j - 1];
        a[j - 1] = t;
        j -= 1;
        cnt += 1;
      }
    }
    return `${cnt}\n`;
  });

/* ---------------- 35 归并：最少相邻交换 ---------------- */

add('merge-count-c',
  (i) => {
    if (i === 0) return '3\n1 2 3\n';
    if (i === 1) return '4\n4 3 2 1\n';
    if (i === 2) return '5\n2 2 2 2 2\n';
    if (i === 3) {
      const n = 70000;
      const a = [];
      for (let k = 0; k < n; k += 1) a.push(String(n - k));
      return `${n}\n${a.join(' ')}\n`;
    }
    if (i === 4) return '2\n5 1\n';
    const rnd = mulberry(8800 + i * 53);
    const n = randInt(rnd, 1, 2000);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(randInt(rnd, 0, 1000));
    return `${n}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    const n = tok[0];
    const a = tok.slice(1, 1 + n);
    const buf = new Array(n);
    const ms = (l, r) => {
      if (r - l <= 1) return 0;
      const mid = (l + r) >> 1;
      let ans = ms(l, mid) + ms(mid, r);
      let i = l;
      let j = mid;
      let k = l;
      while (i < mid && j < r) {
        if (a[i] <= a[j]) {
          buf[k] = a[i];
          k += 1;
          i += 1;
        } else {
          buf[k] = a[j];
          k += 1;
          j += 1;
          ans += mid - i;
        }
      }
      while (i < mid) {
        buf[k] = a[i];
        k += 1;
        i += 1;
      }
      while (j < r) {
        buf[k] = a[j];
        k += 1;
        j += 1;
      }
      for (let t = l; t < r; t += 1) a[t] = buf[t];
      return ans;
    };
    return `${ms(0, n)}\n`;
  });

/* ---------------- 36 差分：带初始值 ---------------- */

add('diff-range-c',
  (i) => {
    if (i === 0) return '1 1\n0\n1 1 5\n';
    if (i === 1) return '3 2\n1 2 3\n1 2 10\n2 3 -1\n';
    if (i === 2) return '2 0\n7 -3\n';
    if (i === 3) return '5 3\n0 0 0 0 0\n1 5 -2\n2 2 7\n3 5 4\n';
    if (i === 4) {
      const rnd = mulberry(9900);
      const n = 1000;
      const m = 1000;
      const a = [];
      for (let k = 0; k < n; k += 1) a.push(randInt(rnd, -1000000, 1000000));
      const ops = [];
      for (let k = 0; k < m; k += 1) {
        const l = randInt(rnd, 1, n);
        const r = randInt(rnd, l, n);
        ops.push(`${l} ${r} ${randInt(rnd, -1000, 1000)}`);
      }
      return `${n} ${m}\n${a.join(' ')}\n${ops.join('\n')}\n`;
    }
    const rnd = mulberry(9900 + i * 61);
    const n = randInt(rnd, 1, 12);
    const m = randInt(rnd, 0, 6);
    const a = [];
    for (let k = 0; k < n; k += 1) a.push(randInt(rnd, -20, 20));
    const ops = [];
    for (let k = 0; k < m; k += 1) {
      const l = randInt(rnd, 1, n);
      const r = randInt(rnd, l, n);
      ops.push(`${l} ${r} ${randInt(rnd, -6, 6)}`);
    }
    return `${n} ${m}\n${a.join(' ')}\n${ops.join('\n')}\n`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    let p = 0;
    const n = tok[p];
    const m = tok[p + 1];
    p += 2;
    const a = tok.slice(p, p + n);
    p += n;
    const d = new Array(n + 1).fill(0);
    for (let k = 0; k < m; k += 1) {
      const l = tok[p];
      const r = tok[p + 1];
      const v = tok[p + 2];
      p += 3;
      d[l - 1] += v;
      d[r] -= v;
    }
    let cur = 0;
    const out = [];
    for (let i = 0; i < n; i += 1) {
      cur += d[i];
      out.push(a[i] + cur);
    }
    return `${out.join(' ')}\n`;
  });

/* ---------------- 37 双指针：不超过 t 的最大和 ---------------- */

add('two-pointer-c',
  (i) => {
    if (i === 0) return '2 5\n1 2\n';
    if (i === 1) return '3 10\n4 5 6\n';
    if (i === 2) return '2 0\n1 2\n';
    if (i === 3) return '5 9\n1 2 3 4 5\n';
    if (i === 4) {
      const rnd = mulberry(1200);
      const n = 2000;
      const arr = sortedRandom(rnd, n, 0, 1000000);
      return `${n} 1000000\n${arr.join(' ')}\n`;
    }
    const rnd = mulberry(1200 + i * 71);
    const n = randInt(rnd, 2, 10);
    const arr = sortedRandom(rnd, n, 0, 30);
    const t = randInt(rnd, 0, 60);
    return `${n} ${t}\n${arr.join(' ')}\n`;
  },
  (stdin) => {
    const tok = stdin.trim().split(/\s+/).map(Number);
    const n = tok[0];
    const t = tok[1];
    const a = tok.slice(2, 2 + n);
    let i = 0;
    let j = n - 1;
    let best = -1;
    while (i < j) {
      const s = a[i] + a[j];
      if (s <= t) {
        if (s > best) best = s;
        i += 1;
      } else {
        j -= 1;
      }
    }
    return `${best}\n`;
  });

/* ---------------- 38 数论：约分 ---------------- */

add('gcd-lcm-c',
  (i) => {
    if (i === 0) return '2 4\n';
    if (i === 1) return '7 7\n';
    if (i === 2) return '1000000000 999999999\n';
    if (i === 3) return '12 18\n';
    if (i === 4) return '1000000000 1000000000\n';
    const rnd = mulberry(1300 + i * 83);
    const pairs = [[randInt(rnd, 1, 1000000000), randInt(rnd, 1, 1000000000)]];
    if (i % 3 === 0) pairs.push([randInt(rnd, 1, 1000) * 1000, randInt(rnd, 1, 1000) * 10]);
    const [p, q] = pairs[pairs.length - 1];
    return `${p} ${q}\n`;
  },
  (stdin) => {
    const [p, q] = stdin.trim().split(/\s+/).map(Number);
    const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
    const g = gcd(p, q);
    return `${p / g} ${q / g}\n`;
  });

/* ---------------- 39 数论：两个幂相加取模 ---------------- */

add('fast-pow-c',
  (i) => {
    if (i === 0) return '2 3 3 2 100\n';
    if (i === 1) return '2 0 5 0 7\n';
    if (i === 2) return '5 3 5 4 1\n';
    if (i === 3) return '10 9 3 7 1000\n';
    if (i === 4) return '1000000000 1000000000 999999999 999999999 1000000007\n';
    const rnd = mulberry(1400 + i * 89);
    const a = randInt(rnd, 1, 1000000000);
    const b = randInt(rnd, 0, 1000000000);
    const c = randInt(rnd, 1, 1000000000);
    const d = randInt(rnd, 0, 1000000000);
    const p = randInt(rnd, 1, 1000000000);
    return `${a} ${b} ${c} ${d} ${p}\n`;
  },
  (stdin) => {
    const [a, b, c, d, p] = stdin.trim().split(/\s+/).map(BigInt);
    const modPow = (x, e, m) => {
      let r = 1n % m;
      let base = x % m;
      let exp = e;
      while (exp > 0n) {
        if (exp & 1n) r = (r * base) % m;
        base = (base * base) % m;
        exp >>= 1n;
      }
      return r;
    };
    return `${((modPow(a, b, p) + modPow(c, d, p)) % p).toString()}\n`;
  });

module.exports = { solvers };

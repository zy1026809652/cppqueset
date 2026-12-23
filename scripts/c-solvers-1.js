'use strict';
/**
 * c-solvers-1.js —— 第 1~13 关「第三题」的数据生成器与参考解
 *
 * 用法：node scripts/gen-c-data.js scripts/c-solvers-1.js
 *
 * gen(i)：i 从 0 开始。i=0、i=1 是最小、能口算的例子；
 *         i>=2 依次覆盖 0、1、最大值、最小值、负数、重复值、单元素等边界，
 *         一般 input 空间不够时用取模公式续出足够多的不同输入。
 * solve(stdin)：只依赖 stdin，不读文件、不用随机数，输出末尾不带多余空行。
 */

const solvers = [];
const add = (slug, gen, solve) => solvers.push({ slug, gen, solve });

const ints = (s) => String(s).trim().split(/\s+/).filter(Boolean).map(Number);

/* 1. io-ab：读两个数，第一行输出和，第二行输出差 */
add('io-ab-c',
  (i) => {
    const fixed = [
      '3 5', '0 0',
      '1000 1000', '-1000 -1000', '1000 -1000', '-1000 1000',
      '0 1000', '-1 0', '7 -12', '-7 12',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const a = ((i * 37) % 2001) - 1000;
    const b = ((i * 91) % 2001) - 1000;
    return `${a} ${b}\n`;
  },
  (stdin) => {
    const [a, b] = ints(stdin);
    return `${a + b}\n${a - b}`;
  });

/* 2. order-divmod：拆两位数为十位/个位，再交换两位 */
add('order-divmod-c',
  (i) => {
    const fixed = [
      '47', '10',
      '99', '11', '20', '90', '12', '35', '68', '80',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const n = 10 + ((i * 13) % 90);
    return `${n}\n`;
  },
  (stdin) => {
    const n = ints(stdin)[0];
    const d = Math.floor(n / 10);
    const u = n % 10;
    return `${d} ${u} ${u * 10 + d}`;
  });

/* 3. branch-grade：三个整数取最大值 */
add('branch-grade-c',
  (i) => {
    const fixed = [
      '1 2 3', '5 5 5',
      '-5 -3 -9', '1000 1000 999', '-1000 -1000 -1000',
      '0 -1 1', '100 99 98', '-2 -2 -1', '7 8 7', '0 0 0',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const a = ((i * 53) % 2001) - 1000;
    const b = ((i * 97) % 2001) - 1000;
    const c = ((i * 29) % 2001) - 1000;
    return `${a} ${b} ${c}\n`;
  },
  (stdin) => {
    const [a, b, c] = ints(stdin);
    let m = a;
    if (b > m) m = b;
    if (c > m) m = c;
    return String(m);
  });

/* 4. loop-sum：循环累乘，算 a 的 b 次方 */
add('loop-sum-c',
  (i) => {
    const fixed = [
      '2 3', '2 0',
      '9 9', '1 9', '5 0', '9 0', '3 4', '9 8', '1 0', '9 1',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const a = 1 + (i % 9);
    const b = i % 10;
    return `${a} ${b}\n`;
  },
  (stdin) => {
    const [a, b] = ints(stdin);
    let r = 1;
    for (let k = 0; k < b; k += 1) r *= a;
    return String(r);
  });

/* 5. array-max：最大值出现了几次 */
add('array-max-c',
  (i) => {
    const fixed = [
      [3, 1, 4, 1, 5],
      [7],
      [7, 7, 7],
      [5, 5, 1, 5, 5],
      [-1, -2, -3],
      [-5, -5, -5, -1, -1],
      [0],
      [9, 1, 9, 2, 9, 3],
      [-10000, 10000, -10000, 10000],
      [2, 2],
    ];
    if (i < fixed.length) {
      const a = fixed[i];
      return `${a.length}\n${a.join(' ')}\n`;
    }
    const n = 2 + (i % 9);
    const a = [];
    for (let j = 0; j < n; j += 1) a.push(((i * 137 + j * 41) % 20001) - 10000);
    return `${n}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const v = ints(stdin);
    const n = v[0];
    let mx = v[1];
    for (let j = 2; j <= n; j += 1) if (v[j] > mx) mx = v[j];
    let cnt = 0;
    for (let j = 1; j <= n; j += 1) if (v[j] === mx) cnt += 1;
    return String(cnt);
  });

/* 6. string-palindrome：去掉空格后判断回文 */
add('string-palindrome-c',
  (i) => {
    const fixed = [
      'level', 'ab ba',
      'ab cd', 'a', 'a a', 'abc cba',
      'ab', 'a b c', 'racecar', 'abca',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const len = 1 + (i % 11);
    let s = '';
    for (let j = 0; j < len; j += 1) s += 'abc'[(i + j) % 3];
    if (i % 3 === 0 && s.length > 1) s = `${s.slice(0, 1)} ${s.slice(1)}`;
    return `${s}\n`;
  },
  (stdin) => {
    const line = String(stdin).replace(/\r\n/g, '\n').split('\n')[0];
    const s = line.replace(/[ \t]/g, '');
    let ok = true;
    for (let j = 0, k = s.length - 1; j < k; j += 1, k -= 1) {
      if (s[j] !== s[k]) { ok = false; break; }
    }
    return ok ? 'YES' : 'NO';
  });

/* 7. function-prime：约数个数，试到根号 n */
add('function-prime-c',
  (i) => {
    const fixed = [
      '12', '1',
      '97', '1000000000', '36', '999999937', '2', '4', '720', '999999999',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const n = 2 + ((i * 7919) % 999999999);
    return `${n}\n`;
  },
  (stdin) => {
    const n = ints(stdin)[0];
    let cnt = 0;
    for (let d = 1; d * d <= n; d += 1) {
      if (n % d === 0) cnt += d * d === n ? 1 : 2;
    }
    return String(cnt);
  });

/* 8. recursion-fib：递归求各位数字之和 */
add('recursion-fib-c',
  (i) => {
    const fixed = [
      '12', '1',
      '10', '0', '9', '1000000000', '999999999', '123456789', '90', '505050505',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const n = (i * 7919) % 1000000001;
    return `${n}\n`;
  },
  (stdin) => {
    const n = ints(stdin)[0];
    const digitSum = (x) => (x < 10 ? x : (x % 10) + digitSum(Math.floor(x / 10)));
    return String(digitSum(n));
  });

/* 9. sort-rank：分数最高的前两名学号（同分取学号小） */
add('sort-rank-c',
  (i) => {
    const fixed = [
      [[1, 90], [2, 95], [3, 95]],
      [[7, 60], [3, 60]],
      [[10, 100], [20, 100], [30, 99], [40, 0]],
      [[1, 0], [2, 0]],
      [[5, 88], [6, 70], [7, 88], [8, 69]],
      [[11, 100], [12, 0]],
      [[100, 60], [200, 60], [300, 60]],
      [[9, 1], [8, 2], [7, 3]],
      [[4, 50], [3, 50], [2, 50], [1, 50]],
      [[1000, 99], [999, 99]],
    ];
    if (i < fixed.length) {
      const rows = fixed[i];
      return `${rows.length}\n${rows.map(([id, sc]) => `${id} ${sc}`).join('\n')}\n`;
    }
    const n = 2 + (i % 7);
    const rows = [];
    for (let j = 0; j < n; j += 1) {
      rows.push([i * 100 + j + 1, (i * 17 + j * 23) % 101]);
    }
    return `${n}\n${rows.map(([id, sc]) => `${id} ${sc}`).join('\n')}\n`;
  },
  (stdin) => {
    const v = ints(stdin);
    const n = v[0];
    const rows = [];
    for (let j = 0; j < n; j += 1) rows.push({ id: v[1 + j * 2], score: v[2 + j * 2] });
    rows.sort((x, y) => (y.score - x.score) || (x.id - y.id));
    return `${rows[0].id} ${rows[1].id}`;
  });

/* 10. binary-search：最后一个不大于 x 的位置 */
add('binary-search-c',
  (i) => {
    const fixed = [
      '5 3\n1 2 3 4 5',
      '5 1\n2 3 4 5 6',
      '1 1\n1',
      '5 5\n1 2 3 4 5',
      '5 6\n1 2 3 4 5',
      '2 1\n1 1000000000',
      '3 2\n2 4 6',
      '4 10\n1 3 5 7',
      '6 4\n1 3 5 7 9 11',
      '1 1000000000\n1000000000',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const n = 2 + (i % 9);
    const start = 1 + (i % 5);
    const step = 1 + (i % 3);
    const a = [];
    for (let j = 0; j < n; j += 1) a.push(start + j * step);
    const x = 1 + ((i * 13) % (start + n * step + 4));
    return `${n} ${x}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const v = ints(stdin);
    const n = v[0];
    const x = v[1];
    let lo = 1;
    let hi = n;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (v[1 + mid] <= x) { ans = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    return String(ans);
  });

/* 11. prefix-sum：最大的前缀和 */
add('prefix-sum-c',
  (i) => {
    const fixed = [
      [1, 2, 3, 4, 5],
      [-1, 0, 1],
      [-5],
      [-3, -1, -4, -2],
      [-5, -6, -7],
      [1000, 1000],
      [0],
      [5, -10, 5, -10, 5],
      [-1000, 1000, -1000],
      [7, -3, 2, -8, 4],
    ];
    if (i < fixed.length) {
      return `${fixed[i].length}\n${fixed[i].join(' ')}\n`;
    }
    const n = 1 + (i % 10);
    const a = [];
    for (let j = 0; j < n; j += 1) a.push(((i * 31 + j * 17) % 2001) - 1000);
    return `${n}\n${a.join(' ')}\n`;
  },
  (stdin) => {
    const v = ints(stdin);
    const n = v[0];
    let sum = 0;
    let best = 0;
    for (let j = 1; j <= n; j += 1) {
      sum += v[j];
      if (j === 1 || sum > best) best = sum;
    }
    return String(best);
  });

/* 12. stack-bracket：最少删几个字符才能匹配 */
add('stack-bracket-c',
  (i) => {
    const fixed = [
      '()', '(',
      ')', '(((',
      ')))', ')(',
      '(()', '())',
      ')(())', '()()',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const len = 10 + i;
    let s = '';
    for (let j = 0; j < len; j += 1) s += (i * 3 + j * j) % 5 === 0 ? ')' : '(';
    return `${s}\n`;
  },
  (stdin) => {
    const s = String(stdin).replace(/\r\n/g, '\n').split('\n')[0].trim();
    let open = 0;
    let drop = 0;
    for (const ch of s) {
      if (ch === '(') open += 1;
      else if (open > 0) open -= 1;
      else drop += 1;
    }
    return String(drop + open);
  });

/* 13. dsu-friends：最大的朋友圈人数 */
add('dsu-friends-c',
  (i) => {
    const fixed = [
      '4 2\n1 2\n3 4',
      '1 0',
      '5 4\n1 2\n2 3\n3 4\n4 5',
      '3 0',
      '6 3\n1 2\n2 1\n5 6',
      '5 5\n1 2\n3 4\n2 3\n5 1\n4 5',
      '2 1\n1 2',
      '7 2\n1 2\n3 4',
      '3 3\n1 2\n2 3\n1 3',
      '8 1\n8 1',
    ];
    if (i < fixed.length) return `${fixed[i]}\n`;
    const n = 3 + (i % 8);
    const m = i % 5;
    const lines = [`${n} ${m}`];
    for (let j = 0; j < m; j += 1) {
      const a = ((i + j) % n) + 1;
      const b = ((i + j * 3 + 1) % n) + 1;
      lines.push(`${a} ${a === b ? (b % n) + 1 : b}`);
    }
    return `${lines.join('\n')}\n`;
  },
  (stdin) => {
    const v = ints(stdin);
    const n = v[0];
    const m = v[1];
    const parent = Array.from({ length: n + 1 }, (_, k) => k);
    const size = new Array(n + 1).fill(1);
    const find = (x) => {
      let r = x;
      while (parent[r] !== r) r = parent[r];
      let cur = x;
      while (parent[cur] !== r) { const nx = parent[cur]; parent[cur] = r; cur = nx; }
      return r;
    };
    for (let j = 0; j < m; j += 1) {
      const ra = find(v[2 + j * 2]);
      const rb = find(v[3 + j * 2]);
      if (ra !== rb) {
        if (size[ra] < size[rb]) { parent[ra] = rb; size[rb] += size[ra]; }
        else { parent[rb] = ra; size[ra] += size[rb]; }
      }
    }
    let best = 1;
    for (let k = 1; k <= n; k += 1) if (find(k) === k && size[k] > best) best = size[k];
    return String(best);
  });

module.exports = { solvers };

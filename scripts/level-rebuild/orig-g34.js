'use strict';

const { makeProblem, makeRng } = require('./lib');

function lines(...arr) {
  return arr.join('\n') + '\n';
}

function space(arr) {
  return arr.join(' ');
}

function build() {
  const out = [];
  const push = (spec) => out.push(makeProblem(spec));

  // Helper: deduplicate helper isn't needed if every case is uniquely crafted.
  // Use deterministic seeded RNG per slug via makeRng('<slug>').

  // =========================================================================
  // 1. function-prime (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('function-prime');
    push({
      parentSlug: 'function-prime',
      partNo: 1,
      grade: 3,
      title: '函数：判断质数',
      desc: '密码学里到处都要用到质数。质数是指大于 1 且只能被 1 和它本身整除的整数，例如 2、3、5、7、11。\n\n请把判断质数的逻辑封装成一个函数 `bool isPrime(long long n)`：是质数返回 `true`，否则返回 `false`。主函数读入整数 `n`，根据返回值输出 `YES` 或 `NO`。',
      input: '一行一个整数 `n`。',
      output: '如果 `n` 是质数输出 `YES`，否则输出 `NO`。',
      range: '`1 <= n <= 10^9`。',
      sampleNotes: [
        '`2` 是最小的质数，输出 `{{OUT}}`。',
        '`1` 不是质数也不是合数，输出 `{{OUT}}`。',
        '`9` 能被 `3` 整除，不是质数，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

bool isPrime(long long n) {
    if (n < 2) return false;
    if (n == 2) return true;
    if (n % 2 == 0) return false;
    for (long long i = 3; i * i <= n; i += 2) {
        if (n % i == 0) return false;
    }
    return true;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    cout << (isPrime(n) ? "YES" : "NO") << '\\n';
    return 0;
}
`,
      hints: [
        '特别注意 `n < 2`（例如 `n = 1`）不是质数，要直接返回 `false`。',
        '试除只需要检查到 `i * i <= n`，循环变量使用 `long long` 防止平方溢出。',
        '先特判偶数 `n % 2 == 0`，之后每次 `i += 2` 可以减少一半试除次数。',
      ],
      cases: [
        ['最小质数 2', '2'],
        ['边界值 1', '1'],
        ['最小奇合数 9', '9'],
        ['小质数 17', '17'],
        ['小偶数 4', '4'],
        ['卡迈克尔数 561', '561'],
        ['大质数平方 9409', '9409'],
        ['中等质数', '104729'],
        ['中等合数', String(313 * 317)],
        ['随机大奇数', String(rng.int(1000000, 50000000) * 2 + 1)],
        ['最大范围内质数', '999999937'],
        ['最大合数 10^9', '1000000000'],
      ],
    });
  }

  {
    const rng = makeRng('function-prime-b');
    push({
      parentSlug: 'function-prime',
      partNo: 2,
      grade: 3,
      title: '函数：找最小的质因数',
      desc: '请编写一个函数 `long long minPrimeFactor(long long n)`，返回大于 1 的整数 `n` 的最小质因数。\n\n如果 `n` 本身就是质数，那么它的最小质因数就是它自己。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示 `n` 的最小质因数。',
      range: '`2 <= n <= 10^10`。',
      sampleNotes: [
        '`2` 是质数，最小质因数是 `{{OUT}}`。',
        '`15 = 3 × 5`，最小质因数是 `{{OUT}}`。',
        '`49 = 7 × 7`，最小质因数是 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long minPrimeFactor(long long n) {
    if (n % 2 == 0) return 2;
    for (long long i = 3; i * i <= n; i += 2) {
        if (n % i == 0) return i;
    }
    return n;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    cout << minPrimeFactor(n) << '\\n';
    return 0;
}
`,
      hints: [
        '从 `2` 开始从小到大试除，第一个能整除 `n` 的数一定是质数。',
        '如果一直试到 `i * i > n` 都没有找到因子，说明 `n` 本身是质数，直接返回 `n`。',
        '由于 `n` 可达 `10^10`，必须使用 `long long` 读入和计算 `i * i`。',
      ],
      cases: [
        ['最小输入 2', '2'],
        ['小合数 15', '15'],
        ['质数平方 49', '49'],
        ['小质数 29', '29'],
        ['偶数合数 100', '100'],
        ['2 的高次幂', String(1024 * 1024)],
        ['3 与大质数之积', String(3 * 33331)],
        ['三因子合数', String(7 * 11 * 13)],
        ['大质数平方', String(99991 * 99991)],
        ['中等质数', '1299709'],
        ['随机奇数乘积', String(rng.pick([17, 23, 31, 41]) * rng.int(100000, 999999))],
        ['接近 10^9 质数', '99999989'],
        ['超大双质数积', '9999978709'],
        ['最大范围内质数', '9999999967'],
      ],
    });
  }

  {
    const rng = makeRng('function-prime-c');
    push({
      parentSlug: 'function-prime',
      partNo: 3,
      grade: 3,
      title: '函数：统计约数个数与约数之和',
      desc: '请编写函数，计算正整数 `n` 的所有正约数的**个数**与**总和**。\n\n例如 `n = 6` 的正约数有 `1, 2, 3, 6`，共有 `4` 个，总和为 `12`。由于 `n` 很大，请用枚举到 `sqrt(n)` 的方法在成对统计约数的同时避免完全平方数的重复计算。',
      input: '一行一个整数 `n`。',
      output: '一行两个整数，用空格隔开，依次表示 `n` 的约数个数和约数之和。',
      range: '`1 <= n <= 10^9`。',
      sampleNotes: [
        '`1` 只有约数 `1`，输出 `{{OUT}}`。',
        '`6` 的约数为 `1, 2, 3, 6`，输出 `{{OUT}}`。',
        '`9` 的约数为 `1, 3, 9`（`3` 只算一次），输出 `{{OUT}}`。',
        '`12` 的约数为 `1, 2, 3, 4, 6, 12`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

pair<long long, long long> divisorInfo(long long n) {
    long long cnt = 0, sum = 0;
    for (long long i = 1; i * i <= n; ++i) {
        if (n % i == 0) {
            ++cnt;
            sum += i;
            if (i != n / i) {
                ++cnt;
                sum += n / i;
            }
        }
    }
    return make_pair(cnt, sum);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    pair<long long, long long> res = divisorInfo(n);
    cout << res.first << ' ' << res.second << '\\n';
    return 0;
}
`,
      hints: [
        '如果 `i` 能整除 `n`，那么 `n / i` 也是 `n` 的约数，一次可以同时加上 `i` 和 `n / i`。',
        '当 `i == n / i`（即 `n` 是完全平方数）时，不要把平方根统计两次。',
        '约数之和可能超过 `int`（例如 `n` 接近 `10^9` 且约数众多时），请用 `long long`。',
      ],
      cases: [
        ['最小正整数 1', '1'],
        ['典型合数 6', '6'],
        ['完全平方数 9', '9'],
        ['多约数 12', '12'],
        ['最小质数 2', '2'],
        ['质数 97', '97'],
        ['完全平方数 36', '36'],
        ['高合成数 720', '720'],
        ['高合成数 83160', '83160'],
        ['2 的幂', String(1 << 20)],
        ['质数立方 1009^3', String(1009 * 1009 * 1009)],
        ['随机合数', String(rng.int(100000, 900000) * 12)],
        ['大完全平方数', String(31607 * 31607)],
        ['最大高合成数', '735134400'],
        ['接近上限质数', '999999937'],
        ['上限 10^9', '1000000000'],
      ],
    });
  }

  {
    const rng = makeRng('function-prime-d');
    push({
      parentSlug: 'function-prime',
      partNo: 4,
      grade: 3,
      title: '函数：区间质数个数与之和',
      desc: '给定闭区间 `[l, r]`，请复用 `isPrime` 函数或筛法，统计区间内共有多少个质数，以及这些质数的总和。',
      input: '一行两个整数 `l` 和 `r`，用空格隔开。',
      output: '一行两个整数，用空格隔开，依次表示区间 `[l, r]` 内质数的个数与总和。',
      range: '`1 <= l <= r <= 200000`。',
      sampleNotes: [
        '`[1, 10]` 中质数为 `2, 3, 5, 7`，共 `4` 个，和为 `17`。',
        '`[14, 16]` 中没有质数，输出 `{{OUT}}`。',
        '`[2, 2]` 中只有质数 `2`，输出 `{{OUT}}`。',
        '`[10, 20]` 中质数为 `11, 13, 17, 19`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int l, r;
    cin >> l >> r;
    vector<bool> isP(r + 1, true);
    if (r >= 0) isP[0] = false;
    if (r >= 1) isP[1] = false;
    for (int i = 2; (long long)i * i <= r; ++i) {
        if (isP[i]) {
            for (int j = i * i; j <= r; j += i) isP[j] = false;
        }
    }
    long long cnt = 0, sum = 0;
    for (int i = max(2, l); i <= r; ++i) {
        if (isP[i]) {
            ++cnt;
            sum += i;
        }
    }
    cout << cnt << ' ' << sum << '\\n';
    return 0;
}
`,
      hints: [
        '区间最大到 `200000`，用埃氏筛一次性标出所有质数比逐个试除更快。',
        '注意区间内可能一个质数也没有，此时个数和总和都是 `0`。',
        '区间质数之和可达数十亿，总和变量必须使用 `long long`。',
      ],
      cases: [
        ['1 到 10 小区间', '1 10'],
        ['无质数区间', '14 16'],
        ['单点质数', '2 2'],
        ['10 到 20', '10 20'],
        ['单点 1', '1 1'],
        ['单点合数', '100 100'],
        ['包含 1 和 2', '1 2'],
        ['1 到 100', '1 100'],
        ['质数空隙区间', '90 96'],
        ['中等区间 500~1000', '500 1000'],
        ['随机窄区间', (() => { const a = rng.int(1000, 5000); return `${a} ${a + 300}`; })()],
        ['随机中区间', (() => { const a = rng.int(5000, 20000); return `${a} ${a + 2000}`; })()],
        ['1 到 10000', '1 10000'],
        ['30000 到 50000', '30000 50000'],
        ['随机大区间', (() => { const a = rng.int(20000, 80000); return `${a} ${a + 50000}`; })()],
        ['1 到 100000', '1 100000'],
        ['后半大区间', '100000 200000'],
        ['全范围极限压力', '1 200000'],
      ],
    });
  }

  {
    const rng = makeRng('function-prime-e');
    push({
      parentSlug: 'function-prime',
      partNo: 5,
      grade: 3,
      title: '函数：哥德巴赫猜想拆分',
      desc: '哥德巴赫猜想指出：任意一个不小于 `4` 的偶数，都可以写成两个质数之和。\n\n给定 `q` 个偶数 `n`，请对每个 `n` 找出最小的正质数 `p`，使得 `n - p` 也是质数，并输出 `p` 和 `n - p`。',
      input: '第一行一个整数 `q`。\n\n接下来 `q` 行，每行一个偶数 `n`。',
      output: '输出 `q` 行，每行两个整数 `p` 和 `n - p`（用空格隔开），满足 `p <= n - p` 且 `p` 最小。',
      range: '`1 <= q <= 200`，`4 <= n <= 1000000`，且 `n` 为偶数。',
      sampleNotes: [
        '`4 = 2 + 2`。',
        '`6 = 3 + 3`。',
        '`10 = 3 + 7`（比 `5 + 5` 的第一个质数更小）。',
        '`28 = 5 + 23`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q;
    cin >> q;
    vector<int> qs(q);
    int mx = 0;
    for (int i = 0; i < q; ++i) {
        cin >> qs[i];
        mx = max(mx, qs[i]);
    }
    vector<bool> isP(mx + 1, true);
    isP[0] = isP[1] = false;
    for (int i = 2; (long long)i * i <= mx; ++i) {
        if (isP[i]) {
            for (int j = i * i; j <= mx; j += i) isP[j] = false;
        }
    }
    for (int idx = 0; idx < q; ++idx) {
        int n = qs[idx];
        if (n == 4) {
            cout << "2 2\\n";
            continue;
        }
        for (int p = 3; p <= n / 2; p += 2) {
            if (isP[p] && isP[n - p]) {
                cout << p << ' ' << n - p << '\\n';
                break;
            }
        }
    }
    return 0;
}
`,
      hints: [
        '先读入所有询问求出最大值 `mx`，用一次埃氏筛预处理 `[0, mx]` 的质数表。',
        '因为要求 `p` 最小，从 `p = 2`（以及奇数 `3, 5, 7...`）从小到大枚举，找到的第一组就是答案。',
        '当 `n = 4` 时唯一拆分为 `2 2`，其他更大的偶数拆分成的两个质数一定都是奇数。',
      ],
      cases: [
        ['单个最小偶数 4', lines(1, 4)],
        ['单个偶数 6', lines(1, 6)],
        ['单个偶数 10', lines(1, 10)],
        ['单个偶数 28', lines(1, 28)],
        ['连续小偶数', lines(5, 4, 6, 8, 10, 12)],
        ['需要较大 p 的偶数', lines(3, 98, 122, 220)],
        ['质数两倍系列', lines(4, 14, 22, 26, 34)],
        ['2 的幂系列', lines(5, 16, 64, 256, 1024, 4096)],
        ['中等随机 10 组', lines(10, ...Array.from({ length: 10 }, () => rng.int(50, 2000) * 2))],
        ['需要寻找较深拆分', lines(5, 992, 1388, 2200, 3456, 5678)],
        ['1 万以内 20 组', lines(20, ...Array.from({ length: 20 }, () => rng.int(500, 5000) * 2))],
        ['5 万以内 25 组', lines(25, ...Array.from({ length: 25 }, () => rng.int(2000, 25000) * 2))],
        ['10 万以内 30 组', lines(30, ...Array.from({ length: 30 }, () => rng.int(10000, 50000) * 2))],
        ['已知较大最小质数偶数', lines(4, 319002, 500000, 777776, 999998)],
        ['最大偶数单独测试', lines(1, 1000000)],
        ['重复最大偶数混合', lines(6, 4, 1000000, 999994, 543210, 888888, 6)],
        ['随机 50 组中大', lines(50, ...Array.from({ length: 50 }, () => rng.int(50000, 250000) * 2))],
        ['随机 100 组大', lines(100, ...Array.from({ length: 100 }, () => rng.int(100000, 400000) * 2))],
        ['随机 150 组高压', lines(150, ...Array.from({ length: 150 }, () => rng.int(200000, 499999) * 2))],
        ['满额 200 组极限', lines(200, ...Array.from({ length: 200 }, (_, i) => (i === 0 ? 4 : rng.int(300000, 500000) * 2)))],
      ],
    });
  }

  // =========================================================================
  // 2. recursion-fib (Grade 3)
  // =========================================================================
  {
    push({
      parentSlug: 'recursion-fib',
      partNo: 1,
      grade: 3,
      title: '递归：斐波那契数列第 n 项',
      desc: '斐波那契数列定义为：第 `1` 项和第 `2` 项都是 `1`，从第 `3` 项开始，每一项等于前两项之和（`1, 1, 2, 3, 5, 8, ...`）。\n\n直接递归会重复计算大量子问题，请加上**记忆化数组**，在保证递归写法清晰的同时快速求出第 `n` 项。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示斐波那契数列第 `n` 项。',
      range: '`1 <= n <= 50`。',
      sampleNotes: [
        '第 `1` 项是 `{{OUT}}`。',
        '第 `2` 项是 `{{OUT}}`。',
        '第 `6` 项依次为 `1, 1, 2, 3, 5, 8`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long memo[55];

long long fib(int n) {
    if (n <= 2) return 1;
    if (memo[n] != 0) return memo[n];
    return memo[n] = fib(n - 1) + fib(n - 2);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    cout << fib(n) << '\\n';
    return 0;
}
`,
      hints: [
        '递归必须有终止条件：`n <= 2` 时直接返回 `1`。',
        '开一个全局 `long long memo[55]`，每次计算前先看 `memo[n]` 是否已经算过。',
        '第 `50` 项超过 `10^10`，必须使用 `long long` 避免 `int` 溢出。',
      ],
      cases: [
        ['首项 n=1', '1'],
        ['第二项 n=2', '2'],
        ['第六项 n=6', '6'],
        ['第三项 n=3', '3'],
        ['第十项 n=10', '10'],
        ['第十五项 n=15', '15'],
        ['第二十项 n=20', '20'],
        ['第二十五项 n=25', '25'],
        ['第三十项 n=30', '30'],
        ['第三十五项 n=35', '35'],
        ['第四十六项防溢出', '46'],
        ['上限 n=50', '50'],
      ],
    });
  }

  {
    push({
      parentSlug: 'recursion-fib',
      partNo: 2,
      grade: 3,
      title: '递归：斐波那契前 n 项之和',
      desc: '利用记忆化递归求斐波那契数列的前 `n` 项之和：`F(1) + F(2) + ... + F(n)`，其中 `F(1) = F(2) = 1`。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示前 `n` 项之和。',
      range: '`1 <= n <= 50`。',
      sampleNotes: [
        '前 `1` 项之和为 `{{OUT}}`。',
        '前 `2` 项之和为 `1 + 1 = {{OUT}}`。',
        '前 `5` 项之和为 `1 + 1 + 2 + 3 + 5 = {{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long memo[55];

long long fib(int n) {
    if (n <= 2) return 1;
    if (memo[n] != 0) return memo[n];
    return memo[n] = fib(n - 1) + fib(n - 2);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    long long s = 0;
    for (int i = 1; i <= n; ++i) s += fib(i);
    cout << s << '\\n';
    return 0;
}
`,
      hints: [
        '先用记忆化递归把 `fib(i)` 算出来并缓存，再累加 `1..n`。',
        '其实还有一个有趣的数学性质：前 `n` 项之和等于 `F(n + 2) - 1`。',
        '结果需要使用 `long long` 存储。',
      ],
      cases: [
        ['n=1', '1'],
        ['n=2', '2'],
        ['n=5', '5'],
        ['n=3', '3'],
        ['n=4', '4'],
        ['n=7', '7'],
        ['n=10', '10'],
        ['n=12', '12'],
        ['n=18', '18'],
        ['n=24', '24'],
        ['n=32', '32'],
        ['n=40', '40'],
        ['n=45', '45'],
        ['上限 n=50', '50'],
      ],
    });
  }

  {
    push({
      parentSlug: 'recursion-fib',
      partNo: 3,
      grade: 3,
      title: '递归：三步走楼梯方案数',
      desc: '小明要爬到第 `n` 级台阶，每次可以爬 `1` 级、`2` 级或 `3` 级。请用记忆化递归计算他从第 `0` 级走到第 `n` 级共有多少种不同的走法。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示不同走法的总数。',
      range: '`1 <= n <= 50`。',
      sampleNotes: [
        '`1` 级只有 `1` 种走法：`1`。',
        '`2` 级有 `2` 种走法：`1+1`、`2`。',
        '`3` 级有 `4` 种走法：`1+1+1`、`1+2`、`2+1`、`3`。',
        '`4` 级有 `4+2+1 = 7` 种走法。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long memo[55];

long long ways(int n) {
    if (n == 0) return 1;
    if (n < 0) return 0;
    if (memo[n] != 0) return memo[n];
    return memo[n] = ways(n - 1) + ways(n - 2) + ways(n - 3);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    cout << ways(n) << '\\n';
    return 0;
}
`,
      hints: [
        '到达第 `n` 级台阶的最后一步只能是从 `n-1`、`n-2` 或 `n-3` 爬上来的。',
        '终止条件可以设为 `n == 0` 返回 `1`，`n < 0` 返回 `0`。',
        '第 `50` 级的结果超过 `10^13`，务必使用 `long long` 与记忆化。',
      ],
      cases: [
        ['1 级台阶', '1'],
        ['2 级台阶', '2'],
        ['3 级台阶', '3'],
        ['4 级台阶', '4'],
        ['5 级台阶', '5'],
        ['6 级台阶', '6'],
        ['8 级台阶', '8'],
        ['10 级台阶', '10'],
        ['12 级台阶', '12'],
        ['15 级台阶', '15'],
        ['20 级台阶', '20'],
        ['25 级台阶', '25'],
        ['30 级台阶', '30'],
        ['38 级台阶', '38'],
        ['44 级台阶', '44'],
        ['上限 50 级台阶', '50'],
      ],
    });
  }

  {
    push({
      parentSlug: 'recursion-fib',
      partNo: 4,
      grade: 3,
      title: '递归：汉诺塔总步数与第 k 步',
      desc: '有三根柱子 `A`、`B`、`C`，`A` 柱上有 `n` 个从小到大叠放的圆盘。按汉诺塔规则把所有圆盘从 `A` 柱借助 `B` 柱移到 `C` 柱（每次只能移一个，大盘不能放在小盘上），最少需要 `2^n - 1` 步。\n\n请输出两行：第一行为最少总步数；第二行为第 `k` 步的移动方式（格式为 `X Y`，表示将 `X` 柱顶圆盘移到 `Y` 柱）。',
      input: '一行两个整数 `n` 和 `k`，用空格隔开。',
      output: '第一行输出最少总步数；第二行输出第 `k` 步的起始柱与目标柱（大写字母 `A`/`B`/`C`，空格隔开）。',
      range: '`1 <= n <= 40`，`1 <= k <= 2^n - 1`。',
      sampleNotes: [
        '1 个盘只需 1 步：`A -> C`。',
        '2 个盘需 3 步，第 2 步是把底盘从 `A` 移到 `C`。',
        '2 个盘的第 3 步是把小盘从 `B` 移到 `C`。',
        '3 个盘需 7 步，第 4 步是最大盘从 `A` 移到 `C`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

pair<char, char> findStep(int n, long long k, char from, char aux, char to) {
    long long left = (1LL << (n - 1)) - 1;
    if (k <= left) return findStep(n - 1, k, from, to, aux);
    if (k == left + 1) return make_pair(from, to);
    return findStep(n - 1, k - left - 1, aux, from, to);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long k;
    cin >> n >> k;
    long long total = (1LL << n) - 1;
    pair<char, char> ans = findStep(n, k, 'A', 'B', 'C');
    cout << total << '\\n' << ans.first << ' ' << ans.second << '\\n';
    return 0;
}
`,
      hints: [
        '移动 `n` 个盘可分为三段：前 `2^(n-1) - 1` 步把上面 `n-1` 个盘移到辅助柱；第 `2^(n-1)` 步把最大盘移到目标柱；后 `2^(n-1) - 1` 步把 `n-1` 个盘移到目标柱。',
        '根据 `k` 落在哪一段，只需向其中一边递归，时间复杂度仅 `O(n)`。',
        '计算 `2^n` 时请使用 `1LL << n` 防止 32 位整数溢出。',
      ],
      cases: [
        ['n=1 唯一一步', '1 1'],
        ['n=2 第 2 步', '2 2'],
        ['n=2 第 3 步', '2 3'],
        ['n=3 中间步', '3 4'],
        ['n=2 第 1 步', '2 1'],
        ['n=3 第 1 步', '3 1'],
        ['n=3 第 6 步', '3 6'],
        ['n=4 第 10 步', '4 10'],
        ['n=5 最后一步', '5 31'],
        ['n=10 中间步', '10 512'],
        ['n=15 奇数步', '15 12345'],
        ['n=20 前半步', '20 345678'],
        ['n=25 后半步', '25 25000000'],
        ['n=30 第一步', '30 1'],
        ['n=30 中间大盘', '30 536870912'],
        ['n=35 随机步', '35 21098765432'],
        ['n=40 倒数第二步', '40 1099511627774'],
        ['n=40 上限最后一步', '40 1099511627775'],
      ],
    });
  }

  {
    push({
      parentSlug: 'recursion-fib',
      partNo: 5,
      grade: 3,
      title: '递归：斐波那契串第 k 个字符',
      desc: '定义斐波那契字符串序列如下：`S(1) = "a"`，`S(2) = "b"`，对于 `n >= 3`，`S(n) = S(n - 1) + S(n - 2)`（将 `S(n-2)` 接在 `S(n-1)` 后面）。\n\n例如：`S(3) = "ba"`，`S(4) = "bab"`，`S(5) = "babba"`。\n\n给定 `n` 和 `k`，请不要真正拼接字符串，而是利用递归直接求出 `S(n)` 的第 `k` 个字符（从 `1` 开始编号）。',
      input: '一行两个整数 `n` 和 `k`，用空格隔开。',
      output: '一行一个字符（`a` 或 `b`），表示 `S(n)` 的第 `k` 个字符。',
      range: '`1 <= n <= 80`，`1 <= k <= len(S(n))`（保证 `len(S(n))` 在 `long long` 范围内）。',
      sampleNotes: [
        '`S(1) = "a"`，第 1 个字符是 `a`。',
        '`S(3) = "ba"`，第 2 个字符是 `a`。',
        '`S(5) = "babba"`，第 4 个字符是 `b`。',
        '`S(6) = "babbabab"`，第 7 个字符是 `a`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long len[85];

char solve(int n, long long k) {
    if (n == 1) return 'a';
    if (n == 2) return 'b';
    if (k <= len[n - 1]) return solve(n - 1, k);
    return solve(n - 2, k - len[n - 1]);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    len[1] = 1;
    len[2] = 1;
    for (int i = 3; i <= 82; ++i) len[i] = len[i - 1] + len[i - 2];
    int n;
    long long k;
    cin >> n >> k;
    cout << solve(n, k) << '\\n';
    return 0;
}
`,
      hints: [
        '`S(n)` 的长度正好就是斐波那契数 `len[n]`，可以提前用 `long long` 数组算好。',
        '如果 `k <= len[n - 1]`，说明目标字符在左半部分 `S(n - 1)` 中；否则在右半部分 `S(n - 2)` 的第 `k - len[n - 1]` 位。',
        '注意 `n = 80` 时长度达 `2.3 × 10^16`，不会超过 `long long` 最大值 `9.2 × 10^18`。',
      ],
      cases: [
        ['S(1) 首字符', '1 1'],
        ['S(3) 末字符', '3 2'],
        ['S(5) 第 4 位', '5 4'],
        ['S(6) 第 7 位', '6 7'],
        ['S(2) 唯一字符', '2 1'],
        ['S(4) 第 1 位', '4 1'],
        ['S(4) 第 3 位', '4 3'],
        ['S(5) 第 5 位', '5 5'],
        ['S(7) 第 8 位', '7 8'],
        ['S(10) 中间', '10 27'],
        ['S(15) 末位', '15 610'],
        ['S(20) 首位', '20 1'],
        ['S(30) 随机位', '30 500000'],
        ['S(45) 边界切换', '45 701408733'],
        ['S(45) 跨界右侧', '45 701408734'],
        ['S(60) 大数位置', '60 123456789012'],
        ['S(70) 接近末尾', '70 190392490709130'],
        ['S(75) 切分点', '75 1304969544928657'],
        ['S(80) 首位', '80 1'],
        ['S(80) 最大末位', '80 23416728348467685'],
      ],
    });
  }

  // =========================================================================
  // 3. sort-rank (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('sort-rank');
    const makeStudents = (n, maxScore = 100, dupScore = false) => {
      const ids = new Set();
      while (ids.size < n) ids.add(rng.int(1, 1000000));
      const arr = Array.from(ids);
      const list = arr.map((id) => `${id} ${dupScore ? rng.pick([70, 80, 90, 95, 100]) : rng.int(0, maxScore)}`);
      return lines(n, ...list);
    };
    push({
      parentSlug: 'sort-rank',
      partNo: 1,
      grade: 3,
      title: '排序：成绩排名',
      desc: '班级要公布成绩排名，只输出学号顺序。规则为：成绩高的排在前面；成绩相同时，学号小的排在前面。\n\n请读入 `n` 个学生的学号和成绩，按规则排序后输出所有学号。',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行两个整数 `id` 和 `score`，表示学号和成绩。',
      output: '一行 `n` 个整数，为排好序的学号，用空格隔开。',
      range: '`1 <= n <= 1000`，`1 <= id <= 10^9` 且互不相同，`0 <= score <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Student {
    int id;
    int score;
};

bool cmp(const Student& a, const Student& b) {
    if (a.score != b.score) return a.score > b.score;
    return a.id < b.id;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Student> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].id >> a[i].score;
    sort(a.begin(), a.end(), cmp);
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << a[i].id;
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '使用结构体 `Student` 把学号 `id` 和成绩 `score` 绑定在一起。',
        '在自定义比较函数 `cmp` 中，先比 `score` 是否不相等，不相等则高分在前。',
        '成绩相等时，返回 `a.id < b.id` 保证学号小的在前，并且严格满足弱序要求。',
      ],
      cases: [
        ['三人含同分', lines(3, '105 90', '102 90', '108 95')],
        ['单人', lines(1, '7 88')],
        ['全同分按学号', lines(4, '40 75', '10 75', '30 75', '20 75')],
        ['满分与零分', lines(3, '1 0', '2 100', '3 50')],
        ['已按规则有序', lines(4, '10 100', '2 90', '5 90', '1 80')],
        ['完全逆序', lines(5, '50 10', '40 20', '30 30', '20 40', '10 50')],
        ['大号学号', lines(4, '1000000000 85', '999999999 85', '1 99', '2 0')],
        ['随机 15 人', makeStudents(15, 100, false)],
        ['大量同分 40 人', makeStudents(40, 100, true)],
        ['随机 100 人', makeStudents(100, 100, false)],
        ['大量同分 300 人', makeStudents(300, 100, true)],
        ['压力测试 1000 人', makeStudents(1000, 100, true)],
      ],
    });
  }

  {
    const rng = makeRng('sort-rank-b');
    const gen = (n, k, tie = false) => {
      const ids = new Set();
      while (ids.size < n) ids.add(rng.int(1, 1000000));
      const rows = Array.from(ids).map((id) => {
        if (tie) {
          const tot = rng.pick([160, 180, 190]);
          const c = rng.pick([80, 85, 90, 95, 100]);
          const m = tot - c;
          return `${id} ${c} ${Math.max(0, Math.min(100, m))}`;
        }
        return `${id} ${rng.int(0, 100)} ${rng.int(0, 100)}`;
      });
      return lines(`${n} ${k}`, ...rows);
    };
    push({
      parentSlug: 'sort-rank',
      partNo: 2,
      grade: 3,
      title: '排序：总分与单科双关键字排名',
      desc: '有 `n` 名学生，每人有学号、语文成绩和数学成绩。按以下规则选出前 `k` 名奖学金获得者：\n1. 总分（语文 + 数学）高的排在前面；\n2. 总分相同时，语文成绩高的排在前面；\n3. 总分与语文都相同时，学号小的排在前面。\n\n请输出前 `k` 名学生的学号。',
      input: '第一行两个整数 `n` 和 `k`。\n\n接下来 `n` 行，每行三个整数 `id`、`chinese`、`math`。',
      output: '一行 `k` 个整数，按名次从高到低输出前 `k` 名学生的学号。',
      range: '`1 <= k <= n <= 1000`，`1 <= id <= 10^9` 且互不相同，`0 <= chinese, math <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Stu {
    int id, c, m;
};

bool cmp(const Stu& a, const Stu& b) {
    int sa = a.c + a.m, sb = b.c + b.m;
    if (sa != sb) return sa > sb;
    if (a.c != b.c) return a.c > b.c;
    return a.id < b.id;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<Stu> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].id >> a[i].c >> a[i].m;
    sort(a.begin(), a.end(), cmp);
    for (int i = 0; i < k; ++i) {
        if (i) cout << ' ';
        cout << a[i].id;
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '在比较函数里依次比较三个关键字：总分降序、语文降序、学号升序。',
        '每一步只要发现不相等，就立刻返回比较结果。',
        '排完序后只循环输出前 `k` 个元素的 `id` 即可。',
      ],
      cases: [
        ['总分不同', lines('3 2', '1 80 80', '2 90 85', '3 70 95')],
        ['总分相同比语文', lines('3 3', '10 80 90', '20 90 80', '30 85 85')],
        ['全相同比学号', lines('4 2', '9 80 80', '3 80 80', '7 80 80', '1 80 80')],
        ['k 等于 1', lines('4 1', '101 100 90', '102 90 100', '103 95 95', '104 99 91')],
        ['全部输出', lines('3 3', '5 0 0', '2 100 100', '8 50 50')],
        ['同总分多组合', lines('5 4', '100 90 90', '20 100 80', '10 100 80', '30 80 100', '5 95 85')],
        ['单人单选', lines('1 1', '42 77 88')],
        ['大号学号', lines('3 2', '999999999 60 60', '1000000000 60 60', '500000000 65 55')],
        ['随机 20 选 5', gen(20, 5, false)],
        ['同分陷阱 30 选 10', gen(30, 10, true)],
        ['随机 100 选 20', gen(100, 20, false)],
        ['同分陷阱 200 选 50', gen(200, 50, true)],
        ['随机 500 选 100', gen(500, 100, false)],
        ['压力 1000 选 500', gen(1000, 500, true)],
      ],
    });
  }

  {
    const rng = makeRng('sort-rank-c');
    const gen = (n, scores) => {
      const ids = new Set();
      while (ids.size < n) ids.add(rng.int(1, 100000));
      const rows = Array.from(ids).map((id) => `${id} ${scores ? rng.pick(scores) : rng.int(0, 100)}`);
      return lines(n, ...rows);
    };
    push({
      parentSlug: 'sort-rank',
      partNo: 3,
      grade: 3,
      title: '排序：竞赛并列名次统计',
      desc: '给 `n` 名学生的学号和成绩，按成绩从高到低排序（同分学号小的在前），并计算**竞赛名次**：如果成绩与上一名相同，则名次与上一名相同；否则名次等于当前位置序号（从 `1` 开始）。例如分数为 `100, 90, 90, 80` 时，名次依次为 `1, 2, 2, 4`。\n\n请逐行输出每名学生的 `名次 学号 成绩`。',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行两个整数 `id` 和 `score`。',
      output: '输出 `n` 行，每行三个整数 `rank id score`，用空格隔开。',
      range: '`1 <= n <= 800`，`1 <= id <= 10^9` 且互不相同，`0 <= score <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Stu {
    int id, score;
};

bool cmp(const Stu& a, const Stu& b) {
    if (a.score != b.score) return a.score > b.score;
    return a.id < b.id;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Stu> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].id >> a[i].score;
    sort(a.begin(), a.end(), cmp);
    int rk = 1;
    for (int i = 0; i < n; ++i) {
        if (i > 0 && a[i].score != a[i - 1].score) rk = i + 1;
        cout << rk << ' ' << a[i].id << ' ' << a[i].score << '\\n';
    }
    return 0;
}
`,
      hints: [
        '先按成绩降序、学号升序排好序。',
        '用变量 `rk` 记录当前名次，第 `0` 个人名次为 `1`。',
        '对于 `i > 0`，只有当 `a[i].score != a[i - 1].score` 时才把 `rk` 更新为 `i + 1`，否则保持不变。',
      ],
      cases: [
        ['含并列四人', lines(4, '1 100', '4 90', '2 90', '3 80')],
        ['全同分', lines(3, '9 50', '3 50', '6 50')],
        ['全不同分', lines(4, '10 60', '20 70', '30 80', '40 90')],
        ['单人', lines(1, '5 95')],
        ['两段并列', lines(5, '1 95', '2 95', '3 95', '4 80', '5 80')],
        ['首尾并列中间独一', lines(4, '10 90', '5 90', '7 85', '3 80')],
        ['零分并列', lines(3, '12 0', '5 0', '8 1')],
        ['随机 10 人', gen(10)],
        ['三档分数 20 人', gen(20, [80, 90, 100])],
        ['随机 40 人', gen(40)],
        ['两档分数 80 人', gen(80, [60, 100])],
        ['随机 150 人', gen(150)],
        ['多并列 250 人', gen(250, [70, 75, 80, 85, 90])],
        ['随机 400 人', gen(400)],
        ['全同分 500 人', gen(500, [88])],
        ['上限 800 人', gen(800)],
      ],
    });
  }

  {
    const rng = makeRng('sort-rank-d');
    const gen = (n, lo, hi, spanMax) => {
      const rows = [];
      for (let i = 0; i < n; ++i) {
        const l = rng.int(lo, hi);
        const r = l + rng.int(1, spanMax);
        rows.push(`${l} ${r}`);
      }
      return lines(n, ...rows);
    };
    push({
      parentSlug: 'sort-rank',
      partNo: 4,
      grade: 3,
      title: '排序：区间按右端点贪心选点',
      desc: '有 `n` 场讲座，第 `i` 场占用时间段 `[l_i, r_i]`。如果两场讲座满足上一场的结束时间 `<=` 下一场的开始时间，就可以连续参加。\n\n请问一个人最多能参加多少场互不冲突的讲座？',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行两个整数 `l_i` 和 `r_i`。',
      output: '一行一个整数，表示最多能参加的讲座场数。',
      range: '`1 <= n <= 1000`，`0 <= l_i < r_i <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Seg {
    int l, r;
};

bool cmp(const Seg& a, const Seg& b) {
    if (a.r != b.r) return a.r < b.r;
    return a.l < b.l;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Seg> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].l >> a[i].r;
    sort(a.begin(), a.end(), cmp);
    int ans = 0, lastR = -1;
    for (int i = 0; i < n; ++i) {
        if (a[i].l >= lastR) {
            ++ans;
            lastR = a[i].r;
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '贪心策略：优先选择**结束时间 `r` 最早**的讲座，这样可以给后面留下最多的时间。',
        '按右端点 `r` 升序排序（`r` 相同时按 `l` 升序），然后依次扫描。',
        '维护上一场已选讲座的结束时间 `lastR`；只要当前 `l >= lastR` 就选上它并更新 `lastR`。',
      ],
      cases: [
        ['经典三段', lines(3, '1 3', '2 4', '3 5')],
        ['完全嵌套', lines(3, '1 10', '2 4', '5 7')],
        ['首尾相接', lines(3, '0 2', '2 5', '5 9')],
        ['单个区间', lines(1, '10 20')],
        ['全部冲突', lines(4, '1 5', '2 6', '3 7', '4 8')],
        ['长区间诱饵', lines(4, '0 100', '1 2', '2 3', '3 4')],
        ['同右端点', lines(4, '1 5', '3 5', '5 8', '6 8')],
        ['零点开始', lines(3, '0 1', '0 3', '1 2')],
        ['大坐标', lines(4, '100000000 200000000', '200000000 300000000', '150000000 250000000', '900000000 1000000000')],
        ['随机 12 段', gen(12, 0, 30, 10)],
        ['随机 30 段', gen(30, 0, 100, 20)],
        ['短密集 50 段', gen(50, 0, 20, 8)],
        ['随机 100 段', gen(100, 0, 500, 80)],
        ['随机 200 段', gen(200, 0, 100000, 20000)],
        ['稀疏大 350 段', gen(350, 0, 1000000, 3000)],
        ['密集重叠 500 段', gen(500, 0, 1000, 500)],
        ['随机 750 段', gen(750, 0, 100000000, 10000000)],
        ['满额 1000 段', gen(1000, 0, 900000000, 50000000)],
      ],
    });
  }

  {
    const rng = makeRng('sort-rank-e');
    const gen = (n, lo, hi, spanMax) => {
      const rows = [];
      for (let i = 0; i < n; ++i) {
        const l = rng.int(lo, hi);
        const r = l + rng.int(0, spanMax);
        rows.push(`${l} ${r}`);
      }
      return lines(n, ...rows);
    };
    push({
      parentSlug: 'sort-rank',
      partNo: 5,
      grade: 3,
      title: '排序：合并重叠区间求总覆盖长度',
      desc: '给定数轴上的 `n` 条闭区间 `[l_i, r_i]`。如果两个区间有公共点（包括端点相接），就把它们合并成一个更大的区间。\n\n请输出合并后剩余的**区间个数**以及所有合并区间**长度之和**（单个区间 `[L, R]` 的长度记为 `R - L`）。',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行两个整数 `l_i` 和 `r_i`。',
      output: '一行两个整数，用空格隔开，依次表示合并后的区间个数和总覆盖长度。',
      range: '`1 <= n <= 1000`，`-10^9 <= l_i <= r_i <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Seg {
    long long l, r;
};

bool cmp(const Seg& a, const Seg& b) {
    if (a.l != b.l) return a.l < b.l;
    return a.r < b.r;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Seg> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].l >> a[i].r;
    sort(a.begin(), a.end(), cmp);
    long long curL = a[0].l, curR = a[0].r;
    long long cnt = 1, total = 0;
    for (int i = 1; i < n; ++i) {
        if (a[i].l <= curR) {
            curR = max(curR, a[i].r);
        } else {
            total += curR - curL;
            curL = a[i].l;
            curR = a[i].r;
            ++cnt;
        }
    }
    total += curR - curL;
    cout << cnt << ' ' << total << '\\n';
    return 0;
}
`,
      hints: [
        '按左端点 `l` 升序排序（左端点相同时按 `r` 升序）。',
        '维护当前正在合并的区间 `[curL, curR]`：如果下一段 `a[i].l <= curR`，则更新 `curR = max(curR, a[i].r)`。',
        '坐标差可能超过 `int`（例如 `-10^9` 到 `10^9`），务必使用 `long long`。',
      ],
      cases: [
        ['两个重叠区间', lines(2, '1 5', '3 8')],
        ['端点相接合并', lines(3, '1 3', '3 6', '8 10')],
        ['完全分离', lines(3, '1 2', '5 6', '9 12')],
        ['包含负坐标', lines(3, '-5 2', '0 4', '-10 -8')],
        ['单个点区间', lines(1, '5 5')],
        ['包含点与线段', lines(3, '2 2', '1 5', '7 7')],
        ['完全嵌套多层', lines(4, '1 20', '2 5', '4 10', '8 19')],
        ['完全相同区间', lines(4, '3 9', '3 9', '3 9', '3 9')],
        ['跨正负大坐标', lines(2, '-1000000000 0', '0 1000000000')],
        ['超大分离区间', lines(3, '-1000000000 -500000000', '-100 100', '500000000 1000000000')],
        ['乱序输入合并', lines(5, '10 15', '1 4', '3 6', '12 20', '5 8')],
        ['随机 15 段', gen(15, -20, 40, 12)],
        ['随机 40 段', gen(40, -100, 100, 20)],
        ['全部合并成 1 段', gen(60, 0, 50, 80)],
        ['稀疏 100 段', gen(100, -100000, 100000, 50)],
        ['随机 200 段', gen(200, -1000, 1000, 60)],
        ['含点区间 400 段', gen(400, -5000, 5000, 15)],
        ['随机 550 段', gen(550, -1000000, 1000000, 10000)],
        ['大范围 800 段', gen(800, -500000000, 500000000, 5000000)],
        ['满额 1000 段极限', gen(1000, -900000000, 900000000, 8000000)],
      ],
    });
  }

  // =========================================================================
  // 4. binary-search (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('binary-search');
    const mk = (n, x, lo, hi) => {
      const a = rng.sortedArr(n, lo, hi, true);
      const val = x === 'hit' ? rng.pick(a) : (x === 'miss' ? a[n - 1] + 5 : (x === 'low' ? a[0] - 5 : x));
      return lines(`${n} ${val}`, space(a));
    };
    push({
      parentSlug: 'binary-search',
      partNo: 1,
      grade: 3,
      title: '二分：第一个不小于 x 的位置',
      desc: '给定一个严格递增的整数数组 `a[1..n]` 和目标值 `x`，请用**二分查找**找出第一个满足 `a[i] >= x` 的下标 `i`（从 `1` 开始编号）。\n\n如果所有元素都小于 `x`，输出 `-1`。',
      input: '第一行两个整数 `n` 和 `x`。\n\n第二行 `n` 个严格递增的整数。',
      output: '一行一个整数，表示第一个不小于 `x` 的元素下标（从 `1` 开始）；不存在输出 `-1`。',
      range: '`1 <= n <= 2000`，`1 <= a[i], x <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long x;
    cin >> n >> x;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int l = 0, r = n - 1, ans = -1;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (a[mid] >= x) {
            ans = mid + 1;
            r = mid - 1;
        } else {
            l = mid + 1;
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '使用闭区间 `[l, r]` 二分时，循环条件写 `while (l <= r)`，更新时用 `r = mid - 1` 和 `l = mid + 1`。',
        '每次满足 `a[mid] >= x` 时，先记录 `ans = mid + 1`，再继续往左边找更小的下标。',
        '计算中点用 `l + (r - l) / 2`，输出前注意题目要求的是从 `1` 开始的下标。',
      ],
      cases: [
        ['精确命中', lines('5 6', '2 4 6 8 10')],
        ['介于两数之间', lines('5 5', '2 4 6 8 10')],
        ['全部小于 x', lines('5 12', '2 4 6 8 10')],
        ['小于最小元素', lines('4 1', '10 20 30 40')],
        ['单元素命中', lines('1 7', '7')],
        ['单元素不命中', lines('1 8', '7')],
        ['命中最后一个', lines('5 100', '1 2 3 4 100')],
        ['大数范围', lines('4 1000000000', '100 500000 999999999 1000000000')],
        ['随机 50 命中', mk(50, 'hit', 1, 10000)],
        ['随机 200 小于最小', mk(200, 'low', 1000, 100000)],
        ['随机 800 超出最大', mk(800, 'miss', 1, 500000)],
        ['压力 2000 命中', mk(2000, 'hit', 1, 1000000000)],
      ],
    });
  }

  {
    const rng = makeRng('binary-search-b');
    const mk = (n, q, lo, hi, dense = false) => {
      const a = rng.sortedArr(n, lo, hi, false);
      const qs = [];
      for (let i = 0; i < q; ++i) {
        if (dense || rng.bool(0.7)) qs.push(rng.pick(a));
        else qs.push(rng.int(lo - 2, hi + 2));
      }
      return lines(`${n} ${q}`, space(a), ...qs);
    };
    push({
      parentSlug: 'binary-search',
      partNo: 2,
      grade: 3,
      title: '二分：多次查询某个数的出现次数',
      desc: '给定一个**非递减**（可能有重复元素）的整数数组 `a[1..n]`，以及 `q` 次查询。每次查询给出一个整数 `x`，请使用二分查找（如 `lower_bound` 和 `upper_bound` 的思想）输出 `x` 在数组中出现的次数。',
      input: '第一行两个整数 `n` 和 `q`。\n\n第二行 `n` 个非递减的整数。\n\n接下来 `q` 行，每行一个查询整数 `x`。',
      output: '输出 `q` 行，每行一个整数，表示对应 `x` 出现的次数。',
      range: '`1 <= n <= 2000`，`1 <= q <= 500`，`-10^9 <= a[i], x <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q;
    cin >> n >> q;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    while (q--) {
        long long x;
        cin >> x;
        int l = (int)(lower_bound(a.begin(), a.end(), x) - a.begin());
        int r = (int)(upper_bound(a.begin(), a.end(), x) - a.begin());
        cout << (r - l) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '找到第一个 `>= x` 的位置 `L`，再找到第一个 `> x` 的位置 `R`。',
        '所有等于 `x` 的元素刚好连续分布在半开区间 `[L, R)` 中，个数就是 `R - L`。',
        '可以使用手写二分，也可以直接使用 `<algorithm>` 里的 `lower_bound` 和 `upper_bound`。',
      ],
      cases: [
        ['基本重复查询', lines('6 3', '1 2 2 2 5 7', 2, 5, 3)],
        ['全相同数组', lines('5 2', '4 4 4 4 4', 4, 0)],
        ['单元素数组', lines('1 3', '10', 9, 10, 11)],
        ['负数查询', lines('5 3', '-10 -10 -2 0 5', -10, -2, -5)],
        ['边界首尾元素', lines('7 4', '1 1 2 3 4 9 9', 1, 9, 0, 10)],
        ['大数范围', lines('4 2', '-1000000000 -1000000000 1000000000 1000000000', -1000000000, 1000000000)],
        ['无重复 10 查 5', lines('10 5', '2 4 6 8 10 12 14 16 18 20', 1, 2, 10, 20, 21)],
        ['随机密集 30 查 10', mk(30, 10, 1, 6, true)],
        ['随机 80 查 20', mk(80, 20, -20, 20, false)],
        ['随机密集 200 查 50', mk(200, 50, 0, 15, true)],
        ['随机 500 查 100', mk(500, 100, -500, 500, false)],
        ['随机 1000 查 200', mk(1000, 200, 1, 100, true)],
        ['大范围 1500 查 300', mk(1500, 300, -1000000, 1000000, false)],
        ['满额 2000 查 500', mk(2000, 500, 0, 40, true)],
      ],
    });
  }

  {
    const rng = makeRng('binary-search-c');
    const mk = (n, q, lo, hi) => {
      const a = rng.arr(n, lo, hi);
      const qs = [];
      for (let i = 0; i < q; ++i) {
        const l = rng.int(lo - 5, hi);
        const r = rng.int(l, hi + 5);
        qs.push(`${l} ${r}`);
      }
      return lines(`${n} ${q}`, space(a), ...qs);
    };
    push({
      parentSlug: 'binary-search',
      partNo: 3,
      grade: 3,
      title: '二分：统计区间值域内的元素个数',
      desc: '给定一个**不一定有序**的整数数组 `a[1..n]`，以及 `q` 次查询。每次查询给出闭区间 `[L, R]`，请统计数组中有多少个元素满足 `L <= a[i] <= R`。',
      input: '第一行两个整数 `n` 和 `q`。\n\n第二行 `n` 个整数。\n\n接下来 `q` 行，每行两个整数 `L` 和 `R`。',
      output: '输出 `q` 行，每行一个整数，表示落在 `[L, R]` 内的元素个数。',
      range: '`1 <= n <= 1200`，`1 <= q <= 300`，`-10^9 <= a[i], L <= R <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q;
    cin >> n >> q;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    sort(a.begin(), a.end());
    while (q--) {
        long long L, R;
        cin >> L >> R;
        int it1 = (int)(lower_bound(a.begin(), a.end(), L) - a.begin());
        int it2 = (int)(upper_bound(a.begin(), a.end(), R) - a.begin());
        cout << (it2 - it1) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '数组初始无序，必须先对 `a` 排序才能使用二分。',
        '用 `lower_bound(L)` 找到第一个 `>= L` 的位置，用 `upper_bound(R)` 找到第一个 `> R` 的位置。',
        '两者下标之差就是满足 `L <= a[i] <= R` 的元素个数。',
      ],
      cases: [
        ['乱序基本查询', lines('5 3', '9 1 5 3 7', '2 7', '1 9', '10 20')],
        ['含重复值', lines('6 2', '5 2 5 2 5 8', '2 5', '5 5')],
        ['负区间查询', lines('5 2', '-5 3 -1 0 4', '-5 -1', '-3 2')],
        ['单元素', lines('1 3', '42', '0 41', '42 42', '43 50')],
        ['全部落入区间', lines('4 1', '10 20 30 40', '1 100')],
        ['完全落在空隙', lines('4 2', '1 10 20 30', '2 9', '11 19')],
        ['极限坐标', lines('3 2', '-1000000000 0 1000000000', '-1000000000 1000000000', '1 999999999')],
        ['随机 15 查 5', mk(15, 5, -20, 20)],
        ['随机 40 查 15', mk(40, 15, 0, 100)],
        ['随机 100 查 30', mk(100, 30, -1000, 1000)],
        ['随机 250 查 60', mk(250, 60, -5000, 5000)],
        ['重复值多 500 查 100', mk(500, 100, 0, 20)],
        ['随机 700 查 150', mk(700, 150, -100000, 100000)],
        ['随机 900 查 200', mk(900, 200, -1000000, 1000000)],
        ['大范围 1050 查 250', mk(1050, 250, -100000000, 100000000)],
        ['满额 1200 查 300', mk(1200, 300, -500000000, 500000000)],
      ],
    });
  }

  {
    const rng = makeRng('binary-search-d');
    const mk = (n, lo, hi, frac) => {
      const h = rng.arr(n, lo, hi);
      const sum = h.reduce((a, b) => a + b, 0);
      const m = Math.max(1, Math.floor(sum * frac));
      return lines(`${n} ${m}`, space(h));
    };
    push({
      parentSlug: 'binary-search',
      partNo: 4,
      grade: 3,
      title: '二分答案：砍树收集木材',
      desc: '森林里有 `n` 棵树，高度分别为 `h_1, h_2, ..., h_n`。伐木机可以设定一个整数高度 `H`，把所有高于 `H` 的树锯断，收集到的木材总量为每棵树 `max(0, h_i - H)` 之和。\n\n至少需要收集 `m` 米木材，请用**二分答案**求出伐木机能设定的**最大**高度 `H`。',
      input: '第一行两个整数 `n` 和 `m`。\n\n第二行 `n` 个整数 `h_i`。',
      output: '一行一个整数，表示能收集到至少 `m` 米木材时的最大锯高 `H`。',
      range: '`1 <= n <= 2000`，`1 <= h_i <= 10^9`，`1 <= m <= sum(h_i)`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long m;
    cin >> n >> m;
    vector<long long> h(n);
    long long mx = 0;
    for (int i = 0; i < n; ++i) {
        cin >> h[i];
        mx = max(mx, h[i]);
    }
    long long l = 0, r = mx, ans = 0;
    while (l <= r) {
        long long mid = l + (r - l) / 2;
        long long wood = 0;
        for (int i = 0; i < n; ++i) {
            if (h[i] > mid) wood += h[i] - mid;
        }
        if (wood >= m) {
            ans = mid;
            l = mid + 1;
        } else {
            r = mid - 1;
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '锯高 `H` 越高，砍下的木材总量就越少，具有明显的**单调性**。',
        '二分答案区间为 `[0, max(h)]`；写一个检查逻辑计算高度为 `mid` 时能砍到的总木材量。',
        '如果砍到的木材 `>= m`，说明 `mid` 可行，尝试更高的高度 `l = mid + 1`；累加木材请用 `long long`。',
      ],
      cases: [
        ['经典四棵树', lines('4 7', '20 15 10 17')],
        ['需要全部木材', lines('3 15', '4 5 6')],
        ['只需 1 米木材', lines('3 1', '10 20 30')],
        ['等高森林', lines('5 10', '8 8 8 8 8')],
        ['单棵树', lines('1 40', '100')],
        ['单棵树全砍', lines('1 100', '100')],
        ['高树配矮树', lines('4 50', '100 1 1 1')],
        ['刚好卡边', lines('5 20', '4 42 40 26 46')],
        ['大树高', lines('3 1000000000', '1000000000 1000000000 1000000000')],
        ['随机 15 棵', mk(15, 1, 100, 0.35)],
        ['随机 40 棵要很少', mk(40, 10, 500, 0.05)],
        ['随机 80 棵要很多', mk(80, 10, 500, 0.9)],
        ['随机 200 棵', mk(200, 100, 10000, 0.45)],
        ['随机 500 棵', mk(500, 1, 100000, 0.5)],
        ['大值 800 棵', mk(800, 1000000, 1000000000, 0.25)],
        ['高差极端 1000 棵', lines('1000 100000000', space([1000000000, ...Array(999).fill(5)]))],
        ['随机 1500 棵', mk(1500, 1000, 10000000, 0.6)],
        ['满额 2000 棵极限', mk(2000, 500000000, 1000000000, 0.4)],
      ],
    });
  }

  {
    const rng = makeRng('binary-search-e');
    const mk = (n, m, lo, hi) => lines(`${n} ${m}`, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'binary-search',
      partNo: 5,
      grade: 3,
      title: '二分答案：最小化分块最大和',
      desc: '给定一个包含 `n` 个正整数的数组 `a[1..n]`，请将它切分成恰好（或至多）`m` 个**连续**的非空子段，使得各子段元素和中的**最大值**尽可能小。\n\n请输出这个最小化的最大子段和。',
      input: '第一行两个整数 `n` 和 `m`。\n\n第二行 `n` 个正整数。',
      output: '一行一个整数，表示最小的可能最大子段和。',
      range: '`1 <= m <= n <= 2000`，`1 <= a[i] <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

bool check(const vector<long long>& a, int m, long long limit) {
    int parts = 1;
    long long cur = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        if (cur + a[i] <= limit) {
            cur += a[i];
        } else {
            ++parts;
            cur = a[i];
            if (parts > m) return false;
        }
    }
    return true;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<long long> a(n);
    long long l = 0, r = 0;
    for (int i = 0; i < n; ++i) {
        cin >> a[i];
        l = max(l, a[i]);
        r += a[i];
    }
    long long ans = r;
    while (l <= r) {
        long long mid = l + (r - l) / 2;
        if (check(a, m, mid)) {
            ans = mid;
            r = mid - 1;
        } else {
            l = mid + 1;
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '二分答案的下界是 `max(a)`（单个元素必须能装下），上界是 `sum(a)`（不切分）。',
        '判定 `limit` 是否可行时，用贪心从左往右尽可能多塞元素进当前段，放不下就新开一段，最后看段数是否 `<= m`。',
        '能分成 `<= m` 段时，一定可以通过把某段再切细来得到恰好 `m` 段，且最大和不会变大。',
      ],
      cases: [
        ['分成 2 段', lines('5 2', '7 2 5 10 8')],
        ['不切分 m=1', lines('4 1', '1 2 3 4')],
        ['每人一段 m=n', lines('4 4', '10 2 8 5')],
        ['等值数组', lines('5 3', '4 4 4 4 4')],
        ['单元素', lines('1 1', '999')],
        ['大数放中间', lines('5 3', '1 1 100 1 1')],
        ['大数在两端', lines('5 2', '100 1 1 1 100')],
        ['刚好均分', lines('6 3', '1 2 3 2 1 3')],
        ['全大值防溢出', lines('5 2', '1000000000 1000000000 1000000000 1000000000 1000000000')],
        ['随机 15 分 4 段', mk(15, 4, 1, 50)],
        ['随机 30 分 1 段', mk(30, 1, 1, 1000)],
        ['随机 30 分 30 段', mk(30, 30, 1, 1000)],
        ['随机 80 分 12 段', mk(80, 12, 1, 500)],
        ['随机 200 分 20 段', mk(200, 20, 1, 10000)],
        ['随机 400 分 50 段', mk(400, 50, 1, 100000)],
        ['随机 800 分 10 段', mk(800, 10, 1, 1000000)],
        ['随机 1200 分 100 段', mk(1200, 100, 1, 5000000)],
        ['极端波动 1500 分 30 段', mk(1500, 30, 1, 1000000000)],
        ['满额 2000 分 2 段', mk(2000, 2, 1, 1000000000)],
        ['满额 2000 分 77 段', mk(2000, 77, 1, 1000000000)],
      ],
    });
  }

  // =========================================================================
  // 5. prefix-sum (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('prefix-sum');
    const mk = (n, q, lo, hi) => {
      const a = rng.arr(n, lo, hi);
      const qs = [];
      for (let i = 0; i < q; ++i) {
        let l = rng.int(1, n), r = rng.int(1, n);
        if (l > r) { const t = l; l = r; r = t; }
        qs.push(`${l} ${r}`);
      }
      return lines(n, space(a), q, ...qs);
    };
    push({
      parentSlug: 'prefix-sum',
      partNo: 1,
      grade: 3,
      title: '前缀和：多次查询区间和',
      desc: '给定一个长度为 `n` 的整数数组 `a[1..n]`（可能包含负数），以及 `q` 次询问。每次询问给出区间 `[l, r]`，请你利用**前缀和**在 `O(1)` 时间内回答 `a[l] + a[l+1] + ... + a[r]` 的值。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。\n\n第三行一个整数 `q`。\n\n接下来 `q` 行，每行两个整数 `l` 和 `r`。',
      output: '输出 `q` 行，每行一个整数，表示对应区间的和。',
      range: '`1 <= n <= 1500`，`1 <= q <= 400`，`-10^9 <= a[i] <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> pre(n + 1, 0);
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        pre[i] = pre[i - 1] + x;
    }
    int q;
    cin >> q;
    while (q--) {
        int l, r;
        cin >> l >> r;
        cout << pre[r] - pre[l - 1] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '令 `pre[0] = 0`，递推 `pre[i] = pre[i - 1] + a[i]`。',
        '查询区间 `[l, r]` 的和等于 `pre[r] - pre[l - 1]`，注意是 `l - 1` 而不是 `l`。',
        '元素绝对值可达 `10^9`，前缀和数组必须用 `long long`。',
      ],
      cases: [
        ['含负数基本查询', lines(5, '2 -1 3 -4 5', 3, '1 3', '2 4', '1 5')],
        ['单元素数组', lines(1, '-42', 1, '1 1')],
        ['全零数组', lines(4, '0 0 0 0', 2, '1 4', '2 3')],
        ['正负抵消', lines(4, '10 -10 10 -10', 3, '1 2', '1 3', '1 4')],
        ['大数防溢出', lines(3, '1000000000 1000000000 1000000000', 2, '1 3', '2 3')],
        ['全负大数', lines(3, '-1000000000 -1000000000 -1000000000', 2, '1 2', '1 3')],
        ['单点端点查询', lines(6, '10 20 30 40 50 60', 3, '1 1', '6 6', '1 6')],
        ['随机 20 查 10', mk(20, 10, -50, 50)],
        ['随机 100 查 30', mk(100, 30, -1000, 1000)],
        ['随机 500 查 100', mk(500, 100, -100000, 100000)],
        ['随机 1000 查 250', mk(1000, 250, -1000000, 1000000)],
        ['满额 1500 查 400', mk(1500, 400, -1000000000, 1000000000)],
      ],
    });
  }

  {
    const rng = makeRng('prefix-sum-b');
    const mk = (n, m, q, lo, hi) => {
      const ops = [];
      for (let i = 0; i < m; ++i) {
        let l = rng.int(1, n), r = rng.int(1, n);
        if (l > r) { const t = l; l = r; r = t; }
        ops.push(`${l} ${r} ${rng.int(lo, hi)}`);
      }
      const qs = Array.from({ length: q }, () => rng.int(1, n));
      return lines(`${n} ${m} ${q}`, ...ops, space(qs));
    };
    push({
      parentSlug: 'prefix-sum',
      partNo: 2,
      grade: 3,
      title: '前缀和：差分数组区间加值',
      desc: '有一个长度为 `n`、初始全为 `0` 的数组 `a[1..n]`。依次执行 `m` 次区间加值操作：将 `a[l..r]` 每个元素都加上 `v`（`v` 可为负数）。\n\n全部操作完成后，回答 `q` 次单点查询，输出对应位置最终的值。',
      input: '第一行三个整数 `n`、`m`、`q`。\n\n接下来 `m` 行，每行三个整数 `l`、`r`、`v`。\n\n最后一行 `q` 个整数 `idx`，表示要查询的下标（从 `1` 开始）。',
      output: '输出 `q` 行，每行一个整数，表示对应下标的最终值。',
      range: '`1 <= n <= 100000`，`1 <= m <= 800`，`1 <= q <= 500`，`-10^9 <= v <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, q;
    cin >> n >> m >> q;
    vector<long long> diff(n + 2, 0);
    for (int i = 0; i < m; ++i) {
        int l, r;
        long long v;
        cin >> l >> r >> v;
        diff[l] += v;
        diff[r + 1] -= v;
    }
    vector<long long> a(n + 1, 0);
    for (int i = 1; i <= n; ++i) a[i] = a[i - 1] + diff[i];
    for (int i = 0; i < q; ++i) {
        int idx;
        cin >> idx;
        cout << a[idx] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '差分数组 `diff` 可以把区间加值变成两次 `O(1)` 修改：`diff[l] += v`，`diff[r + 1] -= v`。',
        '差分数组大小至少开到 `n + 2`，防止 `r == n` 时 `diff[r + 1]` 越界。',
        '所有操作做完后，对 `diff` 求一遍前缀和就能还原最终数组 `a`。',
      ],
      cases: [
        ['重叠区间加值', lines('5 2 5', '1 3 10', '2 5 5', '1 2 3 4 5')],
        ['含负数减值', lines('4 2 4', '1 4 10', '2 3 -4', '1 2 3 4')],
        ['单位置操作', lines('1 2 2', '1 1 7', '1 1 -3', '1 1')],
        ['抵消归零', lines('5 2 3', '1 5 100', '1 5 -100', '1 3 5')],
        ['右端点贴边 n', lines('5 2 2', '5 5 99', '3 5 1', '3 5')],
        ['大值防溢出', lines('3 3 3', '1 3 1000000000', '1 3 1000000000', '1 3 1000000000', '1 2 3')],
        ['多次零操作', lines('6 3 3', '1 3 0', '2 4 5', '4 6 0', '1 3 6')],
        ['随机 20 操 10 查 10', mk(20, 10, 10, -20, 20)],
        ['随机 100 操 30 查 20', mk(100, 30, 20, -100, 100)],
        ['随机 1000 操 80 查 50', mk(1000, 80, 50, -1000, 1000)],
        ['大 n 10000 操 150', mk(10000, 150, 100, -10000, 10000)],
        ['大 n 50000 操 300', mk(50000, 300, 200, -1000000, 1000000)],
        ['大值 80000 操 500', mk(80000, 500, 300, -1000000000, 1000000000)],
        ['满额 100000 操 800 查 500', mk(100000, 800, 500, -1000000000, 1000000000)],
      ],
    });
  }

  {
    const rng = makeRng('prefix-sum-c');
    const mk = (n, k, lo, hi) => lines(`${n} ${k}`, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'prefix-sum',
      partNo: 3,
      grade: 3,
      title: '前缀和：和为 k 的子数组个数',
      desc: '给定一个长度为 `n` 的整数数组（元素可能为正、负或 `0`）和目标整数 `k`，请统计有多少个非空连续子数组的元素之和恰好等于 `k`。',
      input: '第一行两个整数 `n` 和 `k`。\n\n第二行 `n` 个整数。',
      output: '一行一个整数，表示和恰好为 `k` 的连续子数组个数。',
      range: '`1 <= n <= 3000`，`-10^9 <= a[i] <= 10^9`，`-10^{12} <= k <= 10^{12}`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long k;
    cin >> n >> k;
    map<long long, long long> cnt;
    cnt[0] = 1;
    long long pre = 0, ans = 0;
    for (int i = 0; i < n; ++i) {
        long long x;
        cin >> x;
        pre += x;
        auto it = cnt.find(pre - k);
        if (it != cnt.end()) ans += it->second;
        cnt[pre] += 1;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '区间 `[l, r]` 的和等于 `k`，等价于 `pre[r] - pre[l - 1] == k`，也就是 `pre[l - 1] == pre[r] - k`。',
        '边读边用 `map<long long, long long>` 记录之前每个前缀和出现的次数。',
        '别忘了初始化 `cnt[0] = 1`，表示空前缀 `pre[0] = 0`（对应从第 1 个元素开始的子数组）。',
      ],
      cases: [
        ['正整数例子', lines('3 2', '1 1 1')],
        ['含负数抵消', lines('5 0', '1 -1 2 -2 0')],
        ['目标不在结果中', lines('4 100', '1 2 3 4')],
        ['单元素匹配', lines('1 7', '7')],
        ['单元素不匹配', lines('1 7', '8')],
        ['全零数组', lines('5 0', '0 0 0 0 0')],
        ['负数目标 k', lines('4 -3', '-1 -2 -1 -2')],
        ['长全零计数', lines('100 0', space(Array(100).fill(0)))],
        ['大数防溢出', lines('4 2000000000', '1000000000 1000000000 -1000000000 1000000000')],
        ['随机小范围 20', mk(20, 3, -5, 5)],
        ['随机 50 目标 0', mk(50, 0, -3, 3)],
        ['随机 150', mk(150, 5, -10, 10)],
        ['交替正负 400', lines('400 0', space(Array.from({ length: 400 }, (_, i) => (i % 2 === 0 ? 1 : -1))))],
        ['随机 800', mk(800, 10, -20, 20)],
        ['随机 1500 大值', mk(1500, 0, -100, 100)],
        ['满额 3000 全零', lines('3000 0', space(Array(3000).fill(0)))],
      ],
    });
  }

  {
    const rng = makeRng('prefix-sum-d');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'prefix-sum',
      partNo: 4,
      grade: 3,
      title: '前缀和：最大连续子段和与端点',
      desc: '给定一个长度为 `n` 的整数数组 `a[1..n]`（可能全是负数），请找出一个**非空**连续子数组 `[l, r]`，使其元素之和最大。\n\n如果有多个区间同时取得最大和，输出左端点 `l` 最小的；左端点也相同时，输出右端点 `r` 最小的。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行三个整数 `maxSum l r`，用空格隔开（下标从 `1` 开始）。',
      range: '`1 <= n <= 2000`，`-10^9 <= a[i] <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    long long pre = 0, minPre = 0;
    int minPos = 0;
    long long best = -(1LL << 62);
    int bestL = 1, bestR = 1;
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        pre += x;
        long long cand = pre - minPre;
        if (cand > best) {
            best = cand;
            bestL = minPos + 1;
            bestR = i;
        }
        // Only update minPre when strictly smaller so minPos stays earliest (smallest l)
        if (pre < minPre) {
            minPre = pre;
            minPos = i;
        }
    }
    cout << best << ' ' << bestL << ' ' << bestR << '\\n';
    return 0;
}
`,
      hints: [
        '以 `i` 结尾的最大子段和，就是 `pre[i]` 减去前面最小的前缀和 `minPre`。',
        '为了在总和并列时得到最小的 `l` 和 `r`，只在 `cand > best`（严格大于）时更新答案，只在 `pre < minPre`（严格小于）时更新最小前缀和的位置。',
        '数组可能全是负数，所以 `best` 要初始化为极小值（如 `-(1LL << 62)`），不能设为 `0`。',
      ],
      cases: [
        ['经典正负混合', lines(8, '-2 1 -3 4 -1 2 1 -5')],
        ['全负数数组', lines(4, '-5 -2 -9 -3')],
        ['全零数组', lines(4, '0 0 0 0')],
        ['并列取最左', lines(5, '2 -1 2 -5 3')],
        ['单元素正数', lines(1, '42')],
        ['单元素负数', lines(1, '-42')],
        ['全正数', lines(5, '1 2 3 4 5')],
        ['零夹正数', lines(5, '0 0 5 0 0')],
        ['大数防溢出', lines(4, '1000000000 1000000000 -5 1000000000')],
        ['全负并列', lines(4, '-10 -3 -3 -10')],
        ['随机 20', mk(20, -20, 20)],
        ['随机 50 全负', mk(50, -100, -1)],
        ['随机 100', mk(100, -50, 50)],
        ['随机 300', mk(300, -1000, 1000)],
        ['随机 800', mk(800, -10000, 10000)],
        ['波动 1500', mk(1500, -1000000, 1000000)],
        ['随机 1600 大值', mk(1600, -1000000000, 1000000000)],
        ['满额 2000', mk(2000, -1000000000, 1000000000)],
      ],
    });
  }

  {
    const rng = makeRng('prefix-sum-e');
    const mk = (r, c, q, lo, hi) => {
      const mat = [];
      for (let i = 0; i < r; ++i) mat.push(space(rng.arr(c, lo, hi)));
      const qs = [];
      for (let i = 0; i < q; ++i) {
        let x1 = rng.int(1, r), x2 = rng.int(1, r);
        let y1 = rng.int(1, c), y2 = rng.int(1, c);
        if (x1 > x2) { const t = x1; x1 = x2; x2 = t; }
        if (y1 > y2) { const t = y1; y1 = y2; y2 = t; }
        qs.push(`${x1} ${y1} ${x2} ${y2}`);
      }
      return lines(`${r} ${c} ${q}`, ...mat, ...qs);
    };
    push({
      parentSlug: 'prefix-sum',
      partNo: 5,
      grade: 3,
      title: '前缀和：二维矩阵子矩形求和',
      desc: '给定一个 `r × c` 的整数矩阵（行和列均从 `1` 开始编号）以及 `q` 次询问。每次询问给出子矩形的左上角 `(x1, y1)` 和右下角 `(x2, y2)`，请使用**二维前缀和**在 `O(1)` 时间内回答该子矩形内所有元素之和。',
      input: '第一行三个整数 `r`、`c`、`q`。\n\n接下来 `r` 行，每行 `c` 个整数。\n\n接下来 `q` 行，每行四个整数 `x1 y1 x2 y2`。',
      output: '输出 `q` 行，每行一个整数，表示对应子矩形的元素之和。',
      range: '`1 <= r, c <= 40`，`1 <= q <= 400`，`-10^6 <= a[i][j] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c, q;
    cin >> r >> c >> q;
    vector<vector<long long>> s(r + 1, vector<long long>(c + 1, 0));
    for (int i = 1; i <= r; ++i) {
        for (int j = 1; j <= c; ++j) {
            long long x;
            cin >> x;
            s[i][j] = s[i - 1][j] + s[i][j - 1] - s[i - 1][j - 1] + x;
        }
    }
    while (q--) {
        int x1, y1, x2, y2;
        cin >> x1 >> y1 >> x2 >> y2;
        long long ans = s[x2][y2] - s[x1 - 1][y2] - s[x2][y1 - 1] + s[x1 - 1][y1 - 1];
        cout << ans << '\\n';
    }
    return 0;
}
`,
      hints: [
        '二维前缀和递推式：`s[i][j] = s[i-1][j] + s[i][j-1] - s[i-1][j-1] + a[i][j]`。',
        '查询子矩形 `(x1, y1)` 到 `(x2, y2)` 时用容斥：`s[x2][y2] - s[x1-1][y2] - s[x2][y1-1] + s[x1-1][y1-1]`。',
        '数组行和列从 `1` 开始，第 `0` 行与第 `0` 列保持为 `0`，可以省去边界特判。',
      ],
      cases: [
        ['2×2 矩阵全查', lines('2 2 3', '1 2', '3 4', '1 1 2 2', '1 2 2 2', '2 2 2 2')],
        ['1×1 矩阵', lines('1 1 1', '-99', '1 1 1 1')],
        ['1×5 行向量', lines('1 5 2', '1 -2 3 -4 5', '1 1 1 5', '1 2 1 4')],
        ['5×1 列向量', lines('5 1 2', '10', '20', '30', '40', '50', '2 1 4 1', '1 1 5 1')],
        ['含负数 3×3', lines('3 3 4', '1 -2 3', '-4 5 -6', '7 -8 9', '1 1 3 3', '2 2 3 3', '1 2 2 3', '3 1 3 3')],
        ['全零矩阵', lines('3 4 2', '0 0 0 0', '0 0 0 0', '0 0 0 0', '1 1 3 4', '2 2 2 3')],
        ['单点多查', lines('3 3 3', '9 8 7', '6 5 4', '3 2 1', '1 1 1 1', '2 2 2 2', '3 3 3 3')],
        ['随机 5×5', mk(5, 5, 10, -10, 10)],
        ['随机 8×8', mk(8, 8, 20, -100, 100)],
        ['扁矩形 4×25', mk(4, 25, 30, -50, 50)],
        ['瘦矩形 25×4', mk(25, 4, 30, -50, 50)],
        ['随机 12×12', mk(12, 12, 50, -1000, 1000)],
        ['随机 18×18', mk(18, 18, 80, -10000, 10000)],
        ['大值 20×20', mk(20, 20, 100, -1000000, 1000000)],
        ['随机 25×25', mk(25, 25, 150, -100000, 100000)],
        ['随机 30×30', mk(30, 30, 200, -500000, 500000)],
        ['随机 35×35', mk(35, 35, 250, -1000000, 1000000)],
        ['全正 38×38', mk(38, 38, 300, 0, 1000000)],
        ['全负 40×40', mk(40, 40, 350, -1000000, 0)],
        ['满额 40×40 查 400', mk(40, 40, 400, -1000000, 1000000)],
      ],
    });
  }

  // =========================================================================
  // 6. base-convert (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('base-convert');
    push({
      parentSlug: 'base-convert',
      partNo: 1,
      grade: 3,
      title: '进制转换：十进制转二进制',
      desc: '把一个非负十进制整数 `n` 转换成二进制字符串输出。要求不能有多余的前导零，且 `n = 0` 时输出 `0`。',
      input: '一行一个整数 `n`。',
      output: '一行一个字符串，表示 `n` 的二进制表示。',
      range: '`0 <= n <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    if (n == 0) {
        cout << "0\\n";
        return 0;
    }
    string s;
    while (n > 0) {
        s.push_back(char('0' + (n & 1)));
        n >>= 1;
    }
    reverse(s.begin(), s.end());
    cout << s << '\\n';
    return 0;
}
`,
      hints: [
        '不断对 `n` 除以 `2` 取余数，最后将余数序列反转即可。',
        '别忘了单独处理 `n == 0` 的情况，否则循环不会执行，会输出空行。',
        '也可以使用 `n & 1` 取最低位，`n >>= 1` 右移一位。',
      ],
      cases: [
        ['零的边界', '0'],
        ['典型值 10', '10'],
        ['最小正整数 1', '1'],
        ['2 的幂 16', '16'],
        ['全 1 值 31', '31'],
        ['交错位 42', '42'],
        ['255', '255'],
        ['1024', '1024'],
        ['65535', '65535'],
        ['随机大数', String(rng.int(1000000, 500000000))],
        ['2^29 - 1', String(536870911)],
        ['上限 10^9', '1000000000'],
      ],
    });
  }

  {
    const rng = makeRng('base-convert-b');
    push({
      parentSlug: 'base-convert',
      partNo: 2,
      grade: 3,
      title: '进制转换：任意进制转换（2 到 16 进制）',
      desc: '给定一个非负十进制整数 `n` 和目标进制 `b`（`2 <= b <= 16`），请输出 `n` 的 `b` 进制表示。超过 `9` 的数码使用大写字母 `A`~`F` 表示。',
      input: '一行两个整数 `n` 和 `b`，用空格隔开。',
      output: '一行一个字符串，表示 `n` 的 `b` 进制表示（无前导零，`0` 输出 `0`）。',
      range: '`0 <= n <= 10^18`，`2 <= b <= 16`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    unsigned long long n;
    int b;
    cin >> n >> b;
    if (n == 0) {
        cout << "0\\n";
        return 0;
    }
    const char digits[] = "0123456789ABCDEF";
    string s;
    while (n > 0) {
        s.push_back(digits[n % b]);
        n /= b;
    }
    reverse(s.begin(), s.end());
    cout << s << '\\n';
    return 0;
}
`,
      hints: [
        '提前准备字符映射表 `"0123456789ABCDEF"`，余数 `r` 对应的字符就是 `digits[r]`。',
        '`n` 最大可达 `10^18`，必须使用 `long long` 或 `unsigned long long`。',
        '同样别忘了特判 `n == 0` 直接输出 `0`。',
      ],
      cases: [
        ['转十六进制 255', '255 16'],
        ['转八进制 64', '64 8'],
        ['边界 0 转十六进制', '0 16'],
        ['转二进制 13', '13 2'],
        ['转三进制 26', '26 3'],
        ['转十一进制', '120 11'],
        ['转十五进制', '224 15'],
        ['转十六进制含字母', '48879 16'],
        ['转七进制', '100000 7'],
        ['转十二进制大数', '9876543210 12'],
        ['大数转二进制', '1000000000000 2'],
        ['随机 16 进制', `${rng.int(1000000, 999999999)} 16`],
        ['10^18 转 16 进制', '1000000000000000000 16'],
        ['10^18 转 2 进制', '1000000000000000000 2'],
      ],
    });
  }

  {
    const rng = makeRng('base-convert-c');
    const toBase = (n, b) => n.toString(b).toUpperCase();
    push({
      parentSlug: 'base-convert',
      partNo: 3,
      grade: 3,
      title: '进制转换：m 进制转 k 进制',
      desc: '给定一个 `m` 进制非负整数字符串 `s`（数码为 `0-9` 和大写 `A-F`，可能含前导零），以及源进制 `m` 和目标进制 `k`，请输出它对应的 `k` 进制表示（无前导零，大写字母）。',
      input: '第一行两个整数 `m` 和 `k`。\n\n第二行一个字符串 `s`，表示 `m` 进制整数。',
      output: '一行一个字符串，表示转换后的 `k` 进制整数。',
      range: '`2 <= m, k <= 16`，对应的十进制值不超过 `10^18`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int charVal(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    return c - 'A' + 10;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, k;
    string s;
    cin >> m >> k >> s;
    unsigned long long val = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        val = val * (unsigned long long)m + (unsigned long long)charVal(s[i]);
    }
    if (val == 0) {
        cout << "0\\n";
        return 0;
    }
    const char digits[] = "0123456789ABCDEF";
    string out;
    while (val > 0) {
        out.push_back(digits[val % k]);
        val /= k;
    }
    reverse(out.begin(), out.end());
    cout << out << '\\n';
    return 0;
}
`,
      hints: [
        '以十进制整数作为中转站：第一步从左到右按 `val = val * m + d` 转成十进制。',
        '第二步用除 `k` 取余法把 `val` 转成 `k` 进制字符串。',
        '使用 `unsigned long long` 可以稳定容纳 `10^18` 范围内的中转值。',
      ],
      cases: [
        ['十六进制转二进制', lines('16 2', 'A5')],
        ['二进制转八进制', lines('2 8', '110101')],
        ['八进制转十六进制', lines('8 16', '777')],
        ['全零带前导零', lines('16 10', '0000')],
        ['同进制去前导零', lines('10 10', '00042')],
        ['三进制转五进制', lines('3 5', '21021')],
        ['十六进制转十进制', lines('16 10', 'DEADBEEF')],
        ['十进制转十六进制', lines('10 16', '123456789')],
        ['十二进制转七进制', lines('12 7', '9AB34')],
        ['十五进制转三进制', lines('15 3', 'EDCBA')],
        ['随机 7 转 13', lines('7 13', toBase(rng.int(10000, 99999999), 7))],
        ['随机 11 转 16', lines('11 16', toBase(rng.int(100000, 999999999), 11))],
        ['二进制长串转 16', lines('2 16', '10111010111100001100110100010101')],
        ['大数 16 转 8', lines('16 8', 'DE0B6B3A7640000')],
        ['大数 8 转 16', lines('8 16', '157005554723540000000')],
        ['上限附近 16 转 2', lines('16 2', 'DE0B6B3A7640000')],
      ],
    });
  }

  {
    const rng = makeRng('base-convert-d');
    push({
      parentSlug: 'base-convert',
      partNo: 4,
      grade: 3,
      title: '进制转换：超长二进制转十六进制',
      desc: '给出一个非常长的二进制字符串（长度可达 `2000` 位，远远超出 `long long` 的存储范围），请将它直接转换成大写十六进制字符串输出，不能有前导零。',
      input: '一行一个仅含 `0` 和 `1` 的二进制字符串（可能含前导零）。',
      output: '一行一个大写十六进制字符串，无前导零（全零时输出 `0`）。',
      range: '输入字符串长度 `1 <= |s| <= 2000`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    size_t pos = s.find_first_not_of('0');
    if (pos == string::npos) {
        cout << "0\\n";
        return 0;
    }
    s = s.substr(pos);
    while (s.size() % 4 != 0) s = "0" + s;
    const char hexDigits[] = "0123456789ABCDEF";
    string out;
    for (size_t i = 0; i < s.size(); i += 4) {
        int v = (s[i] - '0') * 8 + (s[i + 1] - '0') * 4 + (s[i + 2] - '0') * 2 + (s[i + 3] - '0');
        out.push_back(hexDigits[v]);
    }
    cout << out << '\\n';
    return 0;
}
`,
      hints: [
        '`2000` 位二进制无法存入任何整型变量，但 `2^4 = 16`，每 4 位二进制刚好对应 1 位十六进制！',
        '先去掉输入串的前导零；如果全是 `0` 就直接输出 `0`。',
        '如果长度不是 `4` 的倍数，在字符串左侧补 `0` 直到长度能被 `4` 整除，再逐 4 位转换。',
      ],
      cases: [
        ['单个 0', '0'],
        ['4 位整除', '1010'],
        ['非 4 倍数长度', '11011'],
        ['含前导零全零', '00000000'],
        ['单个 1', '1'],
        ['含前导零有效', '000001111'],
        ['8 位 FF', '11111111'],
        ['16 位交错', '1010010111000011'],
        ['1 位补 3 零', '1000000000'],
        ['2 位补 2 零', '110000000000'],
        ['3 位补 1 零', '11100000000000'],
        ['超过 long long 80 位', '1' + rng.str(79, '01')],
        ['全 1 长 128 位', '1'.repeat(128)],
        ['随机 255 位', '1' + rng.str(254, '01')],
        ['前导零混合 300 位', '0'.repeat(50) + '1' + rng.str(249, '01')],
        ['随机 512 位', '1' + rng.str(511, '01')],
        ['随机 1000 位', '1' + rng.str(999, '01')],
        ['满额 2000 位', '1' + rng.str(1999, '01')],
      ],
    });
  }

  {
    const rng = makeRng('base-convert-e');
    push({
      parentSlug: 'base-convert',
      partNo: 5,
      grade: 3,
      title: '进制转换：负二进制表示',
      desc: '负二进制是以 `-2` 为基数的进制系统，仍然只使用数字 `0` 和 `1`，且**不需要负号**就能表示任意正负整数。例如：`110` 在 `-2` 进制下表示 `1×(-2)^2 + 1×(-2)^1 + 0×(-2)^0 = 4 - 2 = 2`。\n\n给定一个整数 `n`（可正、可负或为 `0`），请输出它的 `-2` 进制表示（无前导零）。',
      input: '一行一个整数 `n`。',
      output: '一行一个仅含 `0` 和 `1` 的字符串，表示 `n` 的 `-2` 进制写法。',
      range: '`-10^15 <= n <= 10^15`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    if (n == 0) {
        cout << "0\\n";
        return 0;
    }
    string s;
    while (n != 0) {
        long long r = n % (-2);
        n /= (-2);
        if (r < 0) {
            r += 2;
            n += 1;
        }
        s.push_back(char('0' + r));
    }
    reverse(s.begin(), s.end());
    cout << s << '\\n';
    return 0;
}
`,
      hints: [
        'C++ 中负数取模会得到 `-1`，我们需要的是非负余数 `0` 或 `1`。',
        '当余数 `r < 0` 时，执行 `r += 2` 且商 `n += 1`，因为 `n = q*(-2) + (-1) = (q+1)*(-2) + 1`。',
        '重复直到 `n == 0`，最后反转字符串；`n = 0` 时直接输出 `0`。',
      ],
      cases: [
        ['零', '0'],
        ['正数 2', '2'],
        ['负数 -2', '-2'],
        ['正数 6', '6'],
        ['正数 1', '1'],
        ['负数 -1', '-1'],
        ['负数 -3', '-3'],
        ['正数 3', '3'],
        ['正数 4', '4'],
        ['负数 -4', '-4'],
        ['正数 13', '13'],
        ['负数 -13', '-13'],
        ['正数 100', '100'],
        ['负数 -100', '-100'],
        ['随机正数', String(rng.int(10000, 99999999))],
        ['随机负数', String(-rng.int(10000, 99999999))],
        ['10^9', '1000000000'],
        ['-10^9', '-1000000000'],
        ['10^15', '1000000000000000'],
        ['-10^15', '-1000000000000000'],
      ],
    });
  }

  // =========================================================================
  // 7. math-func (Grade 3) - ALL compareMode: 'float'
  // =========================================================================
  {
    const rng = makeRng('math-func');
    push({
      parentSlug: 'math-func',
      partNo: 1,
      grade: 3,
      title: '数学函数：两点之间的距离',
      compareMode: 'float',
      desc: '平面上有两个整数坐标点 `(x1, y1)` 和 `(x2, y2)`。请使用 `sqrt` 等数学函数计算它们之间的直线（欧几里得）距离，保留 `2` 位小数输出。',
      input: '一行四个整数 `x1 y1 x2 y2`，用空格隔开。',
      output: '一行一个实数，表示两点间距离，保留 `2` 位小数。',
      range: '`-10000 <= x1, y1, x2, y2 <= 10000`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    double x1, y1, x2, y2;
    cin >> x1 >> y1 >> x2 >> y2;
    double dx = x1 - x2, dy = y1 - y2;
    double d = sqrt(dx * dx + dy * dy);
    cout << fixed << setprecision(2) << d << '\\n';
    return 0;
}
`,
      hints: [
        '两点距离公式为 `sqrt((x1 - x2)^2 + (y1 - y2)^2)`。',
        '先转成 `double` 再相乘，避免整数平方溢出或精度问题。',
        '输出使用 `cout << fixed << setprecision(2) << d;` 固定保留 `2` 位小数。',
      ],
      cases: [
        ['3-4-5 勾股', '0 0 3 4'],
        ['重合点', '5 5 5 5'],
        ['无理数距离', '0 0 1 1'],
        ['水平线段', '-3 7 10 7'],
        ['竖直线段', '4 -5 4 9'],
        ['含负坐标', '-3 -4 3 4'],
        ['大斜率', '0 0 5 12'],
        ['非整数小数', '1 2 4 6'],
        ['随机点 1', `${rng.int(-50, 50)} ${rng.int(-50, 50)} ${rng.int(-50, 50)} ${rng.int(-50, 50)}`],
        ['随机点 2', `${rng.int(-500, 500)} ${rng.int(-500, 500)} ${rng.int(-500, 500)} ${rng.int(-500, 500)}`],
        ['随机点 3', `${rng.int(-5000, 5000)} ${rng.int(-5000, 5000)} ${rng.int(-5000, 5000)} ${rng.int(-5000, 5000)}`],
        ['对角极限', '-10000 -10000 10000 10000'],
      ],
    });
  }

  {
    const rng = makeRng('math-func-b');
    push({
      parentSlug: 'math-func',
      partNo: 2,
      grade: 3,
      title: '数学函数：海伦公式求三角形周长与面积',
      compareMode: 'float',
      desc: '给定平面上三个整数坐标点 `A(x1, y1)`、`B(x2, y2)`、`C(x3, y3)`。请用 `sqrt` 求出三边长，进而输出三角形的**周长**和**面积**（均保留 `3` 位小数）。\n\n如果三点共线，面积记为 `0.000`。',
      input: '三行，每行两个整数，依次表示 `A`、`B`、`C` 的坐标。',
      output: '一行两个实数，用空格隔开，依次表示周长和面积，均保留 `3` 位小数。',
      range: '所有坐标绝对值 `<= 10000`。',
      code: `#include <bits/stdc++.h>
using namespace std;

double dist(double x1, double y1, double x2, double y2) {
    double dx = x1 - x2, dy = y1 - y2;
    return sqrt(dx * dx + dy * dy);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    double x1, y1, x2, y2, x3, y3;
    cin >> x1 >> y1 >> x2 >> y2 >> x3 >> y3;
    double a = dist(x1, y1, x2, y2);
    double b = dist(x2, y2, x3, y3);
    double c = dist(x3, y3, x1, y1);
    double peri = a + b + c;
    double p = peri / 2.0;
    double val = p * (p - a) * (p - b) * (p - c);
    if (val < 0.0) val = 0.0;
    double area = sqrt(val);
    cout << fixed << setprecision(3) << peri << ' ' << area << '\\n';
    return 0;
}
`,
      hints: [
        '海伦公式：半周长 `p = (a + b + c) / 2`，面积 `S = sqrt(p * (p - a) * (p - b) * (p - c))`。',
        '当三点共线时，浮点误差可能导致根号内为 `-1e-12`，记得先 `if (val < 0) val = 0;`。',
        '把求两点距离写成函数会让代码更整洁、不易写错下标。',
      ],
      cases: [
        ['3-4-5 直角三角形', lines('0 0', '3 0', '0 4')],
        ['三点共线退化', lines('0 0', '1 1', '2 2')],
        ['等腰三角形', lines('0 0', '6 0', '3 4')],
        ['水平共线', lines('-5 3', '0 3', '5 3')],
        ['两点重合', lines('2 2', '2 2', '5 6')],
        ['钝角三角形', lines('0 0', '5 0', '-3 4')],
        ['全负坐标', lines('-10 -10', '-4 -10', '-7 -2')],
        ['近似等边三角形', lines('0 0', '100 0', '50 87')],
        ['随机 1', lines(`${rng.int(-20, 20)} ${rng.int(-20, 20)}`, `${rng.int(-20, 20)} ${rng.int(-20, 20)}`, `${rng.int(-20, 20)} ${rng.int(-20, 20)}`)],
        ['随机 2', lines(`${rng.int(-200, 200)} ${rng.int(-200, 200)}`, `${rng.int(-200, 200)} ${rng.int(-200, 200)}`, `${rng.int(-200, 200)} ${rng.int(-200, 200)}`)],
        ['随机 3', lines(`${rng.int(-1000, 1000)} ${rng.int(-1000, 1000)}`, `${rng.int(-1000, 1000)} ${rng.int(-1000, 1000)}`, `${rng.int(-1000, 1000)} ${rng.int(-1000, 1000)}`)],
        ['大斜共线', lines('-10000 -5000', '0 0', '10000 5000')],
        ['大直角三角形', lines('-10000 -10000', '10000 -10000', '-10000 10000')],
        ['随机极限', lines(`${rng.int(-10000, 10000)} ${rng.int(-10000, 10000)}`, `${rng.int(-10000, 10000)} ${rng.int(-10000, 10000)}`, `${rng.int(-10000, 10000)} ${rng.int(-10000, 10000)}`)],
      ],
    });
  }

  {
    const rng = makeRng('math-func-c');
    push({
      parentSlug: 'math-func',
      partNo: 3,
      grade: 3,
      title: '数学函数：点到直线的垂直距离',
      compareMode: 'float',
      desc: '给定平面上一点 `P(xp, yp)` 以及确定一条无限长直线的两个不同点 `A(x1, y1)`、`B(x2, y2)`，请计算点 `P` 到直线 `AB` 的垂直距离，保留 `4` 位小数。',
      input: '第一行两个整数 `xp yp`。\n\n第二行四个整数 `x1 y1 x2 y2`。',
      output: '一行一个实数，表示点 `P` 到直线 `AB` 的最短距离，保留 `4` 位小数。',
      range: '所有坐标绝对值 `<= 10000`，保证 `A` 与 `B` 不重合。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    double xp, yp, x1, y1, x2, y2;
    cin >> xp >> yp >> x1 >> y1 >> x2 >> y2;
    double vx = x2 - x1, vy = y2 - y1;
    double wx = xp - x1, wy = yp - y1;
    double cross = fabs(vx * wy - vy * wx);
    double len = sqrt(vx * vx + vy * vy);
    cout << fixed << setprecision(4) << (cross / len) << '\\n';
    return 0;
}
`,
      hints: [
        '向量叉积的绝对值 `|AB × AP|` 等于以 `AB` 和 `AP` 为邻边的平行四边形面积。',
        '用面积除以底边长度 `|AB|` 就是点 `P` 到直线 `AB` 的高（垂直距离）。',
        '使用 `fabs` 和 `sqrt` 计算，输出时使用 `fixed << setprecision(4)`。',
      ],
      cases: [
        ['点在 x 轴上方', lines('3 4', '0 0 10 0')],
        ['点在直线上', lines('2 2', '0 0 5 5')],
        ['点在延长线上方', lines('10 5', '0 0 3 0')],
        ['斜线 45 度', lines('0 1', '0 0 1 1')],
        ['竖直直线', lines('7 -3', '2 0 2 10')],
        ['点与端点重合', lines('3 4', '3 4 9 8')],
        ['负象限斜线', lines('-5 -2', '-10 0 0 -10')],
        ['3-4-5 垂足斜边', lines('0 0', '3 0 0 4')],
        ['大斜率直线', lines('10 0', '0 0 1 100')],
        ['随机 1', lines(`${rng.int(-20, 20)} ${rng.int(-20, 20)}`, `${rng.int(-20, 20)} ${rng.int(-20, 20)} ${rng.int(-20, 20)} ${rng.int(-20, 20)}`)],
        ['随机 2', lines(`${rng.int(-100, 100)} ${rng.int(-100, 100)}`, `${rng.int(-100, 100)} ${rng.int(-100, 100)} ${rng.int(-100, 100)} ${rng.int(-100, 100)}`)],
        ['随机 3', lines(`${rng.int(-500, 500)} ${rng.int(-500, 500)}`, `${rng.int(-500, 500)} ${rng.int(-500, 500)} ${rng.int(-500, 500)} ${rng.int(-500, 500)}`)],
        ['远点对短线段', lines('10000 10000', '0 0 1 0')],
        ['远点对斜线', lines('-10000 10000', '-10000 -10000 10000 10000')],
        ['几乎共线', lines('9999 10000', '0 0 10000 10000')],
        ['极限斜线', lines('5000 -7000', '-9999 -8888 9999 7777')],
      ],
    });
  }

  {
    const rng = makeRng('math-func-d');
    push({
      parentSlug: 'math-func',
      partNo: 4,
      grade: 3,
      title: '数学函数：点到线段的最短距离',
      compareMode: 'float',
      desc: '与上一题不同，本题给的是**线段** `AB`（不是无限长直线）。\n\n给定点 `P(xp, yp)` 和线段端点 `A(x1, y1)`、`B(x2, y2)`（可能重合），请计算点 `P` 到线段 `AB` 上任意一点的最短距离，保留 `4` 位小数。',
      input: '第一行两个整数 `xp yp`。\n\n第二行四个整数 `x1 y1 x2 y2`。',
      output: '一行一个实数，表示最短距离，保留 `4` 位小数。',
      range: '所有坐标绝对值 `<= 10000`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    double xp, yp, x1, y1, x2, y2;
    cin >> xp >> yp >> x1 >> y1 >> x2 >> y2;
    double vx = x2 - x1, vy = y2 - y1;
    double len2 = vx * vx + vy * vy;
    double t = 0.0;
    if (len2 > 0.0) {
        t = ((xp - x1) * vx + (yp - y1) * vy) / len2;
        if (t < 0.0) t = 0.0;
        if (t > 1.0) t = 1.0;
    }
    double cx = x1 + t * vx, cy = y1 + t * vy;
    double dx = xp - cx, dy = yp - cy;
    cout << fixed << setprecision(4) << sqrt(dx * dx + dy * dy) << '\\n';
    return 0;
}
`,
      hints: [
        '将点 `P` 投影到直线 `AB` 上，参数 `t = dot(AP, AB) / |AB|^2`。',
        '如果 `t < 0`，最近点是端点 `A`；如果 `t > 1`，最近点是端点 `B`；否则最近点是垂足 `A + t * AB`。',
        '特判 `A` 与 `B` 重合（`|AB|^2 == 0`），此时直接输出 `|PA|`。',
      ],
      cases: [
        ['垂足在线段内', lines('5 4', '0 0 10 0')],
        ['垂足在 B 外侧', lines('13 4', '0 0 10 0')],
        ['垂足在 A 外侧', lines('-3 4', '0 0 10 0')],
        ['端点重合退化', lines('3 4', '0 0 0 0')],
        ['点在线段上', lines('4 4', '0 0 10 10')],
        ['点在延长线上', lines('12 12', '0 0 10 10')],
        ['恰好落在 A 点', lines('1 2', '1 2 5 6')],
        ['恰好落在 B 点', lines('5 6', '1 2 5 6')],
        ['竖直线段外侧', lines('5 20', '2 0 2 10')],
        ['直角三角形垂足', lines('0 0', '3 0 0 4')],
        ['随机 1', lines(`${rng.int(-30, 30)} ${rng.int(-30, 30)}`, `${rng.int(-30, 30)} ${rng.int(-30, 30)} ${rng.int(-30, 30)} ${rng.int(-30, 30)}`)],
        ['随机 2', lines(`${rng.int(-200, 200)} ${rng.int(-200, 200)}`, `${rng.int(-200, 200)} ${rng.int(-200, 200)} ${rng.int(-200, 200)} ${rng.int(-200, 200)}`)],
        ['随机 3', lines(`${rng.int(-1000, 1000)} ${rng.int(-1000, 1000)}`, `${rng.int(-1000, 1000)} ${rng.int(-1000, 1000)} ${rng.int(-1000, 1000)} ${rng.int(-1000, 1000)}`)],
        ['极近但超出端点', lines('10000 10000', '0 0 9999 9999')],
        ['极限对角距离', lines('-10000 -10000', '10000 10000 10000 9999')],
        ['极限点到退化点', lines('-10000 10000', '10000 -10000 10000 -10000')],
        ['斜线段中垂附近', lines('0 5000', '-10000 -5000 10000 5000')],
        ['极限随机', lines(`${rng.int(-10000, 10000)} ${rng.int(-10000, 10000)}`, `${rng.int(-10000, 10000)} ${rng.int(-10000, 10000)} ${rng.int(-10000, 10000)} ${rng.int(-10000, 10000)}`)],
      ],
    });
  }

  {
    const rng = makeRng('math-func-e');
    const makePoly = (n, rad) => {
      const pts = [];
      for (let i = 0; i < n; ++i) {
        const ang = (2 * Math.PI * i) / n;
        const r = rad * (0.6 + 0.4 * rng.next());
        pts.push(`${Math.round(r * Math.cos(ang))} ${Math.round(r * Math.sin(ang))}`);
      }
      return lines(n, ...pts);
    };
    push({
      parentSlug: 'math-func',
      partNo: 5,
      grade: 3,
      title: '数学函数：多边形周长与面积（鞋带公式）',
      compareMode: 'float',
      desc: '按顺时针或逆时针顺序给出一个简单多边形的 `n` 个整数顶点 `(x_i, y_i)`。请计算该多边形的**周长**和**面积**，均保留 `3` 位小数输出。',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行两个整数 `x_i` 和 `y_i`。',
      output: '一行两个实数，用空格隔开，依次表示多边形的周长和面积，均保留 `3` 位小数。',
      range: '`3 <= n <= 400`，所有坐标绝对值 `<= 10000`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<double> x(n), y(n);
    for (int i = 0; i < n; ++i) cin >> x[i] >> y[i];
    double peri = 0.0, area2 = 0.0;
    for (int i = 0; i < n; ++i) {
        int j = (i + 1) % n;
        double dx = x[j] - x[i], dy = y[j] - y[i];
        peri += sqrt(dx * dx + dy * dy);
        area2 += x[i] * y[j] - x[j] * y[i];
    }
    cout << fixed << setprecision(3) << peri << ' ' << fabs(area2) * 0.5 << '\\n';
    return 0;
}
`,
      hints: [
        '别忘了把最后一个顶点 `n - 1` 连回第 `0` 个顶点（用 `(i + 1) % n`）。',
        '鞋带公式：累加 `x[i] * y[j] - x[j] * y[i]`，最后取绝对值再除以 `2`。',
        '周长等于相邻顶点距离之和，使用 `sqrt` 和 `fabs` 实现。',
      ],
      cases: [
        ['单位正方形逆时针', lines(4, '0 0', '1 0', '1 1', '0 1')],
        ['矩形顺时针', lines(4, '0 0', '0 5', '3 5', '3 0')],
        ['直角三角形', lines(3, '0 0', '3 0', '0 4')],
        ['凹 L 形多边形', lines(6, '0 0', '4 0', '4 2', '2 2', '2 4', '0 4')],
        ['菱形', lines(4, '0 5', '3 0', '0 -5', '-3 0')],
        ['五边形', lines(5, '0 0', '4 0', '5 3', '2 5', '-1 3')],
        ['含负坐标大矩形', lines(4, '-100 -200', '300 -200', '300 400', '-100 400')],
        ['十字形凹多边形', lines(12, '-1 3', '1 3', '1 1', '3 1', '3 -1', '1 -1', '1 -3', '-1 -3', '-1 -1', '-3 -1', '-3 1', '-1 1')],
        ['极限大正方形', lines(4, '-10000 -10000', '10000 -10000', '10000 10000', '-10000 10000')],
        ['正八边形近似', makePoly(8, 100)],
        ['星状凹凸 12 边', makePoly(12, 200)],
        ['多边形 20 边', makePoly(20, 500)],
        ['多边形 35 边', makePoly(35, 1000)],
        ['多边形 60 边', makePoly(60, 2000)],
        ['多边形 100 边', makePoly(100, 3000)],
        ['多边形 150 边', makePoly(150, 5000)],
        ['多边形 220 边', makePoly(220, 7000)],
        ['多边形 300 边', makePoly(300, 8500)],
        ['多边形 360 边', makePoly(360, 9000)],
        ['满额 400 边极限', makePoly(400, 9500)],
      ],
    });
  }

  // =========================================================================
  // 8. bubble-sort (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('bubble-sort');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'bubble-sort',
      partNo: 1,
      grade: 3,
      title: '排序：把成绩从高到低排',
      desc: '请读入 `n` 个整数成绩，使用**冒泡排序**将它们从高到低排列后输出（请自己手写两层循环练习冒泡过程，不要偷懒调用 `sort`）。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行 `n` 个整数，从高到低排列，用空格隔开。',
      range: '`1 <= n <= 1000`，`0 <= score <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    for (int i = 0; i < n - 1; ++i) {
        for (int j = 0; j < n - 1 - i; ++j) {
            if (a[j] < a[j + 1]) swap(a[j], a[j + 1]);
        }
    }
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << a[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '外层循环 `i` 从 `0` 到 `n - 2`，表示进行的趟数。',
        '内层循环 `j` 从 `0` 到 `n - 2 - i`，比较相邻的 `a[j]` 和 `a[j + 1]`。',
        '要从高到低排，条件写成 `if (a[j] < a[j + 1]) swap(a[j], a[j + 1]);`。',
      ],
      cases: [
        ['典型五个数', lines(5, '72 95 60 88 95')],
        ['单元素', lines(1, '100')],
        ['已降序', lines(4, '90 80 70 60')],
        ['全升序最坏', lines(5, '10 20 30 40 50')],
        ['全相同', lines(6, '75 75 75 75 75 75')],
        ['零分与满分', lines(4, '0 100 0 100')],
        ['随机 15 个', mk(15, 0, 100)],
        ['随机 50 个', mk(50, 0, 100)],
        ['随机 120 个', mk(120, 0, 100)],
        ['随机 300 个', mk(300, 0, 100)],
        ['全升序 600 个', lines(600, space(Array.from({ length: 600 }, (_, i) => i % 101)))],
        ['满额 1000 个', mk(1000, 0, 100)],
      ],
    });
  }

  {
    const rng = makeRng('bubble-sort-b');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'bubble-sort',
      partNo: 2,
      grade: 3,
      title: '排序：带提前退出优化的冒泡趟数与交换数',
      desc: '模拟**带提前退出优化**的升序冒泡排序：每一趟从左到右扫描相邻元素，如果 `a[j] > a[j + 1]` 就交换并令交换次数加一；如果**这一整趟一次交换都没发生**，说明数组已经有序，立即结束循环。\n\n请输出实际执行的**总趟数**（包括最后发现没有交换的那一趟）以及**总交换次数**。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行两个整数 `passes swaps`，用空格隔开。',
      range: '`1 <= n <= 1000`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long passes = 0, swaps = 0;
    for (int i = 0; i < n - 1; ++i) {
        bool swapped = false;
        ++passes;
        for (int j = 0; j < n - 1 - i; ++j) {
            if (a[j] > a[j + 1]) {
                swap(a[j], a[j + 1]);
                ++swaps;
                swapped = true;
            }
        }
        if (!swapped) break;
    }
    cout << passes << ' ' << swaps << '\\n';
    return 0;
}
`,
      hints: [
        '特别注意 `n = 1` 时外层循环执行 `0` 次，总趟数和总交换次数都是 `0`。',
        '每趟开始前把 `swapped = false` 且 `passes++`，交换时设 `swapped = true`。',
        '总交换次数最大约 `n*(n-1)/2`，记得用 `long long`（对 `n = 1000` 约 `5×10^5`）。',
      ],
      cases: [
        ['已升序提前停', lines(4, '1 2 3 4')],
        ['逆序三元素', lines(3, '3 2 1')],
        ['单元素', lines(1, '42')],
        ['一次交换有序', lines(5, '1 3 2 4 5')],
        ['含重复值', lines(5, '2 2 1 2 1')],
        ['全部相同', lines(6, '7 7 7 7 7 7')],
        ['最小值在最右', lines(5, '2 3 4 5 1')],
        ['最大值在最左', lines(5, '5 1 2 3 4')],
        ['含负数', lines(6, '-1 -5 3 2 -2 0')],
        ['随机 20 个', mk(20, -50, 50)],
        ['随机 80 个', mk(80, -1000, 1000)],
        ['几乎有序 300 个', lines(300, space(Array.from({ length: 300 }, (_, i) => (i === 150 ? -99 : i))))],
        ['完全逆序 500 个', lines(500, space(Array.from({ length: 500 }, (_, i) => 500 - i)))],
        ['满额 1000 个随机', mk(1000, -1000000, 1000000)],
      ],
    });
  }

  {
    const rng = makeRng('bubble-sort-c');
    const mk = (n, k, lo, hi) => lines(`${n} ${k}`, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'bubble-sort',
      partNo: 3,
      grade: 3,
      title: '排序：冒泡排序第 k 趟后的序列',
      desc: '给定一个长度为 `n` 的整数数组和整数 `k`。请执行**恰好 `k` 趟**标准的升序冒泡排序（第 `i` 趟将下标 `j` 从 `0` 到 `n - 2 - i` 逐个比较交换），然后输出此时的数组。',
      input: '第一行两个整数 `n` 和 `k`。\n\n第二行 `n` 个整数。',
      output: '一行 `n` 个整数，表示执行 `k` 趟后的数组，用空格隔开。',
      range: '`1 <= n <= 1000`，`0 <= k <= n`，`-10^5 <= a[i] <= 10^5`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int lim = min(k, max(0, n - 1));
    for (int i = 0; i < lim; ++i) {
        for (int j = 0; j < n - 1 - i; ++j) {
            if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);
        }
    }
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << a[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '当 `k == 0` 时一趟也不做，直接原样输出数组。',
        '每趟冒泡会把当前未排序段里最大的元素“冒”到最右边，所以 `k` 趟后最后 `k` 个位置一定是全局最大的 `k` 个数。',
        '最多只需要执行 `n - 1` 趟，取 `lim = min(k, max(0, n - 1))` 防止循环边界问题。',
      ],
      cases: [
        ['5 数跑 1 趟', lines('5 1', '5 3 4 1 2')],
        ['5 数跑 2 趟', lines('5 2', '5 3 4 1 2')],
        ['0 趟原样输出', lines('4 0', '9 1 8 2')],
        ['k 等于 n 完整排序', lines('4 4', '4 3 2 1')],
        ['单元素', lines('1 1', '7')],
        ['重复元素 2 趟', lines('6 2', '3 1 3 2 1 2')],
        ['负数序列 3 趟', lines('5 3', '0 -1 -5 2 -3')],
        ['完全逆序 1 趟', lines('6 1', '6 5 4 3 2 1')],
        ['完全逆序 3 趟', lines('6 3', '6 5 4 3 2 1')],
        ['随机 15 跑 5', mk(15, 5, -50, 50)],
        ['随机 40 跑 10', mk(40, 10, -200, 200)],
        ['随机 100 跑 25', mk(100, 25, 0, 1000)],
        ['随机 200 跑 1', mk(200, 1, -1000, 1000)],
        ['随机 400 跑 100', mk(400, 100, -10000, 10000)],
        ['随机 700 跑 350', mk(700, 350, -50000, 50000)],
        ['满额 1000 跑 500', mk(1000, 500, -99999, 99999)],
      ],
    });
  }

  {
    const rng = makeRng('bubble-sort-d');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'bubble-sort',
      partNo: 4,
      grade: 3,
      title: '排序：双向冒泡（鸡尾酒排序）统计',
      desc: '鸡尾酒排序是冒泡排序的双向改进版：维护未排序区间 `[l, r]`，每一轮：\n1. 从左到右扫描 `l` 到 `r - 1`，把最大值冒到 `r`，然后 `r--`；若本趟无交换则结束。\n2. 从右到左扫描 `r` 到 `l + 1`，把最小值沉到 `l`，然后 `l++`；若本趟无交换则结束。\n\n每次实际开始的方向扫描（包括发现无交换的那一次）计为 1 趟。请输出**总趟数**与**总交换次数**。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行两个整数 `passes swaps`，用空格隔开。',
      range: '`1 <= n <= 1000`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int l = 0, r = n - 1;
    long long passes = 0, swaps = 0;
    while (l < r) {
        bool swapped = false;
        ++passes;
        for (int i = l; i < r; ++i) {
            if (a[i] > a[i + 1]) {
                swap(a[i], a[i + 1]);
                ++swaps;
                swapped = true;
            }
        }
        --r;
        if (!swapped) break;
        swapped = false;
        ++passes;
        for (int i = r; i > l; --i) {
            if (a[i] < a[i - 1]) {
                swap(a[i], a[i - 1]);
                ++swaps;
                swapped = true;
            }
        }
        ++l;
        if (!swapped) break;
    }
    cout << passes << ' ' << swaps << '\\n';
    return 0;
}
`,
      hints: [
        '鸡尾酒排序能非常快地把“乌龟元素”（末尾的最小值）拉到数组开头。',
        '每趟正向扫描结束后 `--r`；如果没发生交换就直接 `break` 退出整个循环。',
        '反向扫描从 `r` 走到 `l + 1`，比较 `a[i] < a[i - 1]`，结束后 `++l`。',
      ],
      cases: [
        ['已升序 1 趟停', lines(5, '1 2 3 4 5')],
        ['乌龟元素在末尾', lines(5, '2 3 4 5 1')],
        ['单元素 0 趟', lines(1, '9')],
        ['两元素逆序', lines(2, '5 2')],
        ['完全逆序 5 数', lines(5, '5 4 3 2 1')],
        ['全相同', lines(6, '3 3 3 3 3 3')],
        ['双向各一个', lines(6, '6 2 3 4 5 1')],
        ['交替高低', lines(6, '1 6 2 5 3 4')],
        ['负数序列', lines(7, '0 -10 5 -2 8 -1 -10')],
        ['随机 15', mk(15, -50, 50)],
        ['乌龟长列 50', lines(50, space([...Array.from({ length: 49 }, (_, i) => i + 2), 1]))],
        ['随机 100', mk(100, -500, 500)],
        ['双端错位 200', lines(200, space([200, ...Array.from({ length: 198 }, (_, i) => i + 2), 1]))],
        ['随机 300', mk(300, -1000, 1000)],
        ['完全逆序 400', lines(400, space(Array.from({ length: 400 }, (_, i) => 400 - i)))],
        ['随机 600', mk(600, -100000, 100000)],
        ['几乎有序 800', lines(800, space(Array.from({ length: 800 }, (_, i) => (i === 799 ? -1 : i))))],
        ['满额 1000 随机', mk(1000, -1000000, 1000000)],
      ],
    });
  }

  {
    const rng = makeRng('bubble-sort-e');
    const mk = (n) => lines(n, space(rng.perm(n)));
    push({
      parentSlug: 'bubble-sort',
      partNo: 5,
      grade: 3,
      title: '排序：冒泡排序中单元素最大交换次数',
      desc: '给定一个 `1` 到 `n` 的排列。在完整的升序冒泡排序过程中，每个数字都可能被交换若干次。\n\n请输出**单个数字被交换次数的最大值**，以及达到这个最大交换次数的**最小数字**。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数，保证是 `1..n` 的排列。',
      output: '一行两个整数 `maxSwaps minVal`，用空格隔开。',
      range: '`1 <= n <= 1500`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    vector<int> cnt(n + 1, 0);
    for (int i = 0; i < n; ++i) cin >> a[i];
    for (int i = 0; i < n - 1; ++i) {
        for (int j = 0; j < n - 1 - i; ++j) {
            if (a[j] > a[j + 1]) {
                cnt[a[j]]++;
                cnt[a[j + 1]]++;
                swap(a[j], a[j + 1]);
            }
        }
    }
    int bestC = -1, bestV = 1;
    for (int v = 1; v <= n; ++v) {
        if (cnt[v] > bestC) {
            bestC = cnt[v];
            bestV = v;
        }
    }
    cout << bestC << ' ' << bestV << '\\n';
    return 0;
}
`,
      hints: [
        '每次执行 `swap(a[j], a[j + 1])` 前，同时给 `cnt[a[j]]` 和 `cnt[a[j + 1]]` 各加一。',
        '最后从 `1` 到 `n` 从小到大遍历 `cnt[v]`，只在严格大于 `bestC` 时更新，自动得到最小数字。',
        '其实每个元素的交换次数正好等于它左边比它大的个数加上右边比它小的个数！',
      ],
      cases: [
        ['三元排列', lines(3, '2 3 1')],
        ['已升序全 0', lines(4, '1 2 3 4')],
        ['单元素', lines(1, '1')],
        ['完全逆序 5', lines(5, '5 4 3 2 1')],
        ['最小值在最后', lines(5, '2 3 4 5 1')],
        ['最大值在最前', lines(5, '5 1 2 3 4')],
        ['两两交换', lines(6, '2 1 4 3 6 5')],
        ['随机 10 排列', mk(10)],
        ['随机 20 排列', mk(20)],
        ['随机 40 排列', mk(40)],
        ['随机 80 排列', mk(80)],
        ['左移一格 100', lines(100, space([...Array.from({ length: 99 }, (_, i) => i + 2), 1]))],
        ['随机 200 排列', mk(200)],
        ['随机 400 排列', mk(400)],
        ['随机 600 排列', mk(600)],
        ['随机 800 排列', mk(800)],
        ['随机 1000 排列', mk(1000)],
        ['完全逆序 1200', lines(1200, space(Array.from({ length: 1200 }, (_, i) => 1200 - i)))],
        ['随机 1350 排列', mk(1350)],
        ['满额 1500 排列', mk(1500)],
      ],
    });
  }

  // =========================================================================
  // 9. insert-sort (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('insert-sort');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'insert-sort',
      partNo: 1,
      grade: 3,
      title: '插入排序：像发牌一样，摸一张插一张',
      desc: '插入排序把数组分成“已排好序的前半段”和“未排序的后半段”，每次取出未排序的第一个元素 `key`，向前移动比它大的元素后把它插进合适的位置。\n\n请手写**插入排序**将 `n` 个整数从小到大排好并输出。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行 `n` 个整数，从小到大排列，用空格隔开。',
      range: '`1 <= n <= 1000`，`-10^5 <= a[i] <= 10^5`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    for (int i = 1; i < n; ++i) {
        int key = a[i];
        int j = i - 1;
        while (j >= 0 && a[j] > key) {
            a[j + 1] = a[j];
            --j;
        }
        a[j + 1] = key;
    }
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << a[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '外层循环 `i` 从 `1` 到 `n - 1`，用变量 `key` 暂存 `a[i]`。',
        '内层 `while (j >= 0 && a[j] > key)` 把更大的元素右移一格 `a[j + 1] = a[j]`。',
        '循环结束后，`key` 应该放进 `a[j + 1]`。',
      ],
      cases: [
        ['典型五个数', lines(5, '5 2 4 6 1')],
        ['单元素', lines(1, '7')],
        ['含负数', lines(5, '-3 10 -8 0 4')],
        ['已升序', lines(5, '1 2 3 4 5')],
        ['完全逆序', lines(5, '5 4 3 2 1')],
        ['重复元素', lines(6, '4 2 4 2 1 1')],
        ['两元素逆序', lines(2, '9 -9')],
        ['随机 20', mk(20, -100, 100)],
        ['随机 80', mk(80, -1000, 1000)],
        ['随机 200', mk(200, -10000, 10000)],
        ['完全逆序 500', lines(500, space(Array.from({ length: 500 }, (_, i) => 500 - i)))],
        ['满额 1000 随机', mk(1000, -99999, 99999)],
      ],
    });
  }

  {
    const rng = makeRng('insert-sort-b');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'insert-sort',
      partNo: 2,
      grade: 3,
      title: '插入排序：统计元素挪动总次数',
      desc: '在升序插入排序中，每当左边元素**严格大于**当前待插入的 `key` 时，就把左边元素向右挪动一格，并把挪动次数加 `1`（相等时不挪动，保持稳定性）。\n\n请输出整个插入排序过程中元素向右挪动的总次数。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行一个整数，表示元素向右挪动的总次数。',
      range: '`1 <= n <= 1500`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long shifts = 0;
    for (int i = 1; i < n; ++i) {
        int key = a[i];
        int j = i - 1;
        while (j >= 0 && a[j] > key) {
            a[j + 1] = a[j];
            --j;
            ++shifts;
        }
        a[j + 1] = key;
    }
    cout << shifts << '\\n';
    return 0;
}
`,
      hints: [
        '只要在 `while` 循环体内每次执行 `a[j + 1] = a[j]` 时累加 `++shifts` 即可。',
        '注意判断条件是 `a[j] > key`（严格大于），相等时不计入挪动。',
        '总挪动次数恰好等于数组的严格逆序对个数，请用 `long long` 存储。',
      ],
      cases: [
        ['典型 5 数', lines(5, '5 2 4 6 1')],
        ['已升序 0 次', lines(4, '1 2 3 4')],
        ['全相同 0 次', lines(5, '8 8 8 8 8')],
        ['单元素', lines(1, '0')],
        ['完全逆序 5', lines(5, '5 4 3 2 1')],
        ['含重复逆序', lines(5, '3 1 3 1 2')],
        ['含负数', lines(5, '0 -1 -2 1 -3')],
        ['两元素逆序', lines(2, '10 5')],
        ['随机 20', mk(20, -50, 50)],
        ['随机 60', mk(60, -100, 100)],
        ['随机 200', mk(200, -1000, 1000)],
        ['随机 500', mk(500, -10000, 10000)],
        ['完全逆序 1000', lines(1000, space(Array.from({ length: 1000 }, (_, i) => 1000 - i)))],
        ['满额 1500 随机', mk(1500, -1000000, 1000000)],
      ],
    });
  }

  {
    const rng = makeRng('insert-sort-c');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'insert-sort',
      partNo: 3,
      grade: 3,
      title: '插入排序：在线维护奇数前缀中位数',
      desc: '按顺序读入 `n` 个整数，每读入一个数就用**插入排序**的思想把它插进已经有序的前缀中。\n\n每当当前已读入的元素个数为奇数（即第 `1, 3, 5, ...` 个数插入完毕后），输出当前所有已读入元素的中位数（排序后的正中间那个数）。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行，依次输出每次奇数个元素插入后的中位数，用空格隔开。',
      range: '`1 <= n <= 1000`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a;
    a.reserve(n);
    bool first = true;
    for (int i = 1; i <= n; ++i) {
        int x;
        cin >> x;
        a.push_back(x);
        int j = i - 2;
        while (j >= 0 && a[j] > x) {
            a[j + 1] = a[j];
            --j;
        }
        a[j + 1] = x;
        if (i % 2 == 1) {
            if (!first) cout << ' ';
            first = false;
            cout << a[i / 2];
        }
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '每读入第 `i` 个数，把它插到有序数组 `a[0..i-2]` 中的正确位置。',
        '当 `i` 为奇数时，下标 `0` 到 `i - 1` 的正中间元素就是 `a[i / 2]`。',
        '注意输出格式：所有中位数输出在同一行，用空格隔开。',
      ],
      cases: [
        ['递增 5 个数', lines(5, '1 2 3 4 5')],
        ['乱序 5 个数', lines(5, '5 2 10 1 3')],
        ['单元素', lines(1, '42')],
        ['偶数个元素', lines(6, '10 20 30 40 50 60')],
        ['递减 7 个数', lines(7, '7 6 5 4 3 2 1')],
        ['含负数', lines(5, '-10 5 -3 8 -1')],
        ['全相同', lines(7, '9 9 9 9 9 9 9')],
        ['随机 11 个', mk(11, -50, 50)],
        ['随机 25 个', mk(25, -100, 100)],
        ['随机 60 个', mk(60, -500, 500)],
        ['随机 121 个', mk(121, 0, 1000)],
        ['随机 251 个', mk(251, -10000, 10000)],
        ['随机 400 个', mk(400, -50000, 50000)],
        ['交替极大极小 601 个', lines(601, space(Array.from({ length: 601 }, (_, i) => (i % 2 === 0 ? i : -i))))],
        ['随机 801 个', mk(801, -500000, 500000)],
        ['满额 1000 个', mk(1000, -1000000, 1000000)],
      ],
    });
  }

  {
    const rng = makeRng('insert-sort-d');
    const mk = (n, k, lo, hi) => lines(`${n} ${k}`, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'insert-sort',
      partNo: 4,
      grade: 3,
      title: '插入排序：第 k 个元素的插入位置与状态',
      desc: '对长度为 `n` 的数组执行升序插入排序（依次处理第 `2, 3, ..., k` 个元素，保持相等元素的相对顺序不变）。\n\n当第 `k` 个元素（`1`-based）完成插入后，请输出：第一行是它最终落入的下标（从 `1` 开始编号）；第二行是此时整个数组的完整状态。',
      input: '第一行两个整数 `n` 和 `k`。\n\n第二行 `n` 个整数。',
      output: '第一行一个整数，表示第 `k` 个元素插入后的下标（从 `1` 开始）；\n\n第二行 `n` 个整数，表示此时的整个数组。',
      range: '`1 <= k <= n <= 1000`，`-10^5 <= a[i] <= 10^5`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int lastPos = 1;
    for (int i = 1; i < k; ++i) {
        int key = a[i];
        int j = i - 1;
        while (j >= 0 && a[j] > key) {
            a[j + 1] = a[j];
            --j;
        }
        a[j + 1] = key;
        lastPos = j + 2; // 1-based
    }
    cout << lastPos << '\\n';
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << a[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '当 `k = 1` 时，第 `1` 个元素不用移动，它的位置是 `1`，数组保持原样。',
        '外层循环只需从 `i = 1` 执行到 `i = k - 1`；插入到 `0`-based 下标 `j + 1` 后，其 `1`-based 位置为 `j + 2`。',
        '后半段 `a[k..n-1]` 还没被处理，保持原始顺序输出即可。',
      ],
      cases: [
        ['插入到中间', lines('5 3', '10 20 15 3 1')],
        ['插入到开头', lines('5 4', '10 20 30 5 1')],
        ['k=1 不移动', lines('4 1', '9 3 7 1')],
        ['k=n 全排完', lines('5 5', '5 4 3 2 1')],
        ['单元素', lines('1 1', '88')],
        ['相等元素稳定停在右侧', lines('5 4', '5 5 5 5 1')],
        ['插入到末尾', lines('5 3', '1 2 10 0 0')],
        ['含负数', lines('6 5', '0 -2 5 -1 -2 9')],
        ['随机 15 k=7', mk(15, 7, -50, 50)],
        ['随机 30 k=15', mk(30, 15, -100, 100)],
        ['随机 60 k=2', mk(60, 2, 0, 500)],
        ['随机 100 k=50', mk(100, 50, -1000, 1000)],
        ['随机 200 k=199', mk(200, 199, -5000, 5000)],
        ['重复值 300 k=150', mk(300, 150, 0, 10)],
        ['随机 500 k=250', mk(500, 250, -10000, 10000)],
        ['逆序 700 k=400', lines('700 400', space(Array.from({ length: 700 }, (_, i) => 700 - i)))],
        ['随机 900 k=600', mk(900, 600, -50000, 50000)],
        ['满额 1000 k=1000', mk(1000, 1000, -99999, 99999)],
      ],
    });
  }

  {
    const rng = makeRng('insert-sort-e');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'insert-sort',
      partNo: 5,
      grade: 3,
      title: '插入排序：希尔排序（折半步长）挪动统计',
      desc: '希尔排序是插入排序的高效进阶版：令步长 `gap` 从 `n / 2` 开始，每轮折半 `gap /= 2` 直到 `gap = 1`。对每一组步长 `gap`，从 `i = gap` 到 `n - 1` 执行带步长的插入排序（每次 `a[j - gap] > key` 就把 `a[j - gap]` 挪到 `a[j]` 并计一次挪动）。\n\n请输出整个希尔排序过程中的**总挪动次数**，以及排序完成后的校验和 `sum((i + 1) * a[i]) mod 1000000007`（下标从 `0` 开始，取非负余数）。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行两个整数 `shifts checksum`，用空格隔开。',
      range: '`1 <= n <= 2000`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long shifts = 0;
    for (int gap = n / 2; gap > 0; gap /= 2) {
        for (int i = gap; i < n; ++i) {
            long long key = a[i];
            int j = i;
            while (j >= gap && a[j - gap] > key) {
                a[j] = a[j - gap];
                j -= gap;
                ++shifts;
            }
            a[j] = key;
        }
    }
    long long cs = 0;
    for (int i = 0; i < n; ++i) {
        long long term = ((i + 1LL) * ((a[i] % MOD + MOD) % MOD)) % MOD;
        cs = (cs + term) % MOD;
    }
    cout << shifts << ' ' << cs << '\\n';
    return 0;
}
`,
      hints: [
        '步长循环严格按 `for (int gap = n / 2; gap > 0; gap /= 2)` 执行。',
        '内层 `while` 条件为 `j >= gap && a[j - gap] > key`，相等不挪动。',
        '计算校验和时元素可能为负，先用 `((a[i] % MOD) + MOD) % MOD` 转为非负余数。',
      ],
      cases: [
        ['典型 5 数', lines(5, '5 2 4 6 1')],
        ['单元素', lines(1, '7')],
        ['已升序', lines(6, '1 2 3 4 5 6')],
        ['含负数校验', lines(5, '-10 5 -2 0 3')],
        ['全相同', lines(8, '4 4 4 4 4 4 4 4')],
        ['两元素逆序', lines(2, '9 -1')],
        ['完全逆序 8', lines(8, '8 7 6 5 4 3 2 1')],
        ['2 的幂长度 16', mk(16, -100, 100)],
        ['奇数长度 17', mk(17, -100, 100)],
        ['随机 40', mk(40, -500, 500)],
        ['随机 100', mk(100, -1000, 1000)],
        ['重复多 200', mk(200, 0, 10)],
        ['随机 400', mk(400, -10000, 10000)],
        ['逆序 600', lines(600, space(Array.from({ length: 600 }, (_, i) => 600 - i)))],
        ['随机 900', mk(900, -100000, 100000)],
        ['2 的幂 1024', mk(1024, -1000000, 1000000)],
        ['随机 1300', mk(1300, -1000000, 1000000)],
        ['全负 1600', mk(1600, -1000000, -1)],
        ['逆序 1800', lines(1800, space(Array.from({ length: 1800 }, (_, i) => 1800 - i)))],
        ['满额 2000 随机', mk(2000, -1000000, 1000000)],
      ],
    });
  }

  // =========================================================================
  // 10. merge-count (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('merge-count');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'merge-count',
      partNo: 1,
      grade: 3,
      title: '归并排序：数一数队伍有多乱',
      desc: '给定一个长度为 `n` 的整数数组，统计其中**逆序对**的个数，即满足 `i < j` 且 `a[i] > a[j]` 的下标对 `(i, j)` 的数量。\n\n请用**归并排序**在 `O(n log n)` 时间内完成计算。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行一个整数，表示逆序对的总数。',
      range: '`1 <= n <= 3000`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

vector<long long> a, tmp;
long long ans = 0;

void mergeSort(int l, int r) {
    if (l >= r) return;
    int mid = l + (r - l) / 2;
    mergeSort(l, mid);
    mergeSort(mid + 1, r);
    int i = l, j = mid + 1, k = l;
    while (i <= mid && j <= r) {
        if (a[i] <= a[j]) {
            tmp[k++] = a[i++];
        } else {
            ans += mid - i + 1;
            tmp[k++] = a[j++];
        }
    }
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int t = l; t <= r; ++t) a[t] = tmp[t];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    a.resize(n);
    tmp.resize(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    mergeSort(0, n - 1);
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '归并两段有序数组 `[l, mid]` 和 `[mid + 1, r]` 时，如果 `a[i] > a[j]`，那么左半段 `a[i..mid]` 所有元素都大于 `a[j]`。',
        '所以此时一次性加上 `mid - i + 1` 个逆序对。',
        '相等时要写 `a[i] <= a[j]` 先取左边的，不能把相等元素误算为逆序对。',
      ],
      cases: [
        ['典型 5 数', lines(5, '5 4 2 6 3')],
        ['已升序 0 对', lines(4, '1 2 3 4')],
        ['全相等 0 对', lines(5, '7 7 7 7 7')],
        ['单元素', lines(1, '9')],
        ['完全逆序 6', lines(6, '6 5 4 3 2 1')],
        ['含负数', lines(5, '0 -1 -5 2 -3')],
        ['两段各自有序', lines(6, '10 20 30 1 2 3')],
        ['随机 30', mk(30, -50, 50)],
        ['随机 150', mk(150, -1000, 1000)],
        ['重复多 500', mk(500, 0, 5)],
        ['完全逆序 1500', lines(1500, space(Array.from({ length: 1500 }, (_, i) => 1500 - i)))],
        ['满额 3000 随机', mk(3000, -10000, 10000)],
      ],
    });
  }

  {
    const rng = makeRng('merge-count-b');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'merge-count',
      partNo: 2,
      grade: 3,
      title: '归并排序：顺序对与逆序对统计',
      desc: '给定长度为 `n` 的整数数组，请统计满足 `i < j` 的下标对中：\n- 严格**顺序对**（`a[i] < a[j]`）的数量；\n- 严格**逆序对**（`a[i] > a[j]`）的数量。\n\n注意：`a[i] == a[j]` 既不算顺序对也不算逆序对。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行两个整数 `incPairs decPairs`，用空格隔开。',
      range: '`1 <= n <= 3000`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

vector<long long> a, tmp;
long long decCnt = 0;

void mergeSort(int l, int r) {
    if (l >= r) return;
    int mid = l + (r - l) / 2;
    mergeSort(l, mid);
    mergeSort(mid + 1, r);
    int i = l, j = mid + 1, k = l;
    while (i <= mid && j <= r) {
        if (a[i] <= a[j]) tmp[k++] = a[i++];
        else { decCnt += mid - i + 1; tmp[k++] = a[j++]; }
    }
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int t = l; t <= r; ++t) a[t] = tmp[t];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    a.resize(n);
    tmp.resize(n);
    map<long long, long long> freq;
    for (int i = 0; i < n; ++i) {
        cin >> a[i];
        freq[a[i]]++;
    }
    long long eqCnt = 0;
    for (auto it = freq.begin(); it != freq.end(); ++it) {
        long long c = it->second;
        eqCnt += c * (c - 1) / 2;
    }
    mergeSort(0, n - 1);
    long long total = 1LL * n * (n - 1) / 2;
    long long incCnt = total - decCnt - eqCnt;
    cout << incCnt << ' ' << decCnt << '\\n';
    return 0;
}
`,
      hints: [
        '所有下标对 `(i, j)`（`i < j`）的总数是 `n * (n - 1) / 2`。',
        '它们被恰好分成三类：顺序对、逆序对、相等对。',
        '用归并排序求逆序对，用 `map` 统计每个值出现次数 `c` 算出相等对 `c * (c - 1) / 2`，相减即得顺序对！',
      ],
      cases: [
        ['无重复例子', lines(4, '1 3 2 4')],
        ['全相等', lines(5, '5 5 5 5 5')],
        ['含重复混合', lines(5, '2 1 2 1 2')],
        ['单元素', lines(1, '10')],
        ['全升序', lines(6, '1 2 3 4 5 6')],
        ['全降序', lines(6, '6 5 4 3 2 1')],
        ['含负数重复', lines(6, '-3 0 -3 2 0 -3')],
        ['两元素相等', lines(2, '4 4')],
        ['随机 20', mk(20, -10, 10)],
        ['随机 80', mk(80, 0, 10)],
        ['随机 250', mk(250, -100, 100)],
        ['全重复两值 600', mk(600, 0, 1)],
        ['随机 1500', mk(1500, -500, 500)],
        ['满额 3000 重复多', mk(3000, -50, 50)],
      ],
    });
  }

  {
    const rng = makeRng('merge-count-c');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'merge-count',
      partNo: 3,
      grade: 3,
      title: '归并排序：翻转对计数（a[i] > 2×a[j]）',
      desc: '给定长度为 `n` 的整数数组，请统计**重要翻转对**的个数，即满足 `i < j` 且 `a[i] > 2 * a[j]` 的下标对 `(i, j)` 的数量。\n\n元素可能为负数，注意 `2 * a[j]` 不要发生 `int` 溢出。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行一个整数，表示满足 `i < j` 且 `a[i] > 2 * a[j]` 的对数。',
      range: '`1 <= n <= 2500`，`-10^9 <= a[i] <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

vector<long long> a, tmp;
long long ans = 0;

void mergeSort(int l, int r) {
    if (l >= r) return;
    int mid = l + (r - l) / 2;
    mergeSort(l, mid);
    mergeSort(mid + 1, r);
    int j = mid + 1;
    for (int i = l; i <= mid; ++i) {
        while (j <= r && a[i] > 2LL * a[j]) ++j;
        ans += j - (mid + 1);
    }
    int i = l, k = l;
    j = mid + 1;
    while (i <= mid && j <= r) {
        if (a[i] <= a[j]) tmp[k++] = a[i++];
        else tmp[k++] = a[j++];
    }
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int t = l; t <= r; ++t) a[t] = tmp[t];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    a.resize(n);
    tmp.resize(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    mergeSort(0, n - 1);
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '因为判断条件是 `a[i] > 2 * a[j]`，和普通归并比较 `a[i] <= a[j]` 不同，需要把**统计**和**合并**分成两步写！',
        '两半已经各自升序后，使用双指针 `i` 和 `j`：随着 `i` 增大，满足 `a[i] > 2LL * a[j]` 的 `j` 只会向右移动，总复杂度仍为 `O(n)`。',
        '特别留意负数情况：例如 `-5 > 2 * (-5)`（`-5 > -10`）是**成立**的！',
      ],
      cases: [
        ['典型正数', lines(5, '1 3 2 3 1')],
        ['逆序三倍', lines(5, '2 4 3 5 1')],
        ['负数翻转陷阱', lines(4, '-5 -5 -5 -5')],
        ['单元素', lines(1, '-10')],
        ['恰好两倍不算', lines(4, '4 2 2 1')],
        ['全零数组', lines(5, '0 0 0 0 0')],
        ['正负混合', lines(6, '10 -1 5 -2 3 -10')],
        ['超大数防溢出', lines(4, '1000000000 499999999 -1000000000 -999999999')],
        ['随机正 20', mk(20, 0, 30)],
        ['随机正负 40', mk(40, -50, 50)],
        ['随机 100', mk(100, -100, 100)],
        ['全负 200', mk(200, -100, -1)],
        ['随机 400', mk(400, -1000, 1000)],
        ['随机 800', mk(800, -10000, 10000)],
        ['逆序 1500', lines(1500, space(Array.from({ length: 1500 }, (_, i) => 1500 - i)))],
        ['满额 2500 随机', mk(2500, -1000000, 1000000)],
      ],
    });
  }

  {
    const rng = makeRng('merge-count-d');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'merge-count',
      partNo: 4,
      grade: 3,
      title: '归并排序：所有逆序对的下标距离之和',
      desc: '给定长度为 `n` 的整数数组。对于每一对逆序对 `(i, j)`（满足 `i < j` 且 `a[i] > a[j]`），它的距离定义为 `j - i`。\n\n请用归并排序求出所有逆序对的距离之和。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行一个整数，表示所有逆序对的 `j - i` 之和。',
      range: '`1 <= n <= 2500`，`-10^6 <= a[i] <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    long long val;
    long long idx;
};

vector<Node> a, tmp;
long long ans = 0;

void mergeSort(int l, int r) {
    if (l >= r) return;
    int mid = l + (r - l) / 2;
    mergeSort(l, mid);
    mergeSort(mid + 1, r);
    long long leftIdxSum = 0;
    for (int t = l; t <= mid; ++t) leftIdxSum += a[t].idx;
    int i = l, j = mid + 1, k = l;
    while (i <= mid && j <= r) {
        if (a[i].val <= a[j].val) {
            leftIdxSum -= a[i].idx;
            tmp[k++] = a[i++];
        } else {
            long long cnt = mid - i + 1;
            ans += cnt * a[j].idx - leftIdxSum;
            tmp[k++] = a[j++];
        }
    }
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int t = l; t <= r; ++t) a[t] = tmp[t];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    a.resize(n);
    tmp.resize(n);
    for (int i = 0; i < n; ++i) {
        cin >> a[i].val;
        a[i].idx = i;
    }
    mergeSort(0, n - 1);
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '把每个元素和它原始的下标 `idx` 绑定在一个结构体里，一起参与归并排序。',
        '当右半段元素 `a[j]` 小于左半段 `a[i]` 时，它会和 `a[i..mid]` 全部构成逆序对，距离之和是 `sum(a[j].idx - a[t].idx) = cnt * a[j].idx - sum(a[i..mid].idx)`。',
        '提前算好左半段下标总和 `leftIdxSum`，每次取走 `a[i]` 时减去 `a[i].idx`，即可 `O(1)` 维护后缀下标和。',
      ],
      cases: [
        ['典型 4 数', lines(4, '4 2 3 1')],
        ['已升序 0', lines(5, '1 2 3 4 5')],
        ['全相等 0', lines(5, '3 3 3 3 3')],
        ['单元素', lines(1, '8')],
        ['首尾交换', lines(5, '5 2 3 4 1')],
        ['完全逆序 5', lines(5, '5 4 3 2 1')],
        ['含负数', lines(5, '10 -5 0 -10 2')],
        ['两相邻逆序', lines(4, '2 1 4 3')],
        ['随机 15', mk(15, -20, 20)],
        ['随机 40', mk(40, -100, 100)],
        ['重复多 80', mk(80, 0, 5)],
        ['随机 150', mk(150, -500, 500)],
        ['随机 300', mk(300, -1000, 1000)],
        ['两段逆序 500', lines(500, space([...Array.from({ length: 250 }, (_, i) => 500 + i), ...Array.from({ length: 250 }, (_, i) => i)]))],
        ['随机 800', mk(800, -10000, 10000)],
        ['完全逆序 1200', lines(1200, space(Array.from({ length: 1200 }, (_, i) => 1200 - i)))],
        ['随机 1800', mk(1800, -100000, 100000)],
        ['满额 2500 随机', mk(2500, -1000000, 1000000)],
      ],
    });
  }

  {
    const rng = makeRng('merge-count-e');
    const mk = (n, L, R, lo, hi) => lines(`${n} ${L} ${R}`, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'merge-count',
      partNo: 5,
      grade: 3,
      title: '归并排序：区间和落在 [L, R] 内的子数组数',
      desc: '给定一个长度为 `n` 的整数数组（含正负数）以及两个整数 `L`、`R`（`L <= R`）。\n\n请统计有多少个非空连续子数组的元素之和落在闭区间 `[L, R]` 内。使用**前缀和 + 归并排序双指针**即可在 `O(n log n)` 时间内解决。',
      input: '第一行三个整数 `n`、`L`、`R`。\n\n第二行 `n` 个整数。',
      output: '一行一个整数，表示和落在 `[L, R]` 内的连续子数组个数。',
      range: '`1 <= n <= 2500`，`-10^9 <= a[i] <= 10^9`，`-10^{12} <= L <= R <= 10^{12}`。',
      code: `#include <bits/stdc++.h>
using namespace std;

vector<long long> pre, tmp;
long long L, R, ans = 0;

void mergeSort(int l, int r) {
    if (l >= r) return;
    int mid = l + (r - l) / 2;
    mergeSort(l, mid);
    mergeSort(mid + 1, r);
    int lo = mid + 1, hi = mid + 1;
    for (int i = l; i <= mid; ++i) {
        while (lo <= r && pre[lo] - pre[i] < L) ++lo;
        while (hi <= r && pre[hi] - pre[i] <= R) ++hi;
        ans += hi - lo;
    }
    int i = l, j = mid + 1, k = l;
    while (i <= mid && j <= r) {
        if (pre[i] <= pre[j]) tmp[k++] = pre[i++];
        else tmp[k++] = pre[j++];
    }
    while (i <= mid) tmp[k++] = pre[i++];
    while (j <= r) tmp[k++] = pre[j++];
    for (int t = l; t <= r; ++t) pre[t] = tmp[t];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n >> L >> R;
    pre.assign(n + 1, 0);
    tmp.assign(n + 1, 0);
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        pre[i] = pre[i - 1] + x;
    }
    mergeSort(0, n);
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '问题等价于统计满足 `0 <= i < j <= n` 且 `L <= pre[j] - pre[i] <= R` 的下标对 `(i, j)` 的个数。',
        '对前缀和数组 `pre[0..n]` 做归并排序；两半各自有序后，用两个单调指针 `lo` 和 `hi` 分别定位第一个 `pre[lo] - pre[i] >= L` 和第一个 `pre[hi] - pre[i] > R` 的位置。',
        '满足条件的 `j` 的个数就是 `hi - lo`；别忘了归并的范围是 `0` 到 `n`（包含 `pre[0] = 0`）。',
      ],
      cases: [
        ['经典三元素', lines('3 -2 2', '-2 5 -1')],
        ['单元素命中', lines('1 0 0', '0')],
        ['单元素未命中', lines('1 1 5', '-1')],
        ['全零区间含零', lines('4 0 0', '0 0 0 0')],
        ['全正区间', lines('5 3 6', '1 2 3 4 5')],
        ['全负区间', lines('4 -5 -2', '-1 -2 -3 -4')],
        ['L 等于 R 精确值', lines('5 0 0', '1 -1 2 -2 0')],
        ['无满足区间', lines('4 100 200', '1 2 3 4')],
        ['大数防溢出', lines('4 1000000000 3000000000', '1000000000 1000000000 -500000000 1000000000')],
        ['随机 15', mk(15, -5, 5, -10, 10)],
        ['随机 40', mk(40, -20, 20, -20, 20)],
        ['随机 80', mk(80, 0, 50, -50, 50)],
        ['随机 150', mk(150, -100, 100, -100, 100)],
        ['全零 300', lines('300 0 0', space(Array(300).fill(0)))],
        ['随机 500', mk(500, -500, 500, -200, 200)],
        ['随机 900', mk(900, -1000, 1000, -1000, 1000)],
        ['宽区间 1200', mk(1200, -1000000, 1000000, -5000, 5000)],
        ['随机 1600 大值', mk(1600, -100000000, 100000000, -100000000, 100000000)],
        ['全负范围 2000', mk(2000, -100000, -1000, -500, 500)],
        ['满额 2500 极限', mk(2500, -500000000, 500000000, -10000000, 10000000)],
      ],
    });
  }

  // =========================================================================
  // 11. count-sort (Grade 3)
  // =========================================================================
  {
    const rng = makeRng('count-sort');
    const mk = (n) => lines(n, space(rng.arr(n, 0, 100)));
    push({
      parentSlug: 'count-sort',
      partNo: 1,
      grade: 3,
      title: '计数排序：不比较也能排',
      desc: '期末考完，有 `n` 个学生的分数（均为 `0` 到 `100` 之间的整数）。请开 `101` 个桶统计每个分数各有多少人，并按分数从 `0` 到 `100` 逐行输出 `分数 人数`。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个 `0` 到 `100` 之间的整数。',
      output: '固定 `101` 行，第 `i` 行（`0 <= i <= 100`）输出 `i` 和该分数的人数，用空格隔开。',
      range: '`1 <= n <= 5000`，`0 <= score <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    int cnt[101] = {0};
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        ++cnt[x];
    }
    for (int i = 0; i <= 100; ++i) {
        cout << i << ' ' << cnt[i] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '开一个长度为 `101` 的桶数组 `cnt[101]`，全部初始化为 `0`。',
        '每读入一个分数 `x`，直接执行 `++cnt[x]`，无需任何排序或比较。',
        '最后循环 `0` 到 `100`，即使人数为 `0` 也要照常输出。',
      ],
      cases: [
        ['典型 5 人', lines(5, '100 90 90 0 85')],
        ['单人 0 分', lines(1, '0')],
        ['单人满分', lines(1, '100')],
        ['全同分 60', lines(6, '60 60 60 60 60 60')],
        ['高低分各半', lines(10, '0 100 0 100 0 100 0 100 0 100')],
        ['随机 20 人', mk(20)],
        ['随机 80 人', mk(80)],
        ['随机 200 人', mk(200)],
        ['随机 600 人', mk(600)],
        ['随机 1500 人', mk(1500)],
        ['随机 3000 人', mk(3000)],
        ['满额 5000 人', mk(5000)],
      ],
    });
  }

  {
    const rng = makeRng('count-sort-b');
    const mk = (n, k) => lines(`${n} ${k}`, space(rng.arr(n, 0, 100)));
    push({
      parentSlug: 'count-sort',
      partNo: 2,
      grade: 3,
      title: '计数排序：众数与第 k 小分数',
      desc: '给出 `n` 个 `0` 到 `100` 之间的整数分数和整数 `k`。请**不调用排序函数**，用计数排序桶数组求出：\n1. 出现次数最多的分数（众数；并列时取分数较小的）；\n2. 该众数的出现次数；\n3. 把所有分数从小到大排列后的第 `k` 个分数（从 `1` 开始数）。',
      input: '第一行两个整数 `n` 和 `k`。\n\n第二行 `n` 个 `0..100` 的整数。',
      output: '一行三个整数 `mode modeCount kthScore`，用空格隔开。',
      range: '`1 <= k <= n <= 5000`，`0 <= score <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    int cnt[101] = {0};
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        ++cnt[x];
    }
    int mode = 0, modeCnt = -1;
    int pref = 0, kth = 0;
    bool found = false;
    for (int i = 0; i <= 100; ++i) {
        if (cnt[i] > modeCnt) {
            modeCnt = cnt[i];
            mode = i;
        }
        pref += cnt[i];
        if (!found && pref >= k) {
            kth = i;
            found = true;
        }
    }
    cout << mode << ' ' << modeCnt << ' ' << kth << '\\n';
    return 0;
}
`,
      hints: [
        '从 `0` 到 `100` 遍历桶数组：只在 `cnt[i] > modeCnt`（严格大于）时更新众数，自动保证并列取最小。',
        '同时累加前缀和 `pref += cnt[i]`，第一次满足 `pref >= k` 的那个分数 `i` 就是第 `k` 小的分数。',
        '别忘了用 `found` 标记，找到第 `k` 小之后不要再覆盖答案。',
      ],
      cases: [
        ['基本查询', lines('6 4', '80 90 80 70 90 100')],
        ['k=1 最小分', lines('5 1', '100 50 30 90 30')],
        ['k=n 最大分', lines('5 5', '0 20 50 80 100')],
        ['单元素', lines('1 1', '66')],
        ['全相同', lines('7 4', '42 42 42 42 42 42 42')],
        ['众数并列取小', lines('4 2', '99 1 99 1')],
        ['全 0 分', lines('5 5', '0 0 0 0 0')],
        ['随机 20 查 10', mk(20, 10)],
        ['随机 60 查 1', mk(60, 1)],
        ['随机 150 查 75', mk(150, 75)],
        ['随机 500 查 250', mk(500, 250)],
        ['随机 1200 查 999', mk(1200, 999)],
        ['随机 3000 查 1500', mk(3000, 1500)],
        ['满额 5000 查 5000', mk(5000, 5000)],
      ],
    });
  }

  {
    const rng = makeRng('count-sort-c');
    const mk = (n, lo, hi) => lines(n, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'count-sort',
      partNo: 3,
      grade: 3,
      title: '计数排序：含负数的偏移桶统计',
      desc: '气象站记录了 `n` 个整数温度，范围在 `-500` 到 `500` 之间（包含负数！）。\n\n请通过**下标偏移 `+500`** 使用计数桶数组，输出三项统计值：\n1. 不同温度的个数 `distinct`；\n2. 排序后的下中位数（下标 `(n - 1) / 2` 处的值，即第 `floor((n + 1) / 2)` 小的温度）；\n3. 出现频率最高的温度（并列时取温度最低的）。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个 `-500..500` 的整数。',
      output: '一行三个整数 `distinct lowerMedian mode`，用空格隔开。',
      range: '`1 <= n <= 4000`，`-500 <= temp <= 500`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    const int OFFSET = 500;
    int cnt[1001] = {0};
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        ++cnt[x + OFFSET];
    }
    int distinct = 0, mode = -500, modeCnt = -1;
    int target = (n - 1) / 2 + 1;
    int pref = 0, med = 0;
    bool gotMed = false;
    for (int i = 0; i <= 1000; ++i) {
        if (cnt[i] > 0) ++distinct;
        if (cnt[i] > modeCnt) {
            modeCnt = cnt[i];
            mode = i - OFFSET;
        }
        pref += cnt[i];
        if (!gotMed && pref >= target) {
            med = i - OFFSET;
            gotMed = true;
        }
    }
    cout << distinct << ' ' << med << ' ' << mode << '\\n';
    return 0;
}
`,
      hints: [
        'C++ 数组下标不能为负，把所有温度加上 `OFFSET = 500`，范围就映射到 `0..1000`。',
        '输出温度时别忘了减回 `OFFSET`：`i - OFFSET`。',
        '下中位数是排序后第 `(n - 1) / 2 + 1` 小的元素（从 `1` 开始计数）。',
      ],
      cases: [
        ['含负正温度', lines(5, '-10 5 -10 0 20')],
        ['全为负极值', lines(3, '-500 -500 -500')],
        ['单元素', lines(1, '-1')],
        ['偶数个下中位数', lines(4, '10 -10 20 -20')],
        ['边界双极值', lines(4, '-500 500 -500 500')],
        ['全为零', lines(6, '0 0 0 0 0 0')],
        ['众数并列取最小', lines(6, '3 1 3 1 2 2')],
        ['随机 15 个', mk(15, -20, 20)],
        ['随机 50 个', mk(50, -100, 100)],
        ['全负 100 个', mk(100, -500, -1)],
        ['随机 250 个', mk(250, -500, 500)],
        ['窄范围 500 个', mk(500, -5, 5)],
        ['随机 1000 个', mk(1000, -500, 500)],
        ['随机 2000 个', mk(2000, -300, 300)],
        ['随机 3000 个', mk(3000, -500, 500)],
        ['满额 4000 个', mk(4000, -500, 500)],
      ],
    });
  }

  {
    const rng = makeRng('count-sort-d');
    const mk = (n, q, lo, hi) => {
      const a = rng.arr(n, lo, hi);
      const qs = rng.arr(q, 0, 1000);
      return lines(`${n} ${q}`, space(a), ...qs);
    };
    push({
      parentSlug: 'count-sort',
      partNo: 4,
      grade: 3,
      title: '计数排序：分数段排名极速查询',
      desc: '有 `n` 名学生的竞赛分数（范围 `0` 到 `1000`），随后有 `q` 次查询，每次给出一个分数 `x`。\n\n请利用计数桶与**后缀和**，在 `O(1)` 时间内回答每个查询：有多少名学生分数**严格高于 `x`**，以及有多少名学生分数**恰好等于 `x`**。',
      input: '第一行两个整数 `n` 和 `q`。\n\n第二行 `n` 个 `0..1000` 的整数。\n\n接下来 `q` 行，每行一个查询分数 `x`。',
      output: '输出 `q` 行，每行两个整数 `higher exact`，用空格隔开。',
      range: '`1 <= n <= 4000`，`1 <= q <= 500`，`0 <= score, x <= 1000`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q;
    cin >> n >> q;
    int cnt[1005] = {0};
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        ++cnt[x];
    }
    int suf[1005] = {0};
    for (int i = 1000; i >= 0; --i) {
        suf[i] = suf[i + 1] + cnt[i];
    }
    while (q--) {
        int x;
        cin >> x;
        cout << suf[x + 1] << ' ' << cnt[x] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '先统计每个分数的人数 `cnt[x]`。',
        '从 `1000` 倒推到 `0` 计算后缀和 `suf[i] = suf[i + 1] + cnt[i]`，表示 `>= i` 的人数。',
        '查询 `x` 时，严格高于 `x` 的人数就是 `suf[x + 1]`，恰好等于 `x` 的人数是 `cnt[x]`（注意数组大小至少 `1002`）。',
      ],
      cases: [
        ['基本排名查询', lines('5 3', '100 200 200 500 1000', 200, 500, 1000)],
        ['查询不存在分数', lines('4 2', '10 20 30 40', 25, 0)],
        ['单人 0 分', lines('1 2', '0', 0, 1)],
        ['全满分 1000', lines('5 2', '1000 1000 1000 1000 1000', 1000, 999)],
        ['全 0 分', lines('4 2', '0 0 0 0', 0, 1000)],
        ['并列分段', lines('6 3', '300 300 500 500 500 800', 300, 500, 800)],
        ['边界连续查询', lines('5 4', '0 1 500 999 1000', 0, 1, 999, 1000)],
        ['随机 20 查 10', mk(20, 10, 0, 1000)],
        ['随机 60 查 20', mk(60, 20, 200, 800)],
        ['窄分 150 查 30', mk(150, 30, 490, 510)],
        ['随机 300 查 50', mk(300, 50, 0, 1000)],
        ['随机 600 查 80', mk(600, 80, 0, 1000)],
        ['随机 1000 查 120', mk(1000, 120, 0, 1000)],
        ['随机 1500 查 180', mk(1500, 180, 0, 1000)],
        ['随机 2200 查 250', mk(2200, 250, 0, 1000)],
        ['随机 2800 查 320', mk(2800, 320, 0, 1000)],
        ['随机 3400 查 400', mk(3400, 400, 0, 1000)],
        ['满额 4000 查 500', mk(4000, 500, 0, 1000)],
      ],
    });
  }

  {
    const rng = makeRng('count-sort-e');
    const mk = (n, r, lo, hi) => lines(`${n} ${r}`, space(rng.arr(n, lo, hi)));
    push({
      parentSlug: 'count-sort',
      partNo: 5,
      grade: 3,
      title: '计数排序：基数排序第 r 轮后序列',
      desc: '基数排序把计数排序应用到每一位十进制数字上：第 `1` 轮按个位做**稳定计数排序**，第 `2` 轮按十位做稳定计数排序，第 `3` 轮按百位……以此类推。\n\n给定 `n` 个非负整数和轮数 `r`，请模拟完恰好 `r` 轮 LSD 基数排序后输出整个序列。',
      input: '第一行两个整数 `n` 和 `r`。\n\n第二行 `n` 个非负整数。',
      output: '一行 `n` 个整数，表示第 `r` 轮稳定计数排序后的序列。',
      range: '`1 <= n <= 1000`，`1 <= r <= 9`，`0 <= a[i] <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, r;
    cin >> n >> r;
    vector<long long> a(n), tmp(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long exp10 = 1;
    for (int round = 0; round < r; ++round) {
        int cnt[10] = {0};
        for (int i = 0; i < n; ++i) {
            int d = (int)((a[i] / exp10) % 10);
            ++cnt[d];
        }
        for (int d = 1; d < 10; ++d) cnt[d] += cnt[d - 1];
        for (int i = n - 1; i >= 0; --i) {
            int d = (int)((a[i] / exp10) % 10);
            tmp[--cnt[d]] = a[i];
        }
        a.swap(tmp);
        exp10 *= 10;
    }
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << a[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '稳定计数排序三步：统计桶 `cnt[0..9]`、求前缀和得到每种数字的末尾位置、**从后往前**遍历 `a` 填入 `tmp[--cnt[d]]`。',
        '务必从 `n - 1` 倒着遍历到 `0`，否则稳定性会被破坏，前面轮次排好的低位顺序就乱了！',
        '`exp10` 用 `long long` 保存，每轮乘 `10`。',
      ],
      cases: [
        ['1 轮按个位', lines('5 1', '170 45 75 90 2')],
        ['2 轮按十位', lines('5 2', '170 45 75 90 2')],
        ['3 轮完全排好', lines('5 3', '170 45 75 90 2')],
        ['稳定性同位测试', lines('4 1', '32 12 52 2')],
        ['含零', lines('5 2', '0 100 10 1 20')],
        ['单元素', lines('1 9', '1000000000')],
        ['相同十位比个位', lines('4 2', '29 21 25 20')],
        ['轮数超过位数', lines('4 5', '9 1 5 3')],
        ['9 位大数 1 轮', lines('4 1', '987654321 123456789 555555555 111111112')],
        ['9 位大数 9 轮', lines('4 9', '987654321 123456789 555555555 111111112')],
        ['随机 15 跑 2 轮', mk(15, 2, 0, 999)],
        ['随机 30 跑 1 轮', mk(30, 1, 0, 99999)],
        ['随机 60 跑 3 轮', mk(60, 3, 0, 99999)],
        ['随机 120 跑 4 轮', mk(120, 4, 0, 999999)],
        ['随机 200 跑 5 轮', mk(200, 5, 0, 9999999)],
        ['重复多 300 跑 2 轮', mk(300, 2, 100, 199)],
        ['随机 500 跑 6 轮', mk(500, 6, 0, 999999999)],
        ['随机 700 跑 3 轮', mk(700, 3, 0, 1000000000)],
        ['全大数 850 跑 7 轮', mk(850, 7, 100000000, 999999999)],
        ['满额 1000 跑 9 轮', mk(1000, 9, 0, 999999999)],
      ],
    });
  }

  // =========================================================================
  // 12. bit-trick (Grade 4)
  // =========================================================================
  {
    const rng = makeRng('bit-trick');
    push({
      parentSlug: 'bit-trick',
      partNo: 1,
      grade: 4,
      title: '位运算：数一数有几个 1',
      desc: '给定一个非负整数 `n`，请用**位运算**统计它的二进制表示中一共有多少个 `1`（即 popcount / 汉明重量）。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示 `n` 的二进制中 `1` 的个数。',
      range: '`0 <= n <= 10^18`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    unsigned long long n;
    cin >> n;
    int cnt = 0;
    while (n > 0) {
        n &= (n - 1);
        ++cnt;
    }
    cout << cnt << '\\n';
    return 0;
}
`,
      hints: [
        '经典技巧 `n &= (n - 1)` 每次都会消掉 `n` 二进制中最右边的那个 `1`。',
        '循环执行多少次，说明 `n` 里面就有多少个 `1`。',
        '数据上限是 `10^18`，请使用 `unsigned long long` 或 `long long`。',
      ],
      cases: [
        ['零', '0'],
        ['典型 13', '13'],
        ['2 的幂 1024', '1024'],
        ['全 1 值 31', '31'],
        ['最小正数 1', '1'],
        ['交错位 170', '170'],
        ['2^30 - 1', String(1073741823)],
        ['随机中数', String(rng.int(100000, 99999999))],
        ['32 位交错', '2863311530'],
        ['2^50', '1125899906842624'],
        ['59 个 1', '576460752303423487'],
        ['上限 10^18', '1000000000000000000'],
      ],
    });
  }

  {
    const rng = makeRng('bit-trick-b');
    push({
      parentSlug: 'bit-trick',
      partNo: 2,
      grade: 4,
      title: '位运算：最低位 1 与是否 2 的幂',
      desc: '给定 `q` 个非负整数 `n`。对每个 `n`，请利用位运算输出两项结果：\n1. `lowbit(n)`：即 `n` 的二进制中最低位的 `1` 所代表的十进制值（`n = 0` 时为 `0`）；\n2. `n` 是否为 `2` 的非负整数次幂（`1, 2, 4, 8, ...`），是输出 `YES`，否则输出 `NO`（`0` 不是 `2` 的幂）。',
      input: '第一行一个整数 `q`。\n\n接下来 `q` 行，每行一个整数 `n`。',
      output: '输出 `q` 行，每行一个整数和一个字符串（`YES` 或 `NO`），用空格隔开。',
      range: '`1 <= q <= 200`，`0 <= n <= 10^18`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q;
    cin >> q;
    while (q--) {
        unsigned long long n;
        cin >> n;
        unsigned long long lb = (n == 0 ? 0 : (n & (~n + 1)));
        bool isPow2 = (n > 0 && (n & (n - 1)) == 0);
        cout << lb << ' ' << (isPow2 ? "YES" : "NO") << '\\n';
    }
    return 0;
}
`,
      hints: [
        '在有符号 `long long` 或补码下，`n & -n`（无符号下写作 `n & (~n + 1)`）直接取出最低位的 `1`。',
        '一个数 `n` 是 `2` 的幂，当且仅当 `n > 0` 且 `(n & (n - 1)) == 0`。',
        '务必特判 `n = 0`：它的 `lowbit` 是 `0`，且不是 `2` 的幂（`NO`）。',
      ],
      cases: [
        ['零的边界', lines(1, 0)],
        ['最小 2 的幂 1', lines(1, 1)],
        ['普通偶数 12', lines(1, 12)],
        ['三个经典值', lines(3, 0, 8, 10)],
        ['连续 1 到 10', lines(10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10)],
        ['奇数序列', lines(5, 3, 5, 7, 9, 999999999)],
        ['2 的幂附近', lines(6, 63, 64, 65, 1023, 1024, 1025)],
        ['极大 2 的幂', lines(3, '1125899906842624', '288230376151711744', '576460752303423488')],
        ['极大 2 的幂减 1', lines(2, '576460752303423487', '999999999999999999')],
        ['随机 15 组', lines(15, ...Array.from({ length: 15 }, () => rng.int(0, 1000000)))],
        ['随机 30 组含偶数', lines(30, ...Array.from({ length: 30 }, () => rng.int(1, 500000) * 16))],
        ['随机 60 组', lines(60, ...Array.from({ length: 60 }, () => rng.int(0, 1000000000)))],
        ['混合 120 组', lines(120, ...Array.from({ length: 120 }, (_, i) => (i < 50 ? String(BigInt(1) << BigInt(i)) : rng.int(0, 1000000000))))],
        ['满额 200 组极限', lines(200, ...Array.from({ length: 200 }, (_, i) => (i < 60 ? String(BigInt(1) << BigInt(i)) : String(rng.int(1, 1000000000) * 1024))))],
      ],
    });
  }

  {
    const rng = makeRng('bit-trick-c');
    const mk = (pairCount, lo, hi) => {
      const a = new Set();
      while (a.size < pairCount + 2) a.add(rng.int(lo, hi));
      const vals = Array.from(a);
      const singles = [vals[0], vals[1]];
      const arr = [...singles];
      for (let i = 2; i < vals.length; ++i) arr.push(vals[i], vals[i]);
      return lines(arr.length, space(rng.shuffle(arr)));
    };
    push({
      parentSlug: 'bit-trick',
      partNo: 3,
      grade: 4,
      title: '位运算：找出两个只出现一次的数',
      desc: '给定一个长度为 `n`（偶数）的整数数组，其中**恰好有两个不同的数**只出现了一次，其余所有数都恰好出现了两次。\n\n请用异或 `^` 和 `lowbit` 分组的思想，在 `O(n)` 时间和 `O(1)` 额外空间内找出这两个数，并按从小到大的顺序输出。',
      input: '第一行一个偶数 `n`。\n\n第二行 `n` 个整数。',
      output: '一行两个整数，从小到大排列，用空格隔开。',
      range: '`2 <= n <= 2002`，`0 <= a[i] <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<unsigned int> a(n);
    unsigned int x = 0;
    for (int i = 0; i < n; ++i) {
        cin >> a[i];
        x ^= a[i];
    }
    unsigned int diff = x & (~x + 1);
    unsigned int u = 0, v = 0;
    for (int i = 0; i < n; ++i) {
        if (a[i] & diff) u ^= a[i];
        else v ^= a[i];
    }
    if (u > v) swap(u, v);
    cout << u << ' ' << v << '\\n';
    return 0;
}
`,
      hints: [
        '全部元素异或后，成对的数全部抵消，剩下的 `x = u ^ v` 一定是两个目标数的异或值且不为 `0`。',
        '取出 `x` 的最低位 `1`（`diff = x & -x`），说明 `u` 和 `v` 在这一位上一个是 `1`、一个是 `0`。',
        '按 `(a[i] & diff)` 是否为 `0` 把所有数分成两组，分别异或即可单独分离出 `u` 和 `v`。',
      ],
      cases: [
        ['只有两个数', lines(2, '9 3')],
        ['含一对重复', lines(4, '4 1 4 2')],
        ['典型 6 数', lines(6, '1 2 1 3 2 5')],
        ['含 0 作为唯一数', lines(4, '7 0 7 9')],
        ['大数相邻差 1 位', lines(6, '1000000000 999999999 5 5 123 123')],
        ['多对重复 8', lines(8, '10 20 30 40 20 10 50 40')],
        ['0 成对出现', lines(4, '0 8 0 16')],
        ['高位差异', lines(4, '536870912 1 536870912 2')],
        ['随机 10 组', mk(10, 0, 50)],
        ['随机 30 组', mk(30, 0, 200)],
        ['随机 80 组', mk(80, 0, 1000)],
        ['随机 150 组', mk(150, 0, 10000)],
        ['随机 300 组', mk(300, 0, 100000)],
        ['随机 500 组', mk(500, 0, 1000000)],
        ['随机 800 组', mk(800, 0, 100000000)],
        ['满额 1000 组', mk(1000, 0, 1000000000)],
      ],
    });
  }

  {
    const rng = makeRng('bit-trick-d');
    const mk = (q, maxBit) => {
      const rows = [];
      const hi = Math.min(1e15, Math.pow(2, maxBit) - 1);
      for (let i = 0; i < q; ++i) {
        const l = rng.int(0, Math.floor(hi));
        const r = rng.int(l, Math.floor(hi));
        rows.push(`${l} ${r}`);
      }
      return lines(q, ...rows);
    };
    push({
      parentSlug: 'bit-trick',
      partNo: 4,
      grade: 4,
      title: '位运算：区间按位与查询',
      desc: '给定 `q` 次查询，每次给出非负整数区间 `[L, R]`，请计算区间内所有整数连续按位与的结果：`L & (L + 1) & (L + 2) & ... & R`。\n\n区间长度可达 `10^18`，直接循环必定超时，请用**公共二进制前缀**在 `O(log R)` 时间内求解。',
      input: '第一行一个整数 `q`。\n\n接下来 `q` 行，每行两个整数 `L` 和 `R`。',
      output: '输出 `q` 行，每行一个整数，表示区间按位与的结果。',
      range: '`1 <= q <= 200`，`0 <= L <= R <= 10^18`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q;
    cin >> q;
    while (q--) {
        unsigned long long l, r;
        cin >> l >> r;
        int shift = 0;
        while (l < r) {
            l >>= 1;
            r >>= 1;
            ++shift;
        }
        cout << (l << shift) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '只要 `L < R`，说明从 `L` 走到 `R` 至少有一次低位发生 `0 -> 1` 或 `1 -> 0` 的翻转，那些低位按位与后一定变成 `0`。',
        '所以答案就是 `L` 和 `R` 在二进制下的**最长公共前缀**，后面全部补 `0`。',
        '不断把 `l` 和 `r` 同时右移直到 `l == r`，记录右移次数 `shift`，最后输出 `l << shift`。',
      ],
      cases: [
        ['典型 5 到 7', lines(1, '5 7')],
        ['单点相等', lines(1, '42 42')],
        ['跨越 2 的幂', lines(1, '7 8')],
        ['从 0 开始', lines(1, '0 100')],
        ['连续小区间', lines(4, '10 11', '12 15', '16 31', '16 32')],
        ['全 0 单点', lines(1, '0 0')],
        ['高位相同低位不同', lines(3, '1024 1027', '1024 1055', '1023 1024')],
        ['极大单点', lines(1, '1000000000000000000 1000000000000000000')],
        ['极大跨幂', lines(1, '576460752303423487 576460752303423488')],
        ['极大同高位', lines(1, '576460752303423488 1000000000000000000')],
        ['随机 10 组小', mk(10, 10)],
        ['随机 20 组中', mk(20, 20)],
        ['随机 40 组', mk(40, 30)],
        ['随机 60 组', mk(60, 40)],
        ['随机 80 组', mk(80, 48)],
        ['窄大区间 100 组', lines(100, ...Array.from({ length: 100 }, () => { const b = BigInt(rng.int(100000, 999999999)) * BigInt(1000000); return `${b} ${b + BigInt(rng.int(0, 100000))}`; }))],
        ['混合 150 组', mk(150, 49)],
        ['满额 200 组极限', lines(200, ...Array.from({ length: 200 }, (_, i) => (i % 2 === 0 ? `${i} ${1000000000000000000}` : `${BigInt(1000000000000000000) - BigInt(i * 100)} ${1000000000000000000}`)))],
      ],
    });
  }

  {
    const rng = makeRng('bit-trick-e');
    push({
      parentSlug: 'bit-trick',
      partNo: 5,
      grade: 4,
      title: '位运算：统计 1 到 n 二进制 1 的总数',
      desc: '给定 `q` 个询问，每个询问给出非负整数 `n`。请计算从 `1` 到 `n` 的所有整数的二进制表示中，数字 `1` 一共出现了多少次（`n = 0` 时答案为 `0`）。\n\n`n` 最大可达 `10^15`，请按二进制**每一位**的周期规律在 `O(log n)` 时间内求解。',
      input: '第一行一个整数 `q`。\n\n接下来 `q` 行，每行一个整数 `n`。',
      output: '输出 `q` 行，每行一个整数，表示 `1` 到 `n` 中所有二进制 `1` 的总个数。',
      range: '`1 <= q <= 200`，`0 <= n <= 10^15`。',
      code: `#include <bits/stdc++.h>
using namespace std;

unsigned long long countOnes(unsigned long long n) {
    unsigned long long ans = 0;
    for (int k = 0; k < 60; ++k) {
        unsigned long long half = 1ULL << k;
        if (half > n) break;
        unsigned long long period = half << 1;
        unsigned long long total = n + 1;
        ans += (total / period) * half;
        unsigned long long rem = total % period;
        if (rem > half) ans += rem - half;
    }
    return ans;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q;
    cin >> q;
    while (q--) {
        unsigned long long n;
        cin >> n;
        cout << countOnes(n) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '考虑从 `0` 到 `n`（共 `n + 1` 个数）中第 `k` 位（权重 `half = 2^k`）的变化规律。',
        '这一位以 `period = 2^(k + 1)` 为周期循环出现：前半周期全为 `0`，后半周期全为 `1`（恰好 `half` 个 `1`）。',
        '完整周期数 `total / period` 贡献 `(total / period) * half` 个 `1`；剩余部分 `rem = total % period` 若大于 `half`，再补上 `rem - half` 个 `1`。',
      ],
      cases: [
        ['零', lines(1, 0)],
        ['小值 1 与 3', lines(2, 1, 3)],
        ['典型 5', lines(1, 5)],
        ['2 的幂减 1', lines(3, 7, 15, 31)],
        ['1 到 10', lines(10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10)],
        ['2 的幂系列', lines(5, 2, 4, 8, 16, 64)],
        ['100 与 1000', lines(2, 100, 1000)],
        ['10^6 附近', lines(3, 999999, 1000000, 1048575)],
        ['10^9 附近', lines(3, 999999999, 1000000000, 1073741823)],
        ['随机 10 组小', lines(10, ...Array.from({ length: 10 }, () => rng.int(0, 5000)))],
        ['随机 20 组中', lines(20, ...Array.from({ length: 20 }, () => rng.int(1000, 1000000)))],
        ['2^35 到 2^40', lines(3, '34359738367', '34359738368', '1099511627775')],
        ['10^12 附近', lines(2, '999999999999', '1000000000000')],
        ['随机 40 组大', lines(40, ...Array.from({ length: 40 }, () => String(BigInt(rng.int(1, 1000000)) * BigInt(rng.int(1, 1000000)))))],
        ['2^49 边界', lines(2, '562949953421311', '562949953421312')],
        ['随机 80 组', lines(80, ...Array.from({ length: 80 }, () => String(BigInt(rng.int(1, 10000000)) * BigInt(rng.int(1, 10000000)))))],
        ['随机 120 组', lines(120, ...Array.from({ length: 120 }, () => String(BigInt(rng.int(1000, 30000000)) * BigInt(rng.int(1000, 30000000)))))],
        ['随机 160 组', lines(160, ...Array.from({ length: 160 }, () => String(BigInt(rng.int(10000, 31000000)) * BigInt(rng.int(10000, 31000000)))))],
        ['上限 10^15', lines(1, '1000000000000000')],
        ['满额 200 组极限', lines(200, ...Array.from({ length: 200 }, (_, i) => (i === 0 ? '0' : String(BigInt(1000000000000000) - BigInt(i * 1234567)))))],
      ],
    });
  }

  // =========================================================================
  // 13. bigint-add (Grade 4)
  // =========================================================================
  {
    const rng = makeRng('bigint-add');
    const bigNum = (len) => rng.int(1, 9) + rng.str(Math.max(0, len - 1), '0123456789');
    push({
      parentSlug: 'bigint-add',
      partNo: 1,
      grade: 4,
      title: '高精度：两个大数相加',
      desc: '两个非负整数的位数可能达到 `500` 位，远超 `long long` 的范围。\n\n请将它们读作字符串，模拟小学竖式加法从低位到高位逐位相加并处理进位，输出它们的精确和。',
      input: '一行两个非负整数 `a` 和 `b`，用空格隔开（无前导零）。',
      output: '一行一个整数，表示 `a + b`。',
      range: '`a`、`b` 均为非负整数，位数不超过 `500` 位。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b;
    cin >> a >> b;
    string res;
    int i = (int)a.size() - 1, j = (int)b.size() - 1, carry = 0;
    while (i >= 0 || j >= 0 || carry) {
        int s = carry;
        if (i >= 0) s += a[i--] - '0';
        if (j >= 0) s += b[j--] - '0';
        res.push_back(char('0' + (s % 10)));
        carry = s / 10;
    }
    reverse(res.begin(), res.end());
    cout << res << '\\n';
    return 0;
}
`,
      hints: [
        '从字符串末尾（个位）开始同时往前扫，用 `carry` 保存进位。',
        '循环条件要写成 `while (i >= 0 || j >= 0 || carry)`，确保最高位进位（例如 `99 + 1 = 100`）不会丢掉。',
        '最后把结果字符串 `reverse` 回来即可。',
      ],
      cases: [
        ['普通小加法', '123 456'],
        ['连续进位', '999 1'],
        ['含零相加', '0 0'],
        ['一位加零', '0 98765432109876543210'],
        ['超 long long 30 位', '123456789012345678901234567890 987654321098765432109876543210'],
        ['长度悬殊', '1 ' + '9'.repeat(60)],
        ['全 9 加全 9', '9'.repeat(80) + ' ' + '9'.repeat(80)],
        ['随机 50 位', `${bigNum(50)} ${bigNum(45)}`],
        ['随机 120 位', `${bigNum(120)} ${bigNum(120)}`],
        ['随机 250 位', `${bigNum(250)} ${bigNum(249)}`],
        ['400 位连续进位', '9'.repeat(400) + ' 1'],
        ['满额 500 位', `${bigNum(500)} ${bigNum(500)}`],
      ],
    });
  }

  {
    const rng = makeRng('bigint-add-b');
    const bigNum = (len) => rng.int(1, 9) + rng.str(Math.max(0, len - 1), '0123456789');
    push({
      parentSlug: 'bigint-add',
      partNo: 2,
      grade: 4,
      title: '高精度：两个大数相减（支持负数结果）',
      desc: '给定两个非负大整数 `a` 和 `b`（位数不超过 `500` 位，**不保证** `a >= b`）。\n\n请模拟竖式减法输出 `a - b` 的精确值：如果结果为负，则在最前面输出 `-` 号；结果不要有多余的前导零，且 `0` 不能写成 `-0`。',
      input: '一行两个非负整数 `a` 和 `b`，用空格隔开（无前导零）。',
      output: '一行一个整数，表示 `a - b`。',
      range: '`a`、`b` 均为非负整数，位数不超过 `500` 位。',
      code: `#include <bits/stdc++.h>
using namespace std;

bool lessStr(const string& a, const string& b) {
    if (a.size() != b.size()) return a.size() < b.size();
    return a < b;
}

string subGE(const string& a, const string& b) {
    string res;
    int i = (int)a.size() - 1, j = (int)b.size() - 1, borrow = 0;
    while (i >= 0) {
        int d = (a[i--] - '0') - borrow;
        if (j >= 0) d -= (b[j--] - '0');
        if (d < 0) {
            d += 10;
            borrow = 1;
        } else {
            borrow = 0;
        }
        res.push_back(char('0' + d));
    }
    while (res.size() > 1 && res.back() == '0') res.pop_back();
    reverse(res.begin(), res.end());
    return res;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b;
    cin >> a >> b;
    if (a == b) {
        cout << "0\\n";
    } else if (lessStr(a, b)) {
        cout << '-' << subGE(b, a) << '\\n';
    } else {
        cout << subGE(a, b) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '先比较 `a` 和 `b` 的大小（先比长度，长度相等再比字典序）。',
        '如果 `a < b`，就先输出 `-`，然后计算 `b - a`；这样核心减法函数永远保证大数减小数，逻辑最清晰。',
        '减完反转前记得去掉末尾（反转后的开头）多余的 `0`，但至少保留一位（保证 `0` 正常输出）。',
      ],
      cases: [
        ['正差借位', '1000 1'],
        ['负差结果', '123 456'],
        ['相等为零', '98765432109876543210 98765432109876543210'],
        ['零减零', '0 0'],
        ['零减大数', '0 123456789012345678901234567890'],
        ['大数减零', '123456789012345678901234567890 0'],
        ['同长度高位相同', '500000000000000000000001 500000000000000000000000'],
        ['同长度负差 1', '500000000000000000000000 500000000000000000000001'],
        ['连续借位 100 位', '1' + '0'.repeat(100) + ' ' + '9'.repeat(100)],
        ['反向连续借位', '9'.repeat(100) + ' 1' + '0'.repeat(100)],
        ['随机 80 位正差', (() => { const a = bigNum(81), b = bigNum(80); return `${a} ${b}`; })()],
        ['随机 150 位负差', (() => { const a = bigNum(149), b = bigNum(150); return `${a} ${b}`; })()],
        ['随机 300 位', `${bigNum(300)} ${bigNum(300)}`],
        ['满额 500 位', `${bigNum(500)} ${bigNum(500)}`],
      ],
    });
  }

  {
    const rng = makeRng('bigint-add-c');
    const bigNum = (len) => rng.int(1, 9) + rng.str(Math.max(0, len - 1), '0123456789');
    push({
      parentSlug: 'bigint-add',
      partNo: 3,
      grade: 4,
      title: '高精度：两个大数相乘',
      desc: '给定两个非负大整数 `a` 和 `b`（位数均不超过 `250` 位），请模拟竖式乘法输出 `a × b` 的精确值，不要有多余的前导零。',
      input: '一行两个非负整数 `a` 和 `b`，用空格隔开（无前导零）。',
      output: '一行一个整数，表示 `a × b`。',
      range: '`a`、`b` 均为非负整数，位数不超过 `250` 位。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b;
    cin >> a >> b;
    if (a == "0" || b == "0") {
        cout << "0\\n";
        return 0;
    }
    int n = (int)a.size(), m = (int)b.size();
    vector<int> prod(n + m, 0);
    for (int i = n - 1; i >= 0; --i) {
        for (int j = m - 1; j >= 0; --j) {
            prod[i + j + 1] += (a[i] - '0') * (b[j] - '0');
        }
    }
    for (int k = n + m - 1; k > 0; --k) {
        prod[k - 1] += prod[k] / 10;
        prod[k] %= 10;
    }
    int start = 0;
    while (start < n + m - 1 && prod[start] == 0) ++start;
    for (int k = start; k < n + m; ++k) cout << prod[k];
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '只要任意一个数是 `"0"`，直接输出 `"0"` 即可，省去前导零麻烦。',
        '`a[i]` 和 `b[j]` 相乘的结果累加到 `prod[i + j + 1]`。',
        '所有乘法完成后，再从右往左统一处理进位，最后跳过前导零输出。',
      ],
      cases: [
        ['小乘法', '12 34'],
        ['乘以 0', '12345678901234567890 0'],
        ['零乘大数', '0 98765432109876543210'],
        ['乘以 1', '999999999999999999999 1'],
        ['10 的幂', '100000000000 1000000000000'],
        ['99×99', '99 99'],
        ['全 9 短乘', '9999999999 9999999999'],
        ['长度悬殊', '12345 ' + bigNum(50)],
        ['超 long long 25 位', `${bigNum(25)} ${bigNum(25)}`],
        ['随机 40 位', `${bigNum(40)} ${bigNum(35)}`],
        ['随机 70 位', `${bigNum(70)} ${bigNum(70)}`],
        ['全 9 中乘 80 位', '9'.repeat(80) + ' ' + '9'.repeat(80)],
        ['随机 120 位', `${bigNum(120)} ${bigNum(110)}`],
        ['随机 160 位', `${bigNum(160)} ${bigNum(160)}`],
        ['随机 200 位', `${bigNum(200)} ${bigNum(200)}`],
        ['满额 250 位全 9', '9'.repeat(250) + ' ' + '9'.repeat(250)],
      ],
    });
  }

  {
    const rng = makeRng('bigint-add-d');
    const bigNum = (len) => rng.int(1, 9) + rng.str(Math.max(0, len - 1), '0123456789');
    push({
      parentSlug: 'bigint-add',
      partNo: 4,
      grade: 4,
      title: '高精度：大数除以小整数（商与余数）',
      desc: '给定一个非负大整数 `a`（位数不超过 `500` 位）和一个正整数 `b`（`1 <= b <= 10^9`）。\n\n请模拟小学竖式长除法（从最高位往最低位逐位试商），第一行输出**商**，第二行输出**余数**。',
      input: '一行两个整数 `a` 和 `b`，用空格隔开。',
      output: '第一行输出商（无前导零），第二行输出余数。',
      range: '`0 <= a < 10^500`，`1 <= b <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a;
    long long b;
    cin >> a >> b;
    long long rem = 0;
    string q;
    for (size_t i = 0; i < a.size(); ++i) {
        rem = rem * 10 + (a[i] - '0');
        long long d = rem / b;
        rem %= b;
        if (!q.empty() || d != 0) q.push_back(char('0' + d));
    }
    if (q.empty()) q = "0";
    cout << q << '\\n' << rem << '\\n';
    return 0;
}
`,
      hints: [
        '长除法是**从左到右**（高位到低位）扫描字符串 `a`。',
        '每读入一位 `c`，更新 `rem = rem * 10 + (c - \'0\')`，这一位商是 `rem / b`，余数是 `rem % b`。',
        '`rem * 10` 最大约 `10^10`，必须使用 `long long` 存储余数；如果商全为空说明商为 `0`。',
      ],
      cases: [
        ['整除例子', '100 25'],
        ['有余数例子', '12345 7'],
        ['被除数小于除数', '5 100'],
        ['被除数为 0', '0 999999999'],
        ['除以 1', '123456789012345678901234567890 1'],
        ['除以最大 10^9', '1000000000000000000000 1000000000'],
        ['余数最大 b-1', '999999999999999999999999 1000000000'],
        ['商中间含多个 0', '1000000001000000001 100000000'],
        ['随机 30 位除 97', `${bigNum(30)} 97`],
        ['随机 60 位除质数', `${bigNum(60)} 999983`],
        ['随机 100 位', `${bigNum(100)} ${rng.int(1000, 999999)}`],
        ['全 9 共 150 位除 9', '9'.repeat(150) + ' 9'],
        ['全 9 共 150 位除 7', '9'.repeat(150) + ' 7'],
        ['随机 220 位除大数', `${bigNum(220)} ${rng.int(10000000, 999999999)}`],
        ['1 后跟 300 零除 10^9', '1' + '0'.repeat(300) + ' 1000000000'],
        ['随机 380 位', `${bigNum(380)} ${rng.int(100000000, 999999999)}`],
        ['随机 450 位', `${bigNum(450)} 999999937`],
        ['满额 500 位除 999999937', `${bigNum(500)} 999999937`],
      ],
    });
  }

  {
    push({
      parentSlug: 'bigint-add',
      partNo: 5,
      grade: 4,
      title: '高精度：大数阶乘之和（1!+2!+…+n!）',
      desc: '给定正整数 `n`，请使用高精度乘法与高精度加法，精确计算并输出 `1! + 2! + 3! + ... + n!` 的值。\n\n当 `n = 100` 时结果多达 `158` 位，任何内置整型都无法存储。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示 `1! + 2! + ... + n!` 的精确值。',
      range: '`1 <= n <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

void mulSmall(vector<int>& num, int k) {
    int carry = 0;
    for (size_t i = 0; i < num.size(); ++i) {
        int v = num[i] * k + carry;
        num[i] = v % 10;
        carry = v / 10;
    }
    while (carry > 0) {
        num.push_back(carry % 10);
        carry /= 10;
    }
}

void addBig(vector<int>& sum, const vector<int>& cur) {
    int carry = 0;
    size_t n = max(sum.size(), cur.size());
    if (sum.size() < n) sum.resize(n, 0);
    for (size_t i = 0; i < n; ++i) {
        int v = sum[i] + carry + (i < cur.size() ? cur[i] : 0);
        sum[i] = v % 10;
        carry = v / 10;
    }
    while (carry > 0) {
        sum.push_back(carry % 10);
        carry /= 10;
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> cur(1, 1);
    vector<int> sum(1, 0);
    for (int i = 1; i <= n; ++i) {
        mulSmall(cur, i);
        addBig(sum, cur);
    }
    for (int i = (int)sum.size() - 1; i >= 0; --i) cout << sum[i];
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '不需要每次从 `1` 重算 `i!`，只需维护当前项 `cur`：每步执行 `cur = cur * i`（高精度乘小整数），再把 `cur` 累加进 `sum`（高精度加高精度）。',
        '用倒序存储的 `vector<int>`（下标 `0` 存个位）表示大整数，进位可以直接 `push_back` 到末尾。',
        '最后从最高位 `sum.size() - 1` 倒着输出到 `0`。',
      ],
      cases: [
        ['n=1', '1'],
        ['n=3', '3'],
        ['n=5', '5'],
        ['n=10', '10'],
        ['n=2', '2'],
        ['n=4', '4'],
        ['n=7', '7'],
        ['n=15', '15'],
        ['n=20 越 long long', '20'],
        ['n=25', '25'],
        ['n=30', '30'],
        ['n=40', '40'],
        ['n=50', '50'],
        ['n=60', '60'],
        ['n=70', '70'],
        ['n=75', '75'],
        ['n=80', '80'],
        ['n=88', '88'],
        ['n=95', '95'],
        ['上限 n=100', '100'],
      ],
    });
  }

  // =========================================================================
  // 14. vector-dynamic (Grade 4)
  // =========================================================================
  {
    const rng = makeRng('vector-dynamic');
    const mk = (n, m) => {
      const a = rng.arr(n, 1, 1000);
      const ops = [];
      let len = n;
      for (let i = 0; i < m; ++i) {
        const pos = rng.int(1, len + 1);
        const val = rng.int(1, 1000);
        ops.push(`${pos} ${val}`);
        ++len;
      }
      return lines(n, space(a), m, ...ops);
    };
    push({
      parentSlug: 'vector-dynamic',
      partNo: 1,
      grade: 4,
      title: 'vector：往队伍中间插人',
      desc: '初始有一排 `n` 个整数。接下来执行 `m` 次插入操作：每次给出 `pos` 和 `val`，表示把 `val` 插入到当前队伍第 `pos` 个位置之前（若 `pos == 当前长度 + 1`，则插到队尾）。\n\n请使用 `vector::insert` 模拟全部操作后输出最终队伍。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。\n\n第三行一个整数 `m`。\n\n接下来 `m` 行，每行两个整数 `pos` 和 `val`。',
      output: '一行，输出操作结束后的所有元素，用空格隔开。',
      range: '`1 <= n <= 500`，`0 <= m <= 500`，`1 <= pos <= 当前长度 + 1`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; ++i) cin >> v[i];
    int m;
    cin >> m;
    for (int i = 0; i < m; ++i) {
        int pos, val;
        cin >> pos >> val;
        v.insert(v.begin() + (pos - 1), val);
    }
    for (size_t i = 0; i < v.size(); ++i) {
        if (i) cout << ' ';
        cout << v[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '`vector` 下标从 `0` 开始，因此插到 `1`-based 位置 `pos` 对应迭代器 `v.begin() + (pos - 1)`。',
        '当 `pos == v.size() + 1` 时，`v.begin() + v.size()` 恰好等于 `v.end()`，也能合法插在末尾。',
        '操作次数可能为 `0`，此时直接输出原始队伍。',
      ],
      cases: [
        ['中间插两次', lines(4, '1 2 3 4', 2, '2 99', '5 88')],
        ['队首连续插', lines(2, '10 20', 3, '1 5', '1 4', '1 3')],
        ['零次操作', lines(3, '7 8 9', 0)],
        ['单元素尾插', lines(1, '1', 2, '2 2', '3 3')],
        ['全部插在中间', lines(2, '1 9', 4, '2 2', '3 3', '4 4', '5 5')],
        ['随机 5 操 5', mk(5, 5)],
        ['随机 20 操 15', mk(20, 15)],
        ['随机 50 操 40', mk(50, 40)],
        ['随机 100 操 80', mk(100, 80)],
        ['随机 200 操 150', mk(200, 150)],
        ['随机 350 操 300', mk(350, 300)],
        ['满额 500 操 500', mk(500, 500)],
      ],
    });
  }

  {
    const rng = makeRng('vector-dynamic-b');
    const mk = (n, m) => {
      const a = rng.arr(n, 1, 1000);
      const ops = [];
      let len = n;
      for (let i = 0; i < m; ++i) {
        const type = len === 0 ? 1 : rng.pick([1, 1, 2, 3]);
        if (type === 1) {
          ops.push(`1 ${rng.int(1, len + 1)} ${rng.int(1, 1000)}`);
          ++len;
        } else if (type === 2) {
          ops.push(`2 ${rng.int(1, len)}`);
          --len;
        } else {
          ops.push(`3 ${rng.int(1, len)}`);
        }
      }
      return lines(n, space(a), m, ...ops);
    };
    push({
      parentSlug: 'vector-dynamic',
      partNo: 2,
      grade: 4,
      title: 'vector：插删移组合模拟',
      desc: '维护一个动态队伍，初始有 `n` 个整数，依次执行 `m` 条命令：\n- `1 pos val`：在当前第 `pos` 位前插入 `val`（`1 <= pos <= len + 1`）；\n- `2 pos`：删除当前第 `pos` 位元素（`1 <= pos <= len`）；\n- `3 pos`：把当前第 `pos` 位元素移到队伍最前面（`1 <= pos <= len`）。\n\n全部操作完成后输出队伍（如果为空则输出 `EMPTY`）。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数。\n\n第三行一个整数 `m`。\n\n接下来 `m` 行，每行一条操作命令。',
      output: '一行，输出最终队伍（空格隔开），为空输出 `EMPTY`。',
      range: '`1 <= n <= 500`，`0 <= m <= 500`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; ++i) cin >> v[i];
    int m;
    cin >> m;
    for (int i = 0; i < m; ++i) {
        int op, pos;
        cin >> op >> pos;
        if (op == 1) {
            int val;
            cin >> val;
            v.insert(v.begin() + (pos - 1), val);
        } else if (op == 2) {
            v.erase(v.begin() + (pos - 1));
        } else {
            int x = v[pos - 1];
            v.erase(v.begin() + (pos - 1));
            v.insert(v.begin(), x);
        }
    }
    if (v.empty()) {
        cout << "EMPTY\\n";
    } else {
        for (size_t i = 0; i < v.size(); ++i) {
            if (i) cout << ' ';
            cout << v[i];
        }
        cout << '\\n';
    }
    return 0;
}
`,
      hints: [
        '操作 `3`（移到最前）可以拆成三步：先存值 `x = v[pos - 1]`，再 `erase` 该位置，最后 `insert(v.begin(), x)`。',
        '所有操作全部删除后队伍可能为空，别忘了输出 `EMPTY`。',
        '当 `op == 3` 且 `pos == 1` 时，上述三步依然正确，不会改变顺序。',
      ],
      cases: [
        ['三种操作混合', lines(4, '10 20 30 40', 3, '1 3 99', '2 1', '3 4')],
        ['全部删空', lines(2, '5 6', 2, '2 1', '2 1')],
        ['删空后再插入', lines(1, '7', 3, '2 1', '1 1 88', '1 2 99')],
        ['移动队首', lines(3, '1 2 3', 2, '3 1', '3 3')],
        ['移动队尾', lines(5, '1 2 3 4 5', 3, '3 5', '3 5', '3 5')],
        ['零次操作', lines(4, '4 3 2 1', 0)],
        ['连续删首', lines(5, '10 20 30 40 50', 4, '2 1', '2 1', '2 1', '2 1')],
        ['随机 10 操 10', mk(10, 10)],
        ['随机 30 操 30', mk(30, 30)],
        ['随机 80 操 60', mk(80, 60)],
        ['随机 150 操 120', mk(150, 120)],
        ['随机 250 操 200', mk(250, 200)],
        ['随机 400 操 350', mk(400, 350)],
        ['满额 500 操 500', mk(500, 500)],
      ],
    });
  }

  {
    const rng = makeRng('vector-dynamic-c');
    const mk = (k, m) => {
      const ops = [];
      for (let i = 0; i < m; ++i) {
        const t = rng.pick([1, 1, 1, 2, 3, 3]);
        const id = rng.int(1, k);
        if (t === 1) ops.push(`1 ${id} ${rng.int(-1000, 1000)}`);
        else if (t === 2) ops.push(`2 ${id}`);
        else ops.push(`3 ${id} ${rng.int(1, 10)}`);
      }
      return lines(`${k} ${m}`, ...ops);
    };
    push({
      parentSlug: 'vector-dynamic',
      partNo: 3,
      grade: 4,
      title: 'vector：二维动态队列管理',
      desc: '用 `vector<vector<int>>` 维护 `k` 个初始为空的动态列表（编号 `1` 到 `k`），依次执行 `m` 条操作：\n- `1 id x`：向第 `id` 个列表末尾追加整数 `x`；\n- `2 id`：若第 `id` 个列表非空，删除其末尾元素；若为空则忽略；\n- `3 id idx`：查询第 `id` 个列表的第 `idx` 个元素（从 `1` 开始），若越界则输出 `NONE`。',
      input: '第一行两个整数 `k` 和 `m`。\n\n接下来 `m` 行，每行一条操作命令。',
      output: '对每条类型 `3` 的查询命令输出一行结果（对应整数或 `NONE`）。',
      range: '`1 <= k <= 500`，`1 <= m <= 800`，`-10^6 <= x <= 10^6`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int k, m;
    cin >> k >> m;
    vector<vector<int>> buckets(k + 1);
    for (int i = 0; i < m; ++i) {
        int op, id;
        cin >> op >> id;
        if (op == 1) {
            int x;
            cin >> x;
            buckets[id].push_back(x);
        } else if (op == 2) {
            if (!buckets[id].empty()) buckets[id].pop_back();
        } else {
            int idx;
            cin >> idx;
            if (idx >= 1 && idx <= (int)buckets[id].size()) {
                cout << buckets[id][idx - 1] << '\\n';
            } else {
                cout << "NONE\\n";
            }
        }
    }
    return 0;
}
`,
      hints: [
        '使用 `vector<vector<int>> buckets(k + 1);`，每个列表都可以独立动态扩缩容。',
        '执行 `pop_back()` 前一定要先判断 `!buckets[id].empty()`，防止空容器弹出导致运行时错误。',
        '查询时严格判断 `1 <= idx && idx <= buckets[id].size()`，越界输出 `NONE`。',
      ],
      cases: [
        ['基本增删查', lines('2 6', '1 1 10', '1 1 20', '3 1 2', '2 1', '3 1 2', '3 2 1')],
        ['空队列弹出忽略', lines('1 3', '2 1', '1 1 99', '3 1 1')],
        ['负索引与超界', lines('2 4', '1 2 -5', '3 2 0', '3 2 1', '3 2 2')],
        ['无删除纯查', lines('3 5', '1 1 1', '1 3 3', '3 1 1', '3 2 1', '3 3 1')],
        ['反复压入弹出', lines('1 6', '1 1 5', '2 1', '1 1 8', '1 1 9', '3 1 1', '3 1 2')],
        ['含负数与零', lines('2 5', '1 1 0', '1 1 -1000000', '3 1 1', '3 1 2', '3 2 1')],
        ['多桶隔离', lines('4 7', '1 4 40', '1 1 10', '1 2 20', '2 4', '3 4 1', '3 1 1', '3 2 1')],
        ['随机 5 桶 20 操', mk(5, 20)],
        ['随机 10 桶 40 操', mk(10, 40)],
        ['单桶集中 1 桶 80 操', mk(1, 80)],
        ['随机 30 桶 120 操', mk(30, 120)],
        ['随机 80 桶 200 操', mk(80, 200)],
        ['随机 150 桶 300 操', mk(150, 300)],
        ['随机 300 桶 450 操', mk(300, 450)],
        ['随机 400 桶 600 操', mk(400, 600)],
        ['满额 500 桶 800 操', mk(500, 800)],
      ],
    });
  }

  {
    const rng = makeRng('vector-dynamic-d');
    const mk = (n, m) => {
      const a = rng.arr(n, -1000, 1000);
      const ops = [];
      for (let i = 0; i < m; ++i) {
        const t = rng.pick([1, 2, 3]);
        if (t === 1) {
          let l = rng.int(1, n), r = rng.int(1, n);
          if (l > r) { const tmp = l; l = r; r = tmp; }
          ops.push(`1 ${l} ${r}`);
        } else if (t === 2) {
          ops.push(`2 ${rng.int(0, n * 3)}`);
        } else {
          let l = rng.int(1, n), r = rng.int(1, n);
          if (l > r) { const tmp = l; l = r; r = tmp; }
          ops.push(`3 ${l} ${r} ${rng.int(0, (r - l + 1) * 2)}`);
        }
      }
      return lines(`${n} ${m}`, space(a), ...ops);
    };
    push({
      parentSlug: 'vector-dynamic',
      partNo: 4,
      grade: 4,
      title: 'vector：区间翻转与循环旋转',
      desc: '给定一个长度为 `n` 的 `vector`，依次执行 `m` 次区间变换操作（下标从 `1` 开始）：\n- `1 l r`：将子区间 `[l, r]` 原地翻转（`reverse`）；\n- `2 k`：将整个数组**循环右移** `k` 位（`k` 可能大于 `n`）；\n- `3 l r k`：将子区间 `[l, r]` **循环左移** `k` 位（`k` 可能大于区间长度）。\n\n全部操作结束后输出最终数组。',
      input: '第一行两个整数 `n` 和 `m`。\n\n第二行 `n` 个整数。\n\n接下来 `m` 行，每行一条操作命令。',
      output: '一行 `n` 个整数，用空格隔开。',
      range: '`1 <= n <= 500`，`0 <= m <= 400`，`0 <= k <= 10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<int> v(n);
    for (int i = 0; i < n; ++i) cin >> v[i];
    for (int i = 0; i < m; ++i) {
        int op;
        cin >> op;
        if (op == 1) {
            int l, r;
            cin >> l >> r;
            reverse(v.begin() + (l - 1), v.begin() + r);
        } else if (op == 2) {
            long long k;
            cin >> k;
            k %= n;
            if (k > 0) rotate(v.begin(), v.begin() + (n - (int)k), v.end());
        } else {
            int l, r;
            long long k;
            cin >> l >> r >> k;
            int len = r - l + 1;
            k %= len;
            if (k > 0) rotate(v.begin() + (l - 1), v.begin() + (l - 1) + (int)k, v.begin() + r);
        }
    }
    for (int i = 0; i < n; ++i) {
        if (i) cout << ' ';
        cout << v[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        'STL 迭代器都是左闭右开 `[begin, end)`，所以 `1`-based 闭区间 `[l, r]` 对应 `[v.begin() + l - 1, v.begin() + r)`。',
        '循环移位前一定要对长度取模 `k %= len`（否则 `k` 高达 `10^9` 会超时或越界）。',
        '`rotate(first, middle, last)` 把 `[middle, last)` 移到前面，实现循环左移 `k` 位只需传 `middle = first + k`。',
      ],
      cases: [
        ['区间翻转', lines('5 2', '1 2 3 4 5', '1 2 4', '1 1 5')],
        ['循环右移', lines('5 1', '1 2 3 4 5', '2 2')],
        ['子区间循环左移', lines('6 1', '1 2 3 4 5 6', '3 2 5 1')],
        ['三种操作混合', lines('6 3', '10 20 30 40 50 60', '1 1 3', '2 8', '3 2 6 3')],
        ['超大 k 取模', lines('4 2', '1 2 3 4', '2 1000000001', '3 1 4 1000000003')],
        ['k 为 0 不变', lines('5 2', '9 8 7 6 5', '2 0', '3 2 4 0')],
        ['单元素数组', lines('1 3', '42', '1 1 1', '2 999', '3 1 1 500')],
        ['翻转单点', lines('4 2', '1 2 3 4', '1 3 3', '3 2 2 10')],
        ['随机 10 操 10', mk(10, 10)],
        ['随机 20 操 20', mk(20, 20)],
        ['随机 40 操 35', mk(40, 35)],
        ['随机 80 操 60', mk(80, 60)],
        ['随机 120 操 90', mk(120, 90)],
        ['随机 200 操 140', mk(200, 140)],
        ['随机 280 操 200', mk(280, 200)],
        ['随机 360 操 260', mk(360, 260)],
        ['随机 440 操 330', mk(440, 330)],
        ['满额 500 操 400', mk(500, 400)],
      ],
    });
  }

  {
    const rng = makeRng('vector-dynamic-e');
    push({
      parentSlug: 'vector-dynamic',
      partNo: 5,
      grade: 4,
      title: 'vector：约瑟夫环动态淘汰模拟',
      desc: '有 `n` 个人围成一圈，编号依次为 `1` 到 `n`。从第 `1` 个人开始顺时针报数，每数到第 `k` 个人就将其淘汰出圈，然后从他的下一个人重新从 `1` 开始报数，直到只剩最后 `1` 个人。\n\n请用 `vector::erase` 和取模定位，输出两行：\n- 第一行：第 `p` 个被淘汰的人的编号；\n- 第二行：最后幸存者的编号。',
      input: '一行三个整数 `n`、`k`、`p`，用空格隔开。',
      output: '第一行输出第 `p` 个被淘汰者的编号；\n\n第二行输出最后幸存者的编号。',
      range: '`2 <= n <= 3000`，`1 <= k <= 10^9`，`1 <= p <= n - 1`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, p;
    long long k;
    cin >> n >> k >> p;
    vector<int> v(n);
    for (int i = 0; i < n; ++i) v[i] = i + 1;
    int pos = 0, pthOut = -1;
    for (int step = 1; step <= n - 1; ++step) {
        pos = (int)((pos + k - 1) % (long long)v.size());
        int removed = v[pos];
        if (step == p) pthOut = removed;
        v.erase(v.begin() + pos);
        if (pos == (int)v.size()) pos = 0;
    }
    cout << pthOut << '\\n' << v[0] << '\\n';
    return 0;
}
`,
      hints: [
        '当前站在 `pos`（从 `0` 开始），数 `k` 个人后落到的位置是 `pos = (pos + k - 1) % v.size()`。',
        '`v.erase(v.begin() + pos)` 删除后，原来后面的人会自动前移到 `pos`，所以无需再加 `1`；若删的是最后一个，记得把 `pos` 置回 `0`。',
        '`k` 高达 `10^9`，必须先用 `long long` 计算 `pos + k - 1` 再对 `v.size()` 取模。',
      ],
      cases: [
        ['经典 5 人步长 2', '5 2 3'],
        ['两人报数 1', '2 1 1'],
        ['经典 7 人步长 3', '7 3 1'],
        ['报数 1 依次出局', '10 1 7'],
        ['步长等于人数', '6 6 2'],
        ['步长极大取模', '10 1000000000 5'],
        ['最后一位被淘汰', '8 3 7'],
        ['12 人步长 5', '12 5 6'],
        ['30 人步长 7', '30 7 15'],
        ['50 人步长 2', '50 2 25'],
        ['100 人步长 13', '100 13 50'],
        ['200 人步长 1000000', '200 1000000 100'],
        ['400 人步长 999999937', '400 999999937 200'],
        ['随机 600 人', `600 ${rng.int(1, 5000)} ${rng.int(1, 599)}`],
        ['随机 900 人', `900 ${rng.int(1, 10000000)} ${rng.int(1, 899)}`],
        ['随机 1200 人', `1200 ${rng.int(1, 100000000)} ${rng.int(1, 1199)}`],
        ['1500 人步长 2', '1500 2 1499'],
        ['2000 人大步长', `2000 ${rng.int(100000, 1000000000)} 1000`],
        ['2500 人步长 17', '2500 17 1234'],
        ['满额 3000 人极限', '3000 999999999 2999'],
      ],
    });
  }

  // =========================================================================
  // 15. map-count (Grade 4)
  // =========================================================================
  {
    const rng = makeRng('map-count');
    const mkWords = (n, vocab) => lines(n, space(Array.from({ length: n }, () => rng.pick(vocab))));
    const vocabSmall = ['apple', 'banana', 'cherry', 'date', 'fig', 'grape', 'kiwi', 'lemon'];
    const vocabMed = Array.from({ length: 40 }, (_, i) => `w${String(i).padStart(2, '0')}${rng.str(3)}`);
    push({
      parentSlug: 'map-count',
      partNo: 1,
      grade: 4,
      title: 'map：数一数每个词出现几次',
      desc: '给定 `n` 个仅由小写字母和数字组成的单词，请使用 `map<string, int>` 统计每个单词出现的次数，并按**字典序从小到大**输出 `单词 次数`。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个单词，用空格隔开。',
      output: '每个不同的单词输出一行：`word count`，按字典序升序排列。',
      range: '`1 <= n <= 2000`，单词长度不超过 `15`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    map<string, int> cnt;
    for (int i = 0; i < n; ++i) {
        string w;
        cin >> w;
        ++cnt[w];
    }
    for (auto it = cnt.begin(); it != cnt.end(); ++it) {
        cout << it->first << ' ' << it->second << '\\n';
    }
    return 0;
}
`,
      hints: [
        '`std::map` 的键默认按字典序从小到大自动有序。',
        '执行 `++cnt[w]` 时，如果 `w` 之前没出现过，会自动以默认值 `0` 插入再加 `1`。',
        '用迭代器或范围 `for` 遍历 `cnt` 即可直接按顺序输出。',
      ],
      cases: [
        ['水果词频', lines(5, 'apple banana apple cherry banana')],
        ['单个词', lines(1, 'hello')],
        ['全部相同', lines(4, 'cat cat cat cat')],
        ['全部不同逆序', lines(4, 'zoo yam box ant')],
        ['前缀相近词', lines(5, 'ab a abc ab a')],
        ['随机 15 词', mkWords(15, vocabSmall)],
        ['随机 50 词', mkWords(50, vocabSmall)],
        ['随机 150 词', mkWords(150, vocabMed)],
        ['随机 400 词', mkWords(400, vocabMed)],
        ['随机 800 词', mkWords(800, vocabMed)],
        ['随机 1200 词', mkWords(1200, vocabMed)],
        ['满额 2000 词', mkWords(2000, vocabMed)],
      ],
    });
  }

  {
    const rng = makeRng('map-count-b');
    const vocab = Array.from({ length: 50 }, () => rng.str(rng.int(2, 6)));
    const mk = (n, k, pool = vocab) => lines(`${n} ${k}`, space(Array.from({ length: n }, () => rng.pick(pool))));
    push({
      parentSlug: 'map-count',
      partNo: 2,
      grade: 4,
      title: 'map：词频排行榜前 k 名',
      desc: '读入 `n` 个单词和整数 `k`。用 `map` 统计每个词出现的次数后，按以下规则排序：\n1. 出现次数多的排在前面；\n2. 次数相同时，字典序小的排在前面。\n\n输出前 `min(k, 不同单词数)` 名，每行 `word count`。',
      input: '第一行两个整数 `n` 和 `k`。\n\n第二行 `n` 个单词，用空格隔开。',
      output: '输出 `min(k, 不同单词数)` 行，每行 `word count`。',
      range: '`1 <= n <= 2000`，`1 <= k <= 100`。',
      code: `#include <bits/stdc++.h>
using namespace std;

bool cmp(const pair<string, int>& a, const pair<string, int>& b) {
    if (a.second != b.second) return a.second > b.second;
    return a.first < b.first;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    map<string, int> cnt;
    for (int i = 0; i < n; ++i) {
        string w;
        cin >> w;
        ++cnt[w];
    }
    vector<pair<string, int>> items(cnt.begin(), cnt.end());
    sort(items.begin(), items.end(), cmp);
    int lim = min(k, (int)items.size());
    for (int i = 0; i < lim; ++i) {
        cout << items[i].first << ' ' << items[i].second << '\\n';
    }
    return 0;
}
`,
      hints: [
        '`map` 只能按键有序，不能直接按值排序。',
        '把 `map` 里的所有键值对拷贝进 `vector<pair<string, int>> items(cnt.begin(), cnt.end());`。',
        '用自定义比较函数对 `items` 排序：先比 `second` 降序，相等再比 `first` 升序。',
      ],
      cases: [
        ['基本前 2 名', lines('6 2', 'cat dog cat bird dog cat')],
        ['频次并列按字典序', lines('4 3', 'pear apple pear apple')],
        ['k 大于不同词数', lines('3 10', 'one two one')],
        ['单个词', lines('1 1', 'solo')],
        ['全同词', lines('5 2', 'ok ok ok ok ok')],
        ['全频次为 1', lines('5 3', 'e b d a c')],
        ['前三各不同频', lines('9 3', 'c c c b b a a a a')],
        ['随机 20 取 5', mk(20, 5, ['red', 'blue', 'green', 'yellow', 'pink', 'gray'])],
        ['随机 60 取 8', mk(60, 8)],
        ['随机 150 取 15', mk(150, 15)],
        ['随机 400 取 20', mk(400, 20)],
        ['随机 800 取 30', mk(800, 30)],
        ['随机 1400 取 40', mk(1400, 40)],
        ['满额 2000 取 50', mk(2000, 50)],
      ],
    });
  }

  {
    const rng = makeRng('map-count-c');
    const names = Array.from({ length: 25 }, (_, i) => `u${i + 1}`);
    const mk = (m, pool = names) => {
      const ops = [];
      for (let i = 0; i < m; ++i) {
        const t = rng.pick(['ADD', 'ADD', 'SET', 'QUERY', 'BEST']);
        if (t === 'ADD') ops.push(`ADD ${rng.pick(pool)} ${rng.int(-100, 100)}`);
        else if (t === 'SET') ops.push(`SET ${rng.pick(pool)} ${rng.int(-200, 200)}`);
        else if (t === 'QUERY') ops.push(`QUERY ${rng.pick(pool)}`);
        else ops.push('BEST');
      }
      return lines(m, ...ops);
    };
    push({
      parentSlug: 'map-count',
      partNo: 3,
      grade: 4,
      title: 'map：动态积分榜单与极值查询',
      desc: '用 `map<string, long long>` 维护选手积分（仅当执行过 `ADD` 或 `SET` 后，选手才算“已登记”；`QUERY` 一个未登记的选手只输出 `0`，**不要**因此把它插入榜单！）。\n\n依次处理 `m` 条命令：\n- `ADD name delta`：给 `name` 增加 `delta` 分（可为负数）；\n- `SET name val`：把 `name` 的积分直接设为 `val`；\n- `QUERY name`：输出 `name` 当前积分（未登记输出 `0`）；\n- `BEST`：输出当前最高分选手的 `name score`（并列取字典序最小；若无任何已登记选手输出 `NONE`）。',
      input: '第一行一个整数 `m`。\n\n接下来 `m` 行，每行一条命令。',
      output: '对每条 `QUERY` 和 `BEST` 命令输出一行结果。',
      range: '`1 <= m <= 500`，分值变化绝对值不超过 `10^9`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m;
    cin >> m;
    map<string, long long> mp;
    for (int i = 0; i < m; ++i) {
        string cmd;
        cin >> cmd;
        if (cmd == "ADD") {
            string name;
            long long delta;
            cin >> name >> delta;
            mp[name] += delta;
        } else if (cmd == "SET") {
            string name;
            long long val;
            cin >> name >> val;
            mp[name] = val;
        } else if (cmd == "QUERY") {
            string name;
            cin >> name;
            auto it = mp.find(name);
            cout << (it == mp.end() ? 0LL : it->second) << '\\n';
        } else {
            if (mp.empty()) {
                cout << "NONE\\n";
            } else {
                auto best = mp.begin();
                for (auto it = mp.begin(); it != mp.end(); ++it) {
                    if (it->second > best->second) best = it;
                }
                cout << best->first << ' ' << best->second << '\\n';
            }
        }
    }
    return 0;
}
`,
      hints: [
        '查询未登记选手时务必使用 `mp.find(name)`，如果直接写 `mp[name]` 会悄悄把该选手以 `0` 分插入 `map`！',
        '如果全员都是负分，这时未登记的人不能误当 `0` 分榜首，这就是为什么 `QUERY` 不能插入元素。',
        '`map` 已经按字典序从小到大排列，遍历找最大值时只在 `it->second > best->second`（严格大于）时更新即可。',
      ],
      cases: [
        ['基本增查最值', lines(5, 'ADD alice 10', 'ADD bob 20', 'BEST', 'QUERY charlie', 'BEST')],
        ['空榜单查 BEST', lines(2, 'BEST', 'QUERY nobody')],
        ['全员负分陷阱', lines(4, 'ADD bob -5', 'QUERY alice', 'BEST', 'ADD alice -3')],
        ['同分取字典序小', lines(4, 'SET zoe 50', 'SET amy 50', 'SET bob 50', 'BEST')],
        ['SET 覆盖旧分', lines(5, 'ADD tom 100', 'SET tom -10', 'ADD sam -20', 'BEST', 'QUERY tom')],
        ['负增量扣分', lines(5, 'SET a 10', 'ADD a -25', 'SET b -5', 'BEST', 'QUERY a')],
        ['超大积分防溢出', lines(4, 'ADD x 1000000000', 'ADD x 1000000000', 'ADD x 1000000000', 'BEST')],
        ['先查后加', lines(4, 'QUERY k', 'BEST', 'ADD k 0', 'BEST')],
        ['随机 15 操', mk(15, ['a', 'b', 'c', 'd'])],
        ['随机 40 操', mk(40, names.slice(0, 8))],
        ['随机 80 操', mk(80, names.slice(0, 12))],
        ['随机 150 操', mk(150, names.slice(0, 16))],
        ['随机 240 操', mk(240, names.slice(0, 20))],
        ['随机 330 操', mk(330, names)],
        ['随机 420 操', mk(420, names)],
        ['满额 500 操', mk(500, names)],
      ],
    });
  }

  {
    const rng = makeRng('map-count-d');
    const makeAnag = (groups, groupMax, wordLen) => {
      const words = [];
      for (let g = 0; g < groups; ++g) {
        const base = rng.str(wordLen);
        const cnt = rng.int(1, groupMax);
        for (let i = 0; i < cnt; ++i) {
          words.push(rng.shuffle(base.split('')).join(''));
        }
      }
      return lines(words.length, space(rng.shuffle(words)));
    };
    push({
      parentSlug: 'map-count',
      partNo: 4,
      grade: 4,
      title: 'map：字母异位词（变位词）分组',
      desc: '如果两个单词包含完全相同的字母且每个字母出现次数也相同（只是顺序不同），它们就互为**字母异位词**（例如 `eat`、`tea`、`ate`）。\n\n给定 `n` 个小写单词（可以重复出现），请按异位词把它们分组，并输出：\n- 第一行：不同异位词组的**组数**；\n- 第二行：**最大组**中包含的单词个数；\n- 第三行：该最大组中所有单词按字典序升序排列输出（若多个组同为最大，选字典序最小代表词所在的那个组——即排序后最小单词字典序最小的组）。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个小写单词，用空格隔开。',
      output: '输出三行：组数、最大组大小、最大组全部单词（字典序升序，空格隔开）。',
      range: '`1 <= n <= 1500`，单词长度不超过 `12`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    map<string, vector<string>> groups;
    for (int i = 0; i < n; ++i) {
        string w;
        cin >> w;
        string key = w;
        sort(key.begin(), key.end());
        groups[key].push_back(w);
    }
    size_t bestSize = 0;
    string bestFirst;
    vector<string> bestVec;
    for (auto it = groups.begin(); it != groups.end(); ++it) {
        vector<string>& vec = it->second;
        sort(vec.begin(), vec.end());
        if (vec.size() > bestSize || (vec.size() == bestSize && vec[0] < bestFirst)) {
            bestSize = vec.size();
            bestFirst = vec[0];
            bestVec = vec;
        }
    }
    cout << groups.size() << '\\n';
    cout << bestSize << '\\n';
    for (size_t i = 0; i < bestVec.size(); ++i) {
        if (i) cout << ' ';
        cout << bestVec[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '把每个单词复制一份后按字母排序，得到规范化键 `key`——互为异位词的单词排序后一定得到完全相同的 `key`。',
        '用 `map<string, vector<string>> groups` 把同一组的所有原词收集起来。',
        '别忘了对每一组内的 `vector<string>` 排序后，再比较组大小及最小原词 `vec[0]`。',
      ],
      cases: [
        ['经典三组', lines(6, 'eat tea tan ate nat bat')],
        ['单个词', lines(1, 'hello')],
        ['全互为异位词', lines(4, 'abc bca cab acb')],
        ['大小并列比最小词', lines(4, 'dog god cat act')],
        ['含重复单词', lines(5, 'aa aa bb bb bb')],
        ['不同长度混杂', lines(5, 'a aa aaa ab ba')],
        ['全是单字母', lines(6, 'z a m a z a')],
        ['无任何异位词', lines(4, 'one two six ten')],
        ['随机 5 组短词', makeAnag(5, 4, 3)],
        ['随机 8 组 4 字', makeAnag(8, 5, 4)],
        ['随机 15 组 5 字', makeAnag(15, 6, 5)],
        ['随机 25 组 5 字', makeAnag(25, 6, 5)],
        ['随机 40 组 6 字', makeAnag(40, 6, 6)],
        ['随机 60 组 6 字', makeAnag(60, 7, 6)],
        ['随机 80 组 7 字', makeAnag(80, 7, 7)],
        ['随机 100 组 8 字', makeAnag(100, 8, 8)],
        ['大量重复 120 组 4 字', makeAnag(120, 8, 4)],
        ['大规模 150 组 6 字', makeAnag(150, 10, 6)],
      ],
    });
  }

  {
    const rng = makeRng('map-count-e');
    const mk = (q, lo, hi) => {
      const ops = [];
      for (let i = 0; i < q; ++i) {
        const t = rng.pick([1, 1, 1, 2, 3, 3]);
        ops.push(`${t} ${rng.int(lo, hi)}`);
      }
      return lines(q, ...ops);
    };
    push({
      parentSlug: 'map-count',
      partNo: 5,
      grade: 4,
      title: 'map：有序多重集合最近邻居查询',
      desc: '用有序 `map<long long, int>` 维护一个可重复的整数集合（值记录出现次数），依次处理 `q` 条操作：\n- `1 x`：向集合插入一个 `x`；\n- `2 x`：若集合中有 `x`，删除**一个** `x`（若不存在则忽略）；\n- `3 x`：查询集合中所有元素与 `x` 的最小绝对差 `min |y - x|`；若集合为空输出 `-1`。\n\n本题充分发挥 `std::map` 有序性与 `lower_bound` 的 `O(log n)` 查找优势。',
      input: '第一行一个整数 `q`。\n\n接下来 `q` 行，每行两个整数 `op` 和 `x`。',
      output: '对每条类型 `3` 的查询输出一行结果。',
      range: '`1 <= q <= 1500`，`-10^{12} <= x <= 10^{12}`。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q;
    cin >> q;
    map<long long, int> mp;
    for (int i = 0; i < q; ++i) {
        int op;
        long long x;
        cin >> op >> x;
        if (op == 1) {
            mp[x] += 1;
        } else if (op == 2) {
            auto it = mp.find(x);
            if (it != mp.end()) {
                if (--it->second == 0) mp.erase(it);
            }
        } else {
            if (mp.empty()) {
                cout << -1 << '\\n';
            } else {
                auto it = mp.lower_bound(x);
                long long ans = (1LL << 62);
                if (it != mp.end()) ans = min(ans, it->first - x);
                if (it != mp.begin()) {
                    --it;
                    ans = min(ans, x - it->first);
                }
                cout << ans << '\\n';
            }
        }
    }
    return 0;
}
`,
      hints: [
        '删除元素时，次数减到 `0` 必须立刻调用 `mp.erase(it)`，否则这个“空键”会干扰后续最近邻居查询！',
        '查询 `x` 的最近邻居时，调用 `it = mp.lower_bound(x)` 找到第一个 `>= x` 的元素。',
        '距离 `x` 最近的只可能是 `it`（右边第一个 `>= x`）或者 `--it`（左边最后一个 `< x`），两个都判一下取最小值即可。',
      ],
      cases: [
        ['基本插删查', lines(6, '3 5', '1 10', '1 3', '3 6', '2 3', '3 6')],
        ['重复元素只删一个', lines(5, '1 7', '1 7', '2 7', '3 7', '2 7')],
        ['删空后再查', lines(4, '1 100', '2 100', '3 100', '3 -5')],
        ['删除不存在值', lines(4, '1 20', '2 99', '3 25', '3 15')],
        ['负数范围最近邻', lines(5, '1 -100', '1 -50', '3 -70', '3 -200', '3 0')],
        ['超大值防溢出', lines(4, '1 -1000000000000', '1 1000000000000', '3 0', '3 -999999999999')],
        ['恰好命中集合元素', lines(4, '1 1', '1 10', '1 100', '3 10')],
        ['比所有元素都小', lines(3, '1 50', '1 80', '3 10')],
        ['比所有元素都大', lines(3, '1 50', '1 80', '3 200')],
        ['随机 15 操', mk(15, -20, 20)],
        ['随机 40 操', mk(40, -100, 100)],
        ['窄域重复 80 操', mk(80, 0, 10)],
        ['随机 150 操', mk(150, -1000, 1000)],
        ['随机 300 操', mk(300, -10000, 10000)],
        ['随机 500 操', mk(500, -1000000, 1000000)],
        ['随机 700 操', mk(700, -1000000000, 1000000000)],
        ['窄域重复 900 操', mk(900, -5, 5)],
        ['大值 1100 操', mk(1100, -100000000000, 100000000000)],
        ['随机 1300 操', mk(1300, -1000000000000, 1000000000000)],
        ['满额 1500 操极限', mk(1500, -1000000000000, 1000000000000)],
      ],
    });
  }

  return out;
}

module.exports = build;

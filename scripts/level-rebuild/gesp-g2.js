'use strict';

const { makeProblem, makeRng } = require('./lib');

function addLevel1(out) {
  // =========================================================================
  // 1. g2-array-basic-1 (数组遍历与极值进阶)
  // =========================================================================
  {
    const rng = makeRng('g2-array-basic-1');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-1', partNo: 1, grade: 2,
      title: '数组遍历与极值进阶：严格次大值查找',
      desc: '给定一个包含 `n` 个整数的序列，请你找出其中**严格次大**的整数——也就是在所有**小于最大值**的元素中最大的那个值。\n\n如果序列中所有元素都相等（或 `n = 1`），则不存在严格次大值，输出 `NONE`。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。',
      output: '如果存在严格次大值，输出该整数；否则输出 `NONE`。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '最大值为 9，严格小于 9 的最大值为 {{OUT}}。',
        '虽然 7 出现了两次，但严格次大值要求小于最大值 7，因此答案是 {{OUT}}。',
        '所有元素都是 5，不存在严格次大值，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    bool hasMax = false, hasSec = false;
    long long mx = 0, sec = 0;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        if (!hasMax) {
            hasMax = true;
            mx = x;
        } else if (x > mx) {
            sec = mx;
            hasSec = true;
            mx = x;
        } else if (x < mx) {
            if (!hasSec || x > sec) {
                hasSec = true;
                sec = x;
            }
        }
    }
    if (!hasSec) cout << "NONE\\n";
    else cout << sec << "\\n";
    return 0;
}
`,
      hints: [
        '不要用 `0` 或 `-1` 作为最大值初值，因为输入可能全为负数；建议用布尔变量 `hasMax`、`hasSec` 标记是否已经记录。',
        '读入新元素 `x` 时分三种情况：若 `x > mx`，则原最大值降级为严格次大值；若 `x < mx`，则尝试用 `x` 更新次大值；若 `x == mx`，直接跳过。',
        '也可以先用一次循环求最大值 `mx`，再用第二次循环求所有满足 `a[i] < mx` 的元素的最大值。',
      ],
      cases: [
        ['样例 1：常规正整数', '5\n3 9 2 7 4'],
        ['样例 2：最大值重复出现', '6\n7 7 3 5 5 1'],
        ['样例 3：所有元素相同', '4\n5 5 5 5'],
        ['测试点 4：单元素无次大值', '1\n42'],
        ['测试点 5：全为负整数', '5\n-10 -3 -25 -3 -7'],
        ['测试点 6：仅有两个不同值', '2\n8 2'],
        ['测试点 7：严格递增序列', '10\n1 2 3 4 5 6 7 8 9 10'],
        ['测试点 8：严格递减序列', '10\n50 40 30 20 10 0 -10 -20 -30 -40'],
        ['测试点 9：中等规模随机', `50\n${rng.arr(50, -500, 500).join(' ')}`],
        ['测试点 10：包含 int 极值边界', '5\n1000000000 -1000000000 999999999 1000000000 -999999999'],
        ['测试点 11：较大规模全相同', `300\n${new Array(300).fill(-999999999).join(' ')}`],
        ['测试点 12：满规模随机整数', `1000\n${rng.arr(1000, -1000000000, 1000000000).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-1-b');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-1', partNo: 2, grade: 2,
      title: '数组遍历与极值进阶：最长等值连续平台长度',
      desc: '在一个整数序列中，连续且值相同的元素构成一个“等值平台”。\n\n请你找出长度**最长**的等值平台，输出它的长度以及该平台对应的数值。如果存在多个长度相同的最长平台，输出**最先出现**的那个平台的数值。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。',
      output: '一行两个整数，分别是最大平台长度和对应平台的数值，用空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '数值 2 连续出现 3 次，是最长的等值平台，输出 {{OUT}}。',
        '1 和 5 的最长平台长度均为 2，输出最先出现的 1，结果为 {{OUT}}。',
        '单个元素的平台长度为 1，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    long long prev = 0, bestVal = 0;
    int curLen = 0, bestLen = 0;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        if (i == 0 || x != prev) {
            prev = x;
            curLen = 1;
        } else {
            curLen++;
        }
        if (curLen > bestLen) {
            bestLen = curLen;
            bestVal = x;
        }
    }
    cout << bestLen << " " << bestVal << "\\n";
    return 0;
}
`,
      hints: [
        '只需要维护当前连续段的值 `prev` 和长度 `curLen`，边读入边更新即可。',
        '当遇到 `x == prev` 时 `curLen++`，否则重新从 `curLen = 1` 开始计数。',
        '更新最优解时使用严格大于 `curLen > bestLen`，这样长度并列时自然保留最先出现的平台。',
      ],
      cases: [
        ['样例 1：常规多平台', '8\n1 2 2 2 3 3 1 1'],
        ['样例 2：长度并列取最先', '6\n1 1 3 5 5 2'],
        ['样例 3：单元素序列', '1\n-7'],
        ['测试点 4：全部互不相同', '7\n4 2 9 1 5 8 3'],
        ['测试点 5：全部元素相等', '6\n-100 -100 -100 -100 -100 -100'],
        ['测试点 6：最长平台在开头', '7\n9 9 9 9 2 3 3'],
        ['测试点 7：最长平台在结尾', '7\n1 1 2 3 8 8 8'],
        ['测试点 8：同值断开为多段', '10\n4 4 1 4 4 4 1 4 4 1'],
        ['测试点 9：含零和负数平台', '9\n0 0 -5 -5 -5 0 0 0 0'],
        ['测试点 10：交替重复两数', '12\n1 2 1 2 1 2 1 2 1 2 1 2'],
        ['测试点 11：中等随机小值域', `80\n${rng.arr(80, 1, 3).join(' ')}`],
        ['测试点 12：构造极值平台', `100\n${new Array(20).fill(5).concat(new Array(35).fill(-1000000000), new Array(35).fill(1000000000), new Array(10).fill(0)).join(' ')}`],
        ['测试点 13：大规模随机二值', `500\n${rng.arr(500, 0, 1).join(' ')}`],
        ['测试点 14：满规模全相同', `1000\n${new Array(1000).fill(1000000000).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-1-c');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-1', partNo: 3, grade: 2,
      title: '数组遍历与极值进阶：最大相邻绝对差与位置',
      desc: '给定一个长度为 `n` 的整数序列 `a_1, a_2, ..., a_n`。\n\n定义第 `i` 对相邻元素的绝对差为 `|a_i - a_{i+1}|`（`1 ≤ i ≤ n - 1`）。请你找出最大的相邻绝对差，以及达到该最大值时**最小**的下标 `i`（从 `1` 开始编号）。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。',
      output: '一行两个整数，分别是最大相邻绝对差和对应的最小 1-based 下标 `i`，用空格隔开。',
      range: '`2 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '相邻差依次为 |1-5|=4，|5-2|=3，|2-9|=7，|9-6|=3，最大差 7 出现在第 3 对，输出 {{OUT}}。',
        '所有相邻差均为 4，取最小下标 1，输出 {{OUT}}。',
        '负正跨零时绝对差为 |(-10)-15|=25，输出 {{OUT}}。',
        '仅有 2 个元素，唯一相邻对下标为 1，绝对差为 100，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    long long prev;
    cin >> prev;
    long long bestDiff = -1;
    int bestPos = 1;
    for (int i = 1; i <= n - 1; i++) {
        long long cur;
        cin >> cur;
        long long d = cur >= prev ? (cur - prev) : (prev - cur);
        if (d > bestDiff) {
            bestDiff = d;
            bestPos = i;
        }
        prev = cur;
    }
    cout << bestDiff << " " << bestPos << "\\n";
    return 0;
}
`,
      hints: [
        '两个 `-10^9 ~ 10^9` 的整数相减，结果最大可达 `2 × 10^9`，请使用 `long long` 防止溢出。',
        '用 `prev` 保存上一个元素，第 `i` 轮（`i` 从 `1` 到 `n-1`）读入 `cur` 后计算 `|cur - prev|`。',
        '初始化 `bestDiff = -1`，只在 `d > bestDiff` 时更新 `bestDiff` 和 `bestPos`，即可在并列时保留最小下标。',
      ],
      cases: [
        ['样例 1：常规正整数', '5\n1 5 2 9 6'],
        ['样例 2：所有相邻差相等', '4\n2 6 10 14'],
        ['样例 3：正负交替跨零', '5\n-10 15 0 -5 10'],
        ['样例 4：最小长度 n=2', '2\n100 0'],
        ['测试点 5：全部元素相等', '6\n7 7 7 7 7 7'],
        ['测试点 6：最大差在首对', '6\n-50 40 35 30 25 20'],
        ['测试点 7：最大差在末对', '6\n1 3 5 7 9 -80'],
        ['测试点 8：多处并列最大差', '7\n0 10 0 10 5 15 5'],
        ['测试点 9：单调递减负数', '8\n-1 -4 -9 -20 -25 -30 -31 -50'],
        ['测试点 10：中等随机序列', `40\n${rng.arr(40, -1000, 1000).join(' ')}`],
        ['测试点 11：int 极限跨度', '4\n0 1000000000 -1000000000 0'],
        ['测试点 12：极限值在末尾', '5\n10 20 30 -1000000000 1000000000'],
        ['测试点 13：较大随机小数域', `200\n${rng.arr(200, -50, 50).join(' ')}`],
        ['测试点 14：较大随机大数域', `500\n${rng.arr(500, -1000000000, 1000000000).join(' ')}`],
        ['测试点 15：交替极值震荡', `100\n${Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? -1000000000 : 1000000000)).join(' ')}`],
        ['测试点 16：满规模随机整数', `1000\n${rng.arr(1000, -1000000000, 1000000000).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-1-d');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-1', partNo: 4, grade: 2,
      title: '数组遍历与极值进阶：峰谷元素统计',
      desc: '给定一个长度为 `n` 的整数序列 `a_1, a_2, ..., a_n`。对于任意一个**内部位置** `i`（满足 `2 ≤ i ≤ n - 1`）：\n\n- 若 `a_i > a_{i-1}` 且 `a_i > a_{i+1}`，称 `a_i` 为**严格峰**；\n- 若 `a_i < a_{i-1}` 且 `a_i < a_{i+1}`，称 `a_i` 为**严格谷**。\n\n两端元素 `a_1` 与 `a_n` 不参与统计。请你统计序列中严格峰与严格谷的个数。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。',
      output: '一行两个整数，分别是严格峰的个数和严格谷的个数，用空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        'a_2=5 是峰，a_3=2 是谷，a_4=8 是峰，a_5=1 是谷，共 {{OUT}}。',
        '平台元素与邻居相等，既不算峰也不算谷，输出 {{OUT}}。',
        '严格递增序列没有内部峰谷，输出 {{OUT}}。',
        'n=2 没有内部元素，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    int peaks = 0, valleys = 0;
    for (int i = 1; i + 1 < n; i++) {
        if (a[i] > a[i - 1] && a[i] > a[i + 1]) peaks++;
        else if (a[i] < a[i - 1] && a[i] < a[i + 1]) valleys++;
    }
    cout << peaks << " " << valleys << "\\n";
    return 0;
}
`,
      hints: [
        '把序列读入数组 `a`，循环下标 `i` 从 `1` 遍历到 `n - 2`（使用 `0`-based 下标），避免越界。',
        '严格峰与严格谷都要求与左右邻居**严格**比较，使用 `>` 和 `<`，不能写成 `>=` 或 `<=`。',
        '当 `n < 3` 时没有任何内部元素，循环自动执行 0 次，输出 `0 0`。',
      ],
      cases: [
        ['样例 1：锯齿波形', '6\n1 5 2 8 1 4'],
        ['样例 2：含平顶与平底', '7\n1 5 5 2 2 2 6'],
        ['样例 3：严格递增', '5\n1 2 3 4 5'],
        ['样例 4：长度 n=2', '2\n10 -10'],
        ['测试点 5：长度 n=1', '1\n99'],
        ['测试点 6：单峰 V 反形', '3\n1 10 2'],
        ['测试点 7：单谷 V 形', '3\n10 1 20'],
        ['测试点 8：三元素等值', '3\n5 5 5'],
        ['测试点 9：严格递减', '8\n90 70 50 30 10 0 -5 -20'],
        ['测试点 10：全相等长序列', `50\n${new Array(50).fill(0).join(' ')}`],
        ['测试点 11：先升后降单峰', '9\n-4 -2 0 3 9 5 2 -1 -8'],
        ['测试点 12：负数交替波形', '11\n-1 -5 -2 -8 -3 -9 -4 -7 -2 -6 -1'],
        ['测试点 13：极值夹平平台', '10\n1 1000000000 1000000000 1 -1000000000 -1000000000 1 2 1 3'],
        ['测试点 14：小值域易出现平段', `80\n${rng.arr(80, 0, 2).join(' ')}`],
        ['测试点 15：中等随机序列', `150\n${rng.arr(150, -1000, 1000).join(' ')}`],
        ['测试点 16：长锯齿最大峰谷数', `401\n${Array.from({ length: 401 }, (_, i) => (i % 2 === 0 ? -10 : 10)).join(' ')}`],
        ['测试点 17：大值域随机序列', `700\n${rng.arr(700, -1000000000, 1000000000).join(' ')}`],
        ['测试点 18：满规模随机序列', `1000\n${rng.arr(1000, -1000000000, 1000000000).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-1-e');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-1', partNo: 5, grade: 2,
      title: '数组遍历与极值进阶：最左平衡点下标',
      desc: '给定一个长度为 `n` 的整数数组 `a`（下标从 `0` 到 `n - 1`）。\n\n如果存在某个下标 `i`，使得 `i` **左侧所有元素之和**等于 `i` **右侧所有元素之和**，我们称 `i` 是一个**平衡点**。特别地：当 `i = 0` 时左侧元素和视为 `0`；当 `i = n - 1` 时右侧元素和视为 `0`。\n\n请你找出**最靠左**（下标最小）的平衡点并输出其下标；如果不存在任何平衡点，输出 `-1`。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_0, a_1, ..., a_{n-1}`。',
      output: '一行一个整数，表示最左平衡点的 0-based 下标；若不存在则输出 `-1`。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '下标 3 左侧 1+7+3=11，右侧 5+6=11，是最左平衡点，输出 {{OUT}}。',
        '下标 0 左侧和为 0，右侧 1+(-1)=0，输出 {{OUT}}。',
        '没有任何位置满足左右和相等，输出 {{OUT}}。',
        '最后一个下标左侧 1+(-1)=0，右侧和为 0，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    long long total = 0;
    for (int i = 0; i < n; i++) {
        cin >> a[i];
        total += a[i];
    }
    long long leftSum = 0;
    for (int i = 0; i < n; i++) {
        long long rightSum = total - leftSum - a[i];
        if (leftSum == rightSum) {
            cout << i << "\\n";
            return 0;
        }
        leftSum += a[i];
    }
    cout << -1 << "\\n";
    return 0;
}
`,
      hints: [
        '先求出整个数组的总和 `total`；遍历到下标 `i` 时，若已知左侧元素和 `leftSum`，则右侧元素和就是 `total - leftSum - a[i]`。',
        '数组元素最大可达 `±10^9`，累加和可达 `±10^12`，必须使用 `long long`。',
        '从 `i = 0` 开始检查，第一次满足 `leftSum == rightSum` 时立即输出并结束程序，即可保证最靠左。',
      ],
      cases: [
        ['样例 1：常规中间平衡点', '6\n1 7 3 6 5 6'],
        ['样例 2：平衡点在最左端', '3\n2 1 -1'],
        ['样例 3：无平衡点', '3\n1 2 3'],
        ['样例 4：平衡点在最右端', '3\n1 -1 5'],
        ['测试点 5：单元素数组', '1\n999'],
        ['测试点 6：单元素为零', '1\n0'],
        ['测试点 7：全为零数组', '8\n0 0 0 0 0 0 0 0'],
        ['测试点 8：多个平衡点取最左', '7\n0 1 -1 0 2 -2 0'],
        ['测试点 9：全为负数有平衡点', '5\n-3 -4 -10 -2 -5'],
        ['测试点 10：对称数组奇数长', '7\n4 -2 7 100 7 -2 4'],
        ['测试点 11：对称数组偶数长无平衡', '6\n1 2 3 3 2 1'],
        ['测试点 12：仅中心为零的对称偶长', '6\n5 -5 0 0 -5 5'],
        ['测试点 13：大值防溢出正负抵消', '5\n1000000000 1000000000 9 -1000000000 1000000000'],
        ['测试点 14：构造左侧 10^11 级平衡', `201\n${new Array(100).fill(1000000000).concat([777], new Array(100).fill(1000000000)).join(' ')}`],
        ['测试点 15：构造末尾平衡点', `101\n${Array.from({ length: 50 }, (_, i) => (i + 1)).concat(Array.from({ length: 50 }, (_, i) => -(i + 1)), [12345]).join(' ')}`],
        ['测试点 16：中等随机无解倾向', `120\n${rng.arr(120, -1000, 1000).join(' ')}`],
        ['测试点 17：构造精确平衡含负数', (() => {
          const left = rng.arr(149, -10000, 10000);
          const sumL = left.reduce((s, x) => s + x, 0);
          const right = rng.arr(149, -10000, 10000);
          const sumR = right.reduce((s, x) => s + x, 0);
          right.push(sumL - sumR);
          return `300\n${left.concat([rng.int(-500, 500)], right).join(' ')}`;
        })()],
        ['测试点 18：大值域随机数组', `500\n${rng.arr(500, -100000000, 100000000).join(' ')}`],
        ['测试点 19：构造大数右半平衡', (() => {
          const left = rng.arr(300, -1000000, 1000000);
          const sumL = left.reduce((s, x) => s + x, 0);
          const right = rng.arr(298, -1000000, 1000000);
          const sumR = right.reduce((s, x) => s + x, 0);
          right.push(sumL - sumR);
          return `600\n${left.concat([987654321], right).join(' ')}`;
        })()],
        ['测试点 20：满规模全相同非零', `1000\n${new Array(1000).fill(-7).join(' ')}`],
      ],
    }));
  }
}

function addLevel2(out) {
  // =========================================================================
  // 2. g2-array-basic-2 (数组变形与轮转)
  // =========================================================================
  {
    const rng = makeRng('g2-array-basic-2');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-2', partNo: 1, grade: 2,
      title: '数组变形与轮转：奇偶元素分组输出',
      desc: '给定一个包含 `n` 个整数的数组，请你把所有**奇数**排在前面，所有**偶数**排在后面输出；同一组（奇数之间或偶数之间）必须保持它们在原数组中的相对顺序。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。',
      output: '一行 `n` 个整数，先输出所有奇数，再输出所有偶数，数字之间用一个空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '奇数依次为 3, 1, 5，偶数依次为 4, 2, 6，合并为 {{OUT}}。',
        '负奇数 -3 和 -1 同样归为奇数，0 归为偶数，输出 {{OUT}}。',
        '全为偶数时顺序保持不变，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    bool first = true;
    for (int i = 0; i < n; i++) {
        if (a[i] % 2 != 0) {
            if (!first) cout << " ";
            cout << a[i];
            first = false;
        }
    }
    for (int i = 0; i < n; i++) {
        if (a[i] % 2 == 0) {
            if (!first) cout << " ";
            cout << a[i];
            first = false;
        }
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '在 C++ 中判断奇数必须写 `x % 2 != 0`，因为负奇数取模 2 的结果是 `-1` 而不是 `1`。',
        '使用两遍扫描最简单稳妥：第一遍按顺序输出所有奇数，第二遍按顺序输出所有偶数。',
        '用布尔变量 `first` 控制空格输出，避免行首或行末出现多余空格。',
      ],
      cases: [
        ['样例 1：混合正整数', '6\n4 3 2 1 6 5'],
        ['样例 2：含负奇数与零', '5\n0 -3 4 -1 -2'],
        ['样例 3：全为偶数', '4\n8 2 0 12'],
        ['测试点 4：单元素奇数', '1\n-99'],
        ['测试点 5：单元素偶数', '1\n0'],
        ['测试点 6：全为奇数', '6\n9 7 -5 3 -1 11'],
        ['测试点 7：偶数全部在前', '6\n2 4 6 1 3 5'],
        ['测试点 8：奇数全部在前', '6\n1 3 5 2 4 6'],
        ['测试点 9：极值奇偶混合', '6\n1000000000 -999999999 999999999 -1000000000 0 -1'],
        ['测试点 10：中等规模随机', `80\n${rng.arr(80, -1000, 1000).join(' ')}`],
        ['测试点 11：较大交替奇偶', `300\n${Array.from({ length: 300 }, (_, i) => (i % 2 === 0 ? i * 2 : -(i * 2 + 1))).join(' ')}`],
        ['测试点 12：满规模随机整数', `1000\n${rng.arr(1000, -1000000000, 1000000000).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-2-b');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-2', partNo: 2, grade: 2,
      title: '数组变形与轮转：数组循环右移 k 位',
      desc: '给定一个长度为 `n` 的整数数组和一个非负整数 `k`。请你把数组中的每个元素**循环向右移动 `k` 位**：即原下标为 `i` 的元素（`0 ≤ i < n`）移动到新下标 `(i + k) mod n` 的位置。\n\n请输出右移后的数组。',
      input: '第一行两个整数 `n` 和 `k`。\n\n第二行 `n` 个用空格隔开的整数 `a_0, a_1, ..., a_{n-1}`。',
      output: '一行 `n` 个整数，表示循环右移 `k` 位后的数组，用空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ k ≤ 10^9`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '右移 2 位后，末尾的 4, 5 循环移到前面，得到 {{OUT}}。',
        'k = 0 时数组不发生任何变化，得到 {{OUT}}。',
        'k = 7 对 n = 4 取模等价于右移 3 位，得到 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    long long k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n), b(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    int s = (int)(k % n);
    for (int i = 0; i < n; i++) {
        b[(i + s) % n] = a[i];
    }
    for (int i = 0; i < n; i++) {
        if (i) cout << " ";
        cout << b[i];
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '向右移动 `n` 位会回到原状，所以第一步先把 `k` 化简为 `s = k % n`，这样 `k` 再大也只需操作一次。',
        '可以新建数组 `b`，直接赋值 `b[(i + s) % n] = a[i]`。',
        '也可以用三次区间翻转实现原地右移：先翻转整段 `[0, n-1]`，再翻转 `[0, s-1]` 和 `[s, n-1]`。',
      ],
      cases: [
        ['样例 1：常规右移', '5 2\n1 2 3 4 5'],
        ['样例 2：k=0 不移动', '4 0\n10 20 30 40'],
        ['样例 3：k 大于 n 取模', '4 7\n1 2 3 4'],
        ['测试点 4：单元素大 k', '1 1000000000\n-42'],
        ['测试点 5：k 等于 n', '5 5\n9 8 7 6 5'],
        ['测试点 6：k 为 n 的整数倍', '6 600\n-1 -2 -3 -4 -5 -6'],
        ['测试点 7：右移 1 位', '7 1\n11 22 33 44 55 66 77'],
        ['测试点 8：右移 n-1 位', '7 6\n11 22 33 44 55 66 77'],
        ['测试点 9：含重复值与负数', '8 3\n0 -5 0 12 -5 0 7 7'],
        ['测试点 10：中等规模随机 k', `40 ${rng.int(1, 500)}\n${rng.arr(40, -1000, 1000).join(' ')}`],
        ['测试点 11：超大 k 边界', `15 1000000000\n${rng.arr(15, -1000000000, 1000000000).join(' ')}`],
        ['测试点 12：较大规模质数位移', `250 999999937\n${rng.arr(250, -50000, 50000).join(' ')}`],
        ['测试点 13：较大规模大 k', `600 987654321\n${rng.arr(600, -100000, 100000).join(' ')}`],
        ['测试点 14：满规模随机', `1000 1000000000\n${rng.arr(1000, -1000000000, 1000000000).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-2-c');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-2', partNo: 3, grade: 2,
      title: '数组变形与轮转：多次区间原地翻转',
      desc: '给定一个长度为 `n` 的整数数组，以及 `q` 次翻转操作。每次操作给出两个整数 `l` 和 `r`（1-based，`1 ≤ l ≤ r ≤ n`），表示将当前数组下标从 `l` 到 `r` 的连续子段**原地倒序翻转**。\n\n请按顺序执行全部 `q` 次操作，并输出最终数组。',
      input: '第一行两个整数 `n` 和 `q`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。\n\n接下来 `q` 行，每行两个整数 `l` 和 `r`。',
      output: '一行 `n` 个整数，表示执行完所有翻转操作后的数组，用空格隔开。',
      range: '`1 ≤ n ≤ 500`，`0 ≤ q ≤ 500`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '先翻转 [2,4] 得 1 4 3 2 5，再翻转 [1,3] 得 {{OUT}}。',
        '单点区间 [2,2] 和两次相同区间翻转后结果不变，得到 {{OUT}}。',
        '整段翻转一次再翻转前两项，得到 {{OUT}}。',
        'q = 0 不做任何操作，直接输出原数组 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, q;
    if (!(cin >> n >> q)) return 0;
    vector<long long> a(n + 1);
    for (int i = 1; i <= n; i++) cin >> a[i];
    while (q--) {
        int l, r;
        cin >> l >> r;
        while (l < r) {
            swap(a[l], a[r]);
            l++;
            r--;
        }
    }
    for (int i = 1; i <= n; i++) {
        if (i > 1) cout << " ";
        cout << a[i];
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '使用双指针 `while (l < r) { swap(a[l], a[r]); l++; r--; }` 即可完成区间 `[l, r]` 的原地翻转。',
        '直接按 1-based 下标存数组 `vector<long long> a(n + 1)`，避免 `l - 1`、`r - 1` 转换出错。',
        '注意 `q` 可能为 `0`，此时直接输出原数组。',
      ],
      cases: [
        ['样例 1：两次交叉翻转', '5 2\n1 2 3 4 5\n2 4\n1 3'],
        ['样例 2：单点与抵消翻转', '4 3\n10 20 30 40\n2 2\n1 4\n1 4'],
        ['样例 3：整段再局部翻转', '4 2\n5 6 7 8\n1 4\n1 2'],
        ['样例 4：q=0 无操作', '5 0\n-1 -2 -3 -4 -5'],
        ['测试点 5：单元素数组翻转', '1 3\n77\n1 1\n1 1\n1 1'],
        ['测试点 6：仅翻转相邻对', '6 3\n1 2 3 4 5 6\n1 2\n3 4\n5 6'],
        ['测试点 7：连续嵌套缩小区间', '8 4\n1 2 3 4 5 6 7 8\n1 8\n2 7\n3 6\n4 5'],
        ['测试点 8：三次全段翻转', '6 3\n-10 0 10 20 30 40\n1 6\n1 6\n1 6'],
        ['测试点 9：模拟循环右移', '7 3\n10 20 30 40 50 60 70\n1 7\n1 3\n4 7'],
        ['测试点 10：包含大负数与零', `12 6\n${rng.arr(12, -1000000000, 1000000000).join(' ')}\n${Array.from({ length: 6 }, () => { const l = rng.int(1, 12); const r = rng.int(l, 12); return `${l} ${r}`; }).join('\n')}`],
        ['测试点 11：中等随机操作', `30 25\n${rng.arr(30, -500, 500).join(' ')}\n${Array.from({ length: 25 }, () => { const l = rng.int(1, 30); const r = rng.int(l, 30); return `${l} ${r}`; }).join('\n')}`],
        ['测试点 12：奇数次整段翻转', `80 51\n${rng.arr(80, 1, 999).join(' ')}\n${Array.from({ length: 51 }, () => '1 80').join('\n')}`],
        ['测试点 13：大规模小区间扰动', `150 100\n${rng.arr(150, -10000, 10000).join(' ')}\n${Array.from({ length: 100 }, () => { const l = rng.int(1, 145); return `${l} ${l + rng.int(0, 5)}`; }).join('\n')}`],
        ['测试点 14：较大规模随机区间', `250 150\n${rng.arr(250, -100000, 100000).join(' ')}\n${Array.from({ length: 150 }, () => { const l = rng.int(1, 250); const r = rng.int(l, 250); return `${l} ${r}`; }).join('\n')}`],
        ['测试点 15：满操作数中规模', `300 400\n${rng.arr(300, -1000000, 1000000).join(' ')}\n${Array.from({ length: 400 }, () => { const l = rng.int(1, 300); const r = rng.int(l, 300); return `${l} ${r}`; }).join('\n')}`],
        ['测试点 16：满规模压力测试', `500 500\n${rng.arr(500, -1000000000, 1000000000).join(' ')}\n${Array.from({ length: 500 }, () => { const l = rng.int(1, 500); const r = rng.int(l, 500); return `${l} ${r}`; }).join('\n')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-2-d');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-2', partNo: 4, grade: 2,
      title: '数组变形与轮转：连续重复段游程汇总',
      desc: '给定一个长度为 `n` 的整数序列，请你把连续相同的元素合并成一个“段”（即使某个元素值在后面再次出现，只要被其他值隔开，就算新的段）。\n\n第一行输出合并后的总段数 `m`；第二行按顺序输出每一段的 `数值:次数`，各段之间用一个空格隔开。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。',
      output: '第一行一个整数 `m`，表示段数。\n\n第二行 `m` 项，每项格式为 `v:c`（无多余空格），项与项之间用一个空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '分为 4 段：2 出现 3 次，5 出现 1 次，2 出现 2 次，-1 出现 1 次。',
        '所有元素均相同，合并为 1 段。',
        '相邻元素均不同，共 4 段，每段次数均为 1。',
        '单个元素只构成 1 段，次数为 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> vals;
    vector<int> cnts;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        if (vals.empty() || x != vals.back()) {
            vals.push_back(x);
            cnts.push_back(1);
        } else {
            cnts.back()++;
        }
    }
    cout << vals.size() << "\\n";
    for (size_t i = 0; i < vals.size(); i++) {
        if (i) cout << " ";
        cout << vals[i] << ":" << cnts[i];
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '用两个动态数组 `vals` 和 `cnts` 同步记录每一段的数值和长度。',
        '读入 `x` 时，若数组为空或 `x != vals.back()`，说明开启了新的一段；否则直接 `cnts.back()++`。',
        '输出格式要求冒号两侧不能有空格，使用 `vals[i] << ":" << cnts[i]`。',
      ],
      cases: [
        ['样例 1：同值分段重复', '7\n2 2 2 5 2 2 -1'],
        ['样例 2：全相同元素', '5\n8 8 8 8 8'],
        ['样例 3：相邻全不同', '4\n1 2 3 4'],
        ['样例 4：单元素序列', '1\n0'],
        ['测试点 5：两端单值中间长段', '6\n1 9 9 9 9 1'],
        ['测试点 6：负数与零交替', '8\n0 0 -1 -1 -1 0 -2 -2'],
        ['测试点 7：大整数边界', '5\n1000000000 1000000000 -1000000000 -1000000000 1000000000'],
        ['测试点 8：两段各一半', '10\n-5 -5 -5 -5 -5 5 5 5 5 5'],
        ['测试点 9：锯齿交替', '12\n3 7 3 7 3 7 3 7 3 7 3 7'],
        ['测试点 10：小值域随机分段', `40\n${rng.arr(40, 1, 2).join(' ')}`],
        ['测试点 11：构造递增长度段', `55\n${Array.from({ length: 10 }, (_, i) => new Array(i + 1).fill(i - 5)).reduce((a, b) => a.concat(b), []).join(' ')}`],
        ['测试点 12：三值随机序列', `120\n${rng.arr(120, -1, 1).join(' ')}`],
        ['测试点 13：中规模多段重复', `200\n${rng.arr(200, 0, 4).join(' ')}`],
        ['测试点 14：长单段测试', `500\n${new Array(500).fill(-999999999).join(' ')}`],
        ['测试点 15：两百段各两元素', `400\n${Array.from({ length: 200 }, (_, i) => `${i} ${i}`).join(' ')}`],
        ['测试点 16：中值域长随机', `600\n${rng.arr(600, 0, 5).join(' ')}`],
        ['测试点 17：满规模全相同', `1000\n${new Array(1000).fill(123456789).join(' ')}`],
        ['测试点 18：满规模全不同', `1000\n${Array.from({ length: 1000 }, (_, i) => i - 500).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-2-e');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-2', partNo: 5, grade: 2,
      title: '数组变形与轮转：保序去重与偏移距离和',
      desc: '给定一个长度为 `n` 的整数数组 `a`（下标从 `0` 开始）。请你执行**保序去重**：对于每个不同的数值，只保留它**第一次出现**的位置，删除它后续所有重复出现的元素。\n\n对于每一个被删除的元素（原下标为 `i`），记它对应的值第一次出现时的原下标为 `firstPos`，则该元素的“距原位距离”定义为 `i - firstPos`。\n\n请你输出去重后保留的元素个数、所有被删除元素的距离之和，以及去重后的数组。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_0, a_1, ..., a_{n-1}`。',
      output: '第一行两个整数 `k` 和 `totalDist`，分别是保留的元素个数和被删元素距原位距离之和。\n\n第二行 `k` 个整数，表示保序去重后的数组，用空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '保留 3, 1, 4；删除下标 2 的 3（距离 2-0=2）和下标 4 的 1（距离 4-1=3），总距离 5。',
        '没有重复元素，全部保留，总距离为 0。',
        '全部为 5，保留下标 0 的 5，删除下标 1,2,3 的 5，距离和为 1+2+3=6。',
        '删除下标 2(距2)、3(距2)、5(距5)，距离和 2+2+5=9。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    map<long long, int> firstPos;
    vector<long long> kept;
    long long totalDist = 0;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        if (firstPos.find(x) == firstPos.end()) {
            firstPos[x] = i;
            kept.push_back(x);
        } else {
            totalDist += (i - firstPos[x]);
        }
    }
    cout << kept.size() << " " << totalDist << "\\n";
    for (size_t i = 0; i < kept.size(); i++) {
        if (i) cout << " ";
        cout << kept[i];
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '用 `map<long long, int> firstPos` 记录每个数值第一次出现的下标。',
        '读入下标 `i` 的元素 `x`：若 `x` 尚未出现在 `firstPos` 中，存入 `firstPos[x] = i` 并加入答案数组 `kept`；否则将 `i - firstPos[x]` 累加到 `totalDist`。',
        '距离之和最坏可达 `n(n-1)/2`，养成用 `long long` 累加的好习惯。',
      ],
      cases: [
        ['样例 1：常规去重', '5\n3 1 3 4 1'],
        ['样例 2：无重复元素', '4\n10 20 30 40'],
        ['样例 3：全部相同', '4\n5 5 5 5'],
        ['样例 4：多重重复含负数', '6\n-2 7 -2 7 9 -2'],
        ['测试点 5：单元素数组', '1\n123'],
        ['测试点 6：仅首尾重复', '6\n8 1 2 3 4 8'],
        ['测试点 7：回文对称数组', '7\n1 2 3 4 3 2 1'],
        ['测试点 8：两段相同拼接', '8\n10 20 30 40 10 20 30 40'],
        ['测试点 9：极值重复测试', '6\n1000000000 -1000000000 0 1000000000 -1000000000 0'],
        ['测试点 10：小值域密集重复', `40\n${rng.arr(40, 1, 5).join(' ')}`],
        ['测试点 11：中等无重复', `50\n${rng.perm(50).join(' ')}`],
        ['测试点 12：中等随机重复', `80\n${rng.arr(80, -10, 10).join(' ')}`],
        ['测试点 13：前半不重复后半全同', `100\n${Array.from({ length: 50 }, (_, i) => i + 1).concat(new Array(50).fill(1)).join(' ')}`],
        ['测试点 14：二值交替', `150\n${Array.from({ length: 150 }, (_, i) => i % 2).join(' ')}`],
        ['测试点 15：较大随机小值域', `300\n${rng.arr(300, 0, 15).join(' ')}`],
        ['测试点 16：较大随机大值域', `400\n${rng.arr(400, -1000000000, 1000000000).join(' ')}`],
        ['测试点 17：较大规模全相同', `500\n${new Array(500).fill(-42).join(' ')}`],
        ['测试点 18：满规模十值随机', `800\n${rng.arr(800, -5, 4).join(' ')}`],
        ['测试点 19：满规模全相同', `1000\n${new Array(1000).fill(999999999).join(' ')}`],
        ['测试点 20：满规模全不同', `1000\n${rng.perm(1000).join(' ')}`],
      ],
    }));
  }
}

function addLevel3(out) {
  // =========================================================================
  // 3. g2-array-basic-3 (桶计数与频次分析)
  // =========================================================================
  {
    const rng = makeRng('g2-array-basic-3');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-3', partNo: 1, grade: 2,
      title: '桶计数与频次分析：成绩分数段直方统计',
      desc: '给定 `n` 名学生的百分制成绩（范围 `0` 到 `100`），请你按以下 5 个分数段分别统计人数：\n\n1. `[0, 59]`（不及格）\n2. `[60, 69]`（及格）\n3. `[70, 79]`（中等）\n4. `[80, 89]`（良好）\n5. `[90, 100]`（优秀）\n\n按顺序输出这 5 个分数段的人数。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数，表示每位学生的成绩。',
      output: '一行 5 个整数，用空格隔开，依次表示上述 5 个分数段的人数。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ score ≤ 100`。',
      sampleNotes: [
        '各分数段人数依次为 1(55)、1(65)、1(72)、1(88)、2(90,100)，输出 {{OUT}}。',
        '边界分 0, 59, 60, 69, 70, 79, 80, 89, 90, 100 每个档位恰好 2 人，输出 {{OUT}}。',
        '全部为满分，仅第 5 段有 3 人，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    int cnt[5] = {0, 0, 0, 0, 0};
    for (int i = 0; i < n; i++) {
        int s;
        cin >> s;
        if (s < 60) cnt[0]++;
        else if (s < 70) cnt[1]++;
        else if (s < 80) cnt[2]++;
        else if (s < 90) cnt[3]++;
        else cnt[4]++;
    }
    for (int i = 0; i < 5; i++) {
        if (i) cout << " ";
        cout << cnt[i];
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '开一个长度为 5 的计数桶 `int cnt[5] = {0};` 分别记录 5 个分数段的人数。',
        '特别留意 `100` 分应该归入第 5 段 `[90, 100]`，不要因为写 `s / 10` 导致数组越界。',
        '用 `if ... else if ...` 顺序判定 `< 60`、`< 70`、`< 80`、`< 90`、其余归入 `cnt[4]`，清晰不易出错。',
      ],
      cases: [
        ['样例 1：常规分数分布', '6\n55 65 72 88 90 100'],
        ['样例 2：全部分数段边界', '10\n0 59 60 69 70 79 80 89 90 100'],
        ['样例 3：全部满分', '3\n100 100 100'],
        ['测试点 4：全部零分', '4\n0 0 0 0'],
        ['测试点 5：单一低分学生', '1\n42'],
        ['测试点 6：紧贴及格线上下', '6\n58 59 60 60 61 59'],
        ['测试点 7：仅含中等与良好', '8\n70 75 79 80 82 85 89 71'],
        ['测试点 8：中等规模随机成绩', `50\n${rng.arr(50, 0, 100).join(' ')}`],
        ['测试点 9：高分集中分布', `80\n${rng.arr(80, 85, 100).join(' ')}`],
        ['测试点 10：较大规模随机', `250\n${rng.arr(250, 0, 100).join(' ')}`],
        ['测试点 11：较大规模全境界值', `500\n${Array.from({ length: 500 }, (_, i) => [0, 59, 60, 69, 70, 79, 80, 89, 90, 100][i % 10]).join(' ')}`],
        ['测试点 12：满规模随机成绩', `1000\n${rng.arr(1000, 0, 100).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-3-b');
    const makeSingleCase = (r, pairs, lo, hi, uniqueVal = null) => {
      const used = new Set();
      const arr = [];
      while (used.size < pairs) {
        const v = r.int(lo, hi);
        if (used.has(v)) continue;
        used.add(v);
        arr.push(v, v);
      }
      let u = uniqueVal;
      while (u === null || used.has(u)) u = r.int(lo, hi);
      arr.push(u);
      return `${arr.length}\n${r.shuffle(arr).join(' ')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-3', partNo: 2, grade: 2,
      title: '桶计数与频次分析：唯一单独出现整数',
      desc: '给定一个长度为 `n`（`n` 为奇数）的整数数组，其中每个整数的范围都在 `0` 到 `1000` 之间。\n\n保证数组中**恰有一个**整数只出现 `1` 次，其余每个整数都恰好出现 `2` 次（或偶数次）。请你用桶计数找出这个唯一只出现 `1` 次的整数。',
      input: '第一行一个奇数 `n`。\n\n第二行 `n` 个用空格隔开的整数。',
      output: '一行一个整数，表示唯一只出现 1 次的整数。',
      range: '`1 ≤ n ≤ 1001`（`n` 为奇数），`0 ≤ a_i ≤ 1000`。',
      sampleNotes: [
        '1 和 2 各出现 2 次，只有 3 出现 1 次，输出 {{OUT}}。',
        '仅有 1 个元素 0，它出现 1 次，输出 {{OUT}}。',
        '10 和 1000 各出现 2 次，只有 500 出现 1 次，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    int cnt[1001] = {0};
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        cnt[x]++;
    }
    for (int v = 0; v <= 1000; v++) {
        if (cnt[v] == 1) {
            cout << v << "\\n";
            return 0;
        }
    }
    return 0;
}
`,
      hints: [
        '值域只有 `0` 到 `1000`，开一个桶数组 `int cnt[1001] = {0};` 统计每个整数的出现次数。',
        '遍历 `v` 从 `0` 到 `1000`，找到 `cnt[v] == 1` 的那个 `v` 输出即可。',
        '进阶思考：也可以将所有元素依次异或（`ans ^= x`），成对的数字会相互抵消，最后剩下的就是唯一单数。',
      ],
      cases: [
        ['样例 1：五元素常规', '5\n1 3 2 1 2'],
        ['样例 2：单元素零', '1\n0'],
        ['样例 3：含边界值 1000', '5\n10 500 1000 10 1000'],
        ['测试点 4：唯一值为 0', '5\n7 0 9 9 7'],
        ['测试点 5：唯一值为 1000', '7\n1 2 3 1000 3 2 1'],
        ['测试点 6：重复超过两次（偶数次）', '7\n5 5 5 8 5 6 6'],
        ['测试点 7：连续成对', '9\n11 11 22 22 33 44 44 55 55'],
        ['测试点 8：中等规模随机', makeSingleCase(rng, 20, 0, 100)],
        ['测试点 9：较大值域随机', makeSingleCase(rng, 50, 0, 1000)],
        ['测试点 10：唯一值在最末尾', (() => { const a = []; for (let i = 1; i <= 40; i++) a.push(i, i); a.push(999); return `${a.length}\n${a.join(' ')}`; })()],
        ['测试点 11：唯一值在最开头', (() => { const a = [777]; for (let i = 1; i <= 60; i++) a.push(i * 3, i * 3); return `${a.length}\n${a.join(' ')}`; })()],
        ['测试点 12：百对随机打乱', makeSingleCase(rng, 100, 0, 1000)],
        ['测试点 13：三百对随机打乱', makeSingleCase(rng, 300, 0, 1000)],
        ['测试点 14：满规模 500 对', makeSingleCase(rng, 500, 0, 1000, 512)],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-3-c');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-3', partNo: 3, grade: 2,
      title: '桶计数与频次分析：最小众数与出现频次',
      desc: '给定一个长度为 `n` 的整数数组，每个整数的范围在 `0` 到 `1000` 之间。\n\n出现次数最多的整数称为**众数**。如果有多个整数并列出现次数最多，请选择其中**数值最小**的那个。请你输出该众数及其出现次数。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数。',
      output: '一行两个整数，分别是最小众数和它的出现次数，用空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ a_i ≤ 1000`。',
      sampleNotes: [
        '2 出现 3 次为最多，输出 {{OUT}}。',
        '3 和 5 均出现 2 次，并列时取最小值 3，输出 {{OUT}}。',
        '所有数字均只出现 1 次，取最小值 4，输出 {{OUT}}。',
        '仅有 1 个数字 0，出现 1 次，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    int cnt[1001] = {0};
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        cnt[x]++;
    }
    int mode = 0, bestFreq = 0;
    for (int v = 0; v <= 1000; v++) {
        if (cnt[v] > bestFreq) {
            bestFreq = cnt[v];
            mode = v;
        }
    }
    cout << mode << " " << bestFreq << "\\n";
    return 0;
}
`,
      hints: [
        '使用 `int cnt[1001] = {0};` 统计 `0..1000` 中每个数出现的频次。',
        '从小到大枚举 `v = 0..1000`，只有当 `cnt[v] > bestFreq`（严格大于）时才更新答案，这样频次并列时自然保留数值最小的众数。',
        '注意输出顺序是“先众数，后频次”，不要写反。',
      ],
      cases: [
        ['样例 1：唯一众数', '7\n1 2 2 3 2 1 4'],
        ['样例 2：双值并列取小', '5\n5 3 5 3 9'],
        ['样例 3：全不重复取最小', '5\n8 4 10 6 12'],
        ['样例 4：单元素为零', '1\n0'],
        ['测试点 5：全为边界 1000', '6\n1000 1000 1000 1000 1000 1000'],
        ['测试点 6：0 与 1000 并列', '4\n1000 0 1000 0'],
        ['测试点 7：多值并列频次为 3', '10\n7 9 5 7 9 5 5 7 9 1'],
        ['测试点 8：众数在最后一次才领先', '9\n1 2 3 1 2 3 9 9 9'],
        ['测试点 9：小值域随机', `40\n${rng.arr(40, 0, 5).join(' ')}`],
        ['测试点 10：中等随机频次', `100\n${rng.arr(100, 0, 20).join(' ')}`],
        ['测试点 11：较大值域全不重复', `150\n${rng.sortedArr(150, 0, 1000, true).join(' ')}`],
        ['测试点 12：构造双众数大数组', `200\n${rng.shuffle(new Array(60).fill(123).concat(new Array(60).fill(45), rng.arr(80, 200, 999))).join(' ')}`],
        ['测试点 13：窄范围大量冲突', `400\n${rng.arr(400, 500, 509).join(' ')}`],
        ['测试点 14：千值均匀随机', `600\n${rng.arr(600, 0, 1000).join(' ')}`],
        ['测试点 15：满规模单值', `1000\n${new Array(1000).fill(999).join(' ')}`],
        ['测试点 16：满规模随机分布', `1000\n${rng.arr(1000, 0, 100).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-3-d');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-3', partNo: 4, grade: 2,
      title: '桶计数与频次分析：缺失的最小正整数',
      desc: '给定一个长度为 `n` 的整数数组（元素可以是负数、零或非常大的正整数）。请你找出**没有**出现在数组中的**最小正整数**（即大于或等于 `1` 的最小整数）。\n\n提示：答案一定位于 `1` 到 `n + 1` 之间，因此只需用长度为 `n + 1` 的布尔桶标记即可。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个正整数，表示缺失的最小正整数。',
      range: '`1 ≤ n ≤ 1000`，`-10^9 ≤ a_i ≤ 10^9`。',
      sampleNotes: [
        '数组中已有 1 和 2，但没有 3，输出 {{OUT}}。',
        '1 没有出现，最小缺失正整数是 {{OUT}}。',
        '1 到 4 全部出现，因此答案为 {{OUT}}。',
        '全为负数或零时，缺失的最小正整数为 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<char> seen(n + 2, 0);
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        if (x >= 1 && x <= n) seen[(int)x] = 1;
    }
    for (int v = 1; v <= n + 1; v++) {
        if (!seen[v]) {
            cout << v << "\\n";
            return 0;
        }
    }
    return 0;
}
`,
      hints: [
        '鸽巢原理：长度为 `n` 的数组最多只能填满 `1..n` 这 `n` 个数，所以缺失的最小正整数一定在 `1` 到 `n + 1` 之间。',
        '读入元素 `x` 时先判断是否满足 `1 <= x && x <= n`，只有在这个范围内的数才去标记 `seen[x] = 1`，避免越界。',
        '最后从 `v = 1` 到 `n + 1` 顺序查找第一个 `seen[v] == 0` 的整数输出。',
      ],
      cases: [
        ['样例 1：中间缺失', '4\n3 1 2 5'],
        ['样例 2：缺失 1', '3\n2 3 4'],
        ['样例 3：1..n 满覆盖', '4\n4 1 3 2'],
        ['样例 4：全为非正数', '5\n-10 -1 0 -5 0'],
        ['测试点 5：单元素为 1', '1\n1'],
        ['测试点 6：单元素不为 1', '1\n2'],
        ['测试点 7：大量重复的 1', '6\n1 1 1 1 1 1'],
        ['测试点 8：含超大整数', '5\n1000000000 -1000000000 1 2 999999999'],
        ['测试点 9：倒序含零', '6\n5 4 3 2 1 0'],
        ['测试点 10：含重复乱序 1..10 缺 7', `12\n${rng.shuffle([1, 2, 3, 4, 5, 6, 8, 9, 10, 1, 2, -5]).join(' ')}`],
        ['测试点 11：中等全正随机', `50\n${rng.arr(50, 1, 40).join(' ')}`],
        ['测试点 12：中等含负随机', `80\n${rng.arr(80, -20, 60).join(' ')}`],
        ['测试点 13：1..100 打乱满排列', `100\n${rng.perm(100).join(' ')}`],
        ['测试点 14：1..200 缺 157', `199\n${rng.shuffle(Array.from({ length: 200 }, (_, i) => i + 1).filter((v) => v !== 157)).join(' ')}`],
        ['测试点 15：偶数集合 2..400', `200\n${Array.from({ length: 200 }, (_, i) => (i + 1) * 2).join(' ')}`],
        ['测试点 16：超大值混合', `300\n${rng.arr(300, -1000000000, 1000000000).join(' ')}`],
        ['测试点 17：1..600 缺最后一个', `600\n${rng.shuffle(Array.from({ length: 599 }, (_, i) => i + 1).concat([1000000000])).join(' ')}`],
        ['测试点 18：满规模完整排列', `1000\n${rng.perm(1000).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-3-e');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-3', partNo: 5, grade: 2,
      title: '桶计数与频次分析：两数组多重集交集升序',
      desc: '给定两个整数数组 `A`（长度 `n`）和 `B`（长度 `m`），所有元素都在 `0` 到 `1000` 之间。\n\n求 `A` 和 `B` 的**多重集交集**：对于每个值 `v`，若它在 `A` 中出现 `c_A` 次，在 `B` 中出现 `c_B` 次，则它在交集中应恰好出现 `min(c_A, c_B)` 次。\n\n第一行输出交集的元素总个数 `k`；第二行若 `k > 0` 则按**升序**输出交集中的所有元素（空格隔开），若 `k = 0` 则输出 `EMPTY`。',
      input: '第一行两个整数 `n` 和 `m`。\n\n第二行 `n` 个整数，表示数组 `A`。\n\n第三行 `m` 个整数，表示数组 `B`。',
      output: '第一行一个整数 `k`。\n\n第二行：`k > 0` 时按升序输出 `k` 个整数；`k = 0` 时输出 `EMPTY`。',
      range: '`1 ≤ n, m ≤ 1000`，`0 ≤ A_i, B_j ≤ 1000`。',
      sampleNotes: [
        '2 出现 min(2,3)=2 次，3 出现 min(1,1)=1 次，升序为 2 2 3。',
        '两个数组没有公共元素，输出 0 和 EMPTY。',
        '0 和 1000 各出现 1 次，升序输出 0 1000。',
        '所有相同元素 5 各出现 3 次，交集包含 3 个 5。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    int cntA[1001] = {0}, cntB[1001] = {0};
    for (int i = 0; i < n; i++) {
        int x; cin >> x; cntA[x]++;
    }
    for (int j = 0; j < m; j++) {
        int x; cin >> x; cntB[x]++;
    }
    int total = 0;
    for (int v = 0; v <= 1000; v++) total += min(cntA[v], cntB[v]);
    cout << total << "\\n";
    if (total == 0) {
        cout << "EMPTY\\n";
        return 0;
    }
    bool first = true;
    for (int v = 0; v <= 1000; v++) {
        int c = min(cntA[v], cntB[v]);
        for (int t = 0; t < c; t++) {
            if (!first) cout << " ";
            cout << v;
            first = false;
        }
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '分别开两个计数桶 `cntA[1001]` 和 `cntB[1001]` 统计 `A`、`B` 中每个值的出现次数。',
        '从小到大枚举 `v = 0..1000`，每个值在交集中出现的次数就是 `min(cntA[v], cntB[v])`，按顺序输出即可自然得到升序结果。',
        '不要忘记交集为空时第二行需要输出 `EMPTY`。',
      ],
      cases: [
        ['样例 1：常规多重交集', '5 6\n1 2 2 3 4\n2 2 2 3 5 6'],
        ['样例 2：完全无交集', '3 3\n1 2 3\n4 5 6'],
        ['样例 3：含边界 0 与 1000', '4 3\n1000 0 500 0\n0 1000 999'],
        ['样例 4：全部相同元素', '3 4\n5 5 5\n5 5 5 5'],
        ['测试点 5：双单元素相等', '1 1\n42\n42'],
        ['测试点 6：双单元素不等', '1 1\n42\n43'],
        ['测试点 7：一数组全为单值', '1 10\n7\n1 7 2 7 3 7 4 7 5 7'],
        ['测试点 8：完全相同的两个集合', '6 6\n9 2 7 2 5 9\n5 9 2 9 7 2'],
        ['测试点 9：奇偶分离无交集', '10 10\n0 2 4 6 8 10 12 14 16 18\n1 3 5 7 9 11 13 15 17 19'],
        ['测试点 10：小值域密集随机', `30 35\n${rng.arr(30, 0, 10).join(' ')}\n${rng.arr(35, 0, 10).join(' ')}`],
        ['测试点 11：值域部分重叠', `50 60\n${rng.arr(50, 0, 30).join(' ')}\n${rng.arr(60, 20, 50).join(' ')}`],
        ['测试点 12：中等规模全值域', `100 100\n${rng.arr(100, 0, 1000).join(' ')}\n${rng.arr(100, 0, 1000).join(' ')}`],
        ['测试点 13：值域完全分离大组', `150 150\n${rng.arr(150, 0, 499).join(' ')}\n${rng.arr(150, 500, 1000).join(' ')}`],
        ['测试点 14：长度严重不均', `10 500\n${rng.arr(10, 0, 20).join(' ')}\n${rng.arr(500, 0, 20).join(' ')}`],
        ['测试点 15：三百随机小值域', `300 300\n${rng.arr(300, 0, 25).join(' ')}\n${rng.arr(300, 0, 25).join(' ')}`],
        ['测试点 16：四百全值域随机', `400 400\n${rng.arr(400, 0, 1000).join(' ')}\n${rng.arr(400, 0, 1000).join(' ')}`],
        ['测试点 17：构造倒序大交集', `500 500\n${Array.from({ length: 500 }, (_, i) => i % 50).join(' ')}\n${Array.from({ length: 500 }, (_, i) => 49 - (i % 50)).join(' ')}`],
        ['测试点 18：六百单值高重复', `600 600\n${new Array(600).fill(500).join(' ')}\n${new Array(600).fill(500).join(' ')}`],
        ['测试点 19：满规模窄值域', `1000 1000\n${rng.arr(1000, 100, 120).join(' ')}\n${rng.arr(1000, 100, 120).join(' ')}`],
        ['测试点 20：满规模全值域', `1000 1000\n${rng.arr(1000, 0, 1000).join(' ')}\n${rng.arr(1000, 0, 1000).join(' ')}`],
      ],
    }));
  }
}

function addLevel4(out) {
  // =========================================================================
  // 4. g2-array-basic-4 (字符串解析与清洗)
  // =========================================================================
  {
    const rng = makeRng('g2-array-basic-4');
    const alpha = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 !?,.-_:@#';
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-4', partNo: 1, grade: 2,
      title: '字符串解析与清洗：大小写字母互换',
      desc: '给定一行文本（可能包含英文字母、数字、空格和标点符号）。请你把其中的**大写字母**变成对应的小写字母，把**小写字母**变成对应的大写字母，其他所有字符保持原样输出。',
      input: '一行非空字符串 `s`（可能包含空格，行首行尾无多余空格）。',
      output: '一行字符串，表示大小写字母互换后的结果。',
      range: '`1 ≤ |s| ≤ 2000`，仅包含可打印 ASCII 字符。',
      sampleNotes: [
        '大写变小写、小写变大写，标点和空格不变：{{OUT}}。',
        '数字和符号保持原样：{{OUT}}。',
        '全部为小写字母时全部转为大写：{{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s;
    if (!getline(cin, s)) return 0;
    if (!s.empty() && s.back() == '\\r') s.pop_back();
    for (size_t i = 0; i < s.size(); i++) {
        if (s[i] >= 'a' && s[i] <= 'z') s[i] = (char)(s[i] - 'a' + 'A');
        else if (s[i] >= 'A' && s[i] <= 'Z') s[i] = (char)(s[i] - 'A' + 'a');
    }
    cout << s << "\\n";
    return 0;
}
`,
      hints: [
        '输入行可能包含空格，不能用 `cin >> s`，请使用 `getline(cin, s)` 读入整行。',
        '用字符范围判断：`s[i] >= \'a\' && s[i] <= \'z\'` 时减去 `\'a\'` 再加上 `\'A\'`；大写转小写同理。',
        'Windows 换行符可能带有 `\\r`，读入后判断并去掉末尾 `\\r` 会更稳健。',
      ],
      cases: [
        ['样例 1：含空格与标点', 'Hello, World!'],
        ['样例 2：字母数字混合', 'GESP-2026 Level_2'],
        ['样例 3：全小写字母', 'abcdefxyz'],
        ['测试点 4：全大写字母', 'ZYXWVUTSRQ'],
        ['测试点 5：纯数字与符号', '1234567890!@#$%^&*()'],
        ['测试点 6：单字符大写', 'A'],
        ['测试点 7：单字符小写', 'z'],
        ['测试点 8：大小写交替', 'aAbBcCdDeEfFgG'],
        ['测试点 9：句中多空格保留', 'Cpp   Quest   2026'],
        ['测试点 10：中等随机可见字符', rng.str(80, alpha).trim() || 'Ab1!'],
        ['测试点 11：长随机混合文本', 'X' + rng.str(400, alpha) + 'y'],
        ['测试点 12：满规模 2000 字符', 'A' + rng.str(1998, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ') + 'z'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-4-b');
    const makeSpaced = (r, words, minSp, maxSp) => {
      let s = ' '.repeat(r.int(minSp, maxSp));
      for (let i = 0; i < words; i++) {
        if (i > 0) s += ' '.repeat(r.int(minSp, maxSp));
        s += r.str(r.int(1, 8), 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
      }
      s += ' '.repeat(r.int(minSp, maxSp));
      return s;
    };
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-4', partNo: 2, grade: 2,
      title: '字符串解析与清洗：压缩多余连续空格',
      desc: '给定一行包含单词和空格的文本（保证至少含有一个非空字符）。请你：\n\n1. 去掉行首和行尾的所有空格；\n2. 将单词之间连续的多个空格压缩为**恰好一个**空格。\n\n输出清洗后的整行文本。',
      input: '一行字符串 `s`（包含可打印 ASCII 字符与空格，保证至少有一个非空格字符）。',
      output: '一行字符串，表示清洗后的文本。',
      range: '`1 ≤ |s| ≤ 2000`。',
      sampleNotes: [
        '去掉首尾空格并压缩中间连续空格，得到 {{OUT}}。',
        '已经是规整格式时输出不变：{{OUT}}。',
        '单个单词去除首尾空格后为 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s;
    if (!getline(cin, s)) return 0;
    if (!s.empty() && s.back() == '\\r') s.pop_back();
    string out;
    bool inWord = false;
    bool needSpace = false;
    for (size_t i = 0; i < s.size(); i++) {
        if (s[i] != ' ') {
            if (needSpace) {
                out.push_back(' ');
                needSpace = false;
            }
            out.push_back(s[i]);
            inWord = true;
        } else {
            if (inWord) {
                needSpace = true;
                inWord = false;
            }
        }
    }
    cout << out << "\\n";
    return 0;
}
`,
      hints: [
        '用 `getline(cin, s)` 读入整行，这样行首和连续空格都会原样保留在字符串中。',
        '维护两个状态 `inWord`（当前是否在单词中）和 `needSpace`（下一个非空格字符前是否需要补一个空格）。',
        '遇到空格时并不立刻输出，只有当后面真的再出现单词时才补上这一个空格，从而自然去掉行尾空格。',
      ],
      cases: [
        ['样例 1：首尾和中间多空格', '   hello    world   cpp  '],
        ['样例 2：原本规整', 'I love GESP'],
        ['样例 3：单词前后大量空格', '      solo      '],
        ['测试点 4：单字符无空格', 'X'],
        ['测试点 5：仅行首空格', '     leading'],
        ['测试点 6：仅行尾空格', 'trailing     '],
        ['测试点 7：大量单字母分散', 'a  b   c    d     e'],
        ['测试点 8：含标点与数字', '  2026-12:   score=100,   ok!   '],
        ['测试点 9：两词间二十个空格', 'alpha                    beta'],
        ['测试点 10：随机 10 词多空格', makeSpaced(rng, 10, 1, 5)],
        ['测试点 11：随机 25 词', makeSpaced(rng, 25, 0, 6)],
        ['测试点 12：前五百空格加一词', ' '.repeat(500) + 'end' + ' '.repeat(500)],
        ['测试点 13：密集长句多空格', makeSpaced(rng, 60, 1, 8)],
        ['测试点 14：接近满规模清洗', (' '.repeat(200) + makeSpaced(rng, 80, 2, 10) + ' '.repeat(200)).slice(0, 1990) + 'Z'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-4-c');
    const makeLine = (r, cnt, maxLen) => {
      const parts = [];
      parts.push(' '.repeat(r.int(0, 4)));
      for (let i = 0; i < cnt; i++) {
        if (i) parts.push(' '.repeat(r.int(1, 5)));
        parts.push(r.str(r.int(1, maxLen), 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?,.-'));
      }
      parts.push(' '.repeat(r.int(0, 4)));
      return parts.join('');
    };
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-4', partNo: 3, grade: 2,
      title: '字符串解析与清洗：行内单词数与最长词长',
      desc: '给定一行文本，我们把由一个或多个空格分隔开的**连续非空字符序列**定义为一个“单词”（标点符号紧贴字符时视作该单词的一部分）。\n\n请你统计这一行中的**单词总个数**以及**最长单词的长度**。如果整行全是空格，则输出 `0 0`。',
      input: '一行字符串 `s`（仅包含可打印 ASCII 字符与空格）。',
      output: '一行两个整数，分别是单词个数和最长单词长度，用空格隔开。',
      range: '`1 ≤ |s| ≤ 2000`。',
      sampleNotes: [
        '共 4 个单词：C++(3), is(2), super(5), fun(3)，最长为 5。',
        '首尾和中间有多个空格，实际单词为 alpha(5) 和 beta(4)。',
        '全为空格时单词数为 0，最长词长也为 0。',
        '只有一个无空格的长串，长度为 10。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s;
    if (!getline(cin, s)) {
        cout << "0 0\\n";
        return 0;
    }
    if (!s.empty() && s.back() == '\\r') s.pop_back();
    int words = 0, maxLen = 0, cur = 0;
    for (size_t i = 0; i <= s.size(); i++) {
        if (i < s.size() && s[i] != ' ') {
            cur++;
        } else if (cur > 0) {
            words++;
            if (cur > maxLen) maxLen = cur;
            cur = 0;
        }
    }
    cout << words << " " << maxLen << "\\n";
    return 0;
}
`,
      hints: [
        '使用 `cur` 统计当前正在读取的单词长度；当遇到空格或字符串末尾时，如果 `cur > 0` 就结算这个单词并把 `cur` 清零。',
        '技巧：让循环跑到 `i <= s.size()`，把 `i == s.size()` 也当作一次“空格结算”，就不必在循环外重复写结算代码。',
        '不要忘记整行全是空格时的特判，此时应输出 `0 0`。',
      ],
      cases: [
        ['样例 1：四个单词常规句', 'C++ is super fun'],
        ['样例 2：含多余连续空格', '   alpha     beta   '],
        ['样例 3：全是空格', '        '],
        ['样例 4：单个无空格长词', 'abcdefghij'],
        ['测试点 5：单字符', 'Q'],
        ['测试点 6：单空格', ' '],
        ['测试点 7：标点紧贴词尾', 'Hello, world! OK?'],
        ['测试点 8：所有单词等长', 'cat dog pig cow hen'],
        ['测试点 9：最长词在最开头', 'programming is very cool'],
        ['测试点 10：最长词在最结尾', 'a bb ccc dddd eeeeee'],
        ['测试点 11：五十个单字母', Array.from({ length: 50 }, (_, i) => String.fromCharCode(97 + (i % 26))).join(' ')],
        ['测试点 12：随机 15 词', makeLine(rng, 15, 12)],
        ['测试点 13：随机 40 词', makeLine(rng, 40, 20)],
        ['测试点 14：随机 80 词', makeLine(rng, 80, 15)],
        ['测试点 15：满长度单单词', rng.str(1900, 'abcdefghijklmnopqrstuvwxyz')],
        ['测试点 16：大量短词长文本', makeLine(rng, 250, 4).slice(0, 1995)],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-4-d');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-4', partNo: 4, grade: 2,
      title: '字符串解析与清洗：提取字符串内整数求和',
      desc: '给定一行包含字母、数字、空格和标点符号的字符串。请你把其中每一段**连续的数字字符**（`\'0\'~\'9\'`）提取出来看作一个非负整数（允许前导零，例如 `007` 视为 `7`；注意符号 `-` 只是普通分隔符，不代表负号）。\n\n请你输出共提取出了多少个整数，以及它们的总和。如果没有任何数字，输出 `0 0`。',
      input: '一行字符串 `s`（仅包含可打印 ASCII 字符与空格）。',
      output: '一行两个整数，分别是提取出的整数个数和它们的总和，用空格隔开。',
      range: '`1 ≤ |s| ≤ 2000`，保证每个提取出的整数不超过 `10^{12}`。',
      sampleNotes: [
        '提取出 12、34 和 5，共 3 个数，和为 51。',
        '前导零去掉后为 7 和 0，共 2 个数，和为 7。',
        '减号不作为负号，提取出 10 和 20，共 2 个数，和为 30。',
        '字符串中没有数字，输出 0 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s;
    if (!getline(cin, s)) {
        cout << "0 0\\n";
        return 0;
    }
    if (!s.empty() && s.back() == '\\r') s.pop_back();
    int cnt = 0;
    long long sum = 0, cur = 0;
    bool inNum = false;
    for (size_t i = 0; i <= s.size(); i++) {
        if (i < s.size() && s[i] >= '0' && s[i] <= '9') {
            cur = cur * 10 + (s[i] - '0');
            inNum = true;
        } else if (inNum) {
            cnt++;
            sum += cur;
            cur = 0;
            inNum = false;
        }
    }
    cout << cnt << " " << sum << "\\n";
    return 0;
}
`,
      hints: [
        '用 `bool inNum` 标记当前是否正在解析一段连续数字，这样就能正确把单独出现的 `0` 或 `000` 也统计为一个整数。',
        '每读入一个数字字符，执行 `cur = cur * 10 + (s[i] - \'0\')`；遇到非数字或行尾且 `inNum` 为真时结算并重置。',
        '单个整数最大可达 `10^{12}`，请对 `cur` 和 `sum` 都使用 `long long`。',
      ],
      cases: [
        ['样例 1：字母分隔多整数', 'abc12def34g5'],
        ['样例 2：含前导零与独立零', 'id=007, err=000'],
        ['样例 3：减号视为分隔符', 'a-10-20b'],
        ['样例 4：完全不含数字', 'hello world!@#'],
        ['测试点 5：单个零', '0'],
        ['测试点 6：纯数字一整串', '987654321012'],
        ['测试点 7：多个独立零', '0 0a0b0!0'],
        ['测试点 8：数字紧贴开头与结尾', '123xyz456'],
        ['测试点 9：10^12 级多整数相加', 'a1000000000000b1000000000000c1000000000000'],
        ['测试点 10：标点与小数点切分', 'pi=3.14159, e=2.71828'],
        ['测试点 11：含前导零大数', '000000000099x0000000001'],
        ['测试点 12：随机 20 整数混合', Array.from({ length: 20 }, () => rng.str(rng.int(1, 3), 'abcdef ,;:') + String(rng.int(0, 9999))).join('')],
        ['测试点 13：交替单数字', Array.from({ length: 100 }, (_, i) => (i % 10) + rng.pick(['a', 'B', '-', ' '])).join('')],
        ['测试点 14：长无数字夹末尾数字', 'x'.repeat(1200) + '42'],
        ['测试点 15：大量随机大整数', Array.from({ length: 40 }, () => String(rng.int(0, 1000000000)) + rng.pick(['|', '_', 'z', ' '])).join('')],
        ['测试点 16：长串前导零大段', '0'.repeat(150) + '12345z' + '0'.repeat(150) + '67890'],
        ['测试点 17：满规模多段数字', Array.from({ length: 200 }, () => String(rng.int(0, 999999)) + rng.str(rng.int(1, 3), 'abcXYZ, ')).join('').slice(0, 1995)],
        ['测试点 18：极端纯零串', '0'.repeat(500) + 'a' + '0'.repeat(500) + '1'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-4-e');
    const makeRuns = (r, runs, maxLen) => {
      const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      let s = '';
      let prev = '';
      for (let i = 0; i < runs; i++) {
        let ch = r.pick(alpha);
        while (ch === prev) ch = r.pick(alpha);
        prev = ch;
        s += ch.repeat(r.int(1, maxLen));
      }
      return s;
    };
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-4', partNo: 5, grade: 2,
      title: '字符串解析与清洗：游程编码压缩与长度对比',
      desc: '游程编码（RLE）是一种经典无损压缩算法。对于一个仅由**大写英文字母** `\'A\'~\'Z\'` 组成的非空字符串 `s`，按如下规则压缩：\n\n- 如果某字符连续出现 `k = 1` 次，压缩结果中只写该字符本身；\n- 如果某字符连续出现 `k ≥ 2` 次，压缩结果中写该字符紧跟十进制数字 `k`。\n\n例如 `AAABCC` 压缩为 `A3BC2`。因为原串不含数字，所以压缩结果可以唯一解码还原出长度等于 `|s|` 的原串。\n\n请输出：第一行压缩后的字符串 `t`；第二行三个整数，分别是解码后原串长度 `|s|`、压缩串长度 `|t|` 以及节省的长度 `|s| - |t|`。',
      input: '一行非空字符串 `s`，仅由大写英文字母 `\'A\'~\'Z\'` 组成。',
      output: '第一行：游程编码压缩后的字符串 `t`。\n\n第二行：三个整数 `decodedLen encodedLen saved`（其中 `saved = decodedLen - encodedLen`），用空格隔开。',
      range: '`1 ≤ |s| ≤ 2000`。',
      sampleNotes: [
        'A 连续 3 次、B 连续 1 次、C 连续 2 次，压缩为 A3BC2，长度从 6 降到 5，节省 1。',
        '所有字符均不连续重复，压缩后不变，节省 0。',
        '12 个 Z 压缩为 Z12，长度从 12 降到 3，节省 9。',
        '两个 A 压缩为 A2，长度不变，节省 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s;
    if (!(cin >> s)) return 0;
    string t;
    int i = 0, n = (int)s.size();
    while (i < n) {
        int j = i;
        while (j < n && s[j] == s[i]) j++;
        int len = j - i;
        t.push_back(s[i]);
        if (len >= 2) {
            t += to_string(len);
        }
        i = j;
    }
    int decLen = n, encLen = (int)t.size();
    cout << t << "\\n";
    cout << decLen << " " << encLen << " " << (decLen - encLen) << "\\n";
    return 0;
}
`,
      hints: [
        '使用双指针 `i`、`j` 扫描连续相同字符段：`while (j < n && s[j] == s[i]) j++;`，该段长度就是 `j - i`。',
        'C++11 提供 `to_string(len)` 可直接把整数转为十进制字符串；记得只在 `len >= 2` 时拼接数字。',
        '由于不含数字，解码后的长度一定等于原始字符串长度 `s.size()`。',
      ],
      cases: [
        ['样例 1：常规多段压缩', 'AAABCC'],
        ['样例 2：无连续重复', 'ABCDEF'],
        ['样例 3：两位数长游程', 'ZZZZZZZZZZZZ'],
        ['样例 4：恰好两位重复', 'AA'],
        ['测试点 5：单字符', 'M'],
        ['测试点 6：长度 9 与 10 边界', 'A'.repeat(9) + 'B'.repeat(10)],
        ['测试点 7：长度 99 与 100 边界', 'X'.repeat(99) + 'Y'.repeat(100)],
        ['测试点 8：两字符交替无压缩', 'AB'.repeat(20)],
        ['测试点 9：全是双字符对', 'AABBCCDDEEFFGGHHII'],
        ['测试点 10：同字母拆成多段', 'AAAABAAAABAAAAB'],
        ['测试点 11：短游程随机', makeRuns(rng, 25, 4)],
        ['测试点 12：中等游程随机', makeRuns(rng, 20, 12)],
        ['测试点 13：极长单字符 1000', 'Q'.repeat(1000)],
        ['测试点 14：混合长短游程', makeRuns(rng, 35, 18)],
        ['测试点 15：三段大压缩', 'A'.repeat(300) + 'B' + 'C'.repeat(450)],
        ['测试点 16：全部随机字母无连段倾向', rng.str(500, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')],
        ['测试点 17：百段中长随机', makeRuns(rng, 100, 15).slice(0, 1500)],
        ['测试点 18：满规模 2000 同字母', 'Z'.repeat(2000)],
        ['测试点 19：满规模 2000 交替', 'CD'.repeat(1000)],
        ['测试点 20：满规模混合游程', makeRuns(rng, 150, 20).slice(0, 2000)],
      ],
    }));
  }
}

function addLevel5(out) {
  // =========================================================================
  // 5. g2-array-basic-5 (子串匹配与编辑)
  // =========================================================================
  {
    const rng = makeRng('g2-array-basic-5');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-5', partNo: 1, grade: 2,
      title: '子串匹配与编辑：子序列顺序判定',
      desc: '给定两个仅由小写英文字母组成的非空字符串 `s` 和 `t`。\n\n判断 `s` 是否是 `t` 的**子序列**——即是否可以通过从 `t` 中删除零个或多个字符（不改变剩余字符的相对顺序）得到 `s`。如果是，输出 `YES`；否则输出 `NO`。',
      input: '第一行一个非空字符串 `s`。\n\n第二行一个非空字符串 `t`。',
      output: '一行字符串，`YES` 或 `NO`。',
      range: '`1 ≤ |s|, |t| ≤ 2000`。',
      sampleNotes: [
        '在 ahbgdc 中依次找到 a(0), b(2), c(5)，因此输出 {{OUT}}。',
        'x 不在 t 中，输出 {{OUT}}。',
        '两串完全相等也是子序列，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s, t;
    if (!(cin >> s >> t)) return 0;
    size_t i = 0, j = 0;
    while (i < s.size() && j < t.size()) {
        if (s[i] == t[j]) i++;
        j++;
    }
    cout << (i == s.size() ? "YES\\n" : "NO\\n");
    return 0;
}
`,
      hints: [
        '双指针贪心：指针 `i` 指向 `s`，指针 `j` 指向 `t`。只要 `s[i] == t[j]` 就让 `i` 前进一步；无论是否相等 `j` 都前进一步。',
        '循环结束后，若 `i == s.size()`，说明 `s` 的每个字符都按顺序匹配成功。',
        '如果 `|s| > |t|`，循环结束后 `i` 必然小于 `s.size()`，自然输出 `NO`。',
      ],
      cases: [
        ['样例 1：合法子序列', 'abc\nahbgdc'],
        ['样例 2：含缺失字符', 'axc\nahbgdc'],
        ['样例 3：两串完全相同', 'gesp\ngesp'],
        ['测试点 4：s 比 t 长', 'abcd\nabc'],
        ['测试点 5：顺序颠倒', 'cba\nabcdefg'],
        ['测试点 6：重复字符数量不足', 'aaa\naabaa'],
        ['测试点 7：重复字符数量足够', 'aaa\nabababa'],
        ['测试点 8：单字符匹配', 'z\naaaaz'],
        ['测试点 9：单字符不匹配', 'z\naaaay'],
        ['测试点 10：中等构造是子序列', (() => { const t = rng.str(200, 'abcd'); let s = ''; for (let i = 0; i < t.length; i++) if (rng.bool(0.35)) s += t[i]; return `${s || 'a'}\n${t}`; })()],
        ['测试点 11：中等随机长串改末位失败', (() => { const t = rng.str(500, 'abcde'); let s = ''; for (let i = 0; i < t.length; i++) if (rng.bool(0.2)) s += t[i]; return `${(s || 'a') + 'z'}\n${t}`; })()],
        ['测试点 12：满规模恰好成功', (() => { const t = rng.str(1900, 'abcdefghijklmnopqrstuvwxyz'); let s = ''; for (let i = 0; i < t.length; i++) if (rng.bool(0.5)) s += t[i]; return `${s}\n${t}`; })()],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-5-b');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-5', partNo: 2, grade: 2,
      title: '子串匹配与编辑：非重叠子串计数',
      desc: '给定主串 `s` 和模式串 `p`（均由小写英文字母组成）。\n\n请你从左到右扫描主串 `s`，每当找到一个完整匹配 `p` 的位置时，计数加 `1` 并**跳过该次匹配占用的全部字符**（即不重叠地继续向后查找）。输出最终统计到的非重叠出现次数。',
      input: '第一行主串 `s`。\n\n第二行模式串 `p`。',
      output: '一行一个整数，表示从左到右非重叠出现的次数。',
      range: '`1 ≤ |s|, |p| ≤ 2000`。',
      sampleNotes: [
        '位置 0 匹配一次后跳到位置 2，再匹配一次，输出 {{OUT}}。',
        '虽然 "aba" 有重叠出现，但非重叠匹配从左到右只能计 {{OUT}} 次。',
        '主串中不含模式串时输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s, p;
    if (!(cin >> s >> p)) return 0;
    int cnt = 0;
    size_t pos = 0;
    while (pos + p.size() <= s.size()) {
        size_t found = s.find(p, pos);
        if (found == string::npos) break;
        cnt++;
        pos = found + p.size();
    }
    cout << cnt << "\\n";
    return 0;
}
`,
      hints: [
        '使用 `s.find(p, pos)` 从下标 `pos` 开始查找下一次匹配位置。',
        '找到匹配下标 `found` 后，为了保证**不重叠**，应把下一次起点更新为 `pos = found + p.size()`，而不是 `found + 1`。',
        '当 `pos + p.size() > s.size()` 或 `found == string::npos` 时立即停止循环。',
      ],
      cases: [
        ['样例 1：连续重复无重叠', 'aaaa\naa'],
        ['样例 2：重叠陷阱', 'ababa\naba'],
        ['样例 3：完全未匹配', 'hello\nxyz'],
        ['测试点 4：模式串长于主串', 'abc\nabcde'],
        ['测试点 5：完全相等单次', 'gesp\ngesp'],
        ['测试点 6：单字符全匹配', 'zzzzzzz\nz'],
        ['测试点 7：连续交替三段', 'abcabcabc\nabc'],
        ['测试点 8：部分前缀回退', 'aabaaab\naab'],
        ['测试点 9：边界仅末位匹配', 'xxxxxxab\nab'],
        ['测试点 10：五次重叠对比', 'ababababab\naba'],
        ['测试点 11：构造随机嵌入模式', `${'x' + Array.from({ length: 15 }, () => 'qwe' + rng.str(rng.int(0, 4), 'abc')).join('')}\nqwe`],
        ['测试点 12：长二值串搜短模式', `${rng.str(600, 'ab')}\naba`],
        ['测试点 13：千个相同字符搜四连', `${'a'.repeat(1000)}\naaaa`],
        ['测试点 14：满规模最坏回退构造', `${'a'.repeat(1990) + 'b'}\n${'a'.repeat(30) + 'b'}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-5-c');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-5', partNo: 3, grade: 2,
      title: '子串匹配与编辑：凯撒密码解密还原',
      desc: '凯撒密码加密时，会把明文中的每个英文字母在字母表里**循环向后**移动 `k` 位（保持大小写不变），非英文字母（数字、空格、标点）保持原样。\n\n现在给定偏移量 `k` 和一行密文 `s`，请你把密文**解密还原**为原来的明文。',
      input: '第一行一个非负整数 `k`。\n\n第二行一行字符串 `s`（可能包含空格、标点、数字和大小写字母）。',
      output: '一行字符串，表示解密后的明文。',
      range: '`0 ≤ k ≤ 10^9`，`1 ≤ |s| ≤ 2000`。',
      sampleNotes: [
        '每个字母向前移动 3 位，D->A, E->B, F->C, d->a，得到 {{OUT}}。',
        'k = 26 相当于没有偏移，原文不变：{{OUT}}。',
        'k = 27 等价于向前移动 1 位，a 回绕到 z，得到 {{OUT}}。',
        'k = 0 且无字母时输出不变：{{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    long long k;
    if (!(cin >> k)) return 0;
    string s;
    getline(cin, s); // eat rest of first line
    if (!getline(cin, s)) return 0;
    if (!s.empty() && s.back() == '\\r') s.pop_back();
    int shift = (int)(k % 26);
    for (size_t i = 0; i < s.size(); i++) {
        if (s[i] >= 'a' && s[i] <= 'z') {
            s[i] = (char)('a' + (s[i] - 'a' - shift + 26) % 26);
        } else if (s[i] >= 'A' && s[i] <= 'Z') {
            s[i] = (char)('A' + (s[i] - 'A' - shift + 26) % 26);
        }
    }
    cout << s << "\\n";
    return 0;
}
`,
      hints: [
        '读完第一行的整数 `k` 后，先调用一次 `getline(cin, s)` 吃掉行尾换行符，再调用第二次 `getline(cin, s)` 读取整行密文。',
        '先化简 `shift = k % 26`；解密是向左回退，使用 `(c - base - shift + 26) % 26` 可避免负数取模问题。',
        '空格、数字、标点符号不属于英文字母，直接原样保留。',
      ],
      cases: [
        ['样例 1：常规偏移 3', '3\nDEF def!'],
        ['样例 2：偏移 26 还原', '26\nHello, GESP 2026!'],
        ['样例 3：跨边界回绕', '27\nA b c Z'],
        ['样例 4：k=0 无字母', '0\n12345 - 67890'],
        ['测试点 5：偏移 13 ROT13', '13\nUryyb Jbeyq'],
        ['测试点 6：偏移 25', '25\nZebra & Apple'],
        ['测试点 7：完整大小写字母表', '7\nABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz'],
        ['测试点 8：单字符回绕', '1\na'],
        ['测试点 9：单字符大写回绕', '5\nC'],
        ['测试点 10：超大偏移量 10^9', '1000000000\nAttack at dawn! 05:30'],
        ['测试点 11：含连续空格密文', '19\n  Jvkl   Tvkl  99  '],
        ['测试点 12：随机短密文', `${rng.int(1, 1000)}\n${rng.str(60, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ,.!')}`],
        ['测试点 13：26 的整数倍大数', `260000000\n${rng.str(120, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ ')}`],
        ['测试点 14：中等混合文本', `${rng.int(1, 1000000)}\n${rng.str(300, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?-: ')}`],
        ['测试点 15：长随机纯字母', `${rng.int(1, 1000000000)}\n${rng.str(900, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')}`],
        ['测试点 16：满规模密文', `999999999\nX${rng.str(1990, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ,.!?')}z`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-5-d');
    const vocab = ['cat', 'dog', 'cpp', 'code', 'fun', 'gesp', 'red', 'blue', 'CAT', 'doggy'];
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-5', partNo: 4, grade: 2,
      title: '子串匹配与编辑：全文指定单词替换',
      desc: '给定一行由单个空格隔开的单词序列 `s`，以及两个不含空格的非空单词 `from` 和 `to`。\n\n请你把 `s` 中所有与 `from` **完全相等**（区分大小写，不能只匹配某单词的一部分）的单词替换为 `to`。\n\n第一行输出替换后的整行句子；第二行输出一共发生了多少次替换。',
      input: '第一行：由空格隔开的若干单词（`s`）。\n\n第二行：目标词 `from`。\n\n第三行：替换词 `to`。',
      output: '第一行：替换后的单词序列（单个空格隔开）。\n\n第二行：整数，表示被替换的单词次数。',
      range: '`1 ≤ |s| ≤ 2000`，`1 ≤ |from|, |to| ≤ 50`。',
      sampleNotes: [
        '只有完整的 cat 被替换（2 次），cats 不受影响。',
        '大小写区分，Cat 不等于 cat，替换次数为 1。',
        '未找到目标词，原样输出且替换次数为 0。',
        'from 与 to 相同时，匹配的单词仍被计入替换操作。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string line, from, to;
    if (!getline(cin, line)) return 0;
    if (!line.empty() && line.back() == '\\r') line.pop_back();
    if (!(cin >> from >> to)) return 0;
    stringstream ss(line);
    string word;
    bool first = true;
    int cnt = 0;
    while (ss >> word) {
        if (!first) cout << " ";
        if (word == from) {
            cout << to;
            cnt++;
        } else {
            cout << word;
        }
        first = false;
    }
    cout << "\\n" << cnt << "\\n";
    return 0;
}
`,
      hints: [
        '使用 `stringstream ss(line)` 按空格逐个读出完整单词 `word`，这样就不会误伤 `cats` 中的 `cat`。',
        '如果 `word == from`，就输出 `to` 并让计数器 `cnt++`，否则原样输出 `word`。',
        '第一行输出所有单词（中间单个空格隔开），第二行输出替换次数 `cnt`。',
      ],
      cases: [
        ['样例 1：部分前缀不误替', 'cat cats my cat is cute\ncat\ndog'],
        ['样例 2：区分大小写', 'Cat cat CAT\ncat\ntiger'],
        ['样例 3：没有匹配词', 'one two three\nfour\nfive'],
        ['样例 4：新旧词相同', 'hi hi yo\nhi\nhi'],
        ['测试点 5：全部单词被替换', 'go go go go\ngo\nstop'],
        ['测试点 6：仅首尾单词匹配', 'ab cd ef ab\nab\nXYZ'],
        ['测试点 7：单个词命中', 'apple\napple\norange'],
        ['测试点 8：单个词未命中', 'apple\napp\norange'],
        ['测试点 9：替换后单词变长', 'a b a c a\na\nhello_world'],
        ['测试点 10：替换后单词变短', 'superlong x superlong\nsuperlong\ns'],
        ['测试点 11：含符号与数字词', 'v1 v2 v1.0 v1\nv1\nv3'],
        ['测试点 12：防止链式二次替换', 'a b a\na\nb'],
        ['测试点 13：随机词表 30 词', `${Array.from({ length: 30 }, () => rng.pick(vocab)).join(' ')}\ndog\nwolf`],
        ['测试点 14：随机词表含子串干扰', `${Array.from({ length: 40 }, () => rng.pick(vocab)).join(' ')}\ncat\nkitten`],
        ['测试点 15：百词高频替换', `${Array.from({ length: 100 }, () => rng.pick(['x', 'xx', 'xxx', 'y'])).join(' ')}\nx\nZ`],
        ['测试点 16：两百词随机句子', `${Array.from({ length: 200 }, () => rng.pick(vocab)).join(' ')}\ngesp\nNOI`],
        ['测试点 17：满规模单词全替', `${new Array(250).fill('code').join(' ')}\ncode\nprogram`],
        ['测试点 18：长词表稀疏命中', `${Array.from({ length: 200 }, (_, i) => (i === 5 || i === 190 ? 'TARGET' : rng.str(5, 'abcde'))).join(' ')}\nTARGET\nFOUND`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-5-e');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-5', partNo: 5, grade: 2,
      title: '子串匹配与编辑：最长公共前缀与单次编辑判定',
      desc: '给定两个非空小写英文字母字符串 `s` 和 `t`，请你计算以下三项指标：\n\n1. `lcp`：两串**最长公共前缀**的长度；\n2. `hamming`：若 `|s| = |t|`，为两串对应位置字符**不同**的个数（汉明距离）；否则为 `-1`；\n3. `oneEdit`：若 `t` 可以通过对 `s` 进行**至多 1 次**单字符编辑（不操作、插入 1 个字符、删除 1 个字符或替换 1 个字符）得到，输出 `YES`，否则输出 `NO`。',
      input: '第一行一个非空字符串 `s`。\n\n第二行一个非空字符串 `t`。',
      output: '一行三个结果：`lcp hamming oneEdit`，用空格隔开。',
      range: '`1 ≤ |s|, |t| ≤ 2000`。',
      sampleNotes: [
        '前缀 ab 相同（lcp=2），等长且 2 处不同，需 2 次编辑故为 NO。',
        '前缀 abc 相同（lcp=3），长度差 1 且仅末尾多 d，至多 1 次编辑故为 YES。',
        '完全相等：lcp=4，hamming=0，oneEdit=YES。',
        '前缀为空（lcp=0），仅插入首字符 a 即可变成 abc，故为 YES。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

bool isOneEdit(const string& a, const string& b) {
    int n = (int)a.size(), m = (int)b.size();
    if (abs(n - m) > 1) return false;
    if (n == m) {
        int diff = 0;
        for (int i = 0; i < n; i++) if (a[i] != b[i]) diff++;
        return diff <= 1;
    }
    const string& sh = (n < m) ? a : b;
    const string& lg = (n < m) ? b : a;
    size_t i = 0, j = 0;
    bool skipped = false;
    while (i < sh.size() && j < lg.size()) {
        if (sh[i] == lg[j]) {
            i++;
            j++;
        } else {
            if (skipped) return false;
            skipped = true;
            j++;
        }
    }
    return true;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s, t;
    if (!(cin >> s >> t)) return 0;
    size_t lcp = 0;
    while (lcp < s.size() && lcp < t.size() && s[lcp] == t[lcp]) lcp++;
    int hamming = -1;
    if (s.size() == t.size()) {
        hamming = 0;
        for (size_t i = 0; i < s.size(); i++) {
            if (s[i] != t[i]) hamming++;
        }
    }
    cout << lcp << " " << hamming << " " << (isOneEdit(s, t) ? "YES" : "NO") << "\\n";
    return 0;
}
`,
      hints: [
        '求 `lcp` 时从 `0` 开始向后比较，直到某串结束或出现 `s[lcp] != t[lcp]`。',
        '汉明距离只在两串等长时有定义，长度不等时直接输出 `-1`。',
        '判断至多 1 次编辑时按长度差分三种情况：`abs(n-m) > 1` 一定为 `NO`；`n == m` 检查汉明距离是否 `<= 1`；`|n-m| == 1` 用双指针尝试在较长串中跳过最多 1 个字符。',
      ],
      cases: [
        ['样例 1：等长不同两处', 'abcd\nabef'],
        ['样例 2：末尾插入一字符', 'abc\nabcd'],
        ['样例 3：两串完全相同', 'gesp\ngesp'],
        ['样例 4：开头插入一字符', 'bc\nabc'],
        ['测试点 5：等长仅差一处', 'hello\nhallo'],
        ['测试点 6：中间删除一字符', 'apple\naple'],
        ['测试点 7：长度差 1 但不可一次编辑', 'abcd\nabxye'],
        ['测试点 8：长度差 2', 'abc\nabcde'],
        ['测试点 9：单字符相同', 'z\nz'],
        ['测试点 10：单字符不同', 'a\nb'],
        ['测试点 11：首字符替换', 'xbcde\nabcde'],
        ['测试点 12：末字符替换', 'abcdx\nabcdy'],
        ['测试点 13：全不相同长串', `${'a'.repeat(50)}\n${'b'.repeat(50)}`],
        ['测试点 14：随机等长串', (() => { const s = rng.str(80, 'abcd'); return `${s}\n${s.slice(0, 40) + rng.str(40, 'abcd')}`; })()],
        ['测试点 15：长串中间插入一字符', (() => { const s = rng.str(300, 'abcdefghijklmnopqrstuvwxyz'); return `${s}\n${s.slice(0, 150) + 'q' + s.slice(150)}`; })()],
        ['测试点 16：长串中间删除一字符', (() => { const s = rng.str(400, 'abcdefghijklmnopqrstuvwxyz'); return `${s}\n${s.slice(0, 222) + s.slice(223)}`; })()],
        ['测试点 17：长串替换一处', (() => { const s = rng.str(600, 'abcdefghijklmnopqrstuvwxyz'); return `${s}\n${s.slice(0, 500) + (s[500] === 'a' ? 'b' : 'a') + s.slice(501)}`; })()],
        ['测试点 18：长串差两处失败', (() => { const s = rng.str(800, 'abcde'); const flip = (c) => (c === 'a' ? 'b' : 'a'); return `${s}\n${s.slice(0, 200) + flip(s[200]) + s.slice(201, 600) + flip(s[600]) + s.slice(601)}`; })()],
        ['测试点 19：满规模完全相同', (() => { const s = rng.str(1999, 'abcdefghijklmnopqrstuvwxyz'); return `${s}\n${s}`; })()],
        ['测试点 20：满规模末尾差一字符', (() => { const s = rng.str(1999, 'abcdefghijklmnopqrstuvwxyz'); return `${s}\n${s}z`; })()],
      ],
    }));
  }
}

function addLevel6(out) {
  // =========================================================================
  // 6. g2-array-basic-6 (二维网格基础操作)
  // =========================================================================
  {
    const rng = makeRng('g2-array-basic-6');
    const makeMat = (r, c, lo, hi) => Array.from({ length: r }, () => rng.arr(c, lo, hi).join(' ')).join('\n');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-6', partNo: 1, grade: 2,
      title: '二维网格基础操作：矩形顺时针旋转 90 度',
      desc: '给定一个 `r` 行 `c` 列的整数矩阵 `A`（**不一定是方阵**）。请你把它**顺时针旋转 90 度**，输出得到的 `c` 行 `r` 列新矩阵。\n\n坐标映射规律：原矩阵第 `i` 行第 `j` 列的元素（0-based）会移动到新矩阵的第 `j` 行第 `r - 1 - i` 列。',
      input: '第一行两个整数 `r` 和 `c`。\n\n接下来 `r` 行，每行 `c` 个用空格隔开的整数。',
      output: '共 `c` 行，每行 `r` 个用空格隔开的整数，表示顺时针旋转 90 度后的矩阵。',
      range: '`1 ≤ r, c ≤ 30`，`-1000 ≤ A_{i,j} ≤ 1000`。',
      sampleNotes: [
        '2×3 矩阵旋转后变为 3×2 矩阵，三行依次为 4 1、5 2、6 3。',
        '1×4 行向量顺时针旋转 90 度变为 4×1 列向量。',
        '2×2 方阵旋转 90 度后得到 2×2 结果。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int r, c;
    if (!(cin >> r >> c)) return 0;
    vector<vector<int>> a(r, vector<int>(c));
    for (int i = 0; i < r; i++)
        for (int j = 0; j < c; j++)
            cin >> a[i][j];
    for (int j = 0; j < c; j++) {
        for (int i = r - 1; i >= 0; i--) {
            if (i < r - 1) cout << " ";
            cout << a[i][j];
        }
        cout << "\\n";
    }
    return 0;
}
`,
      hints: [
        '顺时针旋转 90 度后，原来的**列**变成新的**行**，所以新矩阵尺寸是 `c × r`。',
        '外层循环枚举原矩阵的列 `j = 0..c-1`，内层循环**倒序**枚举原矩阵的行 `i = r-1..0`，依次输出 `a[i][j]` 即可。',
        '先在小矩形如 `2 × 3` 上手算一遍确认方向不是逆时针。',
      ],
      cases: [
        ['样例 1：2x3 非方阵', '2 3\n1 2 3\n4 5 6'],
        ['样例 2：1x4 单行变单列', '1 4\n10 20 30 40'],
        ['样例 3：2x2 方阵', '2 2\n1 2\n3 4'],
        ['测试点 4：1x1 单元素', '1 1\n-99'],
        ['测试点 5：4x1 单列变单行', '4 1\n5\n6\n7\n8'],
        ['测试点 6：3x3 含负数', '3 3\n-1 -2 -3\n0 5 10\n7 -8 9'],
        ['测试点 7：4x2 竖长矩形', `4 2\n${makeMat(4, 2, -20, 20)}`],
        ['测试点 8：2x5 横长矩形', `2 5\n${makeMat(2, 5, -50, 50)}`],
        ['测试点 9：6x6 随机方阵', `6 6\n${makeMat(6, 6, -100, 100)}`],
        ['测试点 10：10x15 长方形', `10 15\n${makeMat(10, 15, -500, 500)}`],
        ['测试点 11：20x12 竖长矩阵', `20 12\n${makeMat(20, 12, -1000, 1000)}`],
        ['测试点 12：满规模 30x30', `30 30\n${makeMat(30, 30, -1000, 1000)}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-6-b');
    const makeMat = (r, c, lo, hi) => Array.from({ length: r }, () => rng.arr(c, lo, hi).join(' ')).join('\n');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-6', partNo: 2, grade: 2,
      title: '二维网格基础操作：矩阵边界元素求和',
      desc: '给定一个 `r` 行 `c` 列的整数矩阵。请你计算所有位于**外边框**上（即第 `0` 行、第 `r - 1` 行、第 `0` 列或第 `c - 1` 列）的元素之和。\n\n注意：四个角以及单行/单列矩阵中的重叠元素都只能累加**一次**，不要重复计算！',
      input: '第一行两个整数 `r` 和 `c`。\n\n接下来 `r` 行，每行 `c` 个用空格隔开的整数。',
      output: '一行一个整数，表示矩阵外边框所有元素之和。',
      range: '`1 ≤ r, c ≤ 40`，`-10^6 ≤ A_{i,j} ≤ 10^6`。',
      sampleNotes: [
        '除中心元素 5 外其余 8 个元素都在边框上，总和为 {{OUT}}。',
        '单行矩阵所有元素都在边界上，只算一次，和为 {{OUT}}。',
        '单元素矩阵只加一次，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int r, c;
    if (!(cin >> r >> c)) return 0;
    long long sum = 0;
    for (int i = 0; i < r; i++) {
        for (int j = 0; j < c; j++) {
            long long x;
            cin >> x;
            if (i == 0 || i == r - 1 || j == 0 || j == c - 1) {
                sum += x;
            }
        }
    }
    cout << sum << "\\n";
    return 0;
}
`,
      hints: [
        '直接遍历每个格子 `(i, j)`，用逻辑或判定 `if (i == 0 || i == r - 1 || j == 0 || j == c - 1)` 就绝不会重复计算四角或单行单列！',
        '元素绝对值可达 `10^6`，建议使用 `long long` 累加。',
        '事实上这道题甚至不需要开二维数组，边读入边判断累加即可。',
      ],
      cases: [
        ['样例 1：3x3 排除中心', '3 3\n1 2 3\n4 5 6\n7 8 9'],
        ['样例 2：1x4 单行不重算', '1 4\n2 4 6 8'],
        ['样例 3：1x1 单元素', '1 1\n-42'],
        ['测试点 4：5x1 单列不重算', '5 1\n10\n-3\n7\n2\n-1'],
        ['测试点 5：2x2 全在边界', '2 2\n100 200\n300 400'],
        ['测试点 6：2x5 全在边界', `2 5\n${makeMat(2, 5, -50, 50)}`],
        ['测试点 7：5x2 全在边界', `5 2\n${makeMat(5, 2, -50, 50)}`],
        ['测试点 8：4x4 内部全为超大干扰值', '4 4\n1 1 1 1\n1 1000000 1000000 1\n1 1000000 1000000 1\n1 1 1 1'],
        ['测试点 9：全为负数边框', `6 7\n${makeMat(6, 7, -1000, -1)}`],
        ['测试点 10：10x10 边框零和', `10 10\n${Array.from({ length: 10 }, (_, i) => Array.from({ length: 10 }, (_, j) => (i === 0 || i === 9 || j === 0 || j === 9 ? ((i + j) % 2 === 0 ? 5 : -5) : 999)).join(' ')).join('\n')}`],
        ['测试点 11：15x20 随机', `15 20\n${makeMat(15, 20, -10000, 10000)}`],
        ['测试点 12：25x25 随机负数', `25 25\n${makeMat(25, 25, -100000, 100000)}`],
        ['测试点 13：35x35 极值边框', `35 35\n${Array.from({ length: 35 }, () => new Array(35).fill(1000000).join(' ')).join('\n')}`],
        ['测试点 14：满规模 40x40 随机', `40 40\n${makeMat(40, 40, -1000000, 1000000)}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-6-c');
    const makeMat = (r, c, lo, hi) => Array.from({ length: r }, () => rng.arr(c, lo, hi).join(' ')).join('\n');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-6', partNo: 3, grade: 2,
      title: '二维网格基础操作：矩阵鞍点全部定位',
      desc: '给定一个 `r` 行 `c` 列的整数矩阵（行列均从 `1` 开始编号）。\n\n如果某个位置 `(i, j)` 的值**大于或等于**第 `i` 行的所有元素，且**小于或等于**第 `j` 列的所有元素，则称 `(i, j)` 为该矩阵的一个**鞍点**。\n\n请你按行号从小到大、同行按列号从小到大的顺序输出所有鞍点（每行格式为 `i j val`）。如果不存在任何鞍点，输出 `NONE`。',
      input: '第一行两个整数 `r` 和 `c`。\n\n接下来 `r` 行，每行 `c` 个用空格隔开的整数。',
      output: '若有鞍点，每行输出三个整数 `i j val`（1-based）；若无鞍点，输出 `NONE`。',
      range: '`1 ≤ r, c ≤ 30`，`-10^6 ≤ A_{i,j} ≤ 10^6`。',
      sampleNotes: [
        '位置 (1,3) 的值为 3，是第 1 行最大值且是第 3 列最小值。',
        '该 2×2 矩阵不存在任何鞍点，输出 NONE。',
        '所有元素相等时，所有 4 个位置都满足行最大且列最小。',
        '1×1 矩阵唯一元素必为鞍点。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int r, c;
    if (!(cin >> r >> c)) return 0;
    vector<vector<int>> a(r, vector<int>(c));
    vector<int> rowMax(r), colMin(c);
    for (int i = 0; i < r; i++) {
        for (int j = 0; j < c; j++) {
            cin >> a[i][j];
            if (j == 0 || a[i][j] > rowMax[i]) rowMax[i] = a[i][j];
            if (i == 0 || a[i][j] < colMin[j]) colMin[j] = a[i][j];
        }
    }
    bool found = false;
    for (int i = 0; i < r; i++) {
        for (int j = 0; j < c; j++) {
            if (a[i][j] == rowMax[i] && a[i][j] == colMin[j]) {
                cout << (i + 1) << " " << (j + 1) << " " << a[i][j] << "\\n";
                found = true;
            }
        }
    }
    if (!found) cout << "NONE\\n";
    return 0;
}
`,
      hints: [
        '先预处理出每行的最大值 `rowMax[i]` 和每列的最小值 `colMin[j]`。',
        '然后按行主序遍历所有 `(i, j)`，满足 `a[i][j] == rowMax[i] && a[i][j] == colMin[j]` 的位置就是鞍点。',
        '输出坐标是 1-based（即 `i + 1`、`j + 1`）；若整个矩阵一个都没找到，输出 `NONE`。',
      ],
      cases: [
        ['样例 1：唯一鞍点', '3 3\n1 2 3\n4 5 6\n7 8 9'],
        ['样例 2：无鞍点', '2 2\n1 2\n3 1'],
        ['样例 3：全相等多鞍点', '2 2\n5 5\n5 5'],
        ['样例 4：1x1 必有鞍点', '1 1\n-7'],
        ['测试点 5：1x4 单行最大值', '1 4\n3 9 9 1'],
        ['测试点 6：4x1 单列最小值', '4 1\n10\n-5\n2\n-5'],
        ['测试点 7：2x4 双鞍点同行', '2 4\n5 1 5 2\n9 8 6 7'],
        ['测试点 8：4x4 负值无鞍点', '4 4\n-1 -9 -2 -8\n-8 -1 -9 -2\n-2 -8 -1 -9\n-9 -2 -8 -1'],
        ['测试点 9：严格递增旋转矩阵', '3 4\n10 20 30 40\n5 15 25 35\n1 11 21 31'],
        ['测试点 10：构造唯一中心鞍点', '5 5\n1 2 9 2 1\n2 3 8 3 2\n4 5 6 5 4\n2 3 7 3 2\n1 2 8 2 1'],
        ['测试点 11：全负数矩阵随机', `6 6\n${makeMat(6, 6, -100, -1)}`],
        ['测试点 12：10x10 窄值域易多鞍点', `10 10\n${makeMat(10, 10, 0, 2)}`],
        ['测试点 13：10x10 大值域多无鞍点', `10 10\n${makeMat(10, 10, -100000, 100000)}`],
        ['测试点 14：构造 15x15 全同值 1', `15 15\n${Array.from({ length: 15 }, () => new Array(15).fill(1).join(' ')).join('\n')}`],
        ['测试点 15：20x25 构造行最大在某列', `20 25\n${Array.from({ length: 20 }, (_, i) => Array.from({ length: 25 }, (_, j) => (j === 12 ? 500 + i : rng.int(-100, 400))).join(' ')).join('\n')}`],
        ['测试点 16：满规模 30x30 随机', `30 30\n${makeMat(30, 30, -1000000, 1000000)}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-6-d');
    const makeMines = (r, c, prob) => Array.from({ length: r }, () => Array.from({ length: c }, () => (rng.bool(prob) ? '*' : '.')).join('')).join('\n');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-6', partNo: 4, grade: 2,
      title: '二维网格基础操作：扫雷棋盘地雷数生成',
      desc: '给定一个 `r` 行 `c` 列的扫雷棋盘，其中 `\'*\'` 表示地雷，`\'.\'`（句点字符）表示空地。\n\n请你生成一个同样大小的结果棋盘：地雷格子仍输出 `\'*\'`；每个空地格子输出一个数字（`\'0\'~\'8\'`），表示它周围（上、下、左、右及四个对角线方向共 8 个邻居）中地雷的个数。',
      input: '第一行两个整数 `r` 和 `c`。\n\n接下来 `r` 行，每行一个长度为 `c` 的字符串，仅包含 `\'*\'` 和 `\'.\'`。',
      output: '共 `r` 行，每行一个长度为 `c` 的字符串，表示生成后的扫雷提示盘面。',
      range: '`1 ≤ r, c ≤ 30`。',
      sampleNotes: [
        '左上角 (0,0) 为地雷，其右侧和下方格子各邻 1 颗雷，右下角邻 2 颗雷。',
        '中心空地四周 8 个格子全为地雷，输出 8。',
        '全空棋盘每个格子周围地雷数均为 0。',
        '单行盘面每个空地只看左右邻居。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int r, c;
    if (!(cin >> r >> c)) return 0;
    vector<string> g(r);
    for (int i = 0; i < r; i++) cin >> g[i];
    for (int i = 0; i < r; i++) {
        for (int j = 0; j < c; j++) {
            if (g[i][j] == '*') {
                cout << '*';
            } else {
                int cnt = 0;
                for (int di = -1; di <= 1; di++) {
                    for (int dj = -1; dj <= 1; dj++) {
                        if (di == 0 && dj == 0) continue;
                        int ni = i + di, nj = j + dj;
                        if (ni >= 0 && ni < r && nj >= 0 && nj < c && g[ni][nj] == '*') cnt++;
                    }
                }
                cout << cnt;
            }
        }
        cout << "\\n";
    }
    return 0;
}
`,
      hints: [
        '用两层偏移循环 `di = -1..1`、`dj = -1..1`（跳过 `di == 0 && dj == 0`）就能简洁地检查 8 个相邻方向。',
        '访问 `g[ni][nj]` 之前必须先判断 `0 <= ni && ni < r && 0 <= nj && nj < c`，防止边缘格子越界。',
        '如果当前格子本身是 `\'*\'`，直接原样输出 `\'*\'`。',
      ],
      cases: [
        ['样例 1：3x3 基础盘面', '3 3\n*..\n...\n..*'],
        ['样例 2：八雷围空', '3 3\n***\n*.*\n***'],
        ['样例 3：全空棋盘', '2 4\n....\n....'],
        ['样例 4：1x5 单行', '1 5\n*.*..'],
        ['测试点 5：1x1 地雷', '1 1\n*'],
        ['测试点 6：1x1 空地', '1 1\n.'],
        ['测试点 7：4x1 单列', '4 1\n.\n*\n*\n.'],
        ['测试点 8：全为地雷 3x4', '3 4\n****\n****\n****'],
        ['测试点 9：棋盘格交替', '5 5\n*.*.*\n.*.*.\n*.*.*\n.*.*.\n*.*.*'],
        ['测试点 10：四角地雷', '4 5\n*...*\n.....\n.....\n*...*'],
        ['测试点 11：中等低密度', `6 8\n${makeMines(6, 8, 0.2)}`],
        ['测试点 12：中等高密度', `8 8\n${makeMines(8, 8, 0.65)}`],
        ['测试点 13：10x12 稀疏', `10 12\n${makeMines(10, 12, 0.15)}`],
        ['测试点 14：12x15 随机', `12 15\n${makeMines(12, 15, 0.35)}`],
        ['测试点 15：20x20 均匀', `20 20\n${makeMines(20, 20, 0.5)}`],
        ['测试点 16：25x25 高密', `25 25\n${makeMines(25, 25, 0.75)}`],
        ['测试点 17：满规模全空', `30 30\n${Array.from({ length: 30 }, () => '.'.repeat(30)).join('\n')}`],
        ['测试点 18：满规模 30x30 随机', `30 30\n${makeMines(30, 30, 0.4)}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-6-e');
    const makeSpiralQueries = (r, c, qs) => {
      const seen = new Set();
      const out = [];
      let guard = 0;
      while (out.length < qs && guard < 200) {
        guard++;
        const x = rng.int(1, r), y = rng.int(1, c);
        const k = `${x},${y}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(`${x} ${y}`);
      }
      return `${r} ${c} ${out.length}\n${out.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-6', partNo: 5, grade: 2,
      title: '二维网格基础操作：螺旋矩阵填数与坐标查询',
      desc: '在一个 `r` 行 `c` 列的空矩阵中，我们从左上角 `(1, 1)` 出发，按**顺时针螺旋**顺序依次填入整数 `1, 2, ..., r × c`（先向右走到边界或已填格子，再向下，再向左，再向上，不断向内收缩）。\n\n接下来给出 `q` 次查询，每次给出 1-based 坐标 `(x, y)`，请你输出该位置填入的整数。',
      input: '第一行三个整数 `r`、`c` 和 `q`。\n\n接下来 `q` 行，每行两个整数 `x` 和 `y`（`1 ≤ x ≤ r, 1 ≤ y ≤ c`）。',
      output: '共 `q` 行，每行一个整数，表示对应坐标上的螺旋填数值。',
      range: '`1 ≤ r, c ≤ 50`，`1 ≤ q ≤ 20`。',
      sampleNotes: [
        '3×3 螺旋矩阵为 [1,2,3; 8,9,4; 7,6,5]，查询 (1,1)=1, (2,2)=9, (3,1)=7。',
        '2×4 螺旋矩阵第 1 行为 1 2 3 4，第 2 行为 8 7 6 5。',
        '单行矩阵从左到右依次为 1..5。',
        '单列矩阵从上到下依次为 1..4。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int r, c, q;
    if (!(cin >> r >> c >> q)) return 0;
    vector<vector<int>> mat(r, vector<int>(c, 0));
    int top = 0, bottom = r - 1, left = 0, right = c - 1;
    int val = 1;
    while (top <= bottom && left <= right) {
        for (int j = left; j <= right; j++) mat[top][j] = val++;
        top++;
        for (int i = top; i <= bottom; i++) mat[i][right] = val++;
        right--;
        if (top <= bottom) {
            for (int j = right; j >= left; j--) mat[bottom][j] = val++;
            bottom--;
        }
        if (left <= right) {
            for (int i = bottom; i >= top; i--) mat[i][left] = val++;
            left++;
        }
    }
    while (q--) {
        int x, y;
        cin >> x >> y;
        cout << mat[x - 1][y - 1] << "\\n";
    }
    return 0;
}
`,
      hints: [
        '维护上下左右四个边界 `top, bottom, left, right`，每填完一条边就把对应边界往内收缩 1。',
        '填下边前必须先判断 `if (top <= bottom)`，填左边前必须先判断 `if (left <= right)`，否则单行/单列或非方阵中心会被重复覆盖。',
        '查询给出的坐标 `(x, y)` 是 1-based，访问数组时记得写 `mat[x - 1][y - 1]`。',
      ],
      cases: [
        ['样例 1：3x3 中心与角落', '3 3 3\n1 1\n2 2\n3 1'],
        ['样例 2：2x4 矩形查询', '2 4 4\n1 4\n2 4\n2 1\n2 2'],
        ['样例 3：1x5 单行', '1 5 3\n1 1\n1 3\n1 5'],
        ['样例 4：4x1 单列', '4 1 3\n1 1\n2 1\n4 1'],
        ['测试点 5：1x1 单格', '1 1 1\n1 1'],
        ['测试点 6：2x2 方阵全查', '2 2 4\n1 1\n1 2\n2 2\n2 1'],
        ['测试点 7：4x4 内圈查询', '4 4 4\n2 2\n2 3\n3 3\n3 2'],
        ['测试点 8：5x3 竖矩形', '5 3 5\n1 3\n3 2\n4 2\n5 1\n2 1'],
        ['测试点 9：3x6 横矩形', '3 6 5\n2 2\n2 5\n2 4\n3 1\n1 6'],
        ['测试点 10：6x6 四角与中心', '6 6 6\n1 1\n1 6\n6 6\n6 1\n3 3\n4 3'],
        ['测试点 11：7x7 奇数中心', '7 7 5\n4 4\n3 4\n4 5\n5 4\n4 3'],
        ['测试点 12：10x10 随机查询', makeSpiralQueries(10, 10, 10)],
        ['测试点 13：12x20 横长矩阵', makeSpiralQueries(12, 20, 12)],
        ['测试点 14：25x11 竖长矩阵', makeSpiralQueries(25, 11, 12)],
        ['测试点 15：30x30 随机 15 查', makeSpiralQueries(30, 30, 15)],
        ['测试点 16：1x50 极窄横条', makeSpiralQueries(1, 50, 10)],
        ['测试点 17：50x1 极窄竖条', makeSpiralQueries(50, 1, 10)],
        ['测试点 18：49x49 奇数满近', '49 49 6\n25 25\n24 24\n26 26\n1 49\n49 1\n49 49'],
        ['测试点 19：50x37 互质非方阵', makeSpiralQueries(50, 37, 20)],
        ['测试点 20：满规模 50x50', makeSpiralQueries(50, 50, 20)],
      ],
    }));
  }
}

function addLevel7(out) {
  // =========================================================================
  // 7. g2-array-basic-7 (规则模拟与状态机)
  // =========================================================================
  {
    const rng = makeRng('g2-array-basic-7');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-7', partNo: 1, grade: 2,
      title: '规则模拟与状态机：开关灯倍数翻转模拟',
      desc: '走廊里有 `n` 盏灯，编号为 `1` 到 `n`，初始全部处于**关闭**（`0`）状态。\n\n接下来进行 `m` 轮操作（`k = 1, 2, ..., m`）：在第 `k` 轮中，按下所有编号是 `k` 的**倍数**的灯的开关（开的变关，关的变开）。\n\n请你模拟整个过程，第一行输出最终处于**开启**状态的灯的数量；第二行按升序输出所有开启灯的编号（空格隔开）。',
      input: '一行两个正整数 `n` 和 `m`。',
      output: '第一行一个整数，表示最终亮着的灯数。\n\n第二行若干整数，升序输出所有亮着灯的编号，用空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ m ≤ 1000`。',
      sampleNotes: [
        'm = n = 5 时，只有约数个数为奇数的完全平方数 1 和 4 最终亮着。',
        '10 盏灯 3 轮后，编号 1, 5, 6, 7, 8, 9 亮着，共 6 盏。',
        '只有 1 轮时，所有灯都被翻开，共 4 盏。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<int> on(n + 1, 0);
    for (int k = 1; k <= m; k++) {
        for (int i = k; i <= n; i += k) {
            on[i] ^= 1;
        }
    }
    vector<int> ans;
    for (int i = 1; i <= n; i++) if (on[i]) ans.push_back(i);
    cout << ans.size() << "\\n";
    for (size_t i = 0; i < ans.size(); i++) {
        if (i) cout << " ";
        cout << ans[i];
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '用数组 `on[1..n]` 记录每盏灯的状态（`0` 关、`1` 开），翻转操作可以写成 `on[i] ^= 1` 或 `on[i] = 1 - on[i]`。',
        '第 `k` 轮直接让内层循环 `for (int i = k; i <= n; i += k)` 遍历倍数即可，无需对每个编号取模判断。',
        '注意本题 `m` 不一定等于 `n`，不能直接假设答案一定是完全平方数！',
      ],
      cases: [
        ['样例 1：经典 n=m=5', '5 5'],
        ['样例 2：m 小于 n', '10 3'],
        ['样例 3：仅第一轮', '4 1'],
        ['测试点 4：最小规模 1 1', '1 1'],
        ['测试点 5：m 大于 n', '10 25'],
        ['测试点 6：经典 n=m=16', '16 16'],
        ['测试点 7：恰好 2 轮留奇数', '15 2'],
        ['测试点 8：n=25 m=10', '25 10'],
        ['测试点 9：随机中规模', `${rng.int(30, 80)} ${rng.int(10, 80)}`],
        ['测试点 10：经典 n=m=100', '100 100'],
        ['测试点 11：n=500 m=250', '500 250'],
        ['测试点 12：满规模 n=m=1000', '1000 1000'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-7-b');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-7', partNo: 2, grade: 2,
      title: '规则模拟与状态机：机器人转向行走模拟',
      desc: '一个机器人在无限大的平面网格上，初始位于原点 `(0, 0)`，面朝**正北方向 `N`**（`+y` 方向）。\n\n接下来它会按顺序执行一条长度为 `k` 的指令串，其中每个字符含义如下：\n\n- `L`：原地**左转** 90 度；\n- `R`：原地**右转** 90 度；\n- `F`：向当前面对的方向**前进** 1 格。\n\n四个方向对应的坐标变化为：`N:(0, +1)`、`E:(+1, 0)`、`S:(0, -1)`、`W:(-1, 0)`。请输出执行完所有指令后机器人的坐标和朝向。',
      input: '第一行一个整数 `k`。\n\n第二行一个长度为 `k` 的指令串，仅包含 `L`、`R`、`F`。',
      output: '一行：`x y dir`，其中 `x, y` 为整数坐标，`dir` 为 `N`、`E`、`S`、`W` 之一。',
      range: '`1 ≤ k ≤ 2000`。',
      sampleNotes: [
        '走 2 步到 (0,2)，右转朝 E，走 1 步到 (1,2)，右转朝 S，最终 {{OUT}}。',
        '正方形绕一圈回到原点并恢复朝北：{{OUT}}。',
        '左转朝 W 后走 3 步到 (-3, 0)，最终 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int k;
    string cmd;
    if (!(cin >> k >> cmd)) return 0;
    const int dx[4] = {0, 1, 0, -1};
    const int dy[4] = {1, 0, -1, 0};
    const char dc[4] = {'N', 'E', 'S', 'W'};
    int d = 0, x = 0, y = 0;
    for (int i = 0; i < k && i < (int)cmd.size(); i++) {
        if (cmd[i] == 'L') d = (d + 3) % 4;
        else if (cmd[i] == 'R') d = (d + 1) % 4;
        else if (cmd[i] == 'F') {
            x += dx[d];
            y += dy[d];
        }
    }
    cout << x << " " << y << " " << dc[d] << "\\n";
    return 0;
}
`,
      hints: [
        '按顺时针顺序给方向编号：`0=N, 1=E, 2=S, 3=W`。',
        '右转 `R` 就是 `d = (d + 1) % 4`；左转 `L` 就是 `d = (d + 3) % 4`（避免负数）。',
        '配合方向数组 `dx = {0, 1, 0, -1}`、`dy = {1, 0, -1, 0}`，遇到 `F` 时只需 `x += dx[d]; y += dy[d];`。',
      ],
      cases: [
        ['样例 1：常规前进转向', '5\nFFRFR'],
        ['样例 2：正方形闭环', '8\nFRFRFRFR'],
        ['样例 3：左转西行', '4\nLFFF'],
        ['测试点 4：单步向前', '1\nF'],
        ['测试点 5：原地左转', '1\nL'],
        ['测试点 6：连续右转四圈', '16\nRRRRRRRRRRRRRRRR'],
        ['测试点 7：连续掉头来回', '10\nFRRFRRFRRF'],
        ['测试点 8：一路向南', '7\nLLFFFFF'],
        ['测试点 9：左转矩形闭环', '12\nFFLFLFFLFLFF'],
        ['测试点 10：中等随机指令', `50\n${rng.str(50, 'LRFF')}`],
        ['测试点 11：偏向长距离前行', `150\n${rng.str(150, 'LRFFFFFF')}`],
        ['测试点 12：长程螺旋走格', `400\n${rng.str(400, 'LLRFF')}`],
        ['测试点 13：两千步直线向北', `2000\n${'F'.repeat(2000)}`],
        ['测试点 14：满规模随机指令', `2000\n${rng.str(2000, 'LRFFF')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-7-c');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-7', partNo: 3, grade: 2,
      title: '规则模拟与状态机：多次完美交叉洗牌',
      desc: '桌上有一叠共 `2n` 张扑克牌，从顶到底初始编号为 `1, 2, ..., 2n`。\n\n一次**完美外洗牌**规则如下：把牌平均分成上半叠 `A_0..A_{n-1}` 和下半叠 `B_0..B_{n-1}`，然后交替插在一起形成新牌叠：`A_0, B_0, A_1, B_1, ..., A_{n-1}, B_{n-1}`。\n\n给定 `n`、洗牌次数 `t` 和查询位置 `p`（1-based），请你输出洗牌 `t` 次后：**位置 `p` 上的牌编号**以及**编号为 `2` 的牌当前所在的 1-based 位置**。',
      input: '一行三个整数 `n`、`t` 和 `p`。',
      output: '一行两个整数 `cardAtP posOf2`，用空格隔开。',
      range: '`1 ≤ n ≤ 200`，`0 ≤ t ≤ 200`，`1 ≤ p ≤ 2n`。',
      sampleNotes: [
        'n=3 共 6 张牌，1 次洗牌后为 1 4 2 5 3 6，位置 2 是 4，牌 2 在位置 3。',
        't = 0 不洗牌，位置 4 是 4，牌 2 在位置 2。',
        'n=4 共 8 张牌，3 次洗牌后恢复原序 1 2 3 4 5 6 7 8。',
        'n=1 只有 2 张牌，任意次洗牌仍为 1 2。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, t, p;
    if (!(cin >> n >> t >> p)) return 0;
    int m = 2 * n;
    vector<int> deck(m), nxt(m);
    for (int i = 0; i < m; i++) deck[i] = i + 1;
    for (int step = 0; step < t; step++) {
        for (int i = 0; i < n; i++) {
            nxt[2 * i] = deck[i];
            nxt[2 * i + 1] = deck[n + i];
        }
        deck.swap(nxt);
    }
    int pos2 = -1;
    for (int i = 0; i < m; i++) {
        if (deck[i] == 2) {
            pos2 = i + 1;
            break;
        }
    }
    cout << deck[p - 1] << " " << pos2 << "\\n";
    return 0;
}
`,
      hints: [
        '用长度为 `2n` 的数组 `deck` 存储当前牌序，另备数组 `nxt` 存放洗一次后的新牌序。',
        '单次洗牌循环 `i = 0..n-1`：`nxt[2 * i] = deck[i]`，`nxt[2 * i + 1] = deck[n + i]`，完成后交换 `deck` 与 `nxt`。',
        '洗牌 `t` 次后输出 `deck[p - 1]`，并扫描找出 `deck[i] == 2` 的 1-based 下标 `i + 1`。',
      ],
      cases: [
        ['样例 1：6 张牌洗 1 次', '3 1 2'],
        ['样例 2：t=0 不洗牌', '3 0 4'],
        ['样例 3：8 张牌 3 次复原', '4 3 3'],
        ['样例 4：最小牌叠 n=1', '1 5 2'],
        ['测试点 5：6 张牌洗 2 次', '3 2 5'],
        ['测试点 6：6 张牌洗 4 次复原', '3 4 2'],
        ['测试点 7：10 张牌洗 1 次', '5 1 10'],
        ['测试点 8：10 张牌洗 3 次', '5 3 7'],
        ['测试点 9：查询顶牌永远是 1', '12 7 1'],
        ['测试点 10：查询底牌永远是 2n', '12 7 24'],
        ['测试点 11：标准 52 张牌洗 8 次复原', '26 8 15'],
        ['测试点 12：标准 52 张牌洗 4 次', '26 4 2'],
        ['测试点 13：50 张牌中次数', '25 19 31'],
        ['测试点 14：中等规模随机', `${rng.int(40, 100)} ${rng.int(20, 120)} ${rng.int(1, 80)}`],
        ['测试点 15：较大规模 150 对', '150 97 233'],
        ['测试点 16：满规模 200 对 200 次', '200 200 137'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-7-d');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-7', partNo: 4, grade: 2,
      title: '规则模拟与状态机：约瑟夫报数出列模拟',
      desc: '`n` 个人围成一圈，编号依次为 `1, 2, ..., n`。从编号 `1` 开始顺时针从 `1` 报数，每次报到 `k` 的人出列；接着从出列者的下一位仍在圈中的人重新从 `1` 开始报数，直到所有人都出列。\n\n第一行输出**最后幸存者**（最后一个出列者）的编号；第二行按出列顺序输出全部 `n` 个人的编号（空格隔开）。',
      input: '一行两个正整数 `n` 和 `k`。',
      output: '第一行一个整数，表示最后幸存者的编号。\n\n第二行 `n` 个整数，表示完整的出列顺序，用空格隔开。',
      range: '`1 ≤ n ≤ 400`，`1 ≤ k ≤ 1000`。',
      sampleNotes: [
        '5 人报数 2：依次出列 2, 4, 1, 5, 3，最后剩下 3。',
        '1 人报数 1，依次出列 1，最后幸存 1。',
        'k = 1 时按 1, 2, 3, 4 顺序依次出列，最后剩下 4。',
        'k > n 时依然循环跳过报数。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<int> alive;
    for (int i = 1; i <= n; i++) alive.push_back(i);
    vector<int> order;
    int idx = 0;
    while (!alive.empty()) {
        idx = (idx + k - 1) % (int)alive.size();
        order.push_back(alive[idx]);
        alive.erase(alive.begin() + idx);
        if (idx == (int)alive.size()) idx = 0;
    }
    cout << order.back() << "\\n";
    for (size_t i = 0; i < order.size(); i++) {
        if (i) cout << " ";
        cout << order[i];
    }
    cout << "\\n";
    return 0;
}
`,
      hints: [
        '把仍在圈中的人存进动态数组 `alive`；每次从当前起点 `idx` 向前走 `k - 1` 步，取模 `(idx + k - 1) % alive.size()` 即可跳过重复空转。',
        '使用 `alive.erase(alive.begin() + idx)` 删除出列者后，原来的下一位自然移到了 `idx` 位置。',
        '注意当删掉的是末尾元素时，`idx` 会等于新的 `alive.size()`，此时下轮开始前绕回 `0`（取模也会自动处理）。',
      ],
      cases: [
        ['样例 1：5 人报数 2', '5 2'],
        ['样例 2：单人游戏', '1 1'],
        ['样例 3：k=1 顺序出列', '4 1'],
        ['样例 4：k 大于 n', '4 6'],
        ['测试点 5：经典 7 人报数 3', '7 3'],
        ['测试点 6：单人超大 k', '1 999'],
        ['测试点 7：双人大 k 奇偶', '2 5'],
        ['测试点 8：双人偶 k', '2 8'],
        ['测试点 9：10 人报数 10', '10 10'],
        ['测试点 10：12 人报数 7', '12 7'],
        ['测试点 11：25 人大 k', '25 100'],
        ['测试点 12：经典 41 人报数 3', '41 3'],
        ['测试点 13：60 人随机 k', `60 ${rng.int(2, 50)}`],
        ['测试点 14：100 人报数 13', '100 13'],
        ['测试点 15：150 人大 k', '150 997'],
        ['测试点 16：250 人报数 17', '250 17'],
        ['测试点 17：350 人报数 1', '350 1'],
        ['测试点 18：满规模 400 人', '400 1000'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-7-e');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-7', partNo: 5, grade: 2,
      title: '规则模拟与状态机：电梯停靠调度耗时模拟',
      desc: '一栋大楼的电梯初始停在 **1 层**，当前时间为 `0`。接下来依次收到 `n` 个目标楼层请求 `f_1, f_2, ..., f_n`，电梯必须**严格按请求顺序**运行，规则如下：\n\n- 向上运行 **1 层**耗时 `6` 秒；\n- 向下运行 **1 层**耗时 `4` 秒；\n- 当目标楼层与当前楼层**不同**时，到达该目标楼层后需开门停靠等待 `5` 秒；\n- 如果目标楼层与当前楼层**相同**（连续重复请求同一层），则不移动也不额外增加停靠等待时间。\n\n请输出：第一行总耗时（秒）；第二行三个整数，依次是总上行层数、总下行层数和实际停靠次数。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个用空格隔开的正整数，表示请求的楼层序列。',
      output: '第一行一个整数，表示总耗时。\n\n第二行三个整数 `upFloors downFloors stops`，用空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ f_i ≤ 1000`。',
      sampleNotes: [
        '1->3(+2层 12s+5s), 3->2(-1层 4s+5s), 2->5(+3层 18s+5s)，共 49 秒。',
        '全程都在初始 1 层，不移动不停靠，耗时 0 秒。',
        '1->4(+3层 18s+5s), 重复请求 4 层跳过，4->1(-3层 12s+5s)，共 40 秒。',
        '1->1 跳过，1->10(+9层 54s+5s)，10->10 跳过，共 59 秒。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    long long cur = 1, totalTime = 0, up = 0, down = 0, stops = 0;
    for (int i = 0; i < n; i++) {
        long long f;
        cin >> f;
        if (f > cur) {
            long long d = f - cur;
            up += d;
            totalTime += d * 6 + 5;
            stops++;
            cur = f;
        } else if (f < cur) {
            long long d = cur - f;
            down += d;
            totalTime += d * 4 + 5;
            stops++;
            cur = f;
        }
    }
    cout << totalTime << "\\n";
    cout << up << " " << down << " " << stops << "\\n";
    return 0;
}
`,
      hints: [
        '用 `cur` 记录电梯当前所在楼层（初始值必须设为 `1`，而不是 `0`）。',
        '读入目标楼层 `f` 时分三种情况：`f > cur` 上行、`f < cur` 下行、`f == cur` 忽略本次请求。',
        '总时间、上行总层数、下行总层数都使用 `long long` 累加，避免数据规模大时溢出。',
      ],
      cases: [
        ['样例 1：常规上下调度', '3\n3 2 5'],
        ['样例 2：全为初始 1 层', '4\n1 1 1 1'],
        ['样例 3：含连续重复楼层', '4\n4 4 1 1'],
        ['样例 4：首尾重复停靠', '4\n1 10 10 10'],
        ['测试点 5：单次请求 1000 层', '1\n1000'],
        ['测试点 6：逐层上升到 10', '9\n2 3 4 5 6 7 8 9 10'],
        ['测试点 7：直上直下往返', '4\n10 1 10 1'],
        ['测试点 8：密集重复请求', '8\n2 2 2 5 5 3 3 3'],
        ['测试点 9：单步邻层上下', '10\n2 1 2 1 2 1 2 1 2 1'],
        ['测试点 10：先升后逐层下降', '11\n10 9 8 7 6 5 4 3 2 1 1'],
        ['测试点 11：中等随机楼层', `30\n${rng.arr(30, 1, 50).join(' ')}`],
        ['测试点 12：窄楼层多重复', `50\n${rng.arr(50, 1, 5).join(' ')}`],
        ['测试点 13：全程随机百层楼', `100\n${rng.arr(100, 1, 100).join(' ')}`],
        ['测试点 14：高频往返大跨度', `100\n${Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 1000 : 1)).join(' ')}`],
        ['测试点 15：两百随机请求', `200\n${rng.arr(200, 1, 500).join(' ')}`],
        ['测试点 16：四百全同高楼层', `400\n${new Array(400).fill(777).join(' ')}`],
        ['测试点 17：五百随机请求', `500\n${rng.arr(500, 1, 1000).join(' ')}`],
        ['测试点 18：满规模单调上升', `1000\n${Array.from({ length: 1000 }, (_, i) => i + 1).join(' ')}`],
        ['测试点 19：满规模极值震荡', `1000\n${Array.from({ length: 1000 }, (_, i) => (i % 2 === 0 ? 1000 : 1)).join(' ')}`],
        ['测试点 20：满规模随机请求', `1000\n${rng.arr(1000, 1, 1000).join(' ')}`],
      ],
    }));
  }
}

function addLevel8(out) {
  // =========================================================================
  // 8. g2-array-basic-8 (二级综合枚举专项)
  // =========================================================================
  {
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-8', partNo: 1, grade: 2,
      title: '二级综合枚举专项：勾股三元组计数',
      desc: '给定一个正整数 `n`，请你统计满足以下条件的整数组合 `(a, b, c)` 的个数：\n\n- `1 ≤ a < b < c ≤ n`\n- `a^2 + b^2 = c^2`\n\n注意：`a, b, c` 之间不必互质（例如 `(6, 8, 10)` 也算一个合法勾股三元组）。',
      input: '一行一个正整数 `n`。',
      output: '一行一个整数，表示合法勾股三元组的个数。',
      range: '`1 ≤ n ≤ 500`。',
      sampleNotes: [
        '仅有 (3, 4, 5) 满足条件，输出 {{OUT}}。',
        '有 (3, 4, 5) 和 (6, 8, 10) 共 {{OUT}} 组。',
        '小于 5 时不存在任何勾股三元组，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    int cnt = 0;
    for (int a = 1; a <= n; a++) {
        for (int b = a + 1; b <= n; b++) {
            int s = a * a + b * b;
            int c = (int)(sqrt((double)s) + 0.5);
            if (c <= n && c > b && c * c == s) cnt++;
        }
    }
    cout << cnt << "\\n";
    return 0;
}
`,
      hints: [
        '如果直接写三重循环枚举 `a, b, c`，在 `n = 500` 时会做上亿次运算容易超时。',
        '只需两重循环枚举 `a` 和 `b`（`a < b`），然后计算 `s = a*a + b*b`，令 `c = (int)(sqrt(s) + 0.5)`，再反过来验算 `c * c == s && c <= n`。',
        '注意 `b` 从 `a + 1` 开始，这样就天然保证了 `a < b`，不会重复统计 `(3,4,5)` 和 `(4,3,5)`。',
      ],
      cases: [
        ['样例 1：最小勾股数', '5'],
        ['样例 2：含倍数三元组', '10'],
        ['样例 3：无解边界', '4'],
        ['测试点 4：最小输入 1', '1'],
        ['测试点 5：n=13 含 5-12-13', '13'],
        ['测试点 6：n=20', '20'],
        ['测试点 7：n=25 含 7-24-25', '25'],
        ['测试点 8：n=50', '50'],
        ['测试点 9：n=100', '100'],
        ['测试点 10：n=200', '200'],
        ['测试点 11：n=350', '350'],
        ['测试点 12：满规模 n=500', '500'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-8-b');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-8', partNo: 2, grade: 2,
      title: '二级综合枚举专项：两数组定和配对数',
      desc: '给定两个整数数组 `A`（长度 `n`）和 `B`（长度 `m`），以及一个目标整数 `target`。\n\n请你统计有多少对下标 `(i, j)`（`0 ≤ i < n, 0 ≤ j < m`）满足 `A[i] + B[j] = target`。注意：即使数组中有重复数值，只要下标组合不同就分别计数。',
      input: '第一行三个整数 `n`、`m` 和 `target`。\n\n第二行 `n` 个整数，表示数组 `A`。\n\n第三行 `m` 个整数，表示数组 `B`。',
      output: '一行一个整数，表示满足条件的下标配对总数。',
      range: '`1 ≤ n, m ≤ 500`，`-10^9 ≤ A[i], B[j], target ≤ 10^9`。',
      sampleNotes: [
        '满足 A[i]+B[j]=5 的有 (1,4), (2,3), (3,2)，共 {{OUT}} 对。',
        'A 的每个元素与 B 的每个元素相加都等于 10，共 2×3={{OUT}} 对。',
        '没有任何组合之和等于 100，输出 {{OUT}}。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    long long target;
    if (!(cin >> n >> m >> target)) return 0;
    vector<long long> a(n), b(m);
    for (int i = 0; i < n; i++) cin >> a[i];
    for (int j = 0; j < m; j++) cin >> b[j];
    long long cnt = 0;
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < m; j++) {
            if (a[i] + b[j] == target) cnt++;
        }
    }
    cout << cnt << "\\n";
    return 0;
}
`,
      hints: [
        '数据范围 `n, m ≤ 500`，双重循环枚举 `i = 0..n-1`、`j = 0..m-1` 最多只做 `250000` 次判断，非常快。',
        '元素和目标值绝对值可达 `10^9`，相加时可能超出 `int` 范围，必须全部使用 `long long`。',
        '重复元素对应的不同下标组合都要分别累加。',
      ],
      cases: [
        ['样例 1：常规正整数', '3 3 5\n1 2 3\n2 3 4'],
        ['样例 2：重复值全匹配', '2 3 10\n4 4\n6 6 6'],
        ['样例 3：无合法配对', '2 2 100\n1 2\n3 4'],
        ['测试点 4：单元素命中', '1 1 0\n-5\n5'],
        ['测试点 5：单元素未命中', '1 1 1\n-5\n5'],
        ['测试点 6：负数相加目标为负', '4 4 -10\n-3 -7 -5 -5\n-5 -3 -5 -7'],
        ['测试点 7：int 溢出边界', '3 3 0\n1000000000 -1000000000 0\n-1000000000 1000000000 0'],
        ['测试点 8：极值目标相加', '2 2 1000000000\n1000000000 500000000\n0 500000000'],
        ['测试点 9：窄值域高碰撞', `20 25 0\n${rng.arr(20, -3, 3).join(' ')}\n${rng.arr(25, -3, 3).join(' ')}`],
        ['测试点 10：中等规模随机', `60 70 10\n${rng.arr(60, -20, 30).join(' ')}\n${rng.arr(70, -20, 30).join(' ')}`],
        ['测试点 11：较大随机负目标', `150 150 -15\n${rng.arr(150, -50, 50).join(' ')}\n${rng.arr(150, -50, 50).join(' ')}`],
        ['测试点 12：大值域精确无解', `200 200 999999999\n${rng.arr(200, -100000, 100000).join(' ')}\n${rng.arr(200, -100000, 100000).join(' ')}`],
        ['测试点 13：全匹配中等规模', `300 300 0\n${new Array(300).fill(777).join(' ')}\n${new Array(300).fill(-777).join(' ')}`],
        ['测试点 14：满规模 500x500 全匹配', `500 500 2\n${new Array(500).fill(1).join(' ')}\n${new Array(500).fill(1).join(' ')}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-8-c');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-8', partNo: 3, grade: 2,
      title: '二级综合枚举专项：无重复数字三位数构造',
      desc: '给定 `k` 个**互不相同**的十进制数字（来自 `0` 到 `9`）。请你用这组数字构成所有满足以下条件的**三位正整数**：\n\n- 数值范围在 `100` 到 `999` 之间（即百位数字不能为 `0`）；\n- 组成该三位数的三个数字（百位、十位、个位）**两两互不相同**。\n\n第一行输出合法三位数的总个数；第二行若个数大于 `0`，输出其中**最小**和**最大**的三位数（空格隔开）；若个数为 `0`，输出 `NONE`。',
      input: '第一行一个整数 `k`。\n\n第二行 `k` 个用空格隔开的互不相同的数字（均在 `0..9` 范围内，顺序不保证有序）。',
      output: '第一行一个整数，表示合法三位数个数。\n\n第二行：有解时输出最小和最大合法三位数（空格隔开）；无解时输出 `NONE`。',
      range: '`1 ≤ k ≤ 10`。',
      sampleNotes: [
        '用 1, 2, 3 可构成 6 个无重复数字三位数，最小 123，最大 321。',
        '用 0, 1, 2 时百位不能为 0，合法的有 102, 120, 201, 210 共 4 个。',
        '只有 2 个数字无法凑出 3 个互不相同的数字，输出 0 和 NONE。',
        '含 0, 5, 8, 9 时，最小为 508，最大为 985。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int k;
    if (!(cin >> k)) return 0;
    int ok[10] = {0};
    for (int i = 0; i < k; i++) {
        int d;
        cin >> d;
        ok[d] = 1;
    }
    int cnt = 0, mn = -1, mx = -1;
    for (int num = 100; num <= 999; num++) {
        int a = num / 100, b = (num / 10) % 10, c = num % 10;
        if (ok[a] && ok[b] && ok[c] && a != b && a != c && b != c) {
            cnt++;
            if (mn == -1) mn = num;
            mx = num;
        }
    }
    cout << cnt << "\\n";
    if (cnt == 0) cout << "NONE\\n";
    else cout << mn << " " << mx << "\\n";
    return 0;
}
`,
      hints: [
        '用桶数组 `ok[10]` 标记哪些数字可用，然后直接从小到大枚举 `num = 100..999`。',
        '拆出百位 `a`、十位 `b`、个位 `c`，判断 `ok[a] && ok[b] && ok[c] && a != b && a != c && b != c`。',
        '枚举本身就是升序的，所以第一个合法数就是最小值 `mn`，最后一个合法数就是最大值 `mx`，且 `num >= 100` 自然排除了前导零。',
      ],
      cases: [
        ['样例 1：三个非零数字', '3\n1 2 3'],
        ['样例 2：含零前导限制', '3\n0 1 2'],
        ['样例 3：不足三位无解', '2\n7 9'],
        ['样例 4：四数字乱序', '4\n9 0 8 5'],
        ['测试点 5：仅单个数字 0', '1\n0'],
        ['测试点 6：仅单个非零数字', '1\n5'],
        ['测试点 7：三数字大值', '3\n9 7 8'],
        ['测试点 8：两数字含零', '2\n0 4'],
        ['测试点 9：五数字不含零', '5\n6 2 9 4 1'],
        ['测试点 10：五数字含零', '5\n3 0 7 1 8'],
        ['测试点 11：六数字偶数加五', '6\n0 2 4 6 8 5'],
        ['测试点 12：七数字乱序', `7\n${rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 7).join(' ')}`],
        ['测试点 13：八数字缺 0 与 9', '8\n8 7 6 5 4 3 2 1'],
        ['测试点 14：九数字仅缺 0', '9\n1 2 3 4 5 6 7 8 9'],
        ['测试点 15：九数字仅缺 9', '9\n8 7 6 5 4 3 2 1 0'],
        ['测试点 16：全部十个数字', '10\n5 0 9 3 7 1 8 2 6 4'],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-8-d');
    const makeBinMat = (r, c, prob) => Array.from({ length: r }, () => Array.from({ length: c }, () => (rng.bool(prob) ? 1 : 0)).join(' ')).join('\n');
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-8', partNo: 4, grade: 2,
      title: '二级综合枚举专项：最大全 1 正方形边长',
      desc: '给定一个 `r` 行 `c` 列的 `0/1` 矩阵。请你找出其中**全部由 `1` 组成**的最大正方形子矩阵的**边长**，以及矩阵中**恰好具有该最大边长**的全 `1` 正方形一共有多少个（不同位置允许重叠）。\n\n如果矩阵中全都是 `0`，输出 `0 0`。',
      input: '第一行两个整数 `r` 和 `c`。\n\n接下来 `r` 行，每行 `c` 个用空格隔开的整数（`0` 或 `1`）。',
      output: '一行两个整数 `maxSide count`，用空格隔开。',
      range: '`1 ≤ r, c ≤ 40`。',
      sampleNotes: [
        '最大全 1 正方形边长为 2，共有 2 个（分别以 (1,2) 和 (1,3) 为左上角）。',
        '矩阵全为 0，输出 0 0。',
        '最大全 1 正方形边长为 3，整个矩阵只有 1 个。',
        '3×3 棋盘格中互不相连的 1 共有 5 个边长为 1 的正方形。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int r, c;
    if (!(cin >> r >> c)) return 0;
    vector<vector<int>> dp(r, vector<int>(c, 0));
    int maxSide = 0, count = 0;
    for (int i = 0; i < r; i++) {
        for (int j = 0; j < c; j++) {
            int x;
            cin >> x;
            if (x == 1) {
                if (i == 0 || j == 0) dp[i][j] = 1;
                else dp[i][j] = min(dp[i - 1][j], min(dp[i][j - 1], dp[i - 1][j - 1])) + 1;
                if (dp[i][j] > maxSide) {
                    maxSide = dp[i][j];
                    count = 1;
                } else if (dp[i][j] == maxSide) {
                    count++;
                }
            }
        }
    }
    cout << maxSide << " " << count << "\\n";
    return 0;
}
`,
      hints: [
        '枚举思路：对每个格子 `(i, j)` 从 `k = 1` 开始尝试扩大正方形边长，直到超出边界或出现 `0` 为止。',
        '更快的技巧：记 `dp[i][j]` 为以 `(i, j)` 作右下角的最大全 `1` 正方形边长；若该格为 `1`，则 `dp[i][j] = min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]) + 1`。',
        '维护 `maxSide` 时，若遇到更大的边长就把 `count` 重置为 `1`；若等于当前 `maxSide` 就把 `count++`。',
      ],
      cases: [
        ['样例 1：双重叠 2x2', '3 5\n1 0 1 1 1\n0 1 1 1 1\n0 0 1 0 0'],
        ['样例 2：全零矩阵', '2 3\n0 0 0\n0 0 0'],
        ['样例 3：全一 3x3', '3 3\n1 1 1\n1 1 1\n1 1 1'],
        ['样例 4：棋盘格仅单点', '3 3\n1 0 1\n0 1 0\n1 0 1'],
        ['测试点 5：1x1 为 1', '1 1\n1'],
        ['测试点 6：1x1 为 0', '1 1\n0'],
        ['测试点 7：1x6 单行', '1 6\n1 0 1 1 0 1'],
        ['测试点 8：5x1 单列', '5 1\n0\n1\n1\n0\n1'],
        ['测试点 9：两个分离 2x2', '5 5\n1 1 0 0 0\n1 1 0 0 0\n0 0 0 0 0\n0 0 0 1 1\n0 0 0 1 1'],
        ['测试点 10：含空洞 4x4', '4 4\n1 1 1 1\n1 0 1 1\n1 1 1 1\n1 1 1 1'],
        ['测试点 11：中等高密度 8x8', `8 8\n${makeBinMat(8, 8, 0.85)}`],
        ['测试点 12：中等稀疏 10x10', `10 10\n${makeBinMat(10, 10, 0.25)}`],
        ['测试点 13：12x15 随机', `12 15\n${makeBinMat(12, 15, 0.7)}`],
        ['测试点 14：20x20 全 1', `20 20\n${Array.from({ length: 20 }, () => new Array(20).fill(1).join(' ')).join('\n')}`],
        ['测试点 15：25x25 高密度 90%', `25 25\n${makeBinMat(25, 25, 0.9)}`],
        ['测试点 16：30x30 随机 80%', `30 30\n${makeBinMat(30, 30, 0.8)}`],
        ['测试点 17：40x40 全 0', `40 40\n${Array.from({ length: 40 }, () => new Array(40).fill(0).join(' ')).join('\n')}`],
        ['测试点 18：满规模 40x40 高密度', `40 40\n${makeBinMat(40, 40, 0.88)}`],
      ],
    }));
  }
  {
    const rng = makeRng('g2-array-basic-8-e');
    const makeSeats = (n, ones) => {
      const a = new Array(n).fill('0');
      const idxs = rng.shuffle(Array.from({ length: n }, (_, i) => i));
      for (let i = 0; i < ones; i++) a[idxs[i]] = '1';
      return a.join('');
    };
    out.push(makeProblem({
      parentSlug: 'g2-array-basic-8', partNo: 5, grade: 2,
      title: '二级综合枚举专项：最佳空座距离与席位统计',
      desc: '一排共有 `n` 个座位，用长度为 `n` 的 `01` 字符串表示：`\'0\'` 表示空座，`\'1\'` 表示已有人就座（保证至少有一个 `\'0\'` 和至少有一个 `\'1\'`）。\n\n如果一名新观众坐到某个空座 `i`，他到最近已就座观众的距离为 `min |i - j|`（枚举所有已就座位置 `j`）。\n\n请你找出：\n1. `maxDist`：所有空座中能获得的**最大**最近距离；\n2. `count`：有多少个空座恰好能达到这个最大距离；\n3. `firstPos`：达到最大距离的空座中，**最靠左**（最小）的 **1-based** 座位编号。',
      input: '第一行一个整数 `n`。\n\n第二行一个长度为 `n` 的字符串，仅由 `\'0\'` 和 `\'1\'` 组成。',
      output: '一行三个整数 `maxDist count firstPos`，用空格隔开。',
      range: '`2 ≤ n ≤ 2000`。',
      sampleNotes: [
        '1000101 中座位 3（1-based）到最近的座位 1 和座位 5 距离均为 2，是唯一最佳空座。',
        '1000 中最右端座位 4 距离座位 1 为 3，唯一最佳。',
        '0001 中最左端座位 1 距离座位 4 为 3，唯一最佳。',
        '100001 中座位 3 和座位 4 到最近人距离均为 2，共 2 个，最靠左为 3。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    string s;
    if (!(cin >> n >> s)) return 0;
    const int INF = 1e9;
    vector<int> leftD(n, INF), rightD(n, INF);
    int last = -1;
    for (int i = 0; i < n; i++) {
        if (s[i] == '1') last = i;
        if (last != -1) leftD[i] = i - last;
    }
    last = -1;
    for (int i = n - 1; i >= 0; i--) {
        if (s[i] == '1') last = i;
        if (last != -1) rightD[i] = last - i;
    }
    int maxDist = -1, cnt = 0, firstPos = 1;
    for (int i = 0; i < n; i++) {
        if (s[i] == '0') {
            int d = min(leftD[i], rightD[i]);
            if (d > maxDist) {
                maxDist = d;
                cnt = 1;
                firstPos = i + 1;
            } else if (d == maxDist) {
                cnt++;
            }
        }
    }
    cout << maxDist << " " << cnt << " " << firstPos << "\\n";
    return 0;
}
`,
      hints: [
        '每个空座到最近已就座观众的距离，等于它到**左侧最近 `1`** 的距离与到**右侧最近 `1`** 的距离的最小值。',
        '分别从左往右扫描一次得到 `leftD[i]`，从右往左扫描一次得到 `rightD[i]`，若某侧没有 `1` 则距离视为无穷大 `INF`。',
        '输出的最靠左最佳座位编号 `firstPos` 是 **1-based**（即 `i + 1`），不要漏加 1。',
      ],
      cases: [
        ['样例 1：中间奇数空段', '7\n1000101'],
        ['样例 2：靠右端点最佳', '4\n1000'],
        ['样例 3：靠左端点最佳', '4\n0001'],
        ['样例 4：偶数空段双解', '6\n100001'],
        ['测试点 5：最小两座一空一满', '2\n01'],
        ['测试点 6：仅剩一个空座', '6\n111011'],
        ['测试点 7：左右对称双端最佳', '7\n0010100'],
        ['测试点 8：多个间隔 1 的单空座', '9\n101010101'],
        ['测试点 9：两端各长 3 与中间长 6', '15\n000100000010001'],
        ['测试点 10：两端距离刚好等于中间', '11\n00010000010'],
        ['测试点 11：双人对称偶长空段', '10\n1000010001'],
        ['测试点 12：随机 30 座稀疏', `30\n${makeSeats(30, 5)}`],
        ['测试点 13：随机 60 座较密', `60\n${makeSeats(60, 25)}`],
        ['测试点 14：唯一一人在最左端', `200\n1${'0'.repeat(199)}`],
        ['测试点 15：唯一一人在最右端', `200\n${'0'.repeat(199)}1`],
        ['测试点 16：唯一一人在正中', `501\n${'0'.repeat(250)}1${'0'.repeat(250)}`],
        ['测试点 17：随机 800 座稀疏', `800\n${makeSeats(800, 12)}`],
        ['测试点 18：满规模 1500 座极密', `1500\n${makeSeats(1500, 1495)}`],
        ['测试点 19：满规模多段等距并列', `2000\n${('1' + '0'.repeat(99)).repeat(19) + '1' + '0'.repeat(99)}`],
        ['测试点 20：满规模 2000 座随机', `2000\n${makeSeats(2000, 40)}`],
      ],
    }));
  }
}

module.exports = function build() {
  const out = [];
  addLevel1(out);
  addLevel2(out);
  addLevel3(out);
  addLevel4(out);
  addLevel5(out);
  addLevel6(out);
  addLevel7(out);
  addLevel8(out);
  return out;
};

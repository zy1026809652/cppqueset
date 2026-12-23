'use strict';

const { makeProblem, makeRng, TIERS } = require('./lib');

function caseNames(partNo, sampleLabels, hiddenLabels) {
  const t = TIERS[partNo];
  if (sampleLabels.length !== t.samples) {
    throw new Error(`Expected ${t.samples} sample labels for part ${partNo}, got ${sampleLabels.length}`);
  }
  if (hiddenLabels.length !== t.total - t.samples) {
    throw new Error(`Expected ${t.total - t.samples} hidden labels for part ${partNo}, got ${hiddenLabels.length}`);
  }
  return sampleLabels.concat(hiddenLabels);
}

function buildCases(partNo, sampleItems, hiddenItems) {
  const t = TIERS[partNo];
  if (sampleItems.length !== t.samples || hiddenItems.length !== t.total - t.samples) {
    throw new Error(`Case count mismatch for part ${partNo}: got ${sampleItems.length} + ${hiddenItems.length}, want ${t.samples} + ${t.total - t.samples}`);
  }
  return sampleItems.concat(hiddenItems);
}

function g5_1() {
  const parentSlug = 'g5-bsearch-1';
  const rng1 = makeRng('g5-bsearch-1');
  const rng2 = makeRng('g5-bsearch-1-b');
  const rng3 = makeRng('g5-bsearch-1-c');
  const rng4 = makeRng('g5-bsearch-1-d');
  const rng5 = makeRng('g5-bsearch-1-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '二分答案一：木材加工',
    desc: '仓库里有 `n` 根原木，第 `i` 根的长度为 `a[i]`。现在需要切出至少 `k` 段**长度相同**的整数长度木料（可以剩余边角料，不能拼接）。\n\n请你求出每段木料的**最大可能整数长度**。如果连长度为 `1` 的 `k` 段木料都切不出来，输出 `0`。',
    input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个正整数 `a[1], a[2], ..., a[n]`。',
    output: '输出一个整数，表示可切出至少 `k` 段木料时的最大整数长度；若无法切出则输出 `0`。',
    range: '1 ≤ n ≤ 3000，1 ≤ k ≤ 10^9，1 ≤ a[i] ≤ 10^8。',
    sampleNotes: [
      '三根木料切出 7 段：每段长 114 时可切 `2 + 4 + 1 = 7` 段，长度为 115 时只能切 6 段，故输出 `{{OUT}}`。',
      '总长度只有 5，无法切出 10 段长度为 1 的木料，输出 `{{OUT}}`。',
      '每段长度为 5 时恰好切出 `1 + 2 + 2 = 5` 段，输出 `{{OUT}}`。',
    ],
    hints: [
      '答案具有单调性：如果长度 `L` 可以切出至少 `k` 段，那么任意小于 `L` 的正整数长度也一定可以。',
      '在 `[1, max(a)]` 上二分答案 `mid`，检查 `sum(a[i] / mid) >= k` 是否成立，注意累加段数用 `long long`。',
      '特别注意无法切出至少 `k` 段时答案应为 `0`，可以把左边界从 `1` 开始、初始答案设为 `0`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    long long k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    long long hi = 0;
    for (int i = 0; i < n; i++) {
        cin >> a[i];
        if (a[i] > hi) hi = a[i];
    }
    long long lo = 1, ans = 0;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long cnt = 0;
        for (int i = 0; i < n; i++) {
            cnt += a[i] / mid;
            if (cnt >= k) break;
        }
        if (cnt >= k) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(1, [
      ['经典样例', '3 7\n232 457 124\n'],
      ['无法切出', '2 10\n2 3\n'],
      ['恰好整除', '3 5\n5 10 10\n'],
    ], [
      ['单根原木', '1 1\n100\n'],
      ['单根均分', '1 4\n100\n'],
      ['全部等长', '8 24\n30 30 30 30 30 30 30 30\n'],
      ['全为1无解', '5 6\n1 1 1 1 1\n'],
      ['极大值刚好1段', '4 1\n100000000 99999999 1 5\n'],
      ['小规模随机', `20 55\n${rng1.arr(20, 10, 500).join(' ')}\n`],
      ['中规模混合', `100 350\n${rng1.arr(100, 1, 20000).join(' ')}\n`],
      ['大规模极端长短', `500 10000\n${[100000000, ...rng1.arr(499, 1, 500000)].join(' ')}\n`],
      ['大规模大k测试', `2000 900000000\n${rng1.arr(2000, 50000000, 100000000).join(' ')}\n`],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '二分答案一：跳石头',
    desc: '一条河宽为 `L`，起点在位置 `0`，终点在位置 `L`。河中间有 `n` 块岩石，位置严格递增地给出为 `d[1], d[2], ..., d[n]`（`0 < d[i] < L`）。\n\n现在你最多可以移走 `m` 块岩石（起点和终点不能移走）。请你最大化移走岩石后，**相邻两块岩石（含起点、终点）之间的最小距离**。',
    input: '第一行三个整数 `L, n, m`。\n第二行 `n` 个严格递增的整数 `d[1], d[2], ..., d[n]`（当 `n = 0` 时此行可省略或为空）。',
    output: '输出一个整数，表示最大的最短跳跃距离。',
    range: '1 ≤ L ≤ 10^9，0 ≤ m ≤ n ≤ 2500，0 < d[1] < d[2] < ... < d[n] < L。',
    sampleNotes: [
      '移走位置 2 和 14 的岩石后，剩余间隔为 `11, 6, 4, 4`，最小距离为 `{{OUT}}`。',
      '可以移走全部中间岩石，直接从 0 跳到 10，最小距离为 `{{OUT}}`。',
      '不移走岩石时，间隔为 `3, 3, 4`，最小距离为 `{{OUT}}`。',
    ],
    hints: [
      '二分最小跳跃距离 `mid`：能否通过移走不超过 `m` 块岩石，使所有相邻间隔都不小于 `mid`？',
      '检验时用贪心：记录上一块保留的位置 `last = 0`，若 `d[i] - last < mid` 则必须移走第 `i` 块（`removed++`），否则更新 `last = d[i]`。',
      '别忘了最后还要检查终点 `L` 与 `last` 的距离；如果 `L - last < mid`，等价于再移走最后保留的那一块，计数 `removed++`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    long long L;
    int n, m;
    if (!(cin >> L >> n >> m)) return 0;
    vector<long long> d(n);
    for (int i = 0; i < n; i++) cin >> d[i];
    long long lo = 1, hi = L, ans = 1;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long last = 0;
        int removed = 0;
        for (int i = 0; i < n; i++) {
            if (d[i] - last < mid) {
                removed++;
            } else {
                last = d[i];
            }
        }
        if (L - last < mid) removed++;
        if (removed <= m) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['经典样例', '25 5 2\n2 11 14 17 21\n'],
      ['全部移走', '10 3 3\n2 5 8\n'],
      ['不移走岩石', '10 2 0\n3 6\n'],
    ], [
      ['没有中间岩石', '100 0 0\n'],
      ['单块岩石不移', '10 1 0\n1\n'],
      ['单块岩石移走', '10 1 1\n1\n'],
      ['终点紧贴岩石', '10 3 1\n3 6 9\n'],
      ['等距排列移一半', '100 9 4\n10 20 30 40 50 60 70 80 90\n'],
      ['极大河宽测试', '1000000000 5 2\n100 300000000 500000000 700000000 999999900\n'],
      ['小规模随机1', (() => { const a = rng2.sortedArr(15, 1, 200, true); return `205 15 4\n${a.join(' ')}\n`; })()],
      ['中规模随机', (() => { const a = rng2.sortedArr(120, 1, 5000, true); return `5050 120 30\n${a.join(' ')}\n`; })()],
      ['密集簇状分布', (() => { const a = [...rng2.sortedArr(40, 1, 60, true), ...rng2.sortedArr(40, 1000, 1060, true), ...rng2.sortedArr(40, 2000, 2060, true)]; return `3000 ${a.length} 50\n${a.join(' ')}\n`; })()],
      ['大规模随机1', (() => { const a = rng2.sortedArr(1000, 1, 99999990, true); return `100000000 1000 250\n${a.join(' ')}\n`; })()],
      ['大规模极限测试', (() => { const a = rng2.sortedArr(2000, 1, 999999990, true); return `1000000000 2000 600\n${a.join(' ')}\n`; })()],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '二分答案一：数列分段最小最大值',
    desc: '给定一个长度为 `n` 的正整数序列 `a[1..n]`，要求把它划分成**恰好**（或至多）`m` 个连续非空子段。由于所有元素都是正整数，至多 `m` 段和恰好 `m` 段的最小最大段和相同。\n\n请你求出所有合法划分方案中，**最大子段和的最小值**。',
    input: '第一行两个整数 `n` 和 `m`。\n第二行 `n` 个正整数 `a[1], a[2], ..., a[n]`。',
    output: '输出一个整数，表示最小的最大子段和。',
    range: '1 ≤ m ≤ n ≤ 3000，1 ≤ a[i] ≤ 10^8。',
    sampleNotes: [
      '划分为 `[4, 2] | [4] | [5, 1]`，各段和为 `6, 4, 6`，最大值为 `{{OUT}}`。',
      '只有 1 段，最大段和即全部元素之和 `{{OUT}}`。',
      '每元素自成一段，最大段和即数组最大值 `{{OUT}}`。',
      '划分为 `[7, 2] | [5, 10] | [8]` 偏大，更优划分 `[7, 2, 5] | [10, 8]` 最大和为 `{{OUT}}`。',
    ],
    hints: [
      '最大段和的下界是 `max(a)`，上界是 `sum(a)`，答案在此区间内单调可行。',
      '判断上限 `mid` 是否可行时，从左到右贪心累加当前段；一旦加上 `a[i]` 会超过 `mid`，就另起一段并让段数 `cnt++`。',
      '若最终需要的段数 `cnt <= m`，则 `mid` 可行，尝试更小的上限；所有累加和请使用 `long long`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<long long> a(n);
    long long lo = 0, hi = 0;
    for (int i = 0; i < n; i++) {
        cin >> a[i];
        if (a[i] > lo) lo = a[i];
        hi += a[i];
    }
    long long ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        int seg = 1;
        long long cur = 0;
        for (int i = 0; i < n; i++) {
            if (cur + a[i] > mid) {
                seg++;
                cur = a[i];
            } else {
                cur += a[i];
            }
        }
        if (seg <= m) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(3, [
      ['经典划分', '5 3\n4 2 4 5 1\n'],
      ['整段不分', '4 1\n10 20 30 40\n'],
      ['单元素分段', '5 5\n3 9 2 7 5\n'],
      ['双段均衡', '5 2\n7 2 5 10 8\n'],
    ], [
      ['单元素单段', '1 1\n42\n'],
      ['全部相同整除', '6 3\n5 5 5 5 5 5\n'],
      ['全部相同不整除', '7 3\n5 5 5 5 5 5 5\n'],
      ['单峰极大值', '6 3\n1 1 100000000 1 1 1\n'],
      ['严格递增', '10 4\n1 2 3 4 5 6 7 8 9 10\n'],
      ['严格递减', '10 4\n10 9 8 7 6 5 4 3 2 1\n'],
      ['大数值防溢出', '8 2\n100000000 100000000 100000000 100000000 100000000 100000000 100000000 100000000\n'],
      ['小规模随机', `30 7\n${rng3.arr(30, 1, 1000).join(' ')}\n`],
      ['中规模随机', `150 20\n${rng3.arr(150, 1, 50000).join(' ')}\n`],
      ['中规模多段', `200 150\n${rng3.arr(200, 100, 10000).join(' ')}\n`],
      ['大规模随机', `1000 50\n${rng3.arr(1000, 1, 100000000).join(' ')}\n`],
      ['大规模极限测试', `2500 123\n${rng3.arr(2500, 50000000, 100000000).join(' ')}\n`],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '二分答案一：基地选址最大间距',
    desc: '一条直线上有 `n` 个候选点位，坐标为 `x[1], x[2], ..., x[n]`（**输入未保证有序**，且互不相同）。\n\n现在要从中选出 `k` 个点位建设通信基地，希望**任意两座基地之间的最近距离尽可能大**。请你输出这个最大的最小间距。',
    input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个互不相同的非负整数 `x[1], x[2], ..., x[n]`。',
    output: '输出一个整数，表示可达到的最大最小间距。',
    range: '2 ≤ k ≤ n ≤ 3000，0 ≤ x[i] ≤ 10^9。',
    sampleNotes: [
      '排序后选 `1, 4, 8`（或 `1, 4, 9`），最小间距为 `{{OUT}}`。',
      '只有 2 座基地时，选择最左和最右两点，间距为 `{{OUT}}`。',
      '全部点位都要建基地，答案即排序后相邻两点的最小差值 `{{OUT}}`。',
      '选 `0, 5, 10, 15` 间距均为 5，故输出 `{{OUT}}`。',
    ],
    hints: [
      '首先将坐标数组排序，题目并不保证输入按升序给出。',
      '二分最小间距 `mid`：贪心把第一座基地放在 `x[0]`，之后每遇到第一个满足 `x[i] - last >= mid` 的点就放置基地。',
      '如果能放下的基地数量 `>= k`，说明 `mid` 可行；左边界设为 `0`（或 `1`），右边界为 `x[n-1] - x[0]`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> x(n);
    for (int i = 0; i < n; i++) cin >> x[i];
    sort(x.begin(), x.end());
    long long lo = 0, hi = x[n - 1] - x[0], ans = 0;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        int cnt = 1;
        long long last = x[0];
        for (int i = 1; i < n; i++) {
            if (x[i] - last >= mid) {
                cnt++;
                last = x[i];
                if (cnt >= k) break;
            }
        }
        if (cnt >= k) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(4, [
      ['无序经典样例', '5 3\n1 2 8 4 9\n'],
      ['仅选两座', '4 2\n100 3 50 10\n'],
      ['全选点位', '4 4\n20 5 11 18\n'],
      ['等距点位', '6 4\n15 0 10 5 12 8\n'],
    ], [
      ['两点极限距离', '2 2\n0 1000000000\n'],
      ['逆序输入', '6 3\n100 80 60 40 20 0\n'],
      ['两极簇状分布', '8 3\n1 2 3 4 997 998 999 1000\n'],
      ['相邻差1全选', '10 10\n5 2 8 1 9 4 7 3 6 10\n'],
      ['紧邻最大值', '5 3\n0 499999999 500000000 500000001 1000000000\n'],
      ['小规模随机1', `25 6\n${rng4.shuffle(rng4.sortedArr(25, 0, 500, true)).join(' ')}\n`],
      ['小规模随机2', `40 12\n${rng4.shuffle(rng4.sortedArr(40, 0, 1000, true)).join(' ')}\n`],
      ['中规模随机', `150 25\n${rng4.shuffle(rng4.sortedArr(150, 0, 100000, true)).join(' ')}\n`],
      ['中规模大k', `200 100\n${rng4.shuffle(rng4.sortedArr(200, 0, 10000, true)).join(' ')}\n`],
      ['三簇分布', `180 6\n${rng4.shuffle([...rng4.sortedArr(60, 0, 100, true), ...rng4.sortedArr(60, 50000, 50100, true), ...rng4.sortedArr(60, 100000, 100100, true)]).join(' ')}\n`],
      ['大规模随机1', `800 50\n${rng4.shuffle(rng4.sortedArr(800, 0, 10000000, true)).join(' ')}\n`],
      ['大规模随机2', `1500 200\n${rng4.shuffle(rng4.sortedArr(1500, 0, 1000000000, true)).join(' ')}\n`],
      ['大规模小k', `2000 10\n${rng4.shuffle(rng4.sortedArr(2000, 0, 1000000000, true)).join(' ')}\n`],
      ['大规模极限测试', `1900 500\n${rng4.shuffle(rng4.sortedArr(1900, 0, 1000000000, true)).join(' ')}\n`],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '二分答案一：最长平均子段达标',
    desc: '给定一个长度为 `n` 的整数数组 `a[1..n]` 和一个最小长度要求 `L`。请你选出一个长度**不少于 `L`** 的连续子段，使其**算术平均值**尽可能大。\n\n为避免不同环境的浮点舍入差异，请输出该最大平均值乘以 `1000` 后**向下取整**的整数结果，即 `floor(max_avg × 1000)`。',
    input: '第一行两个整数 `n` 和 `L`。\n第二行 `n` 个整数 `a[1], a[2], ..., a[n]`。',
    output: '输出一个整数，表示最大平均值乘以 `1000` 后向下取整的结果。',
    range: '1 ≤ L ≤ n ≤ 2500，-10^5 ≤ a[i] ≤ 10^5。',
    sampleNotes: [
      '子段 `[6, 5, 10]`（长度 3）平均值为 `7`，子段 `[5, 10]` 长度为 2 平均值为 `7.5`；长度至少为 2 时最大平均值为 `7.5`，乘 1000 得 `{{OUT}}`。',
      '整个数组必须选满，平均值为 `(1+2+3+4)/4 = 2.5`，输出 `{{OUT}}`。',
      '负数数组中选 `[-1, -2]` 平均值为 `-1.5`，乘 1000 得 `{{OUT}}`。',
      '选长度 3 的子段 `[3, 3, 2]` 平均值为 `8/3 = 2.6666...`，向下取整得 `{{OUT}}`。',
    ],
    hints: [
      '将平均值问题转化为“减去平均值看子段和是否非负”：若把答案扩大 1000 倍设为整数 `M`，存在长度 `>= L` 的子段平均值 `>= M/1000`，等价于存在 `r - l >= L` 使得 `sum_{i=l+1}^{r} (1000 * a[i] - M) >= 0`。',
      '构造变换后的前缀和 `pref[i]`，当枚举右端点 `r >= L` 时，维护 `minPref = min(pref[0..r-L])`，只要存在 `pref[r] - minPref >= 0` 则 `M` 可行。',
      '这一思路同样适用于实数二分（`double l, r` 迭代 80 次）；本题直接用整数二分 `M` 在 `[-10^8, 10^8]` 上寻找最大可行值即可零误差通过！',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, L;
    if (!(cin >> n >> L)) return 0;
    vector<long long> a(n + 1);
    long long lo = 1e18, hi = -1e18;
    for (int i = 1; i <= n; i++) {
        cin >> a[i];
        lo = min(lo, a[i] * 1000LL);
        hi = max(hi, a[i] * 1000LL);
    }
    vector<long long> pref(n + 1, 0);
    long long ans = lo;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        for (int i = 1; i <= n; i++) {
            pref[i] = pref[i - 1] + (a[i] * 1000LL - mid);
        }
        long long minPref = 0;
        bool ok = false;
        for (int i = L; i <= n; i++) {
            if (pref[i - L] < minPref) minPref = pref[i - L];
            if (pref[i] - minPref >= 0) {
                ok = true;
                break;
            }
        }
        if (ok) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['基础样例', '5 2\n1 6 5 10 2\n'],
      ['必须全选', '4 4\n1 2 3 4\n'],
      ['全负数数组', '4 2\n-5 -1 -2 -8\n'],
      ['向下取整验证', '5 3\n1 3 3 2 1\n'],
    ], [
      ['单元素', '1 1\n77\n'],
      ['单负数元素', '1 1\n-33\n'],
      ['全零数组', '8 3\n0 0 0 0 0 0 0 0\n'],
      ['严格等值', '6 4\n10 10 10 10 10 10\n'],
      ['最优长度大于L', '6 2\n1 10 10 9 10 1\n'],
      ['负正混合取整', '7 3\n-10 4 5 5 -2 8 1\n'],
      ['极大值防溢出', '5 3\n100000 100000 99999 100000 100000\n'],
      ['极小负值测试', '5 2\n-100000 -99999 -100000 -100000 -99998\n'],
      ['L等于1取最大值', '10 1\n-5 20 19 3 100 -50 99 8 7 6\n'],
      ['小规模随机', `30 5\n${rng5.arr(30, -100, 100).join(' ')}\n`],
      ['中规模非负随机', `120 15\n${rng5.arr(120, 0, 5000).join(' ')}\n`],
      ['中规模正负混合', `200 20\n${rng5.arr(200, -10000, 10000).join(' ')}\n`],
      ['中规模大L', `250 180\n${rng5.arr(250, -50000, 50000).join(' ')}\n`],
      ['大规模随机1', `800 40\n${rng5.arr(800, -100000, 100000).join(' ')}\n`],
      ['大规模随机2', `1500 100\n${rng5.arr(1500, 1, 100000).join(' ')}\n`],
      ['大规模极限测试', `2200 250\n${rng5.arr(2200, -100000, 100000).join(' ')}\n`],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

function g5_2() {
  const parentSlug = 'g5-bsearch-2';
  const rng1 = makeRng('g5-bsearch-2');
  const rng2 = makeRng('g5-bsearch-2-b');
  const rng3 = makeRng('g5-bsearch-2-c');
  const rng4 = makeRng('g5-bsearch-2-d');
  const rng5 = makeRng('g5-bsearch-2-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '二分答案二：并行打印最短时间',
    desc: '打印室有 `n` 台打印机，第 `i` 台打印机每打印 **1 份**文件需要 `t[i]` 秒。所有打印机可以同时并行工作（每台独立开始，不能协作打印同一份）。\n\n现在要打印至少 `k` 份完全相同的文件，请你计算所需的**最短总时间**（整数秒）。',
    input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个正整数 `t[1], t[2], ..., t[n]`。',
    output: '输出一个整数，表示打印完成至少 `k` 份文件的最短时间。',
    range: '1 ≤ n ≤ 2000，1 ≤ k ≤ 10^9，1 ≤ t[i] ≤ 10^9。',
    sampleNotes: [
      '8 秒内三台打印机分别可打印 `8/3=2`、`8/2=4`、`8/5=1` 共 7 份；9 秒可打印 `3+4+1=8` 份，输出 `{{OUT}}`。',
      '单台打印机耗时 `4 × 10 = 40` 秒，输出 `{{OUT}}`。',
      '两台最快速度 1 秒/份，2 秒内共打印 `2 + 2 + 0 = 4` 份，输出 `{{OUT}}`。',
    ],
    hints: [
      '在给定时间 `mid` 秒内，所有打印机一共可以完成 `sum(mid / t[i])` 份文件，随 `mid` 单调不减。',
      '注意上界可能很大：最慢只需让最快的一台单独打印全部 `k` 份，即 `hi = min(t) * k`，最大可达 `10^18`，必须使用 `long long`。',
      '累加份数 `cnt += mid / t[i]` 时，一旦 `cnt >= k` 立即 `break`，避免不必要的运算和溢出。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    long long k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> t(n);
    long long mn = 1e18;
    for (int i = 0; i < n; i++) {
        cin >> t[i];
        if (t[i] < mn) mn = t[i];
    }
    long long lo = 0, hi = mn * k, ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long cnt = 0;
        for (int i = 0; i < n; i++) {
            cnt += mid / t[i];
            if (cnt >= k) break;
        }
        if (cnt >= k) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(1, [
      ['经典样例', '3 7\n3 2 5\n'],
      ['单台打印', '1 10\n4\n'],
      ['速度差异悬殊', '3 4\n1 1 100\n'],
    ], [
      ['只需打印1份', '5 1\n10 7 3 9 5\n'],
      ['全部同速整除', '4 12\n5 5 5 5\n'],
      ['全部同速余数', '4 13\n5 5 5 5\n'],
      ['大时间防溢出', '2 1000000000\n1000000000 1000000000\n'],
      ['极慢机器不参与', '5 100\n2 3 1000000000 1000000000 1000000000\n'],
      ['小规模随机', `20 100\n${rng1.arr(20, 1, 50).join(' ')}\n`],
      ['中规模随机', `150 50000\n${rng1.arr(150, 1, 1000).join(' ')}\n`],
      ['大规模快慢混合', `800 1000000\n${rng1.arr(800, 1, 50000).join(' ')}\n`],
      ['大规模极限大k', `2000 1000000000\n${rng1.arr(2000, 1000, 1000000).join(' ')}\n`],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '二分答案二：果园修枝最高高度',
    desc: '果园里有 `n` 棵果树，第 `i` 棵的高度为 `h[i]`。园丁要用升降剪刀在统一高度 `H` 处水平修剪：高度超过 `H` 的树会剪掉 `h[i] - H` 的枝条，不超过 `H` 的树不剪。\n\n为了收集**至少 `m`** 总长度的枝条，同时尽量保护树木，请你求出剪刀能设置的**最高整数高度 `H`**。',
    input: '第一行两个整数 `n` 和 `m`。\n第二行 `n` 个正整数 `h[1], h[2], ..., h[n]`。',
    output: '输出一个整数，表示最高的剪刀高度 `H`。',
    range: '1 ≤ n ≤ 3000，1 ≤ m ≤ sum(h[i])，1 ≤ h[i] ≤ 10^9。',
    sampleNotes: [
      '设 `H = 15` 时可剪掉 `5 + 0 + 0 + 2 = 7` 的枝条，恰好满足至少 7，输出 `{{OUT}}`。',
      '需要全部枝条长度，只能设 `H = 0`，输出 `{{OUT}}`。',
      '单棵树高度 100，需要 30 的枝条，最高可设 `100 - 30 = 70`，输出 `{{OUT}}`。',
    ],
    hints: [
      '高度 `H` 越高，收集到的枝条总量 `sum(max(0, h[i] - H))` 单调不增。',
      '在 `[0, max(h)]` 范围内二分高度 `mid`，用 `long long` 累加超过 `mid` 的部分。',
      '若累加和 `>= m`，说明可以尝试把高度调高（`lo = mid + 1`），同时记录答案 `ans = mid`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    long long m;
    if (!(cin >> n >> m)) return 0;
    vector<long long> h(n);
    long long hi = 0;
    for (int i = 0; i < n; i++) {
        cin >> h[i];
        if (h[i] > hi) hi = h[i];
    }
    long long lo = 0, ans = 0;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long got = 0;
        for (int i = 0; i < n; i++) {
            if (h[i] > mid) got += h[i] - mid;
            if (got >= m) break;
        }
        if (got >= m) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['经典样例', '4 7\n20 15 10 17\n'],
      ['全部剪光', '3 15\n4 5 6\n'],
      ['单棵修剪', '1 30\n100\n'],
    ], [
      ['仅需1单位', '5 1\n10 20 30 40 50\n'],
      ['全等高恰好', '6 60\n20 20 20 20 20 20\n'],
      ['全等高向上取整', '6 61\n20 20 20 20 20 20\n'],
      ['大高度差测试', '5 1000000000\n1000000000 1000000000 1 1 1\n'],
      ['超大需求防溢出', '4 3000000000\n1000000000 1000000000 1000000000 1000000000\n'],
      ['单调递增树林', '10 20\n1 2 3 4 5 6 7 8 9 10\n'],
      ['小规模随机', `25 300\n${rng2.arr(25, 1, 200).join(' ')}\n`],
      ['中规模随机', `150 50000\n${rng2.arr(150, 100, 5000).join(' ')}\n`],
      ['稀疏高树', `200 10000000\n${[...rng2.arr(5, 800000000, 1000000000), ...rng2.arr(195, 1, 1000)].join(' ')}\n`],
      ['大规模随机', `1000 5000000000\n${rng2.arr(1000, 1, 100000000).join(' ')}\n`],
      ['大规模极限测试', `2000 400000000000\n${rng2.arr(2000, 500000000, 1000000000).join(' ')}\n`],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '二分答案二：搬运物资最小速率',
    desc: '仓库里有 `n` 堆物资，第 `i` 堆有 `w[i]` 箱。搬运工每小时只能选择**其中一堆**搬运，最多搬走 `v` 箱；如果该堆不足 `v` 箱，就把这堆全部搬空，本小时不再搬运其他堆。\n\n要求在**不超过 `h` 小时**（`h >= n`）内搬完所有物资。请你求出满足要求的**最小整数搬运速率 `v`**。',
    input: '第一行两个整数 `n` 和 `h`。\n第二行 `n` 个正整数 `w[1], w[2], ..., w[n]`。',
    output: '输出一个整数，表示最小的整数速率 `v`。',
    range: '1 ≤ n ≤ h ≤ 10^9，n ≤ 3000，1 ≤ w[i] ≤ 10^9。',
    sampleNotes: [
      '速率 4 时各堆耗时 `1 + 2 + 2 + 3 = 8` 小时，速率 3 需 10 小时，输出 `{{OUT}}`。',
      '时间恰好等于堆数 `n`，每堆必须在 1 小时内搬空，最小速率为最大值 `{{OUT}}`。',
      '速率 23 时各堆耗时 `2 + 1 + 1 + 1 + 1 = 6` 小时，输出 `{{OUT}}`。',
      '单堆 10 箱在 3 小时内搬完至少需要每小时 `ceil(10/3) = 4` 箱，输出 `{{OUT}}`。',
    ],
    hints: [
      '速率 `v` 越大，总耗时 `sum(ceil(w[i] / v))` 单调不增。',
      '用整数公式计算上取整：`(w[i] + v - 1) / v`，注意当 `w[i]` 和 `v` 接近 `10^9` 时用 `long long` 防止相加溢出。',
      '搜索区间为 `[1, max(w)]`，若总耗时 `<= h` 则缩小右边界并记录答案。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    long long h;
    if (!(cin >> n >> h)) return 0;
    vector<long long> w(n);
    long long hi = 0;
    for (int i = 0; i < n; i++) {
        cin >> w[i];
        if (w[i] > hi) hi = w[i];
    }
    long long lo = 1, ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long hours = 0;
        for (int i = 0; i < n; i++) {
            hours += (w[i] + mid - 1) / mid;
            if (hours > h) break;
        }
        if (hours <= h) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(3, [
      ['经典样例', '4 8\n3 6 7 11\n'],
      ['时间紧迫h等于n', '5 5\n30 11 23 4 20\n'],
      ['宽裕1小时', '5 6\n30 11 23 4 20\n'],
      ['单堆上取整', '1 3\n10\n'],
    ], [
      ['时间极宽裕速率1', '5 1000000000\n10 20 30 40 50\n'],
      ['单堆恰好整除', '1 5\n25\n'],
      ['全为1', '8 8\n1 1 1 1 1 1 1 1\n'],
      ['全极大值h等于n', '4 4\n1000000000 999999999 1 500\n'],
      ['全极大值h等于n+1', '4 5\n1000000000 1000000000 1000000000 1000000000\n'],
      ['一高多低', '10 15\n1000000 1 1 1 1 1 1 1 1 1\n'],
      ['整除临界测试', '6 12\n10 20 30 40 50 60\n'],
      ['小规模随机', `25 60\n${rng3.arr(25, 1, 500).join(' ')}\n`],
      ['中规模随机', `150 400\n${rng3.arr(150, 1, 50000).join(' ')}\n`],
      ['中规模紧时间', `200 220\n${rng3.arr(200, 1000, 1000000).join(' ')}\n`],
      ['大规模随机', `1000 5000\n${rng3.arr(1000, 1, 100000000).join(' ')}\n`],
      ['大规模极限测试', `2000 100000\n${rng3.arr(2000, 10000000, 1000000000).join(' ')}\n`],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '二分答案二：乘法表第 k 小',
    desc: '构造一个 `n` 行 `m` 列的乘法表，其中第 `i` 行第 `j` 列的元素值为 `i × j`（`1 ≤ i ≤ n, 1 ≤ j ≤ m`）。\n\n请你求出这张乘法表中**第 `k` 小**的数（允许重复值分别计数，即排序后的第 `k` 个元素）。',
    input: '一行三个正整数 `n, m, k`。',
    output: '输出一个整数，表示 `n × m` 乘法表中第 `k` 小的数。',
    range: '1 ≤ n, m ≤ 10^5，1 ≤ k ≤ n × m。',
    sampleNotes: [
      '3×3 乘法表排序后为 `1, 2, 2, 3, 3, 4, 6, 6, 9`，第 5 小是 `{{OUT}}`。',
      '2×3 乘法表排序后为 `1, 2, 2, 3, 4, 6`，第 6 小是 `{{OUT}}`。',
      '最小元素永远是 `1×1 = 1`，输出 `{{OUT}}`。',
      '4×5 乘法表第 10 小的数是 `{{OUT}}`。',
    ],
    hints: [
      '不要真的把 `n × m` 个数生成出来（可达 `10^10` 个），而是在**值域** `[1, n × m]` 上二分答案 `mid`。',
      '统计乘法表中 `<= mid` 的元素个数：在第 `i` 行中，满足 `i × j <= mid` 的列数是 `min(m, mid / i)`。',
      '找到满足 `count(mid) >= k` 的**最小**整数 `mid`，这个 `mid` 一定出现在乘法表中且恰好是第 `k` 小！',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    long long n, m, k;
    if (!(cin >> n >> m >> k)) return 0;
    if (n > m) swap(n, m);
    long long lo = 1, hi = n * m, ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long cnt = 0;
        for (long long i = 1; i <= n; i++) {
            long long add = mid / i;
            if (add == 0) break;
            if (add > m) add = m;
            cnt += add;
            if (cnt >= k) break;
        }
        if (cnt >= k) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(4, [
      ['3x3第5小', '3 3 5\n'],
      ['2x3最大', '2 3 6\n'],
      ['第1小', '5 7 1\n'],
      ['4x5中位', '4 5 10\n'],
    ], [
      ['1x1唯一', '1 1 1\n'],
      ['1xm退化', '1 100000 76543\n'],
      ['nx1退化', '100000 1 12345\n'],
      ['相同值密集', '10 10 50\n'],
      ['次大值', '100 100 9999\n'],
      ['方阵中位', '100 100 5000\n'],
      ['长条矩阵1', '15 2000 15000\n'],
      ['长条矩阵2', '3000 12 20000\n'],
      ['中规模随机', `${rng4.int(200, 800)} ${rng4.int(200, 800)} ${rng4.int(5000, 30000)}\n`],
      ['大矩阵靠前', '10000 10000 123456\n'],
      ['大矩阵靠后', '10000 10000 99999999\n'],
      ['极大矩阵极小k', '100000 100000 1000000\n'],
      ['极大矩阵中位', '100000 100000 5000000000\n'],
      ['极大矩阵最大k', '100000 100000 10000000000\n'],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '二分答案二：第 k 小数对差值',
    desc: '给定一个长度为 `n` 的整数数组 `a[1..n]`（允许重复）和整数 `k`。所有满足 `1 ≤ i < j ≤ n` 的下标对都能产生一个非负差值 `|a[i] - a[j]|`。\n\n请你求出这 `n(n-1)/2` 个差值中**第 `k` 小**的值。',
    input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个整数 `a[1], a[2], ..., a[n]`。',
    output: '输出一个整数，表示第 `k` 小的数对绝对差。',
    range: '2 ≤ n ≤ 2500，1 ≤ k ≤ n(n-1)/2，0 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '三个数对差为 `|1-3|=2, |1-1|=0, |3-1|=2`，排序后 `[0, 2, 2]`，第 1 小为 `{{OUT}}`。',
      '同上数组，第 2 小的差值为 `{{OUT}}`。',
      '两元素唯一差值 `|100 - 1| = 99`，输出 `{{OUT}}`。',
      '排序 `[1, 2, 4, 6]`，6 个差值为 `1, 2, 2, 3, 4, 5`，第 4 小为 `{{OUT}}`。',
    ],
    hints: [
      '先将数组 `a` 排序，这样任意满足 `i < j` 的绝对差就是 `a[j] - a[i]`。',
      '在值域 `[0, a[n-1] - a[0]]` 上二分差值上限 `mid`，用**双指针**在 `O(n)` 时间内统计满足 `a[j] - a[i] <= mid` 的数对个数。',
      '具体做法：枚举右指针 `j`，不断右移左指针 `i` 直到 `a[j] - a[i] <= mid`，累加 `j - i` 到计数器；计数器与 `k` 均使用 `long long`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    long long k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    sort(a.begin(), a.end());
    long long lo = 0, hi = a[n - 1] - a[0], ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        long long cnt = 0;
        int i = 0;
        for (int j = 0; j < n; j++) {
            while (a[j] - a[i] > mid) i++;
            cnt += j - i;
            if (cnt >= k) break;
        }
        if (cnt >= k) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['含重复第1小', '3 1\n1 3 1\n'],
      ['含重复第2小', '3 2\n1 3 1\n'],
      ['仅两个数', '2 1\n100 1\n'],
      ['无序四元数组', '4 4\n6 1 4 2\n'],
    ], [
      ['全部相同第1小', '6 1\n5 5 5 5 5 5\n'],
      ['全部相同最后', '6 15\n5 5 5 5 5 5\n'],
      ['最大差值', '5 10\n100 0 25 50 75\n'],
      ['极大差值防溢出', '4 6\n0 1000000000 500000000 1\n'],
      ['等差数列', '10 20\n2 4 6 8 10 12 14 16 18 20\n'],
      ['双值分布', '10 25\n0 0 0 0 0 10 10 10 10 10\n'],
      ['重复簇密集1', '12 30\n1 1 1 1 2 2 2 5 5 5 100 100\n'],
      ['小规模随机1', `25 100\n${rng5.arr(25, 0, 100).join(' ')}\n`],
      ['小规模随机2', `40 500\n${rng5.arr(40, 0, 1000).join(' ')}\n`],
      ['中规模靠前k', `120 150\n${rng5.arr(120, 0, 50000).join(' ')}\n`],
      ['中规模中位k', `200 10000\n${rng5.arr(200, 0, 1000000).join(' ')}\n`],
      ['中规模靠后k', `250 30000\n${rng5.arr(250, 0, 10000000).join(' ')}\n`],
      ['大规模全值域', `800 160000\n${rng5.arr(800, 0, 1000000000).join(' ')}\n`],
      ['大规模高重复', `1200 500000\n${rng5.arr(1200, 0, 20).join(' ')}\n`],
      ['大规模随机', `1800 800000\n${rng5.arr(1800, 0, 100000000).join(' ')}\n`],
      ['大规模极限测试', `2200 1200000\n${rng5.arr(2200, 0, 1000000000).join(' ')}\n`],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

function g5_3() {
  const parentSlug = 'g5-bsearch-3';
  const rng1 = makeRng('g5-bsearch-3');
  const rng2 = makeRng('g5-bsearch-3-b');
  const rng3 = makeRng('g5-bsearch-3-c');
  const rng4 = makeRng('g5-bsearch-3-d');
  const rng5 = makeRng('g5-bsearch-3-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '贪心策略进阶：分糖果最多满足',
    desc: '有 `n` 个孩子，第 `i` 个孩子的胃口值是 `g[i]`；有 `m` 块糖果，第 `j` 块糖果的大小是 `s[j]`。每个孩子最多分到 1 块糖果，只有当 `s[j] >= g[i]` 时孩子 `i` 才会满足。\n\n请你求出**最多能满足多少个孩子**。',
    input: '第一行两个整数 `n` 和 `m`。\n第二行 `n` 个正整数 `g[1..n]`。\n第三行 `m` 个正整数 `s[1..m]`。',
    output: '输出一个整数，表示最多能满足的孩子人数。',
    range: '1 ≤ n, m ≤ 2500，1 ≤ g[i], s[j] ≤ 10^9。',
    sampleNotes: [
      '三名孩子胃口 `1,2,3`，两块糖果 `1,1`，只能满足胃口为 1 的孩子，输出 `{{OUT}}`。',
      '两块糖果 `2,3` 刚好分别满足胃口 `1,2` 的孩子，输出 `{{OUT}}`。',
      '所有糖果都小于最小胃口，无法满足任何孩子，输出 `{{OUT}}`。',
    ],
    hints: [
      '排序后使用双指针贪心：尽量用**能满足当前胃口最小孩子的最小糖果**去分配。',
      '如果当前糖果 `s[j] < g[i]`，它也一定无法满足后面胃口更大的孩子，直接丢弃（`j++`）。',
      '交换论证可以证明：把大糖果留给后面胃口更大的孩子，结果不会变差。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<int> g(n), s(m);
    for (int i = 0; i < n; i++) cin >> g[i];
    for (int j = 0; j < m; j++) cin >> s[j];
    sort(g.begin(), g.end());
    sort(s.begin(), s.end());
    int i = 0, j = 0;
    while (i < n && j < m) {
        if (s[j] >= g[i]) i++;
        j++;
    }
    cout << i << "\\n";
    return 0;
}`,
    cases: buildCases(1, [
      ['糖少人多', '3 2\n1 2 3\n1 1\n'],
      ['全部满足', '2 3\n1 2\n1 2 3\n'],
      ['无人满足', '3 3\n10 20 30\n1 5 9\n'],
    ], [
      ['单个匹配成功', '1 1\n5\n5\n'],
      ['单个匹配失败', '1 1\n6\n5\n'],
      ['逆序输入刚好配齐', '5 5\n5 4 3 2 1\n5 4 3 2 1\n'],
      ['大量小糖无用', '4 10\n100 200 300 400\n1 2 3 4 5 6 7 8 100 250\n'],
      ['全部等大', '8 5\n7 7 7 7 7 7 7 7\n7 7 7 7 7\n'],
      ['小规模随机', `20 20\n${rng1.arr(20, 1, 50).join(' ')}\n${rng1.arr(20, 1, 50).join(' ')}\n`],
      ['中规模不对等', `150 90\n${rng1.arr(150, 1, 1000).join(' ')}\n${rng1.arr(90, 1, 1000).join(' ')}\n`],
      ['大规模全值域', `800 1000\n${rng1.arr(800, 1, 1000000000).join(' ')}\n${rng1.arr(1000, 1, 1000000000).join(' ')}\n`],
      ['大规模极限测试', `1000 1000\n${rng1.arr(1000, 1, 500000000).join(' ')}\n${rng1.arr(1000, 1, 500000000).join(' ')}\n`],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '贪心策略进阶：排队接水最短总等待',
    desc: '有 `n` 位同学到同一个水龙头排队接水，第 `i` 位同学接水需要 `t[i]` 秒。你可以自由安排排队顺序。\n\n某位同学的**等待时间**定义为排在他前面的所有同学接水时间之和（不含他自己接水的时间）。请你求出所有同学等待时间之和的**最小值**。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个正整数 `t[1], t[2], ..., t[n]`。',
    output: '输出一个整数，表示最小的等待时间总和。',
    range: '1 ≤ n ≤ 3000，1 ≤ t[i] ≤ 10^6。',
    sampleNotes: [
      '按 `1, 2, 3` 排队，等待时间依次为 `0, 1, 3`，总和为 `{{OUT}}`。',
      '只有 1 人时无需等待，输出 `{{OUT}}`。',
      '排序为 `2, 5, 8, 10`，等待时间为 `0 + 2 + 7 + 15 = 24`，输出 `{{OUT}}`。',
    ],
    hints: [
      '排在第 `k` 位（`0`-based）的人的接水时间会被后面的 `n - 1 - k` 个人重复等待。',
      '由排序不等式，应将接水时间**从小到大**排序，使耗时短的人先接水。',
      '总等待时间可达 `n^2 × t[i]`（约 `10^13`），务必使用 `long long` 保存累加和。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> t(n);
    for (int i = 0; i < n; i++) cin >> t[i];
    sort(t.begin(), t.end());
    long long wait = 0, prefix = 0;
    for (int i = 0; i < n; i++) {
        wait += prefix;
        prefix += t[i];
    }
    cout << wait << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['三人逆序', '3\n3 1 2\n'],
      ['单人无需等待', '1\n99\n'],
      ['四人乱序', '4\n10 5 2 8\n'],
    ], [
      ['两人', '2\n100 1\n'],
      ['全部相同', '5\n10 10 10 10 10\n'],
      ['已经升序', '6\n1 2 3 4 5 6\n'],
      ['严格降序', '6\n6 5 4 3 2 1\n'],
      ['极大时间防溢出', '10\n1000000 1000000 1000000 1000000 1000000 1000000 1000000 1000000 1000000 1000000\n'],
      ['小规模随机', `25\n${rng2.arr(25, 1, 200).join(' ')}\n`],
      ['中规模随机', `150\n${rng2.arr(150, 1, 10000).join(' ')}\n`],
      ['两极分化', `200\n${[...rng2.arr(100, 1, 5), ...rng2.arr(100, 999900, 1000000)].join(' ')}\n`],
      ['大规模随机1', `800\n${rng2.arr(800, 1, 1000000).join(' ')}\n`],
      ['大规模随机2', `1500\n${rng2.arr(1500, 100000, 1000000).join(' ')}\n`],
      ['大规模极限测试', `2500\n${rng2.arr(2500, 500000, 1000000).join(' ')}\n`],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '贪心策略进阶：纪念品双人分组',
    desc: '商店里有 `n` 件纪念品，第 `i` 件价格为 `p[i]`。打包时**每组最多装 2 件**纪念品，且同一组的总价格不能超过上限 `w`（保证每件单价 `p[i] <= w`）。\n\n请你求出最少需要分成多少组才能把所有纪念品装完。',
    input: '第一行两个整数 `w` 和 `n`。\n第二行 `n` 个正整数 `p[1], p[2], ..., p[n]`。',
    output: '输出一个整数，表示最少的分组数。',
    range: '1 ≤ n ≤ 3000，1 ≤ p[i] ≤ w ≤ 10^9。',
    sampleNotes: [
      '排序 `[20, 20, 30, 50, 60, 70, 80, 90]`，可配成 `(20,80), (20,70), (30,60), (50), (90)` 共 `{{OUT}}` 组。',
      '每两件相加都超过 10，只能各自分组，输出 `{{OUT}}`。',
      '四件价格均为 5，恰好两两配对成 `{{OUT}}` 组。',
      '单件自成一组，输出 `{{OUT}}`。',
    ],
    hints: [
      '将价格排序，用双指针 `l = 0, r = n - 1` 维护当前尚未分组的最便宜和最贵物品。',
      '如果最贵物品 `p[r]` 能和最便宜物品 `p[l]` 同组（`p[l] + p[r] <= w`），就让它们配对（`l++, r--`）；否则 `p[r]` 无法与任何剩余物品配对，只能独自一组（`r--`）。',
      '每处理完一组 `ans++`，循环条件为 `l <= r`；注意 `p[l] + p[r]` 需使用 `long long` 防止溢出。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    long long w;
    int n;
    if (!(cin >> w >> n)) return 0;
    vector<long long> p(n);
    for (int i = 0; i < n; i++) cin >> p[i];
    sort(p.begin(), p.end());
    int l = 0, r = n - 1, ans = 0;
    while (l <= r) {
        if (l < r && p[l] + p[r] <= w) l++;
        r--;
        ans++;
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(3, [
      ['经典分组', '100 8\n90 20 20 30 50 60 70 80\n'],
      ['全部单独', '10 4\n6 7 8 9\n'],
      ['完美配对', '10 4\n5 5 5 5\n'],
      ['单件物品', '50 1\n50\n'],
    ], [
      ['恰好两人上限', '100 2\n40 60\n'],
      ['超1不能配对', '100 2\n40 61\n'],
      ['奇数个全同价', '10 5\n5 5 5 5 5\n'],
      ['超大价格防溢出', '1000000000 4\n500000000 500000001 499999999 500000000\n'],
      ['半数轻半数重', '100 10\n1 2 3 4 5 95 96 97 98 99\n'],
      ['全部轻于一半', '100 9\n10 20 30 40 45 45 45 45 45\n'],
      ['等差数组', '11 10\n1 2 3 4 5 6 7 8 9 10\n'],
      ['小规模随机', `30 30\n${rng3.arr(30, 1, 30).join(' ')}\n`],
      ['中规模随机', `500 150\n${rng3.arr(150, 1, 500).join(' ')}\n`],
      ['中规模偏重', `1000 200\n${rng3.arr(200, 400, 1000).join(' ')}\n`],
      ['大规模随机', `1000000 1000\n${rng3.arr(1000, 1, 1000000).join(' ')}\n`],
      ['大规模极限测试', `1000000000 2000\n${rng3.arr(2000, 1, 1000000000).join(' ')}\n`],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '贪心策略进阶：环形公路加油起点',
    desc: '一条环形公路上有 `n` 个加油站（编号 `1` 到 `n`），车辆初始油量为 `0`。在第 `i` 个加油站可加 `gas[i]` 升油，从第 `i` 站顺时针开往下一站需要消耗 `cost[i]` 升油。\n\n请你找出能顺时针绕环完整行驶一周并返回起点的**最小起点编号**（`1` 到 `n`）。如果无论从哪里出发都无法走完一圈，输出 `-1`。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个非负整数 `gas[1..n]`。\n第三行 `n` 个非负整数 `cost[1..n]`。',
    output: '输出一个整数，表示可行的最小起点编号；若无解输出 `-1`。',
    range: '1 ≤ n ≤ 2500，0 ≤ gas[i], cost[i] ≤ 10^6。',
    sampleNotes: [
      '从 4 号站出发：油量变化 `4-1=3, +5-2=6, +1-3=4, +2-4=2, +3-5=0`，恰好走完，输出 `{{OUT}}`。',
      '总油量 `2+3+4=9` 小于总消耗 `3+4+3=10`，不可能走完，输出 `{{OUT}}`。',
      '单站油量等于消耗，从 1 号出发可行，输出 `{{OUT}}`。',
      '有多处合法起点时输出最小编号 `{{OUT}}`。',
    ],
    hints: [
      '首先看全局条件：如果 `sum(gas) < sum(cost)`，一定无解，直接输出 `-1`；否则**至少存在一个**合法起点。',
      '从候选起点 `start` 顺时针累加净油量 `cur += gas[i] - cost[i]`。如果到站 `i` 时 `cur < 0`，那么 `[start, i]` 中的任何一站作为起点都无法到达 `i + 1`，可直接跳过并设 `start = i + 1, cur = 0`。',
      '当有多处合法起点时，上述贪心恰好找到的就是**编号最小**的合法起点吗？注意：若从 `start` 到末尾净油量一直 `>= 0`，而从 `0..start-1` 出现过亏空，那前面任何一点都无法跨过亏空段，因此 `start` 就是最小合法起点！',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> gas(n), cost(n);
    for (int i = 0; i < n; i++) cin >> gas[i];
    for (int i = 0; i < n; i++) cin >> cost[i];
    long long total = 0, cur = 0;
    int start = 0;
    for (int i = 0; i < n; i++) {
        long long diff = gas[i] - cost[i];
        total += diff;
        cur += diff;
        if (cur < 0) {
            start = i + 1;
            cur = 0;
        }
    }
    if (total < 0) cout << -1 << "\\n";
    else cout << start + 1 << "\\n";
    return 0;
}`,
    cases: buildCases(4, [
      ['经典唯一解', '5\n1 2 3 4 5\n3 4 5 1 2\n'],
      ['总油量不足', '3\n2 3 4\n3 4 3\n'],
      ['单站恰好', '1\n5\n5\n'],
      ['多解取最小', '4\n5 5 5 5\n3 3 3 3\n'],
    ], [
      ['单站不足', '1\n2\n3\n'],
      ['零消耗全可达', '5\n0 0 0 0 0\n0 0 0 0 0\n'],
      ['终点为唯一起点', '5\n0 0 0 0 10\n2 2 2 2 2\n'],
      ['起点紧贴缺口后', '6\n1 1 5 2 2 1\n2 3 1 2 2 2\n'],
      ['两段亏空后成功', '8\n2 1 3 0 5 4 1 2\n3 2 2 2 1 2 3 3\n'],
      ['大数值防溢出', '5\n0 0 0 0 4000000\n1000000 1000000 1000000 1000000 0\n'],
      ['恰好相等无余', '6\n3 1 2 4 0 5\n2 3 4 1 2 3\n'],
      ['小规模有解', (() => { const n = 30; const c = rng4.arr(n, 1, 50); const g = c.map((x) => Math.max(0, x + rng4.int(-5, 6))); return `${n}\n${g.join(' ')}\n${c.join(' ')}\n`; })()],
      ['小规模无解', (() => { const n = 30; const c = rng4.arr(n, 10, 50); const g = c.map((x) => Math.max(0, x - rng4.int(0, 5))); return `${n}\n${g.join(' ')}\n${c.join(' ')}\n`; })()],
      ['中规模随机1', (() => { const n = 150; const c = rng4.arr(n, 1, 1000); const g = c.map((x) => Math.max(0, x + rng4.int(-100, 105))); return `${n}\n${g.join(' ')}\n${c.join(' ')}\n`; })()],
      ['中规模紧凑平衡', (() => { const n = 200; const d = rng4.arr(n, -50, 50); const sum = d.reduce((a, b) => a + b, 0); d[n - 1] -= sum; const c = rng4.arr(n, 100, 500); const g = c.map((x, i) => x + d[i]); return `${n}\n${g.join(' ')}\n${c.join(' ')}\n`; })()],
      ['大规模随机有解', (() => { const n = 800; const c = rng4.arr(n, 1000, 50000); const g = c.map((x) => x + rng4.int(-800, 810)); return `${n}\n${g.join(' ')}\n${c.join(' ')}\n`; })()],
      ['大规模随机无解', (() => { const n = 1000; const c = rng4.arr(n, 1000, 50000); const g = c.map((x) => x + rng4.int(-810, 790)); return `${n}\n${g.join(' ')}\n${c.join(' ')}\n`; })()],
      ['大规模极限平衡', (() => { const n = 1500; const c = rng4.arr(n, 50000, 100000); const d = rng4.arr(n, -1000, 1000); const s = d.reduce((a, b) => a + b, 0); d[Math.floor(n / 2)] -= s; const g = c.map((x, i) => x + d[i]); return `${n}\n${g.join(' ')}\n${c.join(' ')}\n`; })()],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '贪心策略进阶：带截止时间最大收益',
    desc: '有 `n` 项任务，每项任务都需要占用 **1 个单位时间片**（时间片编号为 `1, 2, 3, ...`）。第 `i` 项任务必须在时间片 `d[i]` 结束前完成，完成可获得收益 `p[i]`。\n\n同一时间片只能做一项任务，请你选择部分或全部任务并合理安排顺序，求出能获得的**最大总收益**。',
    input: '第一行一个整数 `n`。\n接下来 `n` 行，每行两个正整数 `d[i]` 和 `p[i]`，表示第 `i` 项任务的截止时间和收益。',
    output: '输出一个整数，表示最大总收益。',
    range: '1 ≤ n ≤ 2500，1 ≤ d[i] ≤ 10^9，1 ≤ p[i] ≤ 10^9。',
    sampleNotes: [
      '四项任务可排在时刻 1 做 `20`、时刻 2 做 `100`、时刻 3（或 4）做 `70`，总收益 `{{OUT}}`。',
      '三项任务截止时间都是 1，只能选收益最大的 `{{OUT}}`。',
      '截止时间各不相同或充足，全部完成得 `{{OUT}}`。',
      '典型反悔贪心：时刻 1 做 `10`，时刻 2 做 `20`，但出现 `(2, 50)` 时替换掉 `10`，总收益 `{{OUT}}`。',
    ],
    hints: [
      '这是经典的**可反悔贪心**：先将所有任务按截止时间 `d[i]` 从小到大排序。',
      '维护一个存储“当前已选任务收益”的**小根堆** `pq`。依次考虑每个任务 `(d, p)`：先把它加入堆；如果 `pq.size() > d`，就弹出堆顶（收益最小的任务）。',
      '这样任意时刻堆中保留的任务数都不超过当前最大截止时间，一定存在合法排期；堆中剩余收益之和就是最大总收益（用 `long long` 累加）。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<pair<long long, long long>> jobs(n);
    for (int i = 0; i < n; i++) cin >> jobs[i].first >> jobs[i].second;
    sort(jobs.begin(), jobs.end());
    priority_queue<long long, vector<long long>, greater<long long>> pq;
    long long ans = 0;
    for (int i = 0; i < n; i++) {
        pq.push(jobs[i].second);
        ans += jobs[i].second;
        if ((long long)pq.size() > jobs[i].first) {
            ans -= pq.top();
            pq.pop();
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['基础选择', '4\n4 70\n1 15\n2 100\n2 20\n'],
      ['全部同截止期', '3\n1 5\n1 100\n1 30\n'],
      ['全部都能完成', '4\n5 10\n5 20\n5 30\n5 40\n'],
      ['反悔替换', '3\n1 10\n2 20\n2 50\n'],
    ], [
      ['单任务', '1\n1 42\n'],
      ['超大截止期', '4\n1000000000 1000000000\n1000000000 999999999\n1000000000 1\n1000000000 2\n'],
      ['逐级挤出', '5\n1 1\n2 2\n3 3\n3 10\n3 20\n'],
      ['截止期递减输入', '5\n5 5\n4 4\n3 3\n2 2\n1 1\n'],
      ['全部收益相同', '6\n1 10\n1 10\n2 10\n2 10\n3 10\n3 10\n'],
      ['多次反悔', '7\n1 100\n2 5\n2 6\n2 200\n3 1\n3 300\n3 400\n'],
      ['小规模随机1', (() => { const n = 20; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 10)} ${rng5.int(1, 100)}`).join('\n') + '\n'; })()],
      ['小规模随机2', (() => { const n = 40; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 15)} ${rng5.int(1, 500)}`).join('\n') + '\n'; })()],
      ['中规模紧截止', (() => { const n = 150; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 30)} ${rng5.int(1, 10000)}`).join('\n') + '\n'; })()],
      ['中规模宽截止', (() => { const n = 200; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 150)} ${rng5.int(1, 100000)}`).join('\n') + '\n'; })()],
      ['中规模大收益', (() => { const n = 250; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 50)} ${rng5.int(1000000, 1000000000)}`).join('\n') + '\n'; })()],
      ['大规模全值域', (() => { const n = 600; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 300)} ${rng5.int(1, 1000000000)}`).join('\n') + '\n'; })()],
      ['大规模密集冲突', (() => { const n = 1000; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 200)} ${rng5.int(1, 500000000)}`).join('\n') + '\n'; })()],
      ['大规模两极分布', (() => { const n = 1200; return `${n}\n` + Array.from({ length: n }, (_, i) => i < 600 ? `${rng5.int(1, 100)} ${rng5.int(1, 100)}` : `${rng5.int(1, 100)} ${rng5.int(100000000, 1000000000)}`).join('\n') + '\n'; })()],
      ['大规模宽截止', (() => { const n = 1500; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 1000)} ${rng5.int(1, 1000000000)}`).join('\n') + '\n'; })()],
      ['大规模极限测试', (() => { const n = 1350; return `${n}\n` + Array.from({ length: n }, () => `${rng5.int(1, 800)} ${rng5.int(1, 1000000000)}`).join('\n') + '\n'; })()],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

function g5_4() {
  const parentSlug = 'g5-bsearch-4';
  const rng1 = makeRng('g5-bsearch-4');
  const rng2 = makeRng('g5-bsearch-4-b');
  const rng3 = makeRng('g5-bsearch-4-c');
  const rng4 = makeRng('g5-bsearch-4-d');
  const rng5 = makeRng('g5-bsearch-4-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '单调栈与队列：右侧首个更大下标和',
    desc: '给定一个长度为 `n` 的整数数组 `a[1..n]`（下标从 `1` 开始）。对每个位置 `i`，定义 `f(i)` 为右侧第一个严格大于 `a[i]` 的元素下标 `j`（`j > i` 且 `a[j] > a[i]`）；如果不存在，则 `f(i) = 0`。\n\n请输出两个整数：满足 `f(i) > 0` 的位置数量，以及所有 `f(i)` 的总和。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `a[1], a[2], ..., a[n]`。',
    output: '一行两个整数，分别是有效位置个数与所有 `f(i)` 之和。',
    range: '1 ≤ n ≤ 3000，-10^9 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '`f = [4, 3, 4, 0, 0]`，有效个数 3，总和 `4+3+4 = 11`，输出 `{{OUT}}`。',
      '严格递减数组无任何右侧更大元素，输出 `{{OUT}}`。',
      '严格递增数组 `f = [2, 3, 4, 0]`，输出 `{{OUT}}`。',
    ],
    hints: [
      '维护一个存储**下标**的**单调递减栈**（栈底到栈顶对应的 `a` 值非递增）。',
      '从左到右扫描 `i`：只要栈非空且 `a[i] > a[st.top()]`，就说明 `i` 是栈顶位置右侧第一个严格更大的元素，记录 `f[st.top()] = i` 并弹栈。',
      '每个下标最多入栈和出栈各一次，时间复杂度 `O(n)`；下标总和请使用 `long long`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<int> a(n + 1);
    for (int i = 1; i <= n; i++) cin >> a[i];
    vector<int> st;
    long long cnt = 0, sum = 0;
    for (int i = 1; i <= n; i++) {
        while (!st.empty() && a[i] > a[st.back()]) {
            cnt++;
            sum += i;
            st.pop_back();
        }
        st.push_back(i);
    }
    cout << cnt << " " << sum << "\\n";
    return 0;
}`,
    cases: buildCases(1, [
      ['基础样例', '5\n2 1 2 4 3\n'],
      ['严格递减', '4\n9 7 5 3\n'],
      ['严格递增', '4\n1 2 3 4\n'],
    ], [
      ['单元素', '1\n42\n'],
      ['全部相同', '6\n5 5 5 5 5 5\n'],
      ['含负数数组', '6\n-10 -5 -5 0 -2 1\n'],
      ['先降后升V形', '7\n10 7 4 1 5 8 12\n'],
      ['锯齿波动', '8\n1 5 2 6 3 7 4 8\n'],
      ['小规模随机', `25\n${rng1.arr(25, -100, 100).join(' ')}\n`],
      ['中规模随机', `200\n${rng1.arr(200, -10000, 10000).join(' ')}\n`],
      ['大规模全值域', `1000\n${rng1.arr(1000, -1000000000, 1000000000).join(' ')}\n`],
      ['大规模高重复', `2000\n${rng1.arr(2000, 1, 5).join(' ')}\n`],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '单调栈与队列：每日升温等待天数',
    desc: '记录了连续 `n` 天的气温 `T[1..n]`。对第 `i` 天，定义 `wait[i]` 为至少还要等待多少天才能遇到**严格更高**的气温；如果之后再也没有更高气温，则 `wait[i] = 0`。\n\n请输出两个整数：所有 `wait[i]` 的总和，以及 `wait[i]` 的最大值。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `T[1], T[2], ..., T[n]`。',
    output: '一行两个整数，分别是等待天数总和与最大等待天数。',
    range: '1 ≤ n ≤ 3000，-50 ≤ T[i] ≤ 100。',
    sampleNotes: [
      '`wait = [1, 1, 4, 2, 1, 1, 0, 0]`，总和为 10，最大值为 4，输出 `{{OUT}}`。',
      '每天都严格升温，`wait = [1, 1, 1, 0]`，输出 `{{OUT}}`。',
      '气温持续不变或下降，永远等不到更高温度，输出 `{{OUT}}`。',
    ],
    hints: [
      '与上一题同理，维护存放下标的单调栈（对应气温非递增）。',
      '当第 `i` 天气温严格高于栈顶下标 `idx` 时，说明 `idx` 的等待天数为 `i - idx`，累加到总和并更新最大值。',
      '所有元素相等时不会触发弹栈，因此输出为 `0 0`；等待天数总和可达 `O(n^2)`，使用 `long long`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<int> T(n);
    for (int i = 0; i < n; i++) cin >> T[i];
    vector<int> st;
    long long sum = 0;
    int mx = 0;
    for (int i = 0; i < n; i++) {
        while (!st.empty() && T[i] > T[st.back()]) {
            int idx = st.back();
            st.pop_back();
            int d = i - idx;
            sum += d;
            if (d > mx) mx = d;
        }
        st.push_back(i);
    }
    cout << sum << " " << mx << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['经典气温表', '8\n73 74 75 71 69 72 76 73\n'],
      ['每日升温', '4\n30 40 50 60\n'],
      ['持续降温', '5\n40 40 35 30 20\n'],
    ], [
      ['单天记录', '1\n25\n'],
      ['寒潮后回暖', '6\n10 -10 -20 -30 -40 15\n'],
      ['末尾突然突破', '8\n20 19 18 17 16 15 14 21\n'],
      ['恒温波峰', '7\n10 10 10 20 20 20 10\n'],
      ['交替冷暖', '10\n0 10 0 10 0 10 0 10 0 10\n'],
      ['零下范围随机', `30\n${rng2.arr(30, -50, -1).join(' ')}\n`],
      ['小规模随机', `50\n${rng2.arr(50, -20, 45).join(' ')}\n`],
      ['中规模随机', `200\n${rng2.arr(200, -50, 100).join(' ')}\n`],
      ['长降后升', (() => { const a = []; for (let i = 100; i >= 1; i--) a.push(i - 50); a.push(51); return `${a.length}\n${a.join(' ')}\n`; })()],
      ['大规模随机', `1200\n${rng2.arr(1200, -50, 100).join(' ')}\n`],
      ['大规模极限测试', `2500\n${rng2.arr(2500, -50, 100).join(' ')}\n`],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '单调栈与队列：滑窗极差总和',
    desc: '给定长度为 `n` 的整数数组 `a[1..n]` 和窗口大小 `k`。所有长度为 `k` 的连续子数组（共 `n - k + 1` 个）的**极差**定义为该窗口内的最大值减去最小值。\n\n请用单调队列在 `O(n)` 时间内求出**所有窗口极差之和**。',
    input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个整数 `a[1], a[2], ..., a[n]`。',
    output: '输出一个整数，表示所有长度为 `k` 的连续窗口极差之和。',
    range: '1 ≤ k ≤ n ≤ 3000，-10^9 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '窗口 `[1,3,-1]` 极差 4，`[3,-1,-3]` 极差 6，`[-1,-3,5]` 极差 8，`[-3,5,3]` 极差 8，`[5,3,6]` 极差 3，`[3,6,7]` 极差 4，总和 `{{OUT}}`。',
      '窗口大小 `k = 1` 时每个窗口极差均为 0，输出 `{{OUT}}`。',
      '只有一个窗口，最大值 10 减最小值 -2 得 `{{OUT}}`。',
      '全部元素相等，每个窗口极差均为 0，输出 `{{OUT}}`。',
    ],
    hints: [
      '同时维护两个**单调双端队列**（存储下标）：`dqMax` 对应值单调递减（队首为窗口最大值），`dqMin` 对应值单调递增（队首为窗口最小值）。',
      '每步先从队首弹出已经滑出窗口（下标 `<= i - k`）的元素，再从队尾弹出不再可能成为最值的元素，然后把 `i` 入队。',
      '当 `i >= k - 1` 时，累加 `a[dqMax.front()] - a[dqMin.front()]`；注意差值与总和均可能超过 `int`，使用 `long long`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    deque<int> dqMax, dqMin;
    long long ans = 0;
    for (int i = 0; i < n; i++) {
        while (!dqMax.empty() && dqMax.front() <= i - k) dqMax.pop_front();
        while (!dqMin.empty() && dqMin.front() <= i - k) dqMin.pop_front();
        while (!dqMax.empty() && a[dqMax.back()] <= a[i]) dqMax.pop_back();
        while (!dqMin.empty() && a[dqMin.back()] >= a[i]) dqMin.pop_back();
        dqMax.push_back(i);
        dqMin.push_back(i);
        if (i >= k - 1) ans += a[dqMax.front()] - a[dqMin.front()];
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(3, [
      ['经典滑窗', '8 3\n1 3 -1 -3 5 3 6 7\n'],
      ['窗口长为1', '5 1\n10 20 30 40 50\n'],
      ['窗口等于全长', '5 5\n3 -2 10 0 4\n'],
      ['全等数组', '6 3\n7 7 7 7 7 7\n'],
    ], [
      ['单元素', '1 1\n-1000000000\n'],
      ['严格递增', '10 4\n1 2 3 4 5 6 7 8 9 10\n'],
      ['严格递减', '10 4\n10 9 8 7 6 5 4 3 2 1\n'],
      ['正负极值防溢出', '6 2\n-1000000000 1000000000 -1000000000 1000000000 -1000000000 1000000000\n'],
      ['偶窗交替', '8 4\n5 1 5 1 5 1 5 1\n'],
      ['大峰滑过', '10 3\n1 1 1 100 1 1 1 -100 1 1\n'],
      ['重复极值', '9 3\n4 4 1 1 4 4 1 1 4\n'],
      ['小规模随机', `30 7\n${rng3.arr(30, -100, 100).join(' ')}\n`],
      ['中规模小窗', `200 5\n${rng3.arr(200, -10000, 10000).join(' ')}\n`],
      ['中规模大窗', `250 100\n${rng3.arr(250, -100000, 100000).join(' ')}\n`],
      ['大规模全值域', `1000 50\n${rng3.arr(1000, -1000000000, 1000000000).join(' ')}\n`],
      ['大规模极限测试', `1800 400\n${rng3.arr(1800, -1000000000, 1000000000).join(' ')}\n`],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '单调栈与队列：柱状图最大矩形面积',
    desc: '给定 `n` 根紧挨着排列的柱子，宽度均为 `1`，第 `i` 根柱子的高度为 `h[i]`。\n\n请你求出能在这张柱状图内部勾勒出的**最大矩形面积**。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个非负整数 `h[1], h[2], ..., h[n]`。',
    output: '输出一个整数，表示最大矩形面积。',
    range: '1 ≤ n ≤ 3000，0 ≤ h[i] ≤ 10^9。',
    sampleNotes: [
      '选高度为 5、宽度为 2 的柱子 `[5, 6]` 可组成面积 `{{OUT}}` 的矩形。',
      '两根柱子高度为 2 和 4，最优是单根柱子 4 或两根取矮得 4，面积 `{{OUT}}`。',
      '所有柱子高度为 0，最大面积为 `{{OUT}}`。',
      '递增高度 `1,2,3,4,5`，选 `[3,4,5]` 得 `3 × 3 = 9`，输出 `{{OUT}}`。',
    ],
    hints: [
      '枚举每根柱子 `i` 作为矩形的**最低高度**：它向左和向右分别能扩展到第一个严格低于 `h[i]` 的柱子之前。',
      '维护一个高度严格递增的**单调栈**，并在数组末尾补一个高度为 `0` 的哨兵柱子，强制把栈中所有元素弹出结算。',
      '弹出栈顶柱子 `idx` 时，若栈为空则左边界为 `-1`，否则为新的栈顶；宽度为 `i - left - 1`，面积用 `long long` 计算。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> h(n + 1, 0);
    for (int i = 0; i < n; i++) cin >> h[i];
    vector<int> st;
    long long ans = 0;
    for (int i = 0; i <= n; i++) {
        while (!st.empty() && h[i] < h[st.back()]) {
            long long ht = h[st.back()];
            st.pop_back();
            int left = st.empty() ? -1 : st.back();
            long long area = ht * (i - left - 1);
            if (area > ans) ans = area;
        }
        st.push_back(i);
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(4, [
      ['经典样例', '6\n2 1 5 6 2 3\n'],
      ['两根柱子', '2\n2 4\n'],
      ['全零柱状图', '5\n0 0 0 0 0\n'],
      ['严格递增', '5\n1 2 3 4 5\n'],
    ], [
      ['单根柱子', '1\n1000000000\n'],
      ['全部等高', '8\n7 7 7 7 7 7 7 7\n'],
      ['严格递减', '6\n6 5 4 3 2 1\n'],
      ['中间断零', '7\n4 4 4 0 5 5 5\n'],
      ['单针高柱', '9\n2 2 2 2 100 2 2 2 2\n'],
      ['大面积防溢出', '5\n1000000000 1000000000 1000000000 1000000000 1000000000\n'],
      ['山峰对称', '9\n1 3 5 7 9 7 5 3 1\n'],
      ['小规模随机1', `30\n${rng4.arr(30, 0, 50).join(' ')}\n`],
      ['小规模随机2', `50\n${rng4.arr(50, 1, 200).join(' ')}\n`],
      ['中规模随机', `200\n${rng4.arr(200, 1, 10000).join(' ')}\n`],
      ['中规模高台地', `300\n${rng4.arr(300, 500, 600).join(' ')}\n`],
      ['大规模全值域', `1000\n${rng4.arr(1000, 0, 1000000000).join(' ')}\n`],
      ['大规模递增', (() => { const a = []; for (let i = 1; i <= 1500; i++) a.push(i); return `1500\n${a.join(' ')}\n`; })()],
      ['大规模极限测试', `2000\n${rng4.arr(2000, 10000000, 1000000000).join(' ')}\n`],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '单调栈与队列：移掉 k 位最小数字',
    desc: '给定一个以字符串表示的非负整数 `num` 和一个整数 `k`。请你从 `num` 中移除**恰好 `k` 位数字**，并保持剩余数字的相对顺序不变，使剩下的数字构成**最小的非负整数**。\n\n结果不能包含前导零；如果移除后没有数字或全是 `0`，输出 `0`。',
    input: '第一行一个数字字符串 `num`（仅含 `0`~`9`，不含前导零，除非本身为 `"0"`）。\n第二行一个非负整数 `k`。',
    output: '输出一个字符串，表示移掉 `k` 位后的最小数字。',
    range: '1 ≤ |num| ≤ 2500，0 ≤ k ≤ |num|。',
    sampleNotes: [
      '移除 `4, 3, 2` 得到 `{{OUT}}`。',
      '移除 `1` 后变为 `0200`，去除前导零输出 `{{OUT}}`。',
      '全部移除后为空，输出 `{{OUT}}`。',
      '原串已递增，移除末尾 2 位得到 `{{OUT}}`。',
    ],
    hints: [
      '要让数字尽可能小，越靠前的数位越小越好：维护一个**单调非递减**的字符栈 `st`。',
      '从左到右扫描字符 `c`：只要 `k > 0` 且栈非空且 `st.back() > c`，就不断弹栈并 `k--`，然后把 `c` 压栈。',
      '扫描结束后若仍有 `k > 0`，从栈顶（末尾）再删去 `k` 位；最后从头跳过所有 `\'0\'`，若为空串则输出 `"0"`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string num;
    int k;
    if (!(cin >> num >> k)) return 0;
    string st;
    for (size_t i = 0; i < num.size(); i++) {
        char c = num[i];
        while (k > 0 && !st.empty() && st.back() > c) {
            st.pop_back();
            k--;
        }
        st.push_back(c);
    }
    while (k > 0 && !st.empty()) {
        st.pop_back();
        k--;
    }
    size_t pos = 0;
    while (pos < st.size() && st[pos] == '0') pos++;
    if (pos == st.size()) cout << "0\\n";
    else cout << st.substr(pos) << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['经典样例', '1432219\n3\n'],
      ['产生前导零', '10200\n1\n'],
      ['全部移除', '10\n2\n'],
      ['递增删末尾', '12345\n2\n'],
    ], [
      ['不移除数字', '987654\n0\n'],
      ['单位数为0', '0\n0\n'],
      ['单位数全删', '9\n1\n'],
      ['全变成前导零', '100000\n1\n'],
      ['保留全零', '90000\n1\n'],
      ['严格递减删一半', '9876543210\n5\n'],
      ['全相同数字', '777777777\n4\n'],
      ['多零夹杂', '100010001000\n2\n'],
      ['高频重复数字', '554433221100\n6\n'],
      ['小规模随机', `${rng5.int(1, 9)}${rng5.str(29, '0123456789')}\n10\n`],
      ['中规模随机1', `${rng5.int(1, 9)}${rng5.str(119, '0123456789')}\n40\n`],
      ['中规模大量零', `${rng5.int(1, 9)}${rng5.str(149, '0000123456')}\n20\n`],
      ['中规模删大半', `${rng5.int(1, 9)}${rng5.str(199, '0123456789')}\n180\n`],
      ['大规模随机1', `${rng5.int(1, 9)}${rng5.str(499, '0123456789')}\n150\n`],
      ['大规模随机2', `${rng5.int(1, 9)}${rng5.str(999, '0123456789')}\n400\n`],
      ['大规模极限测试', `${rng5.int(1, 9)}${rng5.str(1999, '0123456789')}\n900\n`],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

function g5_5() {
  const parentSlug = 'g5-bsearch-5';
  const rng1 = makeRng('g5-bsearch-5');
  const rng2 = makeRng('g5-bsearch-5-b');
  const rng3 = makeRng('g5-bsearch-5-c');
  const rng4 = makeRng('g5-bsearch-5-d');
  const rng5 = makeRng('g5-bsearch-5-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '素数筛与数论：欧拉筛区间素数和',
    desc: '给定闭区间 `[L, R]`，请使用**欧拉线性筛**筛出 `R` 以内的所有素数，并统计区间 `[L, R]` 内素数的**个数**与**总和**。',
    input: '一行两个正整数 `L` 和 `R`。',
    output: '一行两个整数，分别是 `[L, R]` 内素数的个数和素数之和。',
    range: '1 ≤ L ≤ R ≤ 5 × 10^5。',
    sampleNotes: [
      '`[1, 10]` 内素数为 `2, 3, 5, 7`，共 4 个，总和 17，输出 `{{OUT}}`。',
      '`[10, 20]` 内素数为 `11, 13, 17, 19`，共 4 个，总和 60，输出 `{{OUT}}`。',
      '`[14, 16]` 内没有素数，输出 `{{OUT}}`。',
    ],
    hints: [
      '欧拉线性筛保证每个合数只被它的**最小质因数**筛掉一次：枚举 `i = 2..R`，把 `i` 加入素数表后，遍历素数 `p`，标记 `i * p`，当 `i % p == 0` 时立即 `break`。',
      '注意 `1` 不是素数，标记数组初始化后要跳过 `1`。',
      '当 `R` 达到 `5 × 10^5` 时素数和超过 `int` 范围，必须用 `long long` 累加。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int L, R;
    if (!(cin >> L >> R)) return 0;
    vector<bool> isComp(R + 1, false);
    vector<int> primes;
    isComp[0] = true;
    if (R >= 1) isComp[1] = true;
    for (int i = 2; i <= R; i++) {
        if (!isComp[i]) primes.push_back(i);
        for (size_t j = 0; j < primes.size(); j++) {
            int p = primes[j];
            if (1LL * i * p > R) break;
            isComp[i * p] = true;
            if (i % p == 0) break;
        }
    }
    long long cnt = 0, sum = 0;
    for (int i = L; i <= R; i++) {
        if (!isComp[i]) {
            cnt++;
            sum += i;
        }
    }
    cout << cnt << " " << sum << "\\n";
    return 0;
}`,
    cases: buildCases(1, [
      ['基础区间', '1 10\n'],
      ['两位数区间', '10 20\n'],
      ['无素数区间', '14 16\n'],
    ], [
      ['仅含1', '1 1\n'],
      ['仅含2', '2 2\n'],
      ['百以内', '1 100\n'],
      ['单合数', '100 100\n'],
      ['千以内', '500 1000\n'],
      ['大素数单点', '499979 499979\n'],
      ['中规模区间', `${rng1.int(1000, 10000)} ${rng1.int(30000, 60000)}\n`],
      ['十万级全区间', '1 100000\n'],
      ['最大极限区间', '1 500000\n'],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '素数筛与数论：约数个数与和取模',
    desc: '给定 `q` 个正整数 `x[1..q]`。设 `d(x)` 为 `x` 的正约数个数，`σ(x)` 为 `x` 的正约数之和。\n\n请利用**线性筛预处理最小质因数** `spf`，快速分解每个 `x`，并输出所有 `d(x)` 的总和，以及所有 `σ(x)` 之和对 `10^9 + 7` 取模的结果。',
    input: '第一行一个整数 `q`。\n第二行 `q` 个正整数 `x[1], x[2], ..., x[q]`。',
    output: '一行两个整数，分别是 `sum(d(x))` 与 `sum(σ(x)) mod 1000000007`。',
    range: '1 ≤ q ≤ 2000，1 ≤ x[i] ≤ 5 × 10^5。',
    sampleNotes: [
      '`d(6)=4, σ(6)=12`；`d(12)=6, σ(12)=28`。总个数 10，总和 40，输出 `{{OUT}}`。',
      '`d(1)=1, σ(1)=1`，输出 `{{OUT}}`。',
      '`d(7)=2, σ(7)=8`；`d(9)=3, σ(9)=13`。输出 `{{OUT}}`。',
    ],
    hints: [
      '用线性筛预处理 `spf[i]`（`i` 的最小质因数），之后对任意 `x` 只需不断除 `spf[x]` 即可在 `O(log x)` 时间内完成唯一分解。',
      '若 `x = p1^e1 * p2^e2 * ... * pk^ek`，则约数个数 `d(x) = ∏(ei + 1)`，约数和 `σ(x) = ∏(1 + p_i + p_i^2 + ... + p_i^ei)`。',
      '计算等比和时逐项累乘 `pw = pw * p % MOD; term = (term + pw) % MOD;`，无需除法或逆元。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

static const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int q;
    if (!(cin >> q)) return 0;
    vector<int> xs(q);
    int mx = 1;
    for (int i = 0; i < q; i++) {
        cin >> xs[i];
        if (xs[i] > mx) mx = xs[i];
    }
    vector<int> spf(mx + 1, 0), primes;
    for (int i = 2; i <= mx; i++) {
        if (spf[i] == 0) {
            spf[i] = i;
            primes.push_back(i);
        }
        for (size_t j = 0; j < primes.size(); j++) {
            int p = primes[j];
            if (p > spf[i] || 1LL * i * p > mx) break;
            spf[i * p] = p;
        }
    }
    long long sumD = 0, sumS = 0;
    for (int i = 0; i < q; i++) {
        int x = xs[i];
        long long d = 1, s = 1;
        while (x > 1) {
            int p = spf[x], e = 0;
            long long pw = 1, term = 1;
            while (x % p == 0) {
                x /= p;
                e++;
                pw = pw * p % MOD;
                term = (term + pw) % MOD;
            }
            d *= (e + 1);
            s = s * term % MOD;
        }
        sumD += d;
        sumS = (sumS + s) % MOD;
    }
    cout << sumD << " " << sumS << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['基础查询', '2\n6 12\n'],
      ['特例1', '1\n1\n'],
      ['素数与平方数', '2\n7 9\n'],
    ], [
      ['单个大素数', '1\n499979\n'],
      ['2的幂次', '5\n1 2 4 8 16\n'],
      ['高合成数', '3\n360 720 1260\n'],
      ['全部为1', '5\n1 1 1 1 1\n'],
      ['前10个整数', '10\n1 2 3 4 5 6 7 8 9 10\n'],
      ['高约数大数', '4\n498960 453600 415800 396000\n'],
      ['小规模随机', `25\n${rng2.arr(25, 1, 1000).join(' ')}\n`],
      ['中规模随机', `150\n${rng2.arr(150, 1000, 50000).join(' ')}\n`],
      ['素数混合', `200\n${rng2.arr(200, 400000, 500000).join(' ')}\n`],
      ['大规模随机', `1000\n${rng2.arr(1000, 1, 500000).join(' ')}\n`],
      ['大规模极限测试', `1800\n${rng2.arr(1800, 300000, 500000).join(' ')}\n`],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '素数筛与数论：数组最小公倍数取模',
    desc: '给定 `n` 个正整数 `a[1], a[2], ..., a[n]`。由于它们的最小公倍数 `lcm(a[1], a[2], ..., a[n])` 可能非常巨大，请输出它对 `10^9 + 7` 取模后的结果。\n\n**提示**：取模运算不满足对 `lcm` 的分配律，不能边求 `lcm` 边取模！',
    input: '第一行一个整数 `n`。\n第二行 `n` 个正整数 `a[1..n]`。',
    output: '输出一个整数，表示全体元素的最小公倍数模 `1000000007`。',
    range: '1 ≤ n ≤ 2500，1 ≤ a[i] ≤ 2 × 10^5。',
    sampleNotes: [
      '`lcm(4, 6, 8) = 24`，输出 `{{OUT}}`。',
      '三个两两互质数相乘 `3 × 5 × 7 = 105`，输出 `{{OUT}}`。',
      '全是 1 时最小公倍数为 1，输出 `{{OUT}}`。',
      '多个质数的幂次合并取各质因子的最高次幂，`lcm(6, 10, 15) = 30`，输出 `{{OUT}}`。',
    ],
    hints: [
      '根据算术基本定理，`lcm(a[1..n]) = ∏ p^(max_i v_p(a[i]))`，即每个质数取在所有数中出现的**最高指数**。',
      '对每个 `a[i]` 分解质因数（用线性筛最小质因数或 `sqrt` 试除），不断更新 `maxExp[p] = max(maxExp[p], e)`。',
      '最后将每个出现过的质数 `p` 的 `maxExp[p]` 次幂乘起来，每一步对 `10^9 + 7` 取模即可彻底避免溢出。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

static const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<int> a(n);
    int mx = 1;
    for (int i = 0; i < n; i++) {
        cin >> a[i];
        if (a[i] > mx) mx = a[i];
    }
    vector<int> spf(mx + 1, 0), primes;
    for (int i = 2; i <= mx; i++) {
        if (spf[i] == 0) {
            spf[i] = i;
            primes.push_back(i);
        }
        for (size_t j = 0; j < primes.size(); j++) {
            int p = primes[j];
            if (p > spf[i] || 1LL * i * p > mx) break;
            spf[i * p] = p;
        }
    }
    vector<int> maxExp(mx + 1, 0);
    for (int i = 0; i < n; i++) {
        int x = a[i];
        while (x > 1) {
            int p = spf[x], e = 0;
            while (x % p == 0) {
                x /= p;
                e++;
            }
            if (e > maxExp[p]) maxExp[p] = e;
        }
    }
    long long ans = 1;
    for (size_t j = 0; j < primes.size(); j++) {
        int p = primes[j];
        for (int e = 0; e < maxExp[p]; e++) {
            ans = ans * p % MOD;
        }
    }
    cout << ans << "\\n";
    return 0;
}`,
    cases: buildCases(3, [
      ['基础样例', '3\n4 6 8\n'],
      ['两两互质', '3\n3 5 7\n'],
      ['全为1', '4\n1 1 1 1\n'],
      ['质因子重叠', '3\n6 10 15\n'],
    ], [
      ['单元素大质数', '1\n199999\n'],
      ['2的幂次序列', '8\n2 4 8 16 32 64 128 256\n'],
      ['1到20的LCM', '20\n1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20\n'],
      ['1到30超出int64', '30\n1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30\n'],
      ['大质数互质相乘', '6\n199933 199961 199967 199999 100003 100019\n'],
      ['重复相同大数', '5\n123456 123456 123456 123456 123456\n'],
      ['小素数高幂混合', '7\n131072 177147 78125 117649 161051 19683 65536\n'],
      ['小规模随机', `25\n${rng3.arr(25, 1, 200).join(' ')}\n`],
      ['中规模随机', `150\n${rng3.arr(150, 1, 10000).join(' ')}\n`],
      ['中规模大值', `200\n${rng3.arr(200, 100000, 200000).join(' ')}\n`],
      ['大规模随机', `1000\n${rng3.arr(1000, 1, 200000).join(' ')}\n`],
      ['大规模极限测试', `2000\n${rng3.arr(2000, 50000, 200000).join(' ')}\n`],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '素数筛与数论：阶乘与组合数质因子幂',
    desc: '定义 `v_p(x)` 表示正整数 `x` 的质因数分解中质数 `p` 的最高次幂（即 `p^e | x` 且 `p^(e+1) ∤ x` 的最大 `e`）。\n\n给定 `T` 组询问，每组给出 `n, k` 和一个质数 `p`，请你计算 `v_p(n!)` 与 `v_p(C(n, k))`（其中 `C(n, k) = n! / (k! (n-k)!)`）。',
    input: '第一行一个整数 `T`。\n接下来 `T` 行，每行三个整数 `n, k, p`（保证 `0 <= k <= n`，`p` 为质数）。',
    output: '共 `T` 行，每行两个整数，依次表示 `v_p(n!)` 和 `v_p(C(n, k))`。',
    range: '1 ≤ T ≤ 50，0 ≤ k ≤ n ≤ 10^18，2 ≤ p ≤ 10^9（保证 `p` 为质数）。',
    sampleNotes: [
      '`5! = 120 = 2^3 × 3 × 5`，故 `v_2(5!) = 3`；`C(5,2) = 10 = 2^1 × 5`，故 `v_2(C(5,2)) = 1`。',
      '`10! = 3628800`，含质因子 5 的幂次为 `10/5 = 2`；`C(10,5) = 252` 不含因子 5。',
      '`C(4,2) = 6`，含质因子 3 的幂次为 1；`v_3(4!) = 1`。',
      '`k = 0` 时 `C(n, 0) = 1`，含任何质因子幂次均为 0。',
    ],
    hints: [
      '使用**勒让德公式（Legendre\'s Formula）**：`v_p(n!) = floor(n/p) + floor(n/p^2) + floor(n/p^3) + ...`。',
      '实现时不要把分母 `p^k` 乘出来（容易溢出 `long long`），而是不断让 `n /= p` 并累加 `res += n`。',
      '由组合数定义立即得到：`v_p(C(n, k)) = v_p(n!) - v_p(k!) - v_p((n - k)!)`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

long long vp(long long n, long long p) {
    long long res = 0;
    while (n >= p) {
        n /= p;
        res += n;
    }
    return res;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int T;
    if (!(cin >> T)) return 0;
    while (T--) {
        long long n, k, p;
        cin >> n >> k >> p;
        long long a = vp(n, p);
        long long c = a - vp(k, p) - vp(n - k, p);
        cout << a << " " << c << "\\n";
    }
    return 0;
}`,
    cases: buildCases(4, [
      ['基础小例', '1\n5 2 2\n'],
      ['末尾零示例', '1\n10 5 5\n'],
      ['质数3分解', '1\n4 2 3\n'],
      ['边界k等于0', '1\n100 0 2\n'],
    ], [
      ['n等于0', '1\n0 0 2\n'],
      ['k等于n', '1\n1000 1000 3\n'],
      ['p大于n', '1\n100 50 101\n'],
      ['卢卡斯整除边界', '2\n8 4 2\n9 3 3\n'],
      ['p等于2高幂', '3\n1000 500 2\n1024 512 2\n1023 511 2\n'],
      ['多组中规模', '5\n100 33 5\n200 100 7\n500 123 2\n999 456 3\n1000 1 11\n'],
      ['极大n除以2', '1\n1000000000000000000 500000000000000000 2\n'],
      ['极大n大质数', '1\n1000000000000000000 123456789012345678 999999937\n'],
      ['库默尔定理进位', '3\n1000000000000 999999999999 5\n1000000000000 1 2\n1000000000000 500000000000 5\n'],
      ['十组小随机', `10\n${Array.from({ length: 10 }, () => { const n = rng4.int(1, 10000); const k = rng4.int(0, n); const p = rng4.pick([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 97]); return `${n} ${k} ${p}`; }).join('\n')}\n`],
      ['十五组中随机', `15\n${Array.from({ length: 15 }, () => { const n = rng4.int(10000, 1000000000); const k = rng4.int(0, n); const p = rng4.pick([2, 3, 5, 7, 11, 101, 997, 10007, 999983]); return `${n} ${k} ${p}`; }).join('\n')}\n`],
      ['二十组大随机', `20\n${Array.from({ length: 20 }, () => { const n = rng4.int(100000000, 1000000000) * 1000 + rng4.int(0, 999); const k = Math.floor(n / rng4.int(2, 5)); const p = rng4.pick([2, 3, 5, 7, 13, 101, 999983, 999999937]); return `${n} ${k} ${p}`; }).join('\n')}\n`],
      ['极大幂次集中', `10\n${[2, 3, 5, 7, 11, 13, 17, 19, 23, 999999937].map((p) => `1000000000000000000 333333333333333333 ${p}`).join('\n')}\n`],
      ['极限50组询问', `50\n${Array.from({ length: 50 }, (_, i) => { const p = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 97, 1009, 10007, 999983, 999999937][i % 15]; const hi = 1000000000000; const n = rng4.int(1, hi) * 1000 + i; const k = Math.floor(n * (i % 7 + 1) / 8); return `${n} ${k} ${p}`; }).join('\n')}\n`],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '素数筛与数论：线性逆元批量组合和',
    desc: '在模 `MOD = 10^9 + 7` 意义下，给定最大上标 `N` 和 `q` 组组合数询问 `(a, b)`。\n\n请你使用**线性求逆元**预处理 `1..N` 的逆元、阶乘和阶乘逆元，计算所有 `C(a, b) mod MOD`（若 `b < 0` 或 `b > a` 则视为 `0`），并输出它们的**总和（对 `MOD` 取模）**以及**最后一个询问的答案**。',
    input: '第一行两个整数 `N` 和 `q`。\n接下来 `q` 行，每行两个整数 `a, b`。',
    output: '一行两个整数，分别是所有询问答案之和对 `1000000007` 取模的结果，以及第 `q` 个询问的答案。',
    range: '1 ≤ N ≤ 2 × 10^5，1 ≤ q ≤ 2000，0 ≤ a, b ≤ N。',
    sampleNotes: [
      '`C(5,2)=10, C(5,0)=1, C(4,2)=6`，总和 17，最后一个为 6，输出 `{{OUT}}`。',
      '`b > a` 时组合数为 0，`C(3,5)=0, C(3,3)=1`，输出 `{{OUT}}`。',
      '较大组合数需对 `10^9+7` 取模，`C(50,25) ≡ 605552882 (mod 10^9+7)`，输出 `{{OUT}}`。',
      '单个询问 `C(0,0) = 1`，输出 `{{OUT}}`。',
    ],
    hints: [
      '线性求 `1..N` 模质数 `MOD` 逆元的递推式为：`inv[1] = 1`，`inv[i] = (MOD - MOD / i) * inv[MOD % i] % MOD`。',
      '随后顺推得到阶乘 `fac[i] = fac[i-1] * i % MOD` 和阶乘逆元 `invFac[i] = invFac[i-1] * inv[i] % MOD`。',
      '单次询问即可 `O(1)` 回答：`C(a, b) = fac[a] * invFac[b] % MOD * invFac[a - b] % MOD`；别忘了判断 `b < 0 || b > a` 返回 `0`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

static const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int N, q;
    if (!(cin >> N >> q)) return 0;
    vector<long long> inv(N + 2, 0), fac(N + 1, 1), invFac(N + 1, 1);
    inv[1] = 1;
    for (int i = 2; i <= N; i++) {
        inv[i] = (MOD - MOD / i) * inv[MOD % i] % MOD;
    }
    for (int i = 1; i <= N; i++) {
        fac[i] = fac[i - 1] * i % MOD;
        invFac[i] = invFac[i - 1] * inv[i] % MOD;
    }
    long long sum = 0, last = 0;
    for (int i = 0; i < q; i++) {
        int a, b;
        cin >> a >> b;
        if (b < 0 || b > a) {
            last = 0;
        } else {
            last = fac[a] * invFac[b] % MOD * invFac[a - b] % MOD;
        }
        sum = (sum + last) % MOD;
    }
    cout << sum << " " << last << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['基础三问', '5 3\n5 2\n5 0\n4 2\n'],
      ['含非法b大于a', '5 2\n3 5\n3 3\n'],
      ['取模验证', '50 1\n50 25\n'],
      ['边界C(0,0)', '1 1\n0 0\n'],
    ], [
      ['杨辉三角第10行', `10 11\n${Array.from({ length: 11 }, (_, i) => `10 ${i}`).join('\n')}\n`],
      ['全为0的边界', '10 4\n0 1\n1 2\n2 5\n9 10\n'],
      ['对称性验证', '100 4\n100 30\n100 70\n100 1\n100 99\n'],
      ['中值大数', '1000 3\n1000 500\n999 499\n999 500\n'],
      ['极大单问', '200000 1\n200000 100000\n'],
      ['多组非法混合', '100 10\n10 20\n50 25\n30 31\n0 0\n100 0\n100 100\n5 4\n2 3\n77 33\n40 41\n'],
      ['小规模随机', `100 20\n${Array.from({ length: 20 }, () => { const a = rng5.int(0, 100); return `${a} ${rng5.int(0, a)}`; }).join('\n')}\n`],
      ['中规模随机1', `1000 80\n${Array.from({ length: 80 }, () => { const a = rng5.int(0, 1000); return `${a} ${rng5.int(0, a + 20)}`; }).join('\n')}\n`],
      ['中规模随机2', `10000 150\n${Array.from({ length: 150 }, () => { const a = rng5.int(100, 10000); return `${a} ${rng5.int(0, a)}`; }).join('\n')}\n`],
      ['大规模随机1', `50000 300\n${Array.from({ length: 300 }, () => { const a = rng5.int(1000, 50000); return `${a} ${rng5.int(0, a)}`; }).join('\n')}\n`],
      ['大规模随机2', `100000 500\n${Array.from({ length: 500 }, () => { const a = rng5.int(10000, 100000); return `${a} ${rng5.int(0, a)}`; }).join('\n')}\n`],
      ['大规模中心二项式', `200000 20\n${Array.from({ length: 20 }, (_, i) => `${200000 - i} ${100000 - Math.floor(i / 2)}`).join('\n')}\n`],
      ['大规模上界边界', `200000 200\n${Array.from({ length: 200 }, (_, i) => i % 5 === 0 ? `${i} ${i + 1}` : `${200000 - i} ${i * 300}`).join('\n')}\n`],
      ['大规模极限测试1', `200000 800\n${Array.from({ length: 800 }, () => { const a = rng5.int(1, 200000); return `${a} ${rng5.int(0, a)}`; }).join('\n')}\n`],
      ['大规模极限测试2', `200000 1200\n${Array.from({ length: 1200 }, () => { const a = rng5.int(50000, 200000); return `${a} ${rng5.int(0, a)}`; }).join('\n')}\n`],
      ['大规模极限测试3', `200000 1800\n${Array.from({ length: 1800 }, () => { const a = rng5.int(1, 200000); return `${a} ${rng5.int(0, a)}`; }).join('\n')}\n`],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

function g5_6() {
  const parentSlug = 'g5-bsearch-6';
  const rng1 = makeRng('g5-bsearch-6');
  const rng2 = makeRng('g5-bsearch-6-b');
  const rng3 = makeRng('g5-bsearch-6-c');
  const rng4 = makeRng('g5-bsearch-6-d');
  const rng5 = makeRng('g5-bsearch-6-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '分治与归并：分治同时求极值',
    desc: '给定 `n` 个整数，要求使用**分治法**同时求出最小值和最大值：设区间长度 `len = r - l + 1`，\n- 若 `len == 1`：无需比较，比较次数 `0`；\n- 若 `len == 2`：直接比较 `1` 次即可得出最小值和最大值；\n- 若 `len > 2`：取 `mid = (l + r) / 2` 分成 `[l, mid]` 与 `[mid+1, r]`，递归求两段极值后，再用 `2` 次比较合并最小与最大值。\n\n请输出最小值、最大值，以及该分治递归过程中的**总比较次数**。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `a[1..n]`。',
    output: '一行三个整数，依次表示最小值、最大值和分治总比较次数。',
    range: '1 ≤ n ≤ 3000，-10^9 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '`n=5` 拆为 `[1..3]` 与 `[4..5]`；`[1..3]` 拆为 `[1..2]`(1次) 与 `[3..3]`(0次) 合并 2 次共 3 次；`[4..5]` 为 1 次；最终合并 2 次，总计 6 次。输出 `{{OUT}}`。',
      '`n=1` 无需任何比较，输出 `{{OUT}}`。',
      '`n=2` 只需 1 次比较，输出 `{{OUT}}`。',
    ],
    hints: [
      '直接按题意写出递归函数 `solve(l, r)`，返回一个结构体包含 `(mn, mx, cmp)`。',
      '当 `l == r` 返回 `(a[l], a[l], 0)`；当 `r - l == 1` 返回 `(min, max, 1)`。',
      '合并左右结果时，总比较次数为 `L.cmp + R.cmp + 2`，明显少于朴素的 `2n - 2` 次（约 `1.5n` 次）。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

struct Res {
    long long mn, mx, cmp;
};

vector<long long> a;

Res solve(int l, int r) {
    if (l == r) return {a[l], a[l], 0};
    if (r - l == 1) {
        if (a[l] < a[r]) return {a[l], a[r], 1};
        return {a[r], a[l], 1};
    }
    int mid = (l + r) / 2;
    Res L = solve(l, mid);
    Res R = solve(mid + 1, r);
    return {min(L.mn, R.mn), max(L.mx, R.mx), L.cmp + R.cmp + 2};
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    a.resize(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    Res ans = solve(0, n - 1);
    cout << ans.mn << " " << ans.mx << " " << ans.cmp << "\\n";
    return 0;
}`,
    cases: buildCases(1, [
      ['基础五元', '5\n3 9 -2 7 4\n'],
      ['单元素', '1\n100\n'],
      ['双元素', '2\n8 3\n'],
    ], [
      ['三元素', '3\n10 5 20\n'],
      ['2的幂次n=4', '4\n-1 -5 -3 -9\n'],
      ['2的幂次n=8', '8\n100 20 80 40 60 10 90 30\n'],
      ['全部相同', '7\n42 42 42 42 42 42 42\n'],
      ['极值边界', '6\n-1000000000 1000000000 0 1 -1 500\n'],
      ['小规模随机', `25\n${rng1.arr(25, -100, 100).join(' ')}\n`],
      ['中规模非2幂', `199\n${rng1.arr(199, -10000, 10000).join(' ')}\n`],
      ['大规模2的幂', `1024\n${rng1.arr(1024, -1000000000, 1000000000).join(' ')}\n`],
      ['大规模极限测试', `1900\n${rng1.arr(1900, -1000000000, 1000000000).join(' ')}\n`],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '分治与归并：平面最近点对距离',
    desc: '平面上有 `n` 个整点 `(x[i], y[i])`（允许重合）。请你用**分治法**求出任意两个不同编号点之间的**最小欧氏距离的平方** `(x[i] - x[j])^2 + (y[i] - y[j])^2`。',
    input: '第一行一个整数 `n`。\n接下来 `n` 行，每行两个整数 `x[i]` 和 `y[i]`。',
    output: '输出一个整数，表示最近点对的距离平方。',
    range: '2 ≤ n ≤ 1500，-10^7 ≤ x[i], y[i] ≤ 10^7。',
    sampleNotes: [
      '最近两点是 `(0,0)` 与 `(1,1)`，距离平方 `1^2 + 1^2 = 2`，输出 `{{OUT}}`。',
      '存在两点完全重合，最小距离平方为 `{{OUT}}`。',
      '两点距离平方为 `(3-0)^2 + (4-0)^2 = 25`，输出 `{{OUT}}`。',
    ],
    hints: [
      '先将所有点按 `x` 坐标升序排序；递归分治左右两半，分别得到最小距离平方 `d = min(dL, dR)`。',
      '合并时收集所有满足 `(p[i].x - midX)^2 < d` 的点构成中间条带，按 `y` 坐标排序。',
      '对条带中每个点，只需向后检查满足 `(dy)^2 < d` 的点（几何上至多检查常数个点），更新答案 `d`；全程使用 `long long`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

struct Pt {
    long long x, y;
};

long long dist2(const Pt& a, const Pt& b) {
    long long dx = a.x - b.x;
    long long dy = a.y - b.y;
    return dx * dx + dy * dy;
}

vector<Pt> pts;

long long solve(int l, int r) {
    if (r - l <= 3) {
        long long best = (long long)4e18;
        for (int i = l; i <= r; i++) {
            for (int j = i + 1; j <= r; j++) {
                best = min(best, dist2(pts[i], pts[j]));
            }
        }
        sort(pts.begin() + l, pts.begin() + r + 1, [](const Pt& a, const Pt& b) {
            return a.y < b.y;
        });
        return best;
    }
    int mid = (l + r) / 2;
    long long midX = pts[mid].x;
    long long d = min(solve(l, mid), solve(mid + 1, r));
    vector<Pt> tmp(r - l + 1);
    int i = l, j = mid + 1, k = 0;
    while (i <= mid && j <= r) {
        if (pts[i].y < pts[j].y) tmp[k++] = pts[i++];
        else tmp[k++] = pts[j++];
    }
    while (i <= mid) tmp[k++] = pts[i++];
    while (j <= r) tmp[k++] = pts[j++];
    for (int t = 0; t < k; t++) pts[l + t] = tmp[t];

    vector<Pt> strip;
    for (int t = l; t <= r; t++) {
        long long dx = pts[t].x - midX;
        if (dx * dx < d) strip.push_back(pts[t]);
    }
    for (size_t a = 0; a < strip.size(); a++) {
        for (size_t b = a + 1; b < strip.size(); b++) {
            long long dy = strip[b].y - strip[a].y;
            if (dy * dy >= d) break;
            d = min(d, dist2(strip[a], strip[b]));
        }
    }
    return d;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    pts.resize(n);
    for (int i = 0; i < n; i++) cin >> pts[i].x >> pts[i].y;
    sort(pts.begin(), pts.end(), [](const Pt& a, const Pt& b) {
        if (a.x != b.x) return a.x < b.x;
        return a.y < b.y;
    });
    cout << solve(0, n - 1) << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['基础四点', '4\n0 0\n1 1\n3 3\n10 10\n'],
      ['存在重合点', '3\n2 5\n1 1\n2 5\n'],
      ['勾股两点', '2\n0 0\n3 4\n'],
    ], [
      ['垂直共线', '5\n0 0\n0 10\n0 25\n0 28\n0 100\n'],
      ['水平共线', '5\n-10 3\n0 3\n2 3\n15 3\n100 3\n'],
      ['极大坐标防溢出', '2\n-10000000 -10000000\n10000000 10000000\n'],
      ['跨中线最近点对', '6\n0 0\n0 100\n0 200\n1 100\n10 0\n10 200\n'],
      ['正方形网格', '9\n0 0\n0 10\n0 20\n10 0\n10 10\n10 20\n20 0\n20 10\n20 20\n'],
      ['小规模随机1', (() => { const n = 20; return `${n}\n` + Array.from({ length: n }, () => `${rng2.int(-100, 100)} ${rng2.int(-100, 100)}`).join('\n') + '\n'; })()],
      ['小规模随机2', (() => { const n = 40; return `${n}\n` + Array.from({ length: n }, () => `${rng2.int(-500, 500)} ${rng2.int(-500, 500)}`).join('\n') + '\n'; })()],
      ['中规模竖线密集', (() => { const n = 100; return `${n}\n` + Array.from({ length: n }, () => `${rng2.int(-2, 2)} ${rng2.int(-100000, 100000)}`).join('\n') + '\n'; })()],
      ['中规模大值域', (() => { const n = 200; return `${n}\n` + Array.from({ length: n }, () => `${rng2.int(-10000000, 10000000)} ${rng2.int(-10000000, 10000000)}`).join('\n') + '\n'; })()],
      ['大规模随机1', (() => { const n = 500; return `${n}\n` + Array.from({ length: n }, () => `${rng2.int(-1000000, 1000000)} ${rng2.int(-1000000, 1000000)}`).join('\n') + '\n'; })()],
      ['大规模极限测试', (() => { const n = 1000; return `${n}\n` + Array.from({ length: n }, () => `${rng2.int(-10000000, 10000000)} ${rng2.int(-10000000, 10000000)}`).join('\n') + '\n'; })()],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '分治与归并：分治最大子数组和',
    desc: '给定一个长度为 `n` 的整数数组 `a[1..n]`（可能全为负数）。请你使用**分治法**求出**非空连续子数组**的最大和，同时输出满足该最大和的区间 `[l, r]`。\n\n若有多个子数组达到相同最大和，请输出**左端点 `l` 最小**的；若仍有并列，输出**右端点 `r` 最小**的（即最靠左且最短的）。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `a[1], a[2], ..., a[n]`。',
    output: '一行三个整数，依次表示最大连续子数组和、最优左端点 `l`、最优右端点 `r`（下标从 `1` 开始）。',
    range: '1 ≤ n ≤ 3000，-10^9 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '子数组 `[4, -1, 2, 1]`（下标 4 到 7）和为 6，输出 `{{OUT}}`。',
      '全负数数组必须至少选 1 个元素，最大值 -1 在下标 2，输出 `{{OUT}}`。',
      '并列最大和 `[2]`（1..1）与 `[2]`（3..3），选左端点最小的 `{{OUT}}`。',
      '区间 `[1, 1]` 与 `[1, 2]`（`[3, 0]`）和均为 3，选右端点更小的 `{{OUT}}`。',
    ],
    hints: [
      '分治把 `[l, r]` 分成 `[l, mid]` 和 `[mid+1, r]`：最大子数组要么完全在左半边、要么完全在右半边、要么跨越中点 `mid`。',
      '处理跨越中点时，从 `mid` 向左扫描找最大后缀（用 `>=` 更新以保证**左端点尽可能小**），从 `mid+1` 向右扫描找最大前缀（用 `>` 更新以保证**右端点尽可能小**）。',
      '比较三个候选 `(sum, l, r)` 时严格按 `sum` 最大 → `l` 最小 → `r` 最小取优。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

struct Ans {
    long long sum;
    int l, r;
};

bool better(const Ans& a, const Ans& b) {
    if (a.sum != b.sum) return a.sum > b.sum;
    if (a.l != b.l) return a.l < b.l;
    return a.r < b.r;
}

vector<long long> a;

Ans solve(int l, int r) {
    if (l == r) return {a[l], l, r};
    int mid = (l + r) / 2;
    Ans leftAns = solve(l, mid);
    Ans rightAns = solve(mid + 1, r);

    long long bestL = -4e18, cur = 0;
    int idxL = mid;
    for (int i = mid; i >= l; i--) {
        cur += a[i];
        if (cur >= bestL) {
            bestL = cur;
            idxL = i;
        }
    }
    long long bestR = -4e18;
    cur = 0;
    int idxR = mid + 1;
    for (int i = mid + 1; i <= r; i++) {
        cur += a[i];
        if (cur > bestR) {
            bestR = cur;
            idxR = i;
        }
    }
    Ans cross = {bestL + bestR, idxL, idxR};
    Ans res = leftAns;
    if (better(rightAns, res)) res = rightAns;
    if (better(cross, res)) res = cross;
    return res;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    a.resize(n + 1);
    for (int i = 1; i <= n; i++) cin >> a[i];
    Ans ans = solve(1, n);
    cout << ans.sum << " " << ans.l << " " << ans.r << "\\n";
    return 0;
}`,
    cases: buildCases(3, [
      ['经典样例', '9\n-2 1 -3 4 -1 2 1 -5 4\n'],
      ['全负数数组', '4\n-5 -1 -8 -3\n'],
      ['并列取最左', '3\n2 -5 2\n'],
      ['含零取最短', '3\n3 0 -1\n'],
    ], [
      ['单元素正数', '1\n42\n'],
      ['单元素负数', '1\n-42\n'],
      ['全零数组', '6\n0 0 0 0 0 0\n'],
      ['全部正数', '5\n1 2 3 4 5\n'],
      ['大数值防溢出', '4\n1000000000 1000000000 1000000000 1000000000\n'],
      ['前零并列选择', '5\n0 0 5 0 0\n'],
      ['跨中点唯一最优', '8\n-10 5 5 -1 -1 5 5 -10\n'],
      ['小规模随机', `30\n${rng3.arr(30, -50, 50).join(' ')}\n`],
      ['中规模随机', `150\n${rng3.arr(150, -1000, 1000).join(' ')}\n`],
      ['中规模高零频', `200\n${rng3.arr(200, -2, 2).join(' ')}\n`],
      ['大规模全值域', `1000\n${rng3.arr(1000, -1000000000, 1000000000).join(' ')}\n`],
      ['大规模极限测试', `1900\n${rng3.arr(1900, -1000000000, 1000000000).join(' ')}\n`],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '分治与归并：右侧更小元素总数',
    desc: '给定一个长度为 `n` 的整数数组 `a[1..n]`。对每个位置 `i`，统计其右侧有多少个元素严格小于 `a[i]`，记为 `c[i] = |{ j > i : a[j] < a[i] }|`。\n\n请用**归并排序**同时求出每个位置的 `c[i]`，并输出三个整数：`sum(c[i])`、`max(c[i])`，以及取得 `max(c[i])` 的**最小下标**（`1`-based）。',
    input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `a[1], a[2], ..., a[n]`。',
    output: '一行三个整数，依次表示 `c` 数组总和、`c` 数组最大值，以及最大值首次出现的下标。',
    range: '1 ≤ n ≤ 3000，-10^9 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '`c = [2, 1, 1, 0]`，总和 4，最大值 2，首次出现在下标 1，输出 `{{OUT}}`。',
      '非降序数组 `c = [0, 0, 0, 0]`，最大值 0 首次出现在下标 1，输出 `{{OUT}}`。',
      '严格降序 `c = [4, 3, 2, 1, 0]`，总和 10，最大值 4，下标 1，输出 `{{OUT}}`。',
      '`c = [1, 1, 3, 2, 1, 0]`，总和 8，最大值 3，首次出现在下标 3，输出 `{{OUT}}`。',
    ],
    hints: [
      '在归并排序中把数组元素打包成 `(value, origIdx)`，按值**升序**排序。',
      '合并左半 `[l, mid]` 与右半 `[mid+1, r]` 时，用指针 `j` 记录右半边已经放入临时数组的元素个数。',
      '每当把左半边的元素 `x` 放入临时数组时，右半边所有已经放进去的元素都严格小于 `x.val`（若相等则先放左半边），因此直接执行 `c[x.origIdx] += (j - (mid + 1))`！',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    long long val;
    int idx;
};

vector<Node> arr, tmp;
vector<int> cnt;

void mergeSort(int l, int r) {
    if (l >= r) return;
    int mid = (l + r) / 2;
    mergeSort(l, mid);
    mergeSort(mid + 1, r);
    int i = l, j = mid + 1, k = l;
    while (i <= mid && j <= r) {
        if (arr[i].val <= arr[j].val) {
            cnt[arr[i].idx] += j - (mid + 1);
            tmp[k++] = arr[i++];
        } else {
            tmp[k++] = arr[j++];
        }
    }
    while (i <= mid) {
        cnt[arr[i].idx] += j - (mid + 1);
        tmp[k++] = arr[i++];
    }
    while (j <= r) tmp[k++] = arr[j++];
    for (int t = l; t <= r; t++) arr[t] = tmp[t];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    arr.resize(n);
    tmp.resize(n);
    cnt.assign(n, 0);
    for (int i = 0; i < n; i++) {
        cin >> arr[i].val;
        arr[i].idx = i;
    }
    mergeSort(0, n - 1);
    long long sum = 0;
    int mx = -1, bestIdx = 1;
    for (int i = 0; i < n; i++) {
        sum += cnt[i];
        if (cnt[i] > mx) {
            mx = cnt[i];
            bestIdx = i + 1;
        }
    }
    cout << sum << " " << mx << " " << bestIdx << "\\n";
    return 0;
}`,
    cases: buildCases(4, [
      ['基础样例', '4\n5 2 6 1\n'],
      ['已升序数组', '4\n1 2 2 5\n'],
      ['严格降序', '5\n10 8 6 4 2\n'],
      ['峰在中间', '6\n1 2 9 5 4 0\n'],
    ], [
      ['单元素', '1\n99\n'],
      ['全部相同', '7\n5 5 5 5 5 5 5\n'],
      ['含负数极值', '6\n-1 -1000000000 1000000000 0 -5 100\n'],
      ['并列最大值', '6\n9 9 1 1 1 9\n'],
      ['末尾突然骤降', '8\n1 2 3 4 5 6 7 0\n'],
      ['小规模随机1', `25\n${rng4.arr(25, -50, 50).join(' ')}\n`],
      ['小规模随机2', `40\n${rng4.arr(40, 1, 1000).join(' ')}\n`],
      ['中规模随机', `150\n${rng4.arr(150, -10000, 10000).join(' ')}\n`],
      ['中规模高重复', `200\n${rng4.arr(200, 1, 5).join(' ')}\n`],
      ['中规模降序', (() => { const a = []; for (let i = 300; i >= 1; i--) a.push(i); return `300\n${a.join(' ')}\n`; })()],
      ['大规模全值域', `800\n${rng4.arr(800, -1000000000, 1000000000).join(' ')}\n`],
      ['大规模半有序', (() => { const a = rng4.sortedArr(1200, 1, 10000); for (let i = 0; i < 60; i++) { const x = rng4.int(0, 1199), y = rng4.int(0, 1199); const t = a[x]; a[x] = a[y]; a[y] = t; } return `1200\n${a.join(' ')}\n`; })()],
      ['大规模逆序', (() => { const a = []; for (let i = 1500; i >= 1; i--) a.push(i * 10); return `1500\n${a.join(' ')}\n`; })()],
      ['大规模极限测试', `2200\n${rng4.arr(2200, -1000000000, 1000000000).join(' ')}\n`],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '分治与归并：双有序数组第 k 小',
    desc: '给定两个非降序排列的整数数组 `A[1..n]` 与 `B[1..m]`，以及 `q` 次询问，每次询问一个整数 `k`（`1 <= k <= n + m`），求将 `A` 和 `B` 合并排序后的第 `k` 小元素。\n\n要求单次询问时间复杂度为 `O(log min(n, m))`。为简洁输出，请输出**所有询问答案之和**与**最后一次询问的答案**。',
    input: '第一行三个整数 `n, m, q`。\n第二行 `n` 个非降序整数 `A[1..n]`。\n第三行 `m` 个非降序整数 `B[1..m]`。\n第四行 `q` 个整数 `k[1..q]`。',
    output: '一行两个整数，分别是所有询问答案的总和与最后一次询问的答案。',
    range: '1 ≤ n, m ≤ 1500，1 ≤ q ≤ 1000，-10^9 ≤ A[i], B[j] ≤ 10^9，1 ≤ k ≤ n + m。',
    sampleNotes: [
      '合并后为 `[1, 2, 3, 4]`，第 1 小是 1，第 3 小是 3，总和 4，最后为 3，输出 `{{OUT}}`。',
      '合并后为 `[1, 2, 3]`，第 2 小是 2，输出 `{{OUT}}`。',
      '存在重复元素，合并后 `[1, 2, 2, 2, 5, 5]`，第 4 小是 2，总和 2，输出 `{{OUT}}`。',
      '含负数合并后 `[-10, -5, 0, 5]`，第 1 和第 4 小之和 -5，输出 `{{OUT}}`。',
    ],
    hints: [
      '始终确保对较短的数组 `A`（长度 `n <= m`）进行二分，寻找分割位置 `i`（表示从 `A` 取前 `i` 个元素），则从 `B` 取前 `j = k - i` 个元素。',
      '合法的分割范围是 `lo = max(0, k - m)` 到 `hi = min(n, k)`；理想分割满足 `A[i-1] <= B[j]` 且 `B[j-1] <= A[i]`。',
      '边界 `0` 视作 `-∞`，`n` / `m` 视作 `+∞`；满足条件时第 `k` 小元素就是 `max(A[i-1], B[j-1])`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

long long kth(const vector<long long>& A, const vector<long long>& B, int k) {
    if (A.size() > B.size()) return kth(B, A, k);
    int n = (int)A.size(), m = (int)B.size();
    int lo = max(0, k - m), hi = min(n, k);
    const long long NEG = -(long long)4e18;
    const long long POS = (long long)4e18;
    while (lo <= hi) {
        int i = (lo + hi) / 2;
        int j = k - i;
        long long aL = (i == 0) ? NEG : A[i - 1];
        long long aR = (i == n) ? POS : A[i];
        long long bL = (j == 0) ? NEG : B[j - 1];
        long long bR = (j == m) ? POS : B[j];
        if (aL <= bR && bL <= aR) {
            return max(aL, bL);
        } else if (aL > bR) {
            hi = i - 1;
        } else {
            lo = i + 1;
        }
    }
    return 0;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m, q;
    if (!(cin >> n >> m >> q)) return 0;
    vector<long long> A(n), B(m);
    for (int i = 0; i < n; i++) cin >> A[i];
    for (int j = 0; j < m; j++) cin >> B[j];
    long long sum = 0, last = 0;
    for (int i = 0; i < q; i++) {
        int k;
        cin >> k;
        last = kth(A, B, k);
        sum += last;
    }
    cout << sum << " " << last << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['基础双问', '2 2 2\n1 3\n2 4\n1 3\n'],
      ['奇数长度中位', '2 1 1\n1 3\n2\n2\n'],
      ['重复元素合并', '3 3 1\n1 2 5\n2 2 5\n4\n'],
      ['含负数数组', '2 2 2\n-10 0\n-5 5\n1 4\n'],
    ], [
      ['A完全小于B', '4 4 4\n1 2 3 4\n10 20 30 40\n1 4 5 8\n'],
      ['B完全小于A', '4 4 4\n10 20 30 40\n1 2 3 4\n1 4 5 8\n'],
      ['长度悬殊1对10', '1 10 5\n5\n1 2 3 4 6 7 8 9 10 11\n1 4 5 6 11\n'],
      ['全部相等', '5 5 3\n7 7 7 7 7\n7 7 7 7 7\n1 5 10\n'],
      ['两数组各1元', '1 1 2\n1000000000\n-1000000000\n1 2\n'],
      ['交叉锯齿', '5 5 10\n1 3 5 7 9\n2 4 6 8 10\n1 2 3 4 5 6 7 8 9 10\n'],
      ['小规模全查', (() => { const n = 15, m = 20; return `${n} ${m} ${n + m}\n${rng5.sortedArr(n, -50, 50).join(' ')}\n${rng5.sortedArr(m, -50, 50).join(' ')}\n${Array.from({ length: n + m }, (_, i) => i + 1).join(' ')}\n`; })()],
      ['中规模随机1', (() => { const n = 80, m = 120, q = 60; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -10000, 10000).join(' ')}\n${rng5.sortedArr(m, -10000, 10000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['中规模高重复', (() => { const n = 150, m = 150, q = 100; return `${n} ${m} ${q}\n${rng5.sortedArr(n, 1, 10).join(' ')}\n${rng5.sortedArr(m, 1, 10).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['中规模长度悬殊', (() => { const n = 5, m = 300, q = 80; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -1000, 1000).join(' ')}\n${rng5.sortedArr(m, -1000, 1000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['大规模全值域', (() => { const n = 400, m = 500, q = 200; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -1000000000, 1000000000).join(' ')}\n${rng5.sortedArr(m, -1000000000, 1000000000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['大规模不重叠', (() => { const n = 500, m = 500, q = 250; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -1000000000, -1).join(' ')}\n${rng5.sortedArr(m, 1, 1000000000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['大规模密集询问', (() => { const n = 600, m = 600, q = 500; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -500000, 500000).join(' ')}\n${rng5.sortedArr(m, -500000, 500000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['大规模极限测试1', (() => { const n = 800, m = 900, q = 400; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -1000000000, 1000000000).join(' ')}\n${rng5.sortedArr(m, -1000000000, 1000000000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['大规模极限测试2', (() => { const n = 1000, m = 1000, q = 600; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -1000000000, 1000000000).join(' ')}\n${rng5.sortedArr(m, -1000000000, 1000000000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
      ['大规模极限测试3', (() => { const n = 800, m = 800, q = 700; return `${n} ${m} ${q}\n${rng5.sortedArr(n, -1000000000, 1000000000).join(' ')}\n${rng5.sortedArr(m, -1000000000, 1000000000).join(' ')}\n${rng5.arr(q, 1, n + m).join(' ')}\n`; })()],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

function g5_7() {
  const parentSlug = 'g5-bsearch-7';
  const rng1 = makeRng('g5-bsearch-7');
  const rng2 = makeRng('g5-bsearch-7-b');
  const rng3 = makeRng('g5-bsearch-7-c');
  const rng4 = makeRng('g5-bsearch-7-d');
  const rng5 = makeRng('g5-bsearch-7-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '链表栈与队列：双栈模拟队列',
    desc: '请仅使用**两个栈**（输入栈 `inSt` 与输出栈 `outSt`）模拟一个先进先出队列，支持以下三种操作共 `q` 次：\n- `1 x`：将整数 `x` 入队；\n- `2`：队首元素出队并输出它（若队列为空则输出 `EMPTY`）；\n- `3`：查询队首元素并输出它（不出队；若队列为空则输出 `EMPTY`）。',
    input: '第一行一个整数 `q`。\n接下来 `q` 行，每行一个操作。',
    output: '对每个 `2` 或 `3` 操作，输出一行结果。',
    range: '1 ≤ q ≤ 1000，-10^9 ≤ x ≤ 10^9。',
    sampleNotes: [
      '依次入队 10、20，查队首 10，出队 10，再出队 20，最后队空输出 `EMPTY`。',
      '初始空队连续查询和出队均输出 `EMPTY`。',
      '交替入队出队验证严格先进先出顺序。',
    ],
    hints: [
      '入队操作 `1 x` 直接将 `x` 压入输入栈 `inSt`。',
      '需要出队或查看队首时，只有当输出栈 `outSt` **为空**时，才把 `inSt` 中的全部元素依次弹出并压入 `outSt`。',
      '这样每个元素最多入栈两次、出栈两次，均摊时间复杂度为 `O(1)`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int q;
    if (!(cin >> q)) return 0;
    vector<long long> inSt, outSt;
    auto transfer = [&]() {
        if (outSt.empty()) {
            while (!inSt.empty()) {
                outSt.push_back(inSt.back());
                inSt.pop_back();
            }
        }
    };
    while (q--) {
        int op;
        cin >> op;
        if (op == 1) {
            long long x;
            cin >> x;
            inSt.push_back(x);
        } else if (op == 2) {
            transfer();
            if (outSt.empty()) cout << "EMPTY\\n";
            else {
                cout << outSt.back() << "\\n";
                outSt.pop_back();
            }
        } else {
            transfer();
            if (outSt.empty()) cout << "EMPTY\\n";
            else cout << outSt.back() << "\\n";
        }
    }
    return 0;
}`,
    cases: buildCases(1, [
      ['基础操作', '6\n1 10\n1 20\n3\n2\n2\n2\n'],
      ['空队列连续查询', '3\n3\n2\n3\n'],
      ['交替入队出队', '7\n1 1\n2\n1 2\n1 3\n3\n2\n2\n'],
    ], [
      ['仅入队一次查队首', '2\n1 -999\n3\n'],
      ['空后再入队', '6\n2\n1 5\n2\n2\n1 8\n3\n'],
      ['连续倒栈', '10\n1 1\n1 2\n1 3\n2\n1 4\n1 5\n2\n2\n2\n2\n'],
      ['极值整数', '5\n1 -1000000000\n1 1000000000\n3\n2\n2\n'],
      ['多次查队首不变', '6\n1 42\n3\n3\n3\n2\n3\n'],
      ['小规模随机', (() => { const q = 40; return `${q}\n` + Array.from({ length: q }, () => { const op = rng1.pick([1, 1, 2, 3]); return op === 1 ? `1 ${rng1.int(-100, 100)}` : `${op}`; }).join('\n') + '\n'; })()],
      ['中规模随机', (() => { const q = 200; return `${q}\n` + Array.from({ length: q }, () => { const op = rng1.pick([1, 1, 2, 2, 3]); return op === 1 ? `1 ${rng1.int(-100000, 100000)}` : `${op}`; }).join('\n') + '\n'; })()],
      ['先满入后全出', (() => { const lines = []; for (let i = 1; i <= 400; i++) lines.push(`1 ${i}`); for (let i = 1; i <= 400; i++) lines.push('2'); return `${lines.length}\n${lines.join('\n')}\n`; })()],
      ['大规模随机操作', (() => { const q = 1000; return `${q}\n` + Array.from({ length: q }, () => { const op = rng1.pick([1, 1, 1, 2, 2, 3]); return op === 1 ? `1 ${rng1.int(-1000000000, 1000000000)}` : `${op}`; }).join('\n') + '\n'; })()],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '链表栈与队列：约瑟夫前 m 个出列',
    desc: '有 `n` 个人围成一圈，顺时针编号 `1` 到 `n`。从 `1` 号开始报数，每报到 `k` 的人出列，然后从下一个仍在圈中的人继续从 `1` 开始报数。\n\n请你使用**循环链表**模拟这一过程，并按顺序输出**前 `m` 个出列者的编号**。',
    input: '一行三个正整数 `n, k, m`。',
    output: '一行 `m` 个整数，用空格分隔，表示前 `m` 个出列者的编号。',
    range: '1 ≤ m ≤ min(n, 300)，1 ≤ n ≤ 10000，1 ≤ k ≤ 1000。',
    sampleNotes: [
      '经典的 7 人报数 3 全部出列顺序为 `{{OUT}}`。',
      '10 人报数 2 只输出前 4 个出列者：`{{OUT}}`。',
      '报数 `k = 1` 时按自然顺序出列：`{{OUT}}`。',
    ],
    hints: [
      '用数组 `nxt[1..n]` 模拟单向循环链表：`nxt[i] = i + 1`，最后一个 `nxt[n] = 1`。',
      '维护当前节点的**前驱** `prev`（初始 `prev = n`）；每次报数走 `(k - 1) % alive` 步，这样即使 `k` 较大也不会浪费时间。',
      '出列节点 `cur = nxt[prev]`，输出 `cur` 并通过 `nxt[prev] = nxt[cur]` 在 `O(1)` 时间内完成删除。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, k, m;
    if (!(cin >> n >> k >> m)) return 0;
    vector<int> nxt(n + 1);
    for (int i = 1; i < n; i++) nxt[i] = i + 1;
    nxt[n] = 1;
    int prev = n, alive = n;
    for (int step = 0; step < m; step++) {
        int move = (k - 1) % alive;
        for (int i = 0; i < move; i++) prev = nxt[prev];
        int cur = nxt[prev];
        if (step > 0) cout << ' ';
        cout << cur;
        nxt[prev] = nxt[cur];
        alive--;
    }
    cout << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['经典七人', '7 3 7\n'],
      ['部分出列', '10 2 4\n'],
      ['报数步长为1', '6 1 6\n'],
    ], [
      ['单人圈', '1 5 1\n'],
      ['两人圈大k', '2 999 2\n'],
      ['k等于n', '8 8 5\n'],
      ['k大于n', '5 13 5\n'],
      ['仅输出第1个', '100 37 1\n'],
      ['经典41人前10', '41 3 10\n'],
      ['百人圈测试', '100 7 25\n'],
      ['中规模随机', `${rng2.int(300, 800)} ${rng2.int(5, 50)} 50\n`],
      ['大规模小k', '5000 3 100\n'],
      ['大规模大k', '8000 997 150\n'],
      ['大规模极限测试', '10000 1000 200\n'],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '链表栈与队列：逆波兰表达式求值',
    desc: '给定 `T` 个合法的**后缀表达式**（逆波兰式），每个表达式占一行，由空格分隔若干个操作数（可能为负整数）和二元运算符 `+`, `-`, `*`, `/`。\n\n其中整数除法 `/` 按 C++ 规定**向零取整**（保证不发生除零）。请你逐行输出每个表达式的计算结果。',
    input: '第一行一个整数 `T`。\n接下来 `T` 行，每行一个合法的后缀表达式。',
    output: '共 `T` 行，每行一个整数，表示对应表达式的值。',
    range: '1 ≤ T ≤ 30，每个表达式长度不超过 200 个 token，中间结果与最终结果均在 `long long` 范围内（`|val| <= 10^15`）。',
    sampleNotes: [
      '`(2 + 1) * 3 = 9`。',
      '`4 + (13 / 5) = 4 + 2 = 6`。',
      '`-7 / 2` 向零取整得 `-3`。',
      '只有一个整数操作数时直接输出该数 `{{OUT}}`。',
    ],
    hints: [
      '逐行读入后使用 `stringstream` 按空格拆分每个 token。',
      '如果 token 是运算符（注意区分负号开头的数字如 `-7` 与减号 `"-"`），弹出两个操作数：先弹出的是**右操作数 `b`**，后弹出的是**左操作数 `a`**。',
      '计算 `a op b` 后压回栈中，表达式扫描完毕时栈顶即为答案；全部使用 `long long`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int T;
    if (!(cin >> T)) return 0;
    string line;
    getline(cin, line);
    while (T--) {
        getline(cin, line);
        stringstream ss(line);
        string tok;
        vector<long long> st;
        while (ss >> tok) {
            if (tok == "+" || tok == "-" || tok == "*" || tok == "/") {
                long long b = st.back(); st.pop_back();
                long long a = st.back(); st.pop_back();
                if (tok == "+") st.push_back(a + b);
                else if (tok == "-") st.push_back(a - b);
                else if (tok == "*") st.push_back(a * b);
                else st.push_back(a / b);
            } else {
                st.push_back(stoll(tok));
            }
        }
        cout << st.back() << "\\n";
    }
    return 0;
}`,
    cases: buildCases(3, [
      ['基础乘法', '1\n2 1 + 3 *\n'],
      ['含整数除法', '1\n4 13 5 / +\n'],
      ['负数向零取整', '1\n-7 2 /\n'],
      ['单操作数', '1\n42\n'],
    ], [
      ['减法顺序验证', '2\n10 3 -\n3 10 -\n'],
      ['复杂嵌套表达式', '1\n10 6 9 3 + -11 * / * 17 + 5 +\n'],
      ['连续负数运算', '2\n-5 -3 * -2 -\n-10 3 / -4 *\n'],
      ['结果归零', '1\n100 50 - 50 - 999 *\n'],
      ['大数防溢出', '1\n1000000 1000000 * 500000000000 -\n'],
      ['深层栈累加', '1\n1 2 3 4 5 6 7 8 + + + + + + +\n'],
      ['混合四则1', '3\n15 7 1 1 + - / 3 * 2 1 1 + + -\n8 2 / 4 *\n9 3 / -1 *\n'],
      ['混合四则2', '2\n-100 -25 / 12 * 8 -\n7 8 + 3 2 + / 5 *\n'],
      ['长链连加减', (() => { const nums = rng3.arr(40, -100, 100); const ops = Array.from({ length: 39 }, () => rng3.pick(['+', '-'])); return `1\n${nums.join(' ')} ${ops.join(' ')}\n`; })()],
      ['随机合法表达式1', (() => { const gen = (cnt) => { const expr = [String(rng3.int(-20, 20))]; for (let i = 1; i < cnt; i++) { const v = rng3.int(-20, 20); const op = rng3.pick(['+', '-', '*']); expr.push(String(v), op); } return expr.join(' '); }; return `5\n${Array.from({ length: 5 }, () => gen(12)).join('\n')}\n`; })()],
      ['随机合法表达式2', (() => { const gen = (cnt) => { const expr = [String(rng3.int(-30, 30))]; for (let i = 1; i < cnt; i++) { const op = rng3.pick(['+', '-', '*', '/']); const v = op === '/' ? rng3.pick([-7, -3, -2, 2, 3, 5, 7]) : rng3.int(-30, 30); expr.push(String(v), op); } return expr.join(' '); }; return `10\n${Array.from({ length: 10 }, () => gen(20)).join('\n')}\n`; })()],
      ['极限30组测试', (() => { const gen = (cnt) => { const expr = [String(rng3.int(-50, 50))]; for (let i = 1; i < cnt; i++) { const op = rng3.pick(['+', '-', '/', '+', '-']); const v = op === '/' ? rng3.pick([-5, -3, -2, 2, 3, 5]) : rng3.int(-50, 50); expr.push(String(v), op); } return expr.join(' '); }; return `30\n${Array.from({ length: 30 }, () => gen(25)).join('\n')}\n`; })()],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '链表栈与队列：列车进出站序列判定',
    desc: '火车站有一条后进先出的中转栈。编号为 `1, 2, ..., n` 的列车按**升序**依次进站，每辆车进站后可以在任意时刻出站（出站顺序即为最终序列）。\n\n给定 `T` 个 `1..n` 的排列，请逐一判断它们是否为合法的出站序列，合法输出 `YES`，否则输出 `NO`。',
    input: '第一行两个整数 `n` 和 `T`。\n接下来 `T` 行，每行 `n` 个整数，表示一个 `1..n` 的排列。',
    output: '共 `T` 行，每行输出 `YES` 或 `NO`。',
    range: '1 ≤ n ≤ 300，1 ≤ T ≤ 20。',
    sampleNotes: [
      '顺序入站 `1,2,3` 再全出得 `3 2 1`；但 `3 1 2` 中 3 出站后栈顶是 2，无法先出 1，故输出 `YES` / `NO`。',
      '1 辆车唯一序列 `1` 合法。',
      '4 辆车 `2 4 3 1` 合法（1入,2入出,3入,4入出,3出,1出），`4 1 3 2` 不合法。',
      '完全按顺序进出 `1 2 3 4 5` 合法。',
    ],
    hints: [
      '维护一个待进站编号 `nxt = 1` 和一个模拟中转轨道的栈 `st`。',
      '依次需要出站的目标编号为 `target`：只要 `st` 为空或 `st.back() != target` 且 `nxt <= n`，就不断把 `nxt` 压栈并 `nxt++`。',
      '若最后 `st.back() == target` 则弹栈；否则无法匹配，判定为 `NO`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, T;
    if (!(cin >> n >> T)) return 0;
    while (T--) {
        vector<int> perm(n);
        for (int i = 0; i < n; i++) cin >> perm[i];
        vector<int> st;
        int nxt = 1;
        bool ok = true;
        for (int i = 0; i < n; i++) {
            int target = perm[i];
            while (nxt <= n && (st.empty() || st.back() != target)) {
                st.push_back(nxt++);
            }
            if (!st.empty() && st.back() == target) {
                st.pop_back();
            } else {
                ok = false;
                break;
            }
        }
        cout << (ok ? "YES\\n" : "NO\\n");
    }
    return 0;
}`,
    cases: buildCases(4, [
      ['三车正反例', '3 2\n3 2 1\n3 1 2\n'],
      ['单车唯一', '1 1\n1\n'],
      ['四车混合', '4 2\n2 4 3 1\n4 1 3 2\n'],
      ['原序进出', '5 1\n1 2 3 4 5\n'],
    ], [
      ['两车全排列', '2 2\n1 2\n2 1\n'],
      ['三车全部排列', '3 6\n1 2 3\n1 3 2\n2 1 3\n2 3 1\n3 1 2\n3 2 1\n'],
      ['五车经典反例', '5 3\n5 4 1 2 3\n2 1 5 4 3\n3 4 1 2 5\n'],
      ['相邻两两交换', '6 2\n2 1 4 3 6 5\n2 4 1 3 6 5\n'],
      ['全部逆序', '10 1\n10 9 8 7 6 5 4 3 2 1\n'],
      ['伪合法末尾错', (() => { const p = [1, 2, 3, 4, 5, 6, 7, 10, 8, 9]; return `10 1\n${p.join(' ')}\n`; })()],
      ['合法与非法随机1', (() => {
        const genValid = (n) => {
          const st = [], out = [];
          let nxt = 1;
          while (nxt <= n || st.length) {
            if (!st.length || (nxt <= n && rng4.bool(0.5))) st.push(nxt++);
            else out.push(st.pop());
          }
          return out.join(' ');
        };
        const n = 20;
        const rows = [];
        for (let i = 0; i < 6; i++) rows.push(i % 2 === 0 ? genValid(n) : rng4.perm(n).join(' '));
        return `${n} 6\n${rows.join('\n')}\n`;
      })()],
      ['中规模混合1', (() => {
        const genValid = (n) => {
          const st = [], out = [];
          let nxt = 1;
          while (nxt <= n || st.length) {
            if (!st.length || (nxt <= n && rng4.bool(0.5))) st.push(nxt++);
            else out.push(st.pop());
          }
          return out;
        };
        const n = 50;
        const rows = [];
        for (let i = 0; i < 10; i++) {
          const v = genValid(n);
          if (i % 2 === 1) { const a = rng4.int(0, n - 1), b = rng4.int(0, n - 1); const t = v[a]; v[a] = v[b]; v[b] = t; }
          rows.push(v.join(' '));
        }
        return `${n} 10\n${rows.join('\n')}\n`;
      })()],
      ['中规模边界合法', (() => {
        const n = 100;
        const v1 = Array.from({ length: n }, (_, i) => n - i);
        const v2 = [];
        for (let i = 1; i <= n; i += 2) { v2.push(i + 1, i); }
        const v3 = v2.slice(); const t = v3[0]; v3[0] = v3[n - 1]; v3[n - 1] = t;
        return `${n} 3\n${v1.join(' ')}\n${v2.join(' ')}\n${v3.join(' ')}\n`;
      })()],
      ['大规模随机合法', (() => {
        const genValid = (n) => {
          const st = [], out = [];
          let nxt = 1;
          while (nxt <= n || st.length) {
            if (!st.length || (nxt <= n && rng4.bool(0.55))) st.push(nxt++);
            else out.push(st.pop());
          }
          return out.join(' ');
        };
        const n = 200;
        return `${n} 5\n${Array.from({ length: 5 }, () => genValid(n)).join('\n')}\n`;
      })()],
      ['大规模微扰动', (() => {
        const genValid = (n) => {
          const st = [], out = [];
          let nxt = 1;
          while (nxt <= n || st.length) {
            if (!st.length || (nxt <= n && rng4.bool(0.5))) st.push(nxt++);
            else out.push(st.pop());
          }
          return out;
        };
        const n = 250;
        const rows = [];
        for (let i = 0; i < 6; i++) {
          const v = genValid(n);
          if (i % 2 === 1) { const k = rng4.int(0, n - 3); const t = v[k]; v[k] = v[k + 1]; v[k + 1] = v[k + 2]; v[k + 2] = t; }
          rows.push(v.join(' '));
        }
        return `${n} 6\n${rows.join('\n')}\n`;
      })()],
      ['大规模全排列mix', (() => {
        const n = 150;
        return `${n} 12\n${Array.from({ length: 12 }, (_, i) => {
          const st = [], out = [];
          let nxt = 1;
          while (nxt <= n || st.length) {
            if (!st.length || (nxt <= n && rng4.bool(0.5))) st.push(nxt++);
            else out.push(st.pop());
          }
          if (i % 3 === 1) return rng4.perm(n).join(' ');
          return out.join(' ');
        }).join('\n')}\n`;
      })()],
      ['极限长度合法', (() => {
        const n = 300;
        const v1 = Array.from({ length: n }, (_, i) => i + 1);
        const v2 = Array.from({ length: n }, (_, i) => n - i);
        return `${n} 2\n${v1.join(' ')}\n${v2.join(' ')}\n`;
      })()],
      ['极限长度微扰', (() => {
        const n = 300;
        const rows = [];
        for (let i = 0; i < 8; i++) {
          const st = [], out = [];
          let nxt = 1;
          while (nxt <= n || st.length) {
            if (!st.length || (nxt <= n && rng4.bool(0.5))) st.push(nxt++);
            else out.push(st.pop());
          }
          if (i % 2 === 1) { const a = 100, b = 102; const t = out[a]; out[a] = out[b]; out[b] = t; }
          rows.push(out.join(' '));
        }
        return `${n} 8\n${rows.join('\n')}\n`;
      })()],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '链表栈与队列：滑动窗口中位数',
    desc: '给定一个长度为 `n` 的整数数组 `a[1..n]` 和窗口大小 `k`。对每个长度为 `k` 的连续窗口，定义其**下中位数**为排序后第 `floor((k + 1) / 2)` 个元素（即偶数长窗口取中间两个数中较小的那个）。\n\n请你使用 `multiset` 或**对顶双堆（带延迟删除）**动态维护每个窗口的下中位数，并输出**所有中位数之和**以及**最后一个窗口的中位数**。',
    input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个整数 `a[1], a[2], ..., a[n]`。',
    output: '一行两个整数，分别是所有窗口下中位数之和与最后一个窗口的下中位数。',
    range: '1 ≤ k ≤ n ≤ 2500，-10^9 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '窗口 `[1,3,-1]->1`, `[3,-1,-3]->-1`, `[-1,-3,5]->-1`, `[-3,5,3]->3`, `[5,3,6]->5`, `[3,6,7]->6`，总和 13，最后 6，输出 `{{OUT}}`。',
      '偶数长窗口 `[1,4,2,3]` 下中位数是 2，`[4,2,3,5]` 是 3，总和 5，最后 3，输出 `{{OUT}}`。',
      '窗口大小为 1 时中位数即元素自身，输出 `{{OUT}}`。',
      '窗口等于数组全长，唯一中位数为 3，输出 `{{OUT}}`。',
    ],
    hints: [
      '使用两个 `multiset`（`lo` 存较小的一半，`hi` 存较大的一半），始终保持 `lo.size() == hi.size()` 或 `lo.size() == hi.size() + 1`，且 `*lo.rbegin() <= *hi.begin()`。',
      '这样任意时刻窗口的**下中位数**就是 `*lo.rbegin()`，且增删指定值（用 `find` 删除**单个**副本）都只需 `O(log k)`。',
      '插入或删除后调用一次 `balance()` 调整两侧大小差，比直接维护单个迭代器更不易出错！',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    multiset<long long> lo, hi;
    auto balance = [&]() {
        while (lo.size() > hi.size() + 1) {
            auto it = prev(lo.end());
            hi.insert(*it);
            lo.erase(it);
        }
        while (lo.size() < hi.size()) {
            auto it = hi.begin();
            lo.insert(*it);
            hi.erase(it);
        }
    };
    auto add = [&](long long x) {
        if (lo.empty() || x <= *lo.rbegin()) lo.insert(x);
        else hi.insert(x);
        balance();
    };
    auto removeVal = [&](long long x) {
        auto it = lo.find(x);
        if (it != lo.end()) lo.erase(it);
        else {
            it = hi.find(x);
            if (it != hi.end()) hi.erase(it);
        }
        balance();
    };
    long long sum = 0, last = 0;
    for (int i = 0; i < n; i++) {
        add(a[i]);
        if (i >= k) removeVal(a[i - k]);
        if (i >= k - 1) {
            last = *lo.rbegin();
            sum += last;
        }
    }
    cout << sum << " " << last << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['奇数窗口经典', '8 3\n1 3 -1 -3 5 3 6 7\n'],
      ['偶数窗口下中位', '5 4\n1 4 2 3 5\n'],
      ['窗口长为1', '4 1\n10 -5 3 2\n'],
      ['窗口等于全长', '5 5\n5 1 4 2 3\n'],
    ], [
      ['单元素', '1 1\n-1000000000\n'],
      ['全部相同值', '8 4\n7 7 7 7 7 7 7 7\n'],
      ['严格递增偶窗', '8 4\n1 2 3 4 5 6 7 8\n'],
      ['严格递减奇窗', '8 5\n80 70 60 50 40 30 20 10\n'],
      ['高频重复元素', '10 5\n2 1 2 2 1 1 2 1 1 2\n'],
      ['极值大数求和', '6 2\n1000000000 1000000000 1000000000 -1000000000 -1000000000 -1000000000\n'],
      ['交替两值', '9 3\n10 1 10 1 10 1 10 1 10\n'],
      ['小规模奇窗', `30 7\n${rng5.arr(30, -100, 100).join(' ')}\n`],
      ['小规模偶窗', `40 8\n${rng5.arr(40, -100, 100).join(' ')}\n`],
      ['中规模重复多', `150 25\n${rng5.arr(150, -5, 5).join(' ')}\n`],
      ['中规模随机', `200 40\n${rng5.arr(200, -10000, 10000).join(' ')}\n`],
      ['中规模大窗', `250 150\n${rng5.arr(250, -1000000, 1000000).join(' ')}\n`],
      ['大规模全值域1', `800 50\n${rng5.arr(800, -1000000000, 1000000000).join(' ')}\n`],
      ['大规模偶窗', `1200 100\n${rng5.arr(1200, -1000000000, 1000000000).join(' ')}\n`],
      ['大规模高重复', `1800 200\n${rng5.arr(1800, -10, 10).join(' ')}\n`],
      ['大规模极限测试', `2200 301\n${rng5.arr(2200, -1000000000, 1000000000).join(' ')}\n`],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

function g5_8() {
  const parentSlug = 'g5-bsearch-8';
  const rng1 = makeRng('g5-bsearch-8');
  const rng2 = makeRng('g5-bsearch-8-b');
  const rng3 = makeRng('g5-bsearch-8-c');
  const rng4 = makeRng('g5-bsearch-8-d');
  const rng5 = makeRng('g5-bsearch-8-e');

  const p1 = makeProblem({
    parentSlug,
    partNo: 1,
    grade: 5,
    title: '五级综合结构：线性探测哈希冲突',
    desc: '有一个长度为 `M` 的开放寻址哈希表（下标 `0` 到 `M - 1`，初始全空）。现在按顺序插入 `n` 个**互不相同**的整数关键字（保证 `n <= M`）。\n\n哈希函数为 `h(x) = ((x % M) + M) % M`。若槽位已被占用，则使用**线性探测**依次尝试 `(pos + 1) % M` 直到找到空位。每次遇到被占用槽位记为 **1 次冲突**。请你输出**总冲突次数**和**单次插入的最大冲突次数**。',
    input: '第一行两个整数 `M` 和 `n`。\n第二行 `n` 个互不相同的整数 `a[1..n]`。',
    output: '一行两个整数，分别是总冲突次数与单次插入的最大冲突次数。',
    range: '1 ≤ n ≤ M ≤ 3000，-10^9 ≤ a[i] ≤ 10^9。',
    sampleNotes: [
      '`5->0`(0), `10->0->1`(1), `15->0->1->2`(2), `1->1->2->3`(2)，总冲突 5，最大 2，输出 `{{OUT}}`。',
      '各关键字散列到不同槽位，零冲突，输出 `{{OUT}}`。',
      '负关键字取模须转正：`-1 % 5 -> 4`, `-6 % 5 -> 4->0`, `4 % 5 -> 4->0->1`，总冲突 3，最大 2，输出 `{{OUT}}`。',
    ],
    hints: [
      'C++ 中负数取模结果为负，必须使用 `((x % M) + M) % M` 映射到 `[0, M - 1]`。',
      '用 `vector<bool> used(M, false)` 标记槽位是否被占用；对每个关键字从初始位置开始循环 `while (used[pos]) { pos = (pos + 1) % M; clash++; }`。',
      '找到空位后置 `used[pos] = true`，累加 `total += clash` 并更新 `maxClash`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int M, n;
    if (!(cin >> M >> n)) return 0;
    vector<bool> used(M, false);
    long long total = 0;
    int mx = 0;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        int pos = (int)(((x % M) + M) % M);
        int clash = 0;
        while (used[pos]) {
            pos++;
            if (pos == M) pos = 0;
            clash++;
        }
        used[pos] = true;
        total += clash;
        if (clash > mx) mx = clash;
    }
    cout << total << " " << mx << "\\n";
    return 0;
}`,
    cases: buildCases(1, [
      ['连续冲突', '5 4\n5 10 15 1\n'],
      ['零冲突', '7 4\n0 2 4 6\n'],
      ['含负数取模', '5 3\n-1 -6 4\n'],
    ], [
      ['单槽单元素', '1 1\n999999999\n'],
      ['同余满表极限', '10 10\n0 10 20 30 40 50 60 70 80 90\n'],
      ['首尾回绕冲突', '5 4\n4 9 14 19\n'],
      ['逆序模值', '8 8\n7 6 5 4 3 2 1 0\n'],
      ['负数回绕', '6 5\n-1 -7 -13 -2 4\n'],
      ['小规模随机', `50 30\n${rng1.sortedArr(30, -1000, 1000, true).join(' ')}\n`],
      ['中规模高负载', `250 240\n${rng1.shuffle(rng1.sortedArr(240, -100000, 100000, true)).join(' ')}\n`],
      ['大规模全值域', `1500 1200\n${rng1.shuffle(rng1.sortedArr(1200, -1000000000, 1000000000, true)).join(' ')}\n`],
      ['大规模满表冲突', (() => { const a = []; for (let i = 0; i < 2000; i++) a.push(i * 2000 + (i % 5)); return `2000 2000\n${a.join(' ')}\n`; })()],
    ]),
  });

  const p2 = makeProblem({
    parentSlug,
    partNo: 2,
    grade: 5,
    title: '五级综合结构：字典树前缀频次',
    desc: '请维护一棵只包含小写英文字母（`a`~`z`）的**字典树（Trie）**，支持 `q` 次操作：\n- `1 s`：向字典树中插入一个单词 `s`（重复单词累加计数）；\n- `2 p`：查询当前已插入的所有单词中，有多少个以字符串 `p` 作为**前缀**。\n\n请输出所有查询操作答案的**总和**，以及**最后一次查询操作的答案**（若没有查询操作则均为 `0`）。',
    input: '第一行一个整数 `q`。\n接下来 `q` 行，每行一个操作 `1 s` 或 `2 p`。',
    output: '一行两个整数，分别是所有前缀查询答案之和与最后一次查询的答案。',
    range: '1 ≤ q ≤ 1500，所有字符串仅由小写英文字母组成，总字符数不超过 12000。',
    sampleNotes: [
      '插入 `apple`, `app`, `banana`，查询 `app` 得 2，查询 `ban` 得 1，查询 `cat` 得 0。总和 3，最后为 0，输出 `{{OUT}}`。',
      '相同单词插入两次后，查询前缀计数为 2，输出 `{{OUT}}`。',
      '没有任何查询操作时输出 `{{OUT}}`。',
    ],
    hints: [
      '字典树每个节点存 `nxt[26]`（子节点编号，`-1` 表示不存在）和 `cnt`（经过该节点的单词数）。',
      '插入字符串 `s` 时，沿字符逐层创建缺失节点，并将沿途每个节点的 `cnt` 加 `1`。',
      '查询前缀 `p` 时，沿字符向下走；若中途遇到 `-1` 则直接返回 `0`，否则返回终点节点的 `cnt`。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

struct TrieNode {
    int nxt[26];
    int cnt;
    TrieNode() : cnt(0) {
        for (int i = 0; i < 26; i++) nxt[i] = -1;
    }
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int q;
    if (!(cin >> q)) return 0;
    vector<TrieNode> tr;
    tr.push_back(TrieNode());
    long long sum = 0;
    int last = 0;
    while (q--) {
        int op;
        string s;
        cin >> op >> s;
        if (op == 1) {
            int u = 0;
            for (size_t i = 0; i < s.size(); i++) {
                int c = s[i] - 'a';
                if (tr[u].nxt[c] == -1) {
                    tr[u].nxt[c] = (int)tr.size();
                    tr.push_back(TrieNode());
                }
                u = tr[u].nxt[c];
                tr[u].cnt++;
            }
        } else {
            int u = 0;
            bool ok = true;
            for (size_t i = 0; i < s.size(); i++) {
                int c = s[i] - 'a';
                if (tr[u].nxt[c] == -1) {
                    ok = false;
                    break;
                }
                u = tr[u].nxt[c];
            }
            last = ok ? tr[u].cnt : 0;
            sum += last;
        }
    }
    cout << sum << " " << last << "\\n";
    return 0;
}`,
    cases: buildCases(2, [
      ['基础插查', '6\n1 apple\n1 app\n1 banana\n2 app\n2 ban\n2 cat\n'],
      ['重复插入', '3\n1 hi\n1 hi\n2 h\n'],
      ['无查询操作', '2\n1 abc\n1 def\n'],
    ], [
      ['空树查询', '3\n2 a\n2 abc\n2 z\n'],
      ['单字母全集', '5\n1 a\n1 aa\n1 aaa\n2 a\n2 aa\n'],
      ['查询比词长', '4\n1 app\n1 apple\n2 apples\n2 appx\n'],
      ['26字母首字符', `${26 + 4}\n${Array.from({ length: 26 }, (_, i) => `1 ${String.fromCharCode(97 + i)}x`).join('\n')}\n2 a\n2 m\n2 z\n2 aa\n`],
      ['深层共同前缀', '6\n1 algorithm\n1 algebra\n1 align\n2 al\n2 alg\n2 algo\n'],
      ['先查后插验证动态', '6\n2 pre\n1 prefix\n2 pre\n1 prepare\n2 prep\n2 pre\n'],
      ['小规模随机', (() => { const q = 40; return `${q}\n` + Array.from({ length: q }, () => rng2.bool(0.55) ? `1 ${rng2.str(rng2.int(1, 6), 'abcd')}` : `2 ${rng2.str(rng2.int(1, 4), 'abcd')}`).join('\n') + '\n'; })()],
      ['中规模随机', (() => { const q = 200; return `${q}\n` + Array.from({ length: q }, () => rng2.bool(0.5) ? `1 ${rng2.str(rng2.int(2, 8), 'abcdef')}` : `2 ${rng2.str(rng2.int(1, 5), 'abcdef')}`).join('\n') + '\n'; })()],
      ['长共同前缀压力', (() => { const lines = []; for (let i = 0; i < 150; i++) lines.push(`1 aaaaa${rng2.str(rng2.int(1, 6), 'ab')}`); for (let i = 0; i < 100; i++) lines.push(`2 aaaaa${rng2.str(rng2.int(0, 3), 'ab')}`); return `${lines.length}\n${lines.join('\n')}\n`; })()],
      ['大规模随机1', (() => { const q = 800; return `${q}\n` + Array.from({ length: q }, () => rng2.bool(0.55) ? `1 ${rng2.str(rng2.int(1, 8), 'abcdefgh')}` : `2 ${rng2.str(rng2.int(1, 4), 'abcdefgh')}`).join('\n') + '\n'; })()],
      ['大规模极限测试', (() => { const q = 1200; return `${q}\n` + Array.from({ length: q }, () => rng2.bool(0.5) ? `1 ${rng2.str(rng2.int(2, 8), 'abcdefghij')}` : `2 ${rng2.str(rng2.int(1, 4), 'abcdefghij')}`).join('\n') + '\n'; })()],
    ]),
  });

  const p3 = makeProblem({
    parentSlug,
    partNo: 3,
    grade: 5,
    title: '五级综合结构：动态最小堆 TopK 和',
    desc: '维护一个初始为空的多重整数集合，并给定正整数 `k`。依次处理 `q` 次操作：\n- `1 x`：向集合中插入整数 `x`；\n- `2`：查询当前集合中**最大的 `k` 个元素之和**（若当前元素不足 `k` 个，则输出当前全部元素之和；若集合为空输出 `0`）。\n\n请输出所有查询操作答案的**总和**与**最后一次查询的答案**。',
    input: '第一行两个整数 `q` 和 `k`。\n接下来 `q` 行，每行一个操作 `1 x` 或 `2`。',
    output: '一行两个整数，分别是所有查询结果之和与最后一次查询结果。',
    range: '1 ≤ k ≤ q ≤ 2500，-10^9 ≤ x ≤ 10^9。',
    sampleNotes: [
      '前三次插入 `5, 2, 8` 时最大 2 个为 `5, 8`（和 13）；再插入 `10` 后最大 2 个为 `8, 10`（和 18）；总和 31，最后 18，输出 `{{OUT}}`。',
      '集合为空和元素不足 `k` 个时的动态变化，输出 `{{OUT}}`。',
      '插入负数时同样只保留最大的 `k` 个元素，输出 `{{OUT}}`。',
      '`k = 1` 等价于动态维护最大值，输出 `{{OUT}}`。',
    ],
    hints: [
      '维护一个大小**不超过 `k`** 的**小根堆** `pq`（`greater<long long>`）以及堆内元素之和 `curSum`。',
      '每次插入 `x`：先 `pq.push(x); curSum += x;`；如果 `pq.size() > k`，就弹出最小元素并从 `curSum` 中减去它。',
      '查询操作 `2` 只需在 `O(1)` 时间内读取 `curSum` 即可！注意用 `long long` 累加。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int q, k;
    if (!(cin >> q >> k)) return 0;
    priority_queue<long long, vector<long long>, greater<long long>> pq;
    long long curSum = 0, ansSum = 0, last = 0;
    while (q--) {
        int op;
        cin >> op;
        if (op == 1) {
            long long x;
            cin >> x;
            pq.push(x);
            curSum += x;
            if ((int)pq.size() > k) {
                curSum -= pq.top();
                pq.pop();
            }
        } else {
            last = curSum;
            ansSum += last;
        }
    }
    cout << ansSum << " " << last << "\\n";
    return 0;
}`,
    cases: buildCases(3, [
      ['基础Top2', '6 2\n1 5\n1 2\n1 8\n2\n1 10\n2\n'],
      ['空集与不足k', '6 3\n2\n1 4\n2\n1 7\n2\n1 1\n'],
      ['含负数Top2', '5 2\n1 -10\n1 -3\n1 -7\n2\n1 -1\n'],
      ['k等于1维护最大', '5 1\n1 3\n2\n1 9\n1 5\n2\n'],
    ], [
      ['全为无查询', '3 2\n1 1\n1 2\n1 3\n'],
      ['全部负数极值', '5 2\n1 -1000000000\n1 -999999999\n1 -1000000000\n2\n2\n'],
      ['超大求和防溢出', '6 5\n1 1000000000\n1 1000000000\n1 1000000000\n1 1000000000\n1 1000000000\n2\n'],
      ['重复插入相同值', '8 3\n1 5\n1 5\n1 5\n2\n1 5\n1 6\n2\n1 4\n'],
      ['严格递增输入', (() => { const lines = []; for (let i = 1; i <= 10; i++) { lines.push(`1 ${i * 10}`); lines.push('2'); } return `${lines.length} 3\n${lines.join('\n')}\n`; })()],
      ['严格递减输入', (() => { const lines = []; for (let i = 10; i >= 1; i--) { lines.push(`1 ${i * 10}`); lines.push('2'); } return `${lines.length} 3\n${lines.join('\n')}\n`; })()],
      ['k等于操作数', (() => { const lines = []; for (let i = 1; i <= 15; i++) { lines.push(`1 ${rng3.int(-50, 50)}`); if (i % 3 === 0) lines.push('2'); } return `${lines.length} ${lines.length}\n${lines.join('\n')}\n`; })()],
      ['小规模随机', (() => { const q = 50; return `${q} 7\n` + Array.from({ length: q }, () => rng3.bool(0.65) ? `1 ${rng3.int(-100, 100)}` : '2').join('\n') + '\n'; })()],
      ['中规模随机1', (() => { const q = 200; return `${q} 20\n` + Array.from({ length: q }, () => rng3.bool(0.6) ? `1 ${rng3.int(-10000, 10000)}` : '2').join('\n') + '\n'; })()],
      ['中规模随机2', (() => { const q = 300; return `${q} 50\n` + Array.from({ length: q }, () => rng3.bool(0.7) ? `1 ${rng3.int(-1000000, 1000000)}` : '2').join('\n') + '\n'; })()],
      ['大规模全值域', (() => { const q = 1000; return `${q} 100\n` + Array.from({ length: q }, () => rng3.bool(0.6) ? `1 ${rng3.int(-1000000000, 1000000000)}` : '2').join('\n') + '\n'; })()],
      ['大规模极限测试', (() => { const q = 2000; return `${q} 250\n` + Array.from({ length: q }, () => rng3.bool(0.6) ? `1 ${rng3.int(-1000000000, 1000000000)}` : '2').join('\n') + '\n'; })()],
    ]),
  });

  const p4 = makeProblem({
    parentSlug,
    partNo: 4,
    grade: 5,
    title: '五级综合结构：带权并查集连通差',
    desc: '有 `n` 个未知整数变量 `val[1], val[2], ..., val[n]`，依次执行 `m` 条操作：\n- `1 u v w`：给出一条约束 `val[u] - val[v] = w`。若该约束与已知关系**矛盾**，则忽略它并让冲突次数加 `1`；否则合并两者所在连通块（若已一致则不计冲突）；\n- `2 u v`：查询 `val[u] - val[v]`。若 `u` 与 `v` 尚不连通则记为无效查询；否则记录该差值并让有效查询次数加 `1`。\n\n请输出三个整数：**有效查询次数**、**所有有效查询差值之和**，以及**冲突约束次数**。',
    input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行一条操作 `1 u v w` 或 `2 u v`。',
    output: '一行三个整数，依次表示有效查询次数、有效查询结果总和、冲突约束次数。',
    range: '1 ≤ n ≤ 2000，1 ≤ m ≤ 2000，1 ≤ u, v ≤ n，-10^6 ≤ w ≤ 10^6。',
    sampleNotes: [
      '`val[1]-val[2]=3`, `val[2]-val[3]=5` 可推出 `val[1]-val[3]=8`；随后 `1 1 3 10` 与已知 `8` 冲突，故有效查询 1 次、总和 8、冲突 1 次，输出 `{{OUT}}`。',
      '查询不连通两点不计入有效查询，输出 `{{OUT}}`。',
      '自环约束 `1 1 1 0` 一致不冲突，`1 1 1 5` 冲突，输出 `{{OUT}}`。',
      '合并时需正确维护父子偏移量，支持负差值，输出 `{{OUT}}`。',
    ],
    hints: [
      '定义带权并查集数组中 `d[x] = val[x] - val[parent[x]]`。',
      '路径压缩 `find(x)` 时先递归找到根 `r = find(p[x])`，再累加偏移 `d[x] += d[p[x]]`，最后令 `p[x] = r`。',
      '按秩（或按大小）合并 `ru, rv`：若把 `ru` 挂在 `rv` 下，则 `d[ru] = w + d[v] - d[u]`；若把 `rv` 挂在 `ru` 下，则 `d[rv] = d[u] - d[v] - w`。若已同根，检查 `d[u] - d[v] == w` 判断是否冲突。',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

struct WDSU {
    vector<int> p, sz;
    vector<long long> d;
    WDSU(int n) : p(n + 1), sz(n + 1, 1), d(n + 1, 0) {
        for (int i = 1; i <= n; i++) p[i] = i;
    }
    int find(int x) {
        if (p[x] == x) return x;
        int r = find(p[x]);
        d[x] += d[p[x]];
        p[x] = r;
        return r;
    }
    bool unite(int u, int v, long long w) {
        int ru = find(u), rv = find(v);
        if (ru == rv) return (d[u] - d[v]) == w;
        if (sz[ru] < sz[rv]) {
            p[ru] = rv;
            d[ru] = w + d[v] - d[u];
            sz[rv] += sz[ru];
        } else {
            p[rv] = ru;
            d[rv] = d[u] - d[v] - w;
            sz[ru] += sz[rv];
        }
        return true;
    }
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    WDSU dsu(n);
    long long validCnt = 0, validSum = 0, conflictCnt = 0;
    while (m--) {
        int op, u, v;
        cin >> op >> u >> v;
        if (op == 1) {
            long long w;
            cin >> w;
            if (!dsu.unite(u, v, w)) conflictCnt++;
        } else {
            if (dsu.find(u) == dsu.find(v)) {
                validCnt++;
                validSum += dsu.d[u] - dsu.d[v];
            }
        }
    }
    cout << validCnt << " " << validSum << " " << conflictCnt << "\\n";
    return 0;
}`,
    cases: buildCases(4, [
      ['基础推导与冲突', '3 4\n1 1 2 3\n1 2 3 5\n2 1 3\n1 1 3 10\n'],
      ['查询不连通', '4 3\n1 1 2 5\n2 1 3\n2 3 4\n'],
      ['自环一致性', '2 3\n1 1 1 0\n1 1 1 5\n2 1 1\n'],
      ['负权差值', '4 4\n1 2 1 -4\n1 3 2 -6\n2 3 1\n2 1 3\n'],
    ], [
      ['重复一致约束', '3 4\n1 1 2 7\n1 2 1 -7\n1 1 2 7\n2 1 2\n'],
      ['反向合并顺序', '4 5\n1 1 2 10\n1 3 4 20\n1 2 3 5\n2 1 4\n2 4 1\n'],
      ['冲突后忽略', '3 5\n1 1 2 5\n1 2 3 5\n1 1 3 99\n2 1 3\n1 1 3 10\n'],
      ['无操作仅查询', '5 2\n2 1 5\n2 2 2\n'],
      ['链状长路径压缩', (() => { const n = 15; const lines = []; for (let i = 1; i < n; i++) lines.push(`1 ${i} ${i + 1} ${i}`); lines.push('2 1 15'); lines.push('2 15 1'); lines.push('1 1 15 100'); return `${n} ${lines.length}\n${lines.join('\n')}\n`; })()],
      ['小规模真实潜值', (() => { const n = 20, m = 40; const val = rng4.arr(n + 1, -50, 50); const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); if (rng4.bool(0.6)) { const w = rng4.bool(0.8) ? val[u] - val[v] : val[u] - val[v] + rng4.int(1, 5); lines.push(`1 ${u} ${v} ${w}`); } else lines.push(`2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
      ['小规模全随机', (() => { const n = 25, m = 60; const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); lines.push(rng4.bool(0.55) ? `1 ${u} ${v} ${rng4.int(-20, 20)}` : `2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
      ['中规模一致性测试', (() => { const n = 100, m = 250; const val = rng4.arr(n + 1, -1000, 1000); const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); if (rng4.bool(0.6)) lines.push(`1 ${u} ${v} ${rng4.bool(0.9) ? val[u] - val[v] : val[u] - val[v] + 1}`); else lines.push(`2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
      ['中规模随机合并', (() => { const n = 200, m = 400; const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); lines.push(rng4.bool(0.6) ? `1 ${u} ${v} ${rng4.int(-10000, 10000)}` : `2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
      ['大规模链合并防爆', (() => { const n = 500, m = 800; const val = rng4.arr(n + 1, -50000, 50000); const lines = []; for (let i = 1; i < n; i++) lines.push(`1 ${i} ${i + 1} ${val[i] - val[i + 1]}`); for (let i = n - 1; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); lines.push(i % 2 === 0 ? `2 ${u} ${v}` : `1 ${u} ${v} ${val[u] - val[v] + (i % 3)}`); } return `${n} ${lines.length}\n${lines.join('\n')}\n`; })()],
      ['大规模随机1', (() => { const n = 800, m = 1000; const val = rng4.arr(n + 1, -100000, 100000); const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); lines.push(rng4.bool(0.6) ? `1 ${u} ${v} ${val[u] - val[v] + (rng4.bool(0.15) ? 7 : 0)}` : `2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
      ['大规模多冲突', (() => { const n = 500, m = 1200; const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); lines.push(rng4.bool(0.65) ? `1 ${u} ${v} ${rng4.int(-1000000, 1000000)}` : `2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
      ['大规模高连通', (() => { const n = 1000, m = 1500; const val = rng4.arr(n + 1, -1000000, 1000000); const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); lines.push(rng4.bool(0.65) ? `1 ${u} ${v} ${val[u] - val[v]}` : `2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
      ['大规模极限测试', (() => { const n = 1200, m = 1300; const val = rng4.arr(n + 1, -1000000, 1000000); const lines = []; for (let i = 0; i < m; i++) { const u = rng4.int(1, n), v = rng4.int(1, n); lines.push(rng4.bool(0.6) ? `1 ${u} ${v} ${val[u] - val[v] + (rng4.bool(0.1) ? 1 : 0)}` : `2 ${u} ${v}`); } return `${n} ${m}\n${lines.join('\n')}\n`; })()],
    ]),
  });

  const p5 = makeProblem({
    parentSlug,
    partNo: 5,
    grade: 5,
    title: '五级综合结构：离线区间不同元素数',
    desc: '给定一个长度为 `n` 的正整数数组 `a[1..n]`，以及 `q` 次区间查询 `[l_i, r_i]`（`1 <= i <= q`），每次询问区间 `[l_i, r_i]` 内**不同元素的个数** `ans_i`。\n\n请使用**离线按右端点排序 + 树状数组（BIT）**高效求解，并输出两个整数：所有 `ans_i` 的总和，以及所有 `(i * ans_i)` 的异或和（`i` 从 `1` 开始编号）。',
    input: '第一行两个整数 `n` 和 `q`。\n第二行 `n` 个正整数 `a[1..n]`。\n接下来 `q` 行，每行两个整数 `l_i` 和 `r_i`。',
    output: '一行两个整数，依次表示 `sum(ans_i)` 与 `XOR_{i=1..q} (i * ans_i)`。',
    range: '1 ≤ n ≤ 2000，1 ≤ q ≤ 1500，1 ≤ a[i] ≤ 10^5，1 ≤ l_i ≤ r_i ≤ n。',
    sampleNotes: [
      '三个查询 `[1,3]->2`, `[2,5]->3`, `[1,5]->3`；总和 8；异或 `(1*2)^(2*3)^(3*3) = 2^6^9 = 13`，输出 `{{OUT}}`。',
      '全部元素相等，每个区间不同元素数都是 1；`1^2 = 3`，输出 `{{OUT}}`。',
      '全部元素互不相同，答案即区间长度；输出 `{{OUT}}`。',
      '单元素查询区间 `[1,1]` 答案为 1，输出 `{{OUT}}`。',
    ],
    hints: [
      '将所有查询按**右端点 `r` 从小到大**排序。',
      '维护一个树状数组（BIT）记录“每种元素**最后一次出现**的位置”：从左到右扫描 `pos = 1..n`，若 `a[pos]` 之前在 `last[a[pos]]` 出现过，就在 `last[a[pos]]` 处 `-1`；然后在 `pos` 处 `+1` 并更新 `last[a[pos]] = pos`。',
      '此时对于所有右端点等于 `pos` 的查询 `[l, pos]`，区间 `[l, pos]` 内不同元素的个数恰好就是 `bit.query(pos) - bit.query(l - 1)`！',
    ],
    code: `#include <bits/stdc++.h>
using namespace std;

struct BIT {
    int n;
    vector<int> t;
    BIT(int n) : n(n), t(n + 1, 0) {}
    void add(int i, int delta) {
        for (; i <= n; i += i & -i) t[i] += delta;
    }
    int sum(int i) {
        int s = 0;
        for (; i > 0; i -= i & -i) s += t[i];
        return s;
    }
};

struct Query {
    int l, r, id;
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, q;
    if (!(cin >> n >> q)) return 0;
    vector<int> a(n + 1);
    int mx = 0;
    for (int i = 1; i <= n; i++) {
        cin >> a[i];
        if (a[i] > mx) mx = a[i];
    }
    vector<Query> qs(q);
    for (int i = 0; i < q; i++) {
        cin >> qs[i].l >> qs[i].r;
        qs[i].id = i + 1;
    }
    sort(qs.begin(), qs.end(), [](const Query& x, const Query& y) {
        return x.r < y.r;
    });
    BIT bit(n);
    vector<int> last(mx + 1, 0);
    vector<int> ans(q + 1, 0);
    int cur = 0;
    for (int i = 0; i < q; i++) {
        while (cur < qs[i].r) {
            cur++;
            int v = a[cur];
            if (last[v] != 0) bit.add(last[v], -1);
            bit.add(cur, 1);
            last[v] = cur;
        }
        ans[qs[i].id] = bit.sum(qs[i].r) - bit.sum(qs[i].l - 1);
    }
    long long totalSum = 0;
    long long xorSum = 0;
    for (int i = 1; i <= q; i++) {
        totalSum += ans[i];
        xorSum ^= 1LL * i * ans[i];
    }
    cout << totalSum << " " << xorSum << "\\n";
    return 0;
}`,
    cases: buildCases(5, [
      ['基础三问', '5 3\n1 2 1 3 2\n1 3\n2 5\n1 5\n'],
      ['全部相同', '4 2\n7 7 7 7\n1 4\n2 3\n'],
      ['互不相同', '5 3\n10 20 30 40 50\n1 2\n2 5\n1 5\n'],
      ['单元素', '1 1\n99\n1 1\n'],
    ], [
      ['单点查询', '6 6\n5 1 5 2 5 3\n1 1\n2 2\n3 3\n4 4\n5 5\n6 6\n'],
      ['乱序查询', '8 5\n1 2 3 2 1 4 4 5\n1 8\n3 6\n1 3\n5 8\n2 7\n'],
      ['同一右端点多问', '8 4\n3 1 4 1 5 9 2 6\n1 8\n3 8\n5 8\n8 8\n'],
      ['极大值域1e5', '6 4\n100000 99999 100000 1 99999 50000\n1 3\n2 5\n1 6\n4 6\n'],
      ['重复周期数组', '12 5\n1 2 3 1 2 3 1 2 3 1 2 3\n1 4\n2 6\n4 9\n1 12\n7 8\n'],
      ['小规模随机1', (() => { const n = 25, q = 20; const a = rng5.arr(n, 1, 10); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['小规模随机2', (() => { const n = 40, q = 35; const a = rng5.arr(n, 1, 30); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['中规模高重复', (() => { const n = 150, q = 120; const a = rng5.arr(n, 1, 12); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['中规模全互异', (() => { const n = 200, q = 150; const a = rng5.perm(n); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['中规模随机', (() => { const n = 250, q = 200; const a = rng5.arr(n, 1, 100000); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['大规模随机1', (() => { const n = 600, q = 500; const a = rng5.arr(n, 1, 300); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['大规模随机2', (() => { const n = 1000, q = 800; const a = rng5.arr(n, 1, 100000); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['大规模高重复', (() => { const n = 1200, q = 1000; const a = rng5.arr(n, 1, 20); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['大规模长区间', (() => { const n = 1500, q = 1000; const a = rng5.arr(n, 1, 800); const qs = Array.from({ length: q }, () => { const l = rng5.int(1, 500), r = rng5.int(1000, n); return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['大规模短区间', (() => { const n = 1800, q = 1200; const a = rng5.arr(n, 1, 50000); const qs = Array.from({ length: q }, () => { const l = rng5.int(1, n); const r = Math.min(n, l + rng5.int(0, 30)); return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
      ['大规模极限测试', (() => { const n = 1800, q = 1400; const a = rng5.arr(n, 1, 100000); const qs = Array.from({ length: q }, () => { let l = rng5.int(1, n), r = rng5.int(1, n); if (l > r) { const t = l; l = r; r = t; } return `${l} ${r}`; }); return `${n} ${q}\n${a.join(' ')}\n${qs.join('\n')}\n`; })()],
    ]),
  });

  return [p1, p2, p3, p4, p5];
}

module.exports = function build() {
  return [
    ...g5_1(),
    ...g5_2(),
    ...g5_3(),
    ...g5_4(),
    ...g5_5(),
    ...g5_6(),
    ...g5_7(),
    ...g5_8(),
  ];
};

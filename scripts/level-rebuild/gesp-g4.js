'use strict';

const { makeProblem, makeRng } = require('./lib');

function gridToStr(grid) {
  return grid.join('\n');
}

function makeMatrix(rng, r, c, lo, hi) {
  const rows = [];
  for (let i = 0; i < r; i++) {
    rows.push(rng.arr(c, lo, hi).join(' '));
  }
  return rows.join('\n');
}

function build() {
  const out = [];

  // =========================================================================
  // 1. g4-matrix-1 (多维排序与结构体进阶)
  // =========================================================================
  {
    const rng = makeRng('g4-matrix-1');
    const makeStuCase = (n, lo, hi, fixedRows = []) => {
      const lines = [String(n)];
      const used = new Set();
      for (const row of fixedRows) {
        used.add(row[0]);
        lines.push(row.join(' '));
      }
      while (lines.length - 1 < n) {
        const id = 1000 + rng.int(1, Math.max(200, n * 5));
        if (used.has(id)) continue;
        used.add(id);
        const a = rng.int(lo, hi);
        const b = rng.int(lo, hi);
        lines.push(`${id} ${a} ${b}`);
      }
      return lines.join('\n');
    };
    const makeTieCase = (n) => {
      const lines = [String(n)];
      const ids = rng.shuffle(Array.from({ length: n }, (_, i) => 2001 + i));
      const pool = [[80, 70], [70, 80], [80, 70], [90, 60], [60, 90], [90, 60], [50, 50]];
      for (let i = 0; i < n; i++) {
        const p = pool[rng.int(0, pool.length - 1)];
        lines.push(`${ids[i]} ${p[0]} ${p[1]}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-1', partNo: 1, grade: 4,
      title: '多维排序与结构体进阶：多关键字竞赛排名',
      desc: '信息学全能赛有 `n` 名选手，每位选手有学号 `id`（互不相同）、理论成绩 `a` 和实操成绩 `b`，总分为 `a + b`。\n\n请使用结构体和自定义比较规则进行排序：\n1. 总分 `a + b` 从高到低；\n2. 总分相同时，实操成绩 `b` 从高到低；\n3. 总分与实操成绩都相同时，学号 `id` 从小到大。\n\n名次按“**并列跳过**”规则计算：只有两位选手的**总分 `a + b` 与实操成绩 `b` 完全相同**时才视为并列，名次相同；下一位不同成绩选手的名次等于其排序后的 1-based 位次。请按排序顺序输出每位选手的 `名次 学号 总分 实操成绩`。',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行三个整数 `id a b`，分别表示学号、理论成绩、实操成绩。',
      output: '共 `n` 行，每行四个整数 `rank id total b`，用单个空格隔开。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ id ≤ 10^6`，`0 ≤ a, b ≤ 100`。',
      sampleNotes: [
        '三位选手总分均为 150，实操分分别为 90、80、80，故后两位并列第 2 名。',
        '四人成绩出现两组并列：总分 180 实操 90 的两位并列第 1 名，下一位跳过第 2 名直接为第 3 名。',
        '仅有 1 位选手时名次必为 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

struct Player {
    int id, a, b, total;
};

bool cmp(const Player& x, const Player& y) {
    if (x.total != y.total) return x.total > y.total;
    if (x.b != y.b) return x.b > y.b;
    return x.id < y.id;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<Player> v(n);
    for (int i = 0; i < n; i++) {
        cin >> v[i].id >> v[i].a >> v[i].b;
        v[i].total = v[i].a + v[i].b;
    }
    sort(v.begin(), v.end(), cmp);
    int rank = 1;
    for (int i = 0; i < n; i++) {
        if (i > 0 && (v[i].total != v[i - 1].total || v[i].b != v[i - 1].b)) {
            rank = i + 1;
        }
        cout << rank << ' ' << v[i].id << ' ' << v[i].total << ' ' << v[i].b << '\\n';
    }
    return 0;
}
`,
      hints: [
        '定义结构体 `Player` 保存 `id, a, b, total`，在读入时预先计算 `total = a + b`。',
        '自定义比较函数 `cmp` 依次比较 `total`（降序）、`b`（降序）、`id`（升序）。',
        '并列跳名次技巧：若第 `i` 人与第 `i-1` 人的 `total` 或 `b` 不同，则令 `rank = i + 1`。',
      ],
      cases: [
        ['样例 1：同总分并列跳过', '3\n103 70 80\n101 60 90\n102 70 80'],
        ['样例 2：冠军并列跳至第三名', '4\n205 90 90\n201 90 90\n203 80 80\n202 80 80'],
        ['样例 3：单名选手', '1\n1001 75 88'],
        ['测试点 4：全部零分按学号排序', '5\n105 0 0\n101 0 0\n104 0 0\n102 0 0\n103 0 0'],
        ['测试点 5：全部满分并列第一', '6\n506 100 100\n501 100 100\n504 100 100\n502 100 100\n505 100 100\n503 100 100'],
        ['测试点 6：无并列严格递增', '6\n10 50 50\n20 60 50\n30 60 60\n40 70 60\n50 70 70\n60 80 70'],
        ['测试点 7：小规模密集并列', makeTieCase(15)],
        ['测试点 8：二十人随机成绩', makeStuCase(20, 40, 100)],
        ['测试点 9：五十人多并列', makeTieCase(50)],
        ['测试点 10：百人随机成绩', makeStuCase(100, 0, 100)],
        ['测试点 11：二百人高分区集中', makeStuCase(200, 80, 100)],
        ['测试点 12：三百人全范围随机', makeStuCase(300, 0, 100)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-1-b');
    const makeSchedule = (n, maxT, spanMax) => {
      const lines = [String(n)];
      for (let i = 0; i < n; i++) {
        const s = rng.int(0, maxT);
        const e = s + rng.int(1, spanMax);
        lines.push(`${s} ${e}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-1', partNo: 2, grade: 4,
      title: '多维排序与结构体进阶：日程冲突区间合并',
      desc: '教务处收集了 `n` 条会议室预约日程，每条日程用左闭右开时间段 `[s, e)` 表示（`s < e`）。\n\n如果两条日程存在重叠或首尾相接（即前一条的结束时间 `≥` 后一条的开始时间），它们可以合并为同一段连续占用时段。\n\n请合并所有冲突或相接的日程，第一行输出合并后的时段数量 `k` 与**最长连续占用时长**；接下来 `k` 行按开始时间升序输出合并后的每个时段 `s e`。',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行两个整数 `s e`，表示一条日程的开始与结束时刻。',
      output: '第一行两个整数 `k maxLen`，分别表示合并后时段个数和最长时段长度。\n\n接下来 `k` 行，每行两个整数 `s e`，表示合并后的有序不相交时段。',
      range: '`1 ≤ n ≤ 500`，`0 ≤ s < e ≤ 10^9`。',
      sampleNotes: [
        '`[1,4)` 与 `[2,6)` 合并为 `[1,6)`，`[6,8)` 与其相接继续合并为 `[1,8)`，最长时段为 7；`[10,12)` 独立。',
        '三条完全互不重叠的日程原样按起点排序输出，最长时长为 3。',
        '包含关系 `[2,10)` 完全吞并 `[3,5)` 与 `[6,9)`，合并后只剩 1 段。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

struct Event {
    long long s, e;
};

bool cmp(const Event& a, const Event& b) {
    if (a.s != b.s) return a.s < b.s;
    return a.e < b.e;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<Event> ev(n);
    for (int i = 0; i < n; i++) cin >> ev[i].s >> ev[i].e;
    sort(ev.begin(), ev.end(), cmp);
    vector<Event> merged;
    long long maxLen = 0;
    for (int i = 0; i < n; i++) {
        if (merged.empty() || ev[i].s > merged.back().e) {
            merged.push_back(ev[i]);
        } else if (ev[i].e > merged.back().e) {
            merged.back().e = ev[i].e;
        }
    }
    for (size_t i = 0; i < merged.size(); i++) {
        long long len = merged[i].e - merged[i].s;
        if (len > maxLen) maxLen = len;
    }
    cout << merged.size() << ' ' << maxLen << '\\n';
    for (size_t i = 0; i < merged.size(); i++) {
        cout << merged[i].s << ' ' << merged[i].e << '\\n';
    }
    return 0;
}
`,
      hints: [
        '将日程存为结构体数组 `{s, e}`，先按开始时间 `s` 升序排列。',
        '维护已合并列表 `merged`：若当前 `ev[i].s <= merged.back().e`，说明重叠或相接，更新 `merged.back().e = max(merged.back().e, ev[i].e)`。',
        '注意时刻上限为 `10^9`，时段长度与端点建议用 `long long` 存储。',
      ],
      cases: [
        ['样例 1：重叠与相接连合并', '4\n6 8\n1 4\n10 12\n2 6'],
        ['样例 2：互不重叠乱序', '3\n10 12\n1 3\n5 8'],
        ['样例 3：大区间吞并小区间', '3\n3 5\n2 10\n6 9'],
        ['测试点 4：单条日程', '1\n5 12'],
        ['测试点 5：完全相同重复日程', '5\n4 9\n4 9\n4 9\n4 9\n4 9'],
        ['测试点 6：首尾相接链式全合并', '6\n5 6\n1 2\n4 5\n2 3\n3 4\n6 10'],
        ['测试点 7：大坐标无重叠', '4\n999999990 1000000000\n0 100\n500000000 500000100\n1000 2000'],
        ['测试点 8：同起点不同终点', '6\n5 7\n5 20\n5 6\n5 15\n5 12\n5 8'],
        ['测试点 9：随机稀疏 15 条', makeSchedule(15, 200, 12)],
        ['测试点 10：随机密集 25 条', makeSchedule(25, 40, 15)],
        ['测试点 11：中等混合 50 条', makeSchedule(50, 150, 18)],
        ['测试点 12：百条多段合并', makeSchedule(100, 300, 20)],
        ['测试点 13：二百条大跨度', makeSchedule(200, 1000000, 15000)],
        ['测试点 14：五百条全规模随机', makeSchedule(500, 10000, 80)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-1-c');
    const makeFracs = (n, lo, hi, allowDup = true) => {
      const lines = [String(n)];
      for (let i = 0; i < n; i++) {
        let a = rng.int(lo, hi);
        let b = rng.int(1, hi);
        if (rng.bool(0.35)) b = -b;
        if (!allowDup && a === 0) a = 1;
        lines.push(`${a} ${b}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-1', partNo: 3, grade: 4,
      title: '多维排序与结构体进阶：分数约分去重排序',
      desc: '给定 `n` 个有理数 `p / q`（保证 `q ≠ 0`，分子分母可为负数）。\n\n请你使用结构体表示分数，完成以下操作：\n1. **规范化与约分**：统一保证分母 `q > 0`；若分子 `p = 0`，规范为 `0/1`；否则分子分母同除以 `gcd(|p|, q)`；\n2. **精确排序**：按数值从小到大排序（**严禁使用浮点除法比较**，请使用整数交叉相乘避免精度误差）；\n3. **去重输出**：第一行输出去重后的不同分数个数 `m`，第二行按升序输出这 `m` 个最简分数，格式为 `p/q`，用单个空格隔开。',
      input: '第一行一个整数 `n`。\n\n接下来 `n` 行，每行两个整数 `p q`，表示分数 `p / q`（`q ≠ 0`）。',
      output: '第一行一个整数 `m`，表示不同最简分数的个数。\n\n第二行 `m` 个最简分数 `p/q`，按严格升序排列，用单个空格隔开。',
      range: '`1 ≤ n ≤ 500`，`-10^6 ≤ p, q ≤ 10^6`，`q ≠ 0`。',
      sampleNotes: [
        '`2/4`、`1/2`、`-3/-6` 化简后都是 `1/2`，`-2/4` 化简为 `-1/2`，升序去重后共 2 个分数。',
        '`0/-5` 与 `0/9` 都规范为 `0/1`，排序后位于负数与正数之间。',
        '单个数 `6/-9` 化简并把负号移到分子得 `-2/3`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long gcdLL(long long a, long long b) {
    if (a < 0) a = -a;
    if (b < 0) b = -b;
    while (b != 0) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

struct Frac {
    long long p, q;
    void norm() {
        if (p == 0) {
            q = 1;
            return;
        }
        if (q < 0) {
            p = -p;
            q = -q;
        }
        long long g = gcdLL(p, q);
        p /= g;
        q /= g;
    }
};

bool cmp(const Frac& a, const Frac& b) {
    return a.p * b.q < b.p * a.q;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<Frac> v(n);
    for (int i = 0; i < n; i++) {
        cin >> v[i].p >> v[i].q;
        v[i].norm();
    }
    sort(v.begin(), v.end(), cmp);
    vector<Frac> uniq;
    for (int i = 0; i < n; i++) {
        if (uniq.empty() || !(uniq.back().p == v[i].p && uniq.back().q == v[i].q)) {
            uniq.push_back(v[i]);
        }
    }
    cout << uniq.size() << '\\n';
    for (size_t i = 0; i < uniq.size(); i++) {
        if (i) cout << ' ';
        cout << uniq[i].p << '/' << uniq[i].q;
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '规范化函数顺序：先判断 `p == 0` 直接设 `q = 1`；再把负号统一移到分子；最后除以 `gcd(|p|, q)`。',
        '两个正分母分数 `a.p/a.q` 与 `b.p/b.q` 比较大小，等价于比较 `a.p * b.q` 与 `b.p * a.q`。',
        '因为 `|p|, |q| <= 10^6`，交叉乘积最大 `10^12`，使用 `long long` 不会溢出。',
      ],
      cases: [
        ['样例 1：等价分数去重', '4\n2 4\n-2 4\n1 2\n-3 -6'],
        ['样例 2：含零与负分母', '5\n0 -5\n3 6\n0 9\n-1 3\n2 -4'],
        ['样例 3：单个负分母分数', '1\n6 -9'],
        ['样例 4：正负整数与真假分数', '4\n-10 2\n10 -2\n6 3\n-4 -2'],
        ['测试点 5：全部化简为零', '5\n0 1\n0 -1\n0 999\n0 -42\n0 1000000'],
        ['测试点 6：相邻极近大分数', '4\n999998 999999\n999997 999998\n999999 1000000\n1 1'],
        ['测试点 7：正负对称分数集', '6\n-3 4\n3 4\n-3 -4\n3 -4\n-6 8\n6 -8'],
        ['测试点 8：同分母乱序', '8\n7 12\n-5 12\n1 12\n11 12\n-11 12\n3 12\n0 12\n9 12'],
        ['测试点 9：质数分子分母', '7\n13 17\n17 13\n-13 17\n19 23\n23 19\n-19 -23\n2 3'],
        ['测试点 10：小范围重复密集', makeFracs(20, -6, 6)],
        ['测试点 11：中等范围随机', makeFracs(50, -30, 30)],
        ['测试点 12：百个分数混合', makeFracs(100, -100, 100)],
        ['测试点 13：极近大值交叉乘测试', makeFracs(40, 999900, 1000000, false)],
        ['测试点 14：三百个全范围随机', makeFracs(300, -5000, 5000)],
        ['测试点 15：四百个带符号大数', makeFracs(400, -100000, 100000)],
        ['测试点 16：五百个压测随机', makeFracs(500, -1000000, 1000000)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-1-d');
    const makeConcat = (n, lo, hi) => `${n}\n${rng.arr(n, lo, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g4-matrix-1', partNo: 4, grade: 4,
      title: '多维排序与结构体进阶：拼出最大整数',
      desc: '给定 `n` 个非负整数 `a[1], a[2], ..., a[n]`。\n\n你可以按任意顺序把这些数字的十进制字符串首尾相接，拼成一个尽可能大的整数。\n\n请输出能拼出的最大整数。注意：如果所有输入数字都是 `0`，答案必须输出单个 `0`，不能输出多个前导零。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个非负整数，用单个空格隔开。',
      output: '一行一个字符串，表示能够拼出的最大整数。',
      range: '`1 ≤ n ≤ 1000`，`0 ≤ a[i] ≤ 10^9`。',
      sampleNotes: [
        '`9`、`5`、`34`、`3`、`30` 拼接为 `9534330`，注意 `3` 必须排在 `30` 前面。',
        '`12` 与 `121` 拼接：`12121 > 12112`，因此 `12` 排在前面。',
        '全为 `0` 时只能输出单个 `0`。',
        '相同前缀且长度不等时，直接比较 `x + y > y + x` 即可确定唯一最优相对顺序。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

bool cmp(const string& a, const string& b) {
    return a + b > b + a;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<string> v(n);
    for (int i = 0; i < n; i++) cin >> v[i];
    sort(v.begin(), v.end(), cmp);
    if (v[0] == "0") {
        cout << "0\\n";
        return 0;
    }
    for (int i = 0; i < n; i++) cout << v[i];
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '如果直接按字典序降序排列会出错，例如 `"30" > "3"`，但 `"330" > "303"`。',
        '正确的自定义比较规则是 `a + b > b + a`，该关系满足严格弱序，可直接传给 `std::sort`。',
        '排序后如果最大值 `v[0] == "0"`，说明所有数都是 `0`，直接输出 `"0"` 避免输出 `"000"`。',
      ],
      cases: [
        ['样例 1：经典前缀陷阱', '5\n3 30 34 5 9'],
        ['样例 2：12 与 121', '2\n121 12'],
        ['样例 3：全零特判', '4\n0 0 0 0'],
        ['样例 4：混合长度前缀', '4\n830 8308 8308 83'],
        ['测试点 5：单个零', '1\n0'],
        ['测试点 6：单个极大值', '1\n1000000000'],
        ['测试点 7：九与零交替', '6\n0 9 0 90 909 9'],
        ['测试点 8：432 与 43243', '2\n432 43243'],
        ['测试点 9：824 族前缀', '5\n824 938 1399 5607 8247'],
        ['测试点 10：全为 1 的不同长度', '6\n1 11 111 10 101 110'],
        ['测试点 11：随机小数字 15 个', makeConcat(15, 0, 99)],
        ['测试点 12：随机 30 个含零', makeConcat(30, 0, 999)],
        ['测试点 13：同前缀族 40 个', `${40}\n${Array.from({ length: 40 }, () => rng.pick(['5', '50', '55', '54', '56', '505', '550', '554', '556'])).join(' ')}`],
        ['测试点 14：百个数全范围', makeConcat(100, 0, 100000)],
        ['测试点 15：二百个数大值', makeConcat(200, 100000, 1000000000)],
        ['测试点 16：四百个数混合', makeConcat(400, 0, 10000000)],
        ['测试点 17：七百个数随机', makeConcat(700, 0, 100000000)],
        ['测试点 18：千个数压测', makeConcat(1000, 1, 1000000000)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-1-e');
    const makeTasks = (n, dMax, wMax) => {
      const ds = rng.arr(n, 1, dMax);
      const ws = rng.arr(n, 1, wMax);
      return `${n}\n${ds.join(' ')}\n${ws.join(' ')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-1', partNo: 5, grade: 4,
      title: '多维排序与结构体进阶：截止期限罚金调度',
      desc: '实验室有 `n` 个需要执行的任务，每个任务都恰好耗时 1 个时间段。第 `i` 个任务的截止时间是 `d[i]`（即若能安排在第 `1, 2, ..., d[i]` 中的某一个空余时间段完成，则不算逾期）；若逾期未能按时完成，将产生罚金 `w[i]`。\n\n同一时间段最多只能执行 1 个任务。请你合理安排任务顺序，使得**总罚金最小**。第一行输出最小总罚金，第二行输出能够按时完成的任务数量。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个正整数 `d[1] ... d[n]`，表示每个任务的截止时间。\n\n第三行 `n` 个正整数 `w[1] ... w[n]`，表示每个任务的逾期罚金。',
      output: '第一行一个整数，表示最小总罚金。\n\n第二行一个整数，表示按时完成的任务数量。',
      range: '`1 ≤ n ≤ 2000`，`1 ≤ d[i] ≤ n`，`1 ≤ w[i] ≤ 10^9`。',
      sampleNotes: [
        '最优安排：第 1 时段做任务 3（罚金 27），第 2 时段做任务 1（罚金 100），任务 2 与任务 4 逾期，最小总罚金为 `19 + 25 = 44`，按时完成 2 个任务。',
        '所有任务截止时间都为 1，只能保住罚金最高的任务。',
        '截止时间各不相同，所有任务都能按时完成，总罚金为 0。',
        '多任务竞争相同截止区间时，优先按罚金降序抢占最晚可用空位。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

struct Task {
    int d;
    long long w;
};

bool cmp(const Task& a, const Task& b) {
    if (a.w != b.w) return a.w > b.w;
    return a.d < b.d;
}

int fa[2005];
int findSlot(int x) {
    if (fa[x] == x) return x;
    return fa[x] = findSlot(fa[x]);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    vector<Task> t(n);
    int maxD = 0;
    for (int i = 0; i < n; i++) {
        cin >> t[i].d;
        if (t[i].d > maxD) maxD = t[i].d;
    }
    for (int i = 0; i < n; i++) cin >> t[i].w;
    sort(t.begin(), t.end(), cmp);
    for (int i = 0; i <= maxD; i++) fa[i] = i;
    long long penalty = 0;
    int done = 0;
    for (int i = 0; i < n; i++) {
        int slot = findSlot(min(t[i].d, maxD));
        if (slot > 0) {
            done++;
            fa[slot] = findSlot(slot - 1);
        } else {
            penalty += t[i].w;
        }
    }
    cout << penalty << '\\n' << done << '\\n';
    return 0;
}
`,
      hints: [
        '贪心策略：罚金越高的任务越应该优先保住；将任务按罚金 `w` 从高到低排序。',
        '为了给后续截止时间更紧的任务留出空间，每个任务应尽量安排在 `≤ d[i]` 的**最晚**空闲时段。',
        '可以用数组标记或并查集（`fa[slot] = find(slot - 1)`）快速找到 `≤ d[i]` 的最大空闲时段；找不到则计入罚金。',
      ],
      cases: [
        ['样例 1：经典四人调度', '4\n2 1 2 1\n100 19 27 25'],
        ['样例 2：全挤在第 1 天', '4\n1 1 1 1\n10 50 30 20'],
        ['样例 3：全员可按时完成', '5\n5 4 3 2 1\n10 20 30 40 50'],
        ['样例 4：七任务经典案例', '7\n4 2 4 3 1 4 6\n70 60 50 40 30 20 10'],
        ['测试点 5：单任务', '1\n1\n999999999'],
        ['测试点 6：双任务同截止', '2\n1 1\n1000000000 999999999'],
        ['测试点 7：罚金相同竞争槽位', '6\n2 2 2 3 3 3\n50 50 50 50 50 50'],
        ['测试点 8：大罚金防溢出', '5\n2 2 2 2 2\n1000000000 1000000000 1000000000 1000000000 1000000000'],
        ['测试点 9：紧缩截止时间', makeTasks(15, 5, 1000)],
        ['测试点 10：宽松截止时间', makeTasks(20, 20, 1000)],
        ['测试点 11：随机 30 任务', makeTasks(30, 15, 5000)],
        ['测试点 12：随机 50 任务', makeTasks(50, 25, 10000)],
        ['测试点 13：百任务密集截止', makeTasks(100, 30, 100000)],
        ['测试点 14：二百任务随机', makeTasks(200, 120, 1000000)],
        ['测试点 15：五百任务大罚金', makeTasks(500, 200, 100000000)],
        ['测试点 16：八百任务随机', makeTasks(800, 400, 1000000000)],
        ['测试点 17：千任务极端冲突', makeTasks(1000, 250, 1000000000)],
        ['测试点 18：一千二百任务', makeTasks(1200, 600, 1000000000)],
        ['测试点 19：全截止为 1 压测', `1600\n${Array(1600).fill(1).join(' ')}\n${rng.arr(1600, 100000000, 1000000000).join(' ')}`],
        ['测试点 20：一千六百任务压测', makeTasks(1600, 1000, 1000000000)],
      ],
    }));
  }

  // =========================================================================
  // 2. g4-matrix-2 (递推与记忆化进阶)
  // =========================================================================
  {
    const rng = makeRng('g4-matrix-2');
    const makeTri = (n, blockedProb = 0.2, extra = []) => {
      const blocks = new Set(extra.map(([r, c]) => `${r},${c}`));
      for (let i = 1; i <= n; i++) {
        for (let j = 0; j <= i; j++) {
          if (i === 0 && j === 0) continue;
          if (rng.bool(blockedProb)) blocks.add(`${i},${j}`);
        }
      }
      blocks.delete('0,0');
      const arr = Array.from(blocks).map((s) => s.split(',').join(' '));
      return `${n} ${arr.length}` + (arr.length ? '\n' + arr.join('\n') : '');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-2', partNo: 1, grade: 4,
      title: '递推与记忆化进阶：杨辉三角斜线路径',
      desc: '一个杨辉三角共有 `n + 1` 行（行号 `0` 到 `n`），第 `i` 行有 `i + 1` 个格子，列号 `0` 到 `i`。\n\n一只小虫从顶端 `(0, 0)` 出发，每一步只能沿着斜线向**左下** `(i + 1, j)` 或**右下** `(i + 1, j + 1)` 移动。三角中存在 `m` 个障碍格，小虫不能踏入任何障碍格。\n\n请你用递推计算小虫从顶端到达**最后一行（第 `n` 行）所有非障碍格子**的路径总数，结果对 `1000000007` 取模。',
      input: '第一行两个整数 `n m`，表示三角最后一行行号为 `n`，有 `m` 个障碍格。\n\n接下来 `m` 行，每行两个整数 `r c`（`0 ≤ r ≤ n`, `0 ≤ c ≤ r`），表示一个障碍格的坐标（可能有重复，保证 `(0,0)` 不是障碍）。',
      output: '一行一个整数，表示到达第 `n` 行任意可行格子的路径总数对 `1000000007` 取模后的结果。',
      range: '`0 ≤ n ≤ 1000`，`0 ≤ m ≤ 2000`。',
      sampleNotes: [
        '没有障碍时，杨辉三角第 3 行元素为 `1 3 3 1`，路径总数为 `2^3 = 8`。',
        '挡住 `(1, 0)` 后，只能先走到 `(1, 1)` 再向下走，第 2 行只能到 `(2,1)` 与 `(2,2)` 各 1 条，共 2 条。',
        '第 2 行三个格子全部被堵死时，无法到达最后一行，输出 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MOD = 1000000007;
bool blocked[1005][1005];
int dp[1005][1005];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    for (int i = 0; i < m; i++) {
        int r, c;
        cin >> r >> c;
        if (r >= 0 && r <= n && c >= 0 && c <= r) blocked[r][c] = true;
    }
    dp[0][0] = blocked[0][0] ? 0 : 1;
    for (int i = 1; i <= n; i++) {
        for (int j = 0; j <= i; j++) {
            if (blocked[i][j]) {
                dp[i][j] = 0;
                continue;
            }
            long long val = 0;
            if (j > 0) val += dp[i - 1][j - 1];
            if (j <= i - 1) val += dp[i - 1][j];
            dp[i][j] = (int)(val % MOD);
        }
    }
    long long ans = 0;
    for (int j = 0; j <= n; j++) {
        ans = (ans + dp[n][j]) % MOD;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '状态定义：`dp[i][j]` 表示从 `(0, 0)` 走到 `(i, j)` 的合法路径数。',
        '若 `(i, j)` 是障碍则 `dp[i][j] = 0`；否则由上一行的左上 `(i-1, j-1)` 和右上 `(i-1, j)` 累加而来。',
        '每次相加后对 `1000000007` 取模；最终答案是 `dp[n][0] + dp[n][1] + ... + dp[n][n]` 之和再取模。',
      ],
      cases: [
        ['样例 1：无障碍第 3 行', '3 0'],
        ['样例 2：挡住一个分支', '2 1\n1 0'],
        ['测试点 3：整行封死无路', '2 3\n2 0\n2 1\n2 2'],
        ['测试点 4：零行起点即终点', '0 0'],
        ['测试点 5：单步无障碍', '1 0'],
        ['测试点 6：单步封死两边', '1 2\n1 0\n1 1'],
        ['测试点 7：重复障碍坐标', '4 4\n2 1\n2 1\n1 0\n1 0'],
        ['测试点 8：无障碍 30 行取模测试', '30 0'],
        ['测试点 9：小规模随机障碍', makeTri(12, 0.25)],
        ['测试点 10：中等随机障碍', makeTri(40, 0.15)],
        ['测试点 11：百行稀疏障碍', makeTri(100, 0.05)],
        ['测试点 12：无障碍千行压测', '1000 0'],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-2-b');
    out.push(makeProblem({
      parentSlug: 'g4-matrix-2', partNo: 2, grade: 4,
      title: '递推与记忆化进阶：过河卒避马路径',
      desc: '棋盘上点 `A(0, 0)` 有一个卒，需要走到目标点 `B(n, m)`。卒每一步只能**向下** `(x + 1, y)` 或**向右** `(x, y + 1)` 移动一格。\n\n同时棋盘上的点 `C(hx, hy)` 有一匹对方的马，该马**所在位置**以及它**一步能跳到的所有位置**（最多 8 个“日”字格）均为禁区，卒不能进入任何禁区。\n\n请计算卒从 `A` 安全走到 `B` 的不同路径条数（保证答案不超过 `2^63 - 1`）。',
      input: '一行四个整数 `n m hx hy`，分别表示终点坐标 `(n, m)` 和马的坐标 `(hx, hy)`。',
      output: '一行一个整数，表示合法路径总数。',
      range: '`1 ≤ n, m ≤ 20`，`0 ≤ hx ≤ n`，`0 ≤ hy ≤ m`。',
      sampleNotes: [
        '经典 6×6 棋盘、马在 `(3, 3)`，共有 6 条安全路径。',
        '马恰好站在起点 `(0, 0)` 上，卒寸步难行，输出 0。',
        '马站在 `(2, 2)` 时，终点 `(4, 4)` 没有被直接封住，仍有 4 条绕行路径。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int DX[9] = {0, -2, -2, -1, -1, 1, 1, 2, 2};
const int DY[9] = {0, -1, 1, -2, 2, -2, 2, -1, 1};

bool ban[25][25];
long long dp[25][25];

int main() {
    int n, m, hx, hy;
    if (!(cin >> n >> m >> hx >> hy)) return 0;
    for (int k = 0; k < 9; k++) {
        int x = hx + DX[k], y = hy + DY[k];
        if (x >= 0 && x <= n && y >= 0 && y <= m) ban[x][y] = true;
    }
    for (int i = 0; i <= n; i++) {
        for (int j = 0; j <= m; j++) {
            if (ban[i][j]) {
                dp[i][j] = 0;
                continue;
            }
            if (i == 0 && j == 0) dp[i][j] = 1;
            else {
                long long v = 0;
                if (i > 0) v += dp[i - 1][j];
                if (j > 0) v += dp[i][j - 1];
                dp[i][j] = v;
            }
        }
    }
    cout << dp[n][m] << '\\n';
    return 0;
}
`,
      hints: [
        '用偏移数组列出马的 9 个控制点（自身 + 8 个“日”字方向），越界坐标忽略即可。',
        '状态转移：`dp[i][j] = dp[i-1][j] + dp[i][j-1]`；若 `(i, j)` 被马控制则强制 `dp[i][j] = 0`。',
        '路径数最大可达 `C(40, 20) ≈ 1.37 × 10^11`，必须使用 `long long`。',
      ],
      cases: [
        ['样例 1：经典 6x6 马在 (3,3)', '6 6 3 3'],
        ['样例 2：马封住起点', '4 4 0 0'],
        ['样例 3：马在中心 4x4', '4 4 2 2'],
        ['测试点 4：马封住终点', '5 5 5 5'],
        ['测试点 5：最小棋盘无阻挡', '1 1 0 1'],
        ['测试点 6：狭长 1x20 棋盘', '1 20 1 10'],
        ['测试点 7：10x10 角落马', '10 10 0 10'],
        ['测试点 8：8x8 马在 (4,4)', '8 8 4 4'],
        ['测试点 9：12x12 随机马', `12 12 ${rng.int(2, 10)} ${rng.int(2, 10)}`],
        ['测试点 10：15x15 马在中心', '15 15 7 7'],
        ['测试点 11：16x14 随机马', `16 14 ${rng.int(3, 13)} ${rng.int(3, 11)}`],
        ['测试点 12：18x18 随机马', `18 18 ${rng.int(4, 14)} ${rng.int(4, 14)}`],
        ['测试点 13：20x20 角落马接近最大', '20 20 0 20'],
        ['测试点 14：20x20 马在中心', '20 20 10 10'],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-2-c');
    const makeBoard = (n, p) => {
      let r1 = '', r2 = '';
      for (let i = 0; i < n; i++) {
        r1 += rng.bool(p) ? '#' : '.';
        r2 += rng.bool(p) ? '#' : '.';
      }
      return `${n}\n${r1}\n${r2}`;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-2', partNo: 3, grade: 4,
      title: '递推与记忆化进阶：带坏块长廊铺砖',
      desc: '一条 `2 × n` 的长廊地板上，`.` 表示完好需要铺砖的格子，`#` 表示损坏无需铺砖（也不能被覆盖）的格子。\n\n你拥有无限多的 `1 × 1` 小方砖和 `1 × 2` 长条砖（可横放也可竖放）。请计算恰好铺满所有完好格子的方案总数（坏块留空即可），结果对 `1000000007` 取模。',
      input: '第一行一个整数 `n`。\n\n接下来两行，每行一个长度为 `n` 的字符串，由 `.` 和 `#` 组成。',
      output: '一行一个整数，表示合法铺砖方案数对 `1000000007` 取模后的结果。',
      range: '`1 ≤ n ≤ 1000`。',
      sampleNotes: [
        '`2 × 2` 无坏块：可全用 1×1（1 种）、一竖配两小（2 种）、两竖（1 种）、一横配两小（2 种）、两横（1 种），共 7 种。',
        '中间有坏块分隔成两个独立的 `2×1` 列，每列 2 种（两小或一竖），共 `2 × 2 = 4` 种。',
        '全部为坏块时，只有“什么都不放”这 1 种合法方案。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MOD = 1000000007;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    string s[2];
    cin >> s[0] >> s[1];
    long long dp[4] = {0, 0, 0, 0};
    dp[0] = 1; // mask: bits already occupied in current col by horizontal tiles from prev col
    for (int col = 0; col < n; col++) {
        int bad = 0;
        if (s[0][col] == '#') bad |= 1;
        if (s[1][col] == '#') bad |= 2;
        long long ndp[4] = {0, 0, 0, 0};
        for (int pre = 0; pre < 4; pre++) {
            if (dp[pre] == 0) continue;
            if (pre & bad) continue;
            int occ = pre | bad;
            int need = 3 ^ occ;
            // Option 1: fill all 'need' with 1x1 tiles, no overhang
            ndp[0] = (ndp[0] + dp[pre]) % MOD;
            // Option 2: place a vertical 1x2 tile if both rows empty
            if (need == 3) {
                ndp[0] = (ndp[0] + dp[pre]) % MOD;
                // Place horizontal tile(s) protruding into col+1
                ndp[1] = (ndp[1] + dp[pre]) % MOD; // top row horizontal, bottom 1x1
                ndp[2] = (ndp[2] + dp[pre]) % MOD; // bottom row horizontal, top 1x1
                ndp[3] = (ndp[3] + dp[pre]) % MOD; // both rows horizontal
            } else if (need == 1) {
                ndp[1] = (ndp[1] + dp[pre]) % MOD; // top row horizontal
            } else if (need == 2) {
                ndp[2] = (ndp[2] + dp[pre]) % MOD; // bottom row horizontal
            }
        }
        for (int k = 0; k < 4; k++) dp[k] = ndp[k];
    }
    cout << dp[0] << '\\n';
    return 0;
}
`,
      hints: [
        '使用轮廓线/状态压缩 DP：`dp[col][mask]` 表示处理完前 `col` 列后，第 `col` 列伸出横砖占用下一列行的位掩码 `mask ∈ {0,1,2,3}`。',
        '若 `pre & bad != 0` 则前一列的横砖撞上坏块，状态非法；否则当前列真正需要填补的空位为 `need = 3 ^ (pre | bad)`。',
        '枚举 `need` 的填法：全用 `1×1`、竖放 `1×2`（仅 `need==3`）、或把部分空位向右横放 `1×2` 转移到下一列；最后答案为 `dp[n][0]`。',
      ],
      cases: [
        ['样例 1：2x2 全完好', '2\n..\n..'],
        ['样例 2：中间坏块阻隔', '3\n.#.\n.#.'],
        ['样例 3：全部是坏块', '3\n###\n###'],
        ['样例 4：单列完好', '1\n.\n.'],
        ['测试点 5：单列半坏', '1\n.\n#'],
        ['测试点 6：错位坏块', '4\n.#..\n..#.'],
        ['测试点 7：2x3 无坏块', '3\n...\n...'],
        ['测试点 8：上方整行损坏', '6\n######\n......'],
        ['测试点 9：交错障碍棋盘', '8\n.#.#.#.#\n#.#.#.#.'],
        ['测试点 10：无坏块 10 列', '10\n..........\n..........'],
        ['测试点 11：随机 15 列稀疏坏块', makeBoard(15, 0.2)],
        ['测试点 12：随机 25 列中等坏块', makeBoard(25, 0.3)],
        ['测试点 13：随机 50 列', makeBoard(50, 0.2)],
        ['测试点 14：无坏块 100 列取模', `100\n${'.'.repeat(100)}\n${'.'.repeat(100)}`],
        ['测试点 15：三百列随机坏块', makeBoard(300, 0.15)],
        ['测试点 16：千列全完好压测', `1000\n${'.'.repeat(1000)}\n${'.'.repeat(1000)}`],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-2-d');
    const makeSnake = (r, c) => {
      let val = 1;
      const rows = [];
      for (let i = 0; i < r; i++) {
        const row = [];
        for (let j = 0; j < c; j++) row.push(val++);
        if (i % 2 === 1) row.reverse();
        rows.push(row.join(' '));
      }
      return `${r} ${c}\n${rows.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-2', partNo: 4, grade: 4,
      title: '递推与记忆化进阶：矩阵最长递增路径',
      desc: '给定一个 `r × c` 的整数矩阵。你可以从任意一个格子出发，每次向上、下、左、右四个相邻方向移动一步，并且目标格子的数值必须**严格大于**当前格子的数值。\n\n请你使用**记忆化搜索（DFS + 备忘录）**求出矩阵中最长严格递增路径所包含的格子数量。',
      input: '第一行两个整数 `r c`。\n\n接下来 `r` 行，每行 `c` 个整数，表示矩阵中的数值。',
      output: '一行一个整数，表示最长严格递增路径的长度（格子数）。',
      range: '`1 ≤ r, c ≤ 60`，`-10^9 ≤ a[i][j] ≤ 10^9`。',
      sampleNotes: [
        '最长递增路径为 `1 → 2 → 6 → 9`，共 4 个格子。',
        '所有格子数值相等时无法移动，只能停留在起点，长度为 1。',
        '蛇形递增 `1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9` 走遍全图。',
        '单格矩阵的最长路径长度为 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int DX[4] = {-1, 1, 0, 0};
const int DY[4] = {0, 0, -1, 1};
int r, c;
int a[65][65];
int memo[65][65];

int dfs(int x, int y) {
    if (memo[x][y] != 0) return memo[x][y];
    int best = 1;
    for (int d = 0; d < 4; d++) {
        int nx = x + DX[d], ny = y + DY[d];
        if (nx >= 0 && nx < r && ny >= 0 && ny < c && a[nx][ny] > a[x][y]) {
            int cand = 1 + dfs(nx, ny);
            if (cand > best) best = cand;
        }
    }
    return memo[x][y] = best;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    if (!(cin >> r >> c)) return 0;
    for (int i = 0; i < r; i++)
        for (int j = 0; j < c; j++)
            cin >> a[i][j];
    int ans = 0;
    for (int i = 0; i < r; i++) {
        for (int j = 0; j < c; j++) {
            int v = dfs(i, j);
            if (v > ans) ans = v;
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '由于每一步都要求数值严格递增，转移关系天然构成一个有向无环图（DAG），无需 `visited` 数组也不会成环。',
        '定义 `memo[x][y]` 表示以 `(x, y)` 为起点的最长递增路径长度，初始为 0 表示未计算。',
        '对每个格子记忆化递归调用 `dfs(i, j)`，总时间复杂度仅为 `O(r × c)`。',
      ],
      cases: [
        ['样例 1：经典 3x3 递增路径', '3 3\n9 9 4\n6 6 8\n2 1 1'],
        ['样例 2：全相同无法移动', '3 3\n5 5 5\n5 5 5\n5 5 5'],
        ['样例 3：3x3 蛇形全图递增', makeSnake(3, 3)],
        ['样例 4：单格矩阵', '1 1\n42'],
        ['测试点 5：单行递增', '1 6\n1 2 3 4 5 6'],
        ['测试点 6：单列递减', '6 1\n9\n7\n5\n3\n1\n-1'],
        ['测试点 7：含极大负值边界', '2 2\n-1000000000 1000000000\n0 -500000000'],
        ['测试点 8：4x4 盘旋上升', makeSnake(4, 4)],
        ['测试点 9：5x5 随机小值', `5 5\n${makeMatrix(rng, 5, 5, 1, 10)}`],
        ['测试点 10：8x8 随机矩阵', `8 8\n${makeMatrix(rng, 8, 8, -20, 20)}`],
        ['测试点 11：10x10 蛇形长链', makeSnake(10, 10)],
        ['测试点 12：12x12 随机大值', `12 12\n${makeMatrix(rng, 12, 12, 1, 100)}`],
        ['测试点 13：15x15 重复密集', `15 15\n${makeMatrix(rng, 15, 15, 1, 6)}`],
        ['测试点 14：20x20 蛇形链', makeSnake(20, 20)],
        ['测试点 15：25x25 随机', `25 25\n${makeMatrix(rng, 25, 25, 1, 500)}`],
        ['测试点 16：30x30 蛇形链', makeSnake(30, 30)],
        ['测试点 17：40x40 随机', `40 40\n${makeMatrix(rng, 40, 40, -1000, 1000)}`],
        ['测试点 18：45x45 蛇形全图长链压测', makeSnake(45, 45)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-2-e');
    const makePeak = (r, c) => {
      const rows = [];
      for (let i = 0; i < r; i++) {
        const row = [];
        for (let j = 0; j < c; j++) {
          const dist = Math.abs(i - r / 2) + Math.abs(j - c / 2);
          row.push(Math.max(1, Math.round(100 - dist * 3 + rng.int(-2, 2))));
        }
        rows.push(row.join(' '));
      }
      return `${r} ${c}\n${rows.join('\n')}`;
    };
    const makeRevSnake = (r, c) => {
      let val = r * c;
      const rows = [];
      for (let i = 0; i < r; i++) {
        const row = [];
        for (let j = 0; j < c; j++) row.push(val--);
        if (i % 2 === 1) row.reverse();
        rows.push(row.join(' '));
      }
      return `${r} ${c}\n${rows.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-2', partNo: 5, grade: 4,
      title: '递推与记忆化进阶：滑雪坡最长下降与最低起点',
      desc: '给定一个 `r × c` 的滑雪场高度矩阵 `h[i][j]`。滑雪者可以从任意一个格子出发，每次只能滑向上、下、左、右相邻且高度**严格低于**当前格子的位置。\n\n请你求出：\n1. 最长下降滑行路径包含的格子数量 `maxLen`；\n2. 在所有能够滑出长度恰好为 `maxLen` 的起点格子中，**高度最小的起点高度** `minStartH`。',
      input: '第一行两个整数 `r c`。\n\n接下来 `r` 行，每行 `c` 个整数，表示各点海拔高度。',
      output: '一行两个整数 `maxLen minStartH`，用单个空格隔开。',
      range: '`1 ≤ r, c ≤ 60`，`0 ≤ h[i][j] ≤ 10^6`。',
      sampleNotes: [
        '最长下降路径长度 25（25→24→…→1），起点高度唯一为 25。',
        '存在两条长度均为 3 的下降路径：分别从高度 10 与高度 8 出发，最低起点高度为 8。',
        '全平坦地形长度均为 1，最低起点高度就是最小值 5。',
        '单格高度为 7 时输出 `1 7`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int DX[4] = {-1, 1, 0, 0};
const int DY[4] = {0, 0, -1, 1};
int r, c;
int h[65][65];
int memo[65][65];

int dfs(int x, int y) {
    if (memo[x][y] != 0) return memo[x][y];
    int best = 1;
    for (int d = 0; d < 4; d++) {
        int nx = x + DX[d], ny = y + DY[d];
        if (nx >= 0 && nx < r && ny >= 0 && ny < c && h[nx][ny] < h[x][y]) {
            int cand = 1 + dfs(nx, ny);
            if (cand > best) best = cand;
        }
    }
    return memo[x][y] = best;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    if (!(cin >> r >> c)) return 0;
    for (int i = 0; i < r; i++)
        for (int j = 0; j < c; j++)
            cin >> h[i][j];
    int maxLen = 0, minStart = 0;
    for (int i = 0; i < r; i++) {
        for (int j = 0; j < c; j++) {
            int len = dfs(i, j);
            if (len > maxLen) {
                maxLen = len;
                minStart = h[i][j];
            } else if (len == maxLen && h[i][j] < minStart) {
                minStart = h[i][j];
            }
        }
    }
    cout << maxLen << ' ' << minStart << '\\n';
    return 0;
}
`,
      hints: [
        '与最长递增路径相同，记忆化 DFS 求出每个起点 `(i, j)` 的最长**下降**路径长度 `memo[i][j]`。',
        '扫描所有格子更新最优解：发现更长的 `len > maxLen` 时同时重置 `minStart = h[i][j]`。',
        '当 `len == maxLen` 时，用 `minStart = min(minStart, h[i][j])` 取最小起点高度。',
      ],
      cases: [
        ['样例 1：经典 5x5 螺旋雪坡', '5 5\n1 2 3 4 5\n16 17 18 19 6\n15 24 25 20 7\n14 23 22 21 8\n13 12 11 10 9'],
        ['样例 2：多条最长路径比较起点', '2 3\n10 5 1\n8 3 0'],
        ['样例 3：全平坦雪地', '2 3\n5 5 5\n5 5 5'],
        ['样例 4：单格雪坡', '1 1\n7'],
        ['测试点 5：双峰对称地形', '3 5\n10 5 1 5 12\n9 4 0 4 11\n8 3 0 3 10'],
        ['测试点 6：高低谷交替', '3 3\n100 1 90\n2 80 3\n70 4 60'],
        ['测试点 7：单行折返', '1 6\n5 3 1 8 6 2'],
        ['测试点 8：4x4 逆蛇形', makeRevSnake(4, 4)],
        ['测试点 9：6x6 随机高度', `6 6\n${makeMatrix(rng, 6, 6, 0, 20)}`],
        ['测试点 10：8x8 山峰坡地', makePeak(8, 8)],
        ['测试点 11：10x10 随机重复高密度', `10 10\n${makeMatrix(rng, 10, 10, 1, 8)}`],
        ['测试点 12：12x12 山峰坡地', makePeak(12, 12)],
        ['测试点 13：15x15 大高度差', `15 15\n${makeMatrix(rng, 15, 15, 0, 100000)}`],
        ['测试点 14：18x18 逆蛇形', makeRevSnake(18, 18)],
        ['测试点 15：20x20 随机', `20 20\n${makeMatrix(rng, 20, 20, 0, 1000)}`],
        ['测试点 16：25x25 山峰', makePeak(25, 25)],
        ['测试点 17：30x30 逆蛇形', makeRevSnake(30, 30)],
        ['测试点 18：35x35 随机高值', `35 35\n${makeMatrix(rng, 35, 35, 0, 1000000)}`],
        ['测试点 19：40x40 重复密集', `40 40\n${makeMatrix(rng, 40, 40, 0, 15)}`],
        ['测试点 20：42x42 综合压测', makePeak(42, 42)],
      ],
    }));
  }

  // =========================================================================
  // 3. g4-matrix-3 (二维前缀与差分进阶)
  // =========================================================================
  {
    const rng = makeRng('g4-matrix-3');
    const makePrefQ = (n, m, lo, hi, q) => {
      const lines = [`${n} ${m} ${q}`];
      lines.push(makeMatrix(rng, n, m, lo, hi));
      for (let i = 0; i < q; i++) {
        let x1 = rng.int(1, n), x2 = rng.int(1, n);
        let y1 = rng.int(1, m), y2 = rng.int(1, m);
        if (x1 > x2) { const t = x1; x1 = x2; x2 = t; }
        if (y1 > y2) { const t = y1; y1 = y2; y2 = t; }
        lines.push(`${x1} ${y1} ${x2} ${y2}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-3', partNo: 1, grade: 4,
      title: '二维前缀与差分进阶：子矩形多查询求和',
      desc: '给定一个 `n × m` 的整数矩阵（行列下标从 `1` 开始），随后有 `q` 次查询。\n\n每次查询给出左上角 `(x1, y1)` 和右下角 `(x2, y2)`，请使用二维前缀和在 `O(1)` 时间内回答该子矩形内所有元素的总和。',
      input: '第一行三个整数 `n m q`。\n\n接下来 `n` 行，每行 `m` 个整数，表示矩阵。\n\n接下来 `q` 行，每行四个整数 `x1 y1 x2 y2`（`1 ≤ x1 ≤ x2 ≤ n`, `1 ≤ y1 ≤ y2 ≤ m`）。',
      output: '共 `q` 行，每行一个整数，表示对应子矩形的元素和。',
      range: '`1 ≤ n, m ≤ 60`，`1 ≤ q ≤ 500`，`-10^6 ≤ a[i][j] ≤ 10^6`。',
      sampleNotes: [
        '整张 `2×3` 矩阵元素和为 21；第 2 行前两列之和为 `4+5=9`。',
        '单格查询直接返回该格自身数值，含负数也要准确求和。',
        '矩形退化为单行或单列时同样适用容斥公式。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long s[65][65];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m, q;
    if (!(cin >> n >> m >> q)) return 0;
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= m; j++) {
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
        '预处理二维前缀和 `s[i][j]` 表示从 `(1,1)` 到 `(i,j)` 的矩形和，公式为 `s[i-1][j] + s[i][j-1] - s[i-1][j-1] + a[i][j]`。',
        '查询 `(x1, y1) ~ (x2, y2)` 使用容斥公式 `s[x2][y2] - s[x1-1][y2] - s[x2][y1-1] + s[x1-1][y1-1]`。',
        '矩阵元素绝对值较大时，使用 `long long` 存储前缀和避免溢出。',
      ],
      cases: [
        ['样例 1：2x3 基础查询', '2 3 2\n1 2 3\n4 5 6\n1 1 2 3\n2 1 2 2'],
        ['样例 2：含负数单格查询', '2 2 3\n-5 10\n3 -7\n1 1 1 1\n2 2 2 2\n1 1 2 2'],
        ['样例 3：单行单列退化查询', '3 3 3\n1 2 3\n4 5 6\n7 8 9\n1 2 3 2\n2 1 2 3\n3 3 3 3'],
        ['测试点 4：1x1 最小矩阵', '1 1 1\n-1000000\n1 1 1 1'],
        ['测试点 5：全零矩阵', '4 4 4\n0 0 0 0\n0 0 0 0\n0 0 0 0\n0 0 0 0\n1 1 4 4\n2 2 3 3\n1 3 2 4\n4 1 4 4'],
        ['测试点 6：大数值正负抵消', '3 3 3\n1000000 -1000000 1000000\n-1000000 1000000 -1000000\n1000000 -1000000 1000000\n1 1 2 2\n1 1 3 3\n2 2 3 3'],
        ['测试点 7：5x5 随机 10 查', makePrefQ(5, 5, -20, 20, 10)],
        ['测试点 8：10x10 随机 30 查', makePrefQ(10, 10, -100, 100, 30)],
        ['测试点 9：15x15 随机 60 查', makePrefQ(15, 15, -1000, 1000, 60)],
        ['测试点 10：20x25 随机 100 查', makePrefQ(20, 25, -5000, 5000, 100)],
        ['测试点 11：30x30 大值 200 查', makePrefQ(30, 30, -1000000, 1000000, 200)],
        ['测试点 12：40x40 综合 400 查', makePrefQ(40, 40, -1000000, 1000000, 400)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-3-b');
    const makeBinMat = (n, m, p1) => {
      const rows = [];
      for (let i = 0; i < n; i++) {
        let s = '';
        for (let j = 0; j < m; j++) s += rng.bool(p1) ? '1' : '0';
        rows.push(s);
      }
      return `${n} ${m}\n${rows.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-3', partNo: 2, grade: 4,
      title: '二维前缀与差分进阶：全 1 子矩阵计数',
      desc: '给定一个由字符 `0` 和 `1` 组成的 `n × m` 矩阵，请你统计一共有多少个非空子矩形，满足其**内部所有格子都是 `1`**。',
      input: '第一行两个整数 `n m`。\n\n接下来 `n` 行，每行一个长度为 `m` 的 `01` 字符串。',
      output: '一行一个整数，表示全 `1` 子矩形的总个数。',
      range: '`1 ≤ n, m ≤ 80`。',
      sampleNotes: [
        '`101 / 110 / 110` 中，1×1 有 6 个、1×2 有 2 个、2×1 有 3 个、2×2 有 1 个、3×1 有 1 个，共 13 个。',
        '全 `1` 的 `2×2` 矩阵共有 `(2×3/2) × (2×3/2) = 9` 个子矩形。',
        '全 `0` 矩阵没有任何全 `1` 子矩形，输出 0。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int h[85];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    long long ans = 0;
    for (int i = 0; i < n; i++) {
        string row;
        cin >> row;
        for (int j = 0; j < m; j++) {
            h[j] = (row[j] == '1') ? (h[j] + 1) : 0;
        }
        // Monotonic stack to count submatrices ending at row i in O(m)
        vector<int> st;
        vector<long long> sum(m, 0);
        for (int j = 0; j < m; j++) {
            while (!st.empty() && h[st.back()] >= h[j]) st.pop_back();
            if (st.empty()) {
                sum[j] = 1LL * h[j] * (j + 1);
            } else {
                int p = st.back();
                sum[j] = sum[p] + 1LL * h[j] * (j - p);
            }
            st.push_back(j);
            ans += sum[j];
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '逐行维护高度数组 `h[j]`：若当前格为 `1`，则 `h[j] += 1`（向上连续 `1` 的个数）；否则置 `0`。',
        '问题转化为：对每一行形成的柱状图，统计以该行为底边的所有全 `1` 子矩形数量。',
        '也可以暴力枚举右下角 `(i, j)` 向左扫最小高度 `O(n m^2)`，或者使用单调栈做到 `O(n m)`，注意结果用 `long long` 保存。',
      ],
      cases: [
        ['样例 1：经典 3x3 混合矩阵', '3 3\n101\n110\n110'],
        ['样例 2：全 1 2x2 方阵', '2 2\n11\n11'],
        ['样例 3：全 0 矩阵', '2 3\n000\n000'],
        ['测试点 4：单格为 1', '1 1\n1'],
        ['测试点 5：单格为 0', '1 1\n0'],
        ['测试点 6：棋盘交替 4x4', '4 4\n1010\n0101\n1010\n0101'],
        ['测试点 7：单行连续 1 片段', '1 10\n1110110111'],
        ['测试点 8：单列全 1', '10 1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1'],
        ['测试点 9：十字形状 5x5', '5 5\n00100\n00100\n11111\n00100\n00100'],
        ['测试点 10：8x8 高密度随机', makeBinMat(8, 8, 0.75)],
        ['测试点 11：12x12 中等随机', makeBinMat(12, 12, 0.6)],
        ['测试点 12：20x20 稀疏随机', makeBinMat(20, 20, 0.45)],
        ['测试点 13：35x35 高密度', makeBinMat(35, 35, 0.85)],
        ['测试点 14：60x60 全 1 极值压测', `60 60\n${Array(60).fill('1'.repeat(60)).join('\n')}`],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-3-c');
    const makeTargets = (n, R, maxCoord, maxV) => {
      const lines = [`${n} ${R}`];
      for (let i = 0; i < n; i++) {
        lines.push(`${rng.int(0, maxCoord)} ${rng.int(0, maxCoord)} ${rng.int(1, maxV)}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-3', partNo: 3, grade: 4,
      title: '二维前缀与差分进阶：激光炸弹最大覆盖',
      desc: '地图上有 `n` 个目标点，第 `i` 个目标位于整数坐标 `(x[i], y[i])`，价值为 `w[i]`（多个目标可能位于同一坐标，价值会叠加）。\n\n现在可以投放一枚边长为 `R` 的正方形激光炸弹，每次覆盖一个包含 **`R × R` 个整点**的正方形区域（即 `[px, px + R - 1] × [py, py + R - 1]`）。\n\n请计算一枚炸弹最多能摧毁的总价值。',
      input: '第一行两个正整数 `n R`。\n\n接下来 `n` 行，每行三个整数 `x y w`，表示一个目标点的坐标与价值。',
      output: '一行一个整数，表示最大覆盖总价值。',
      range: '`1 ≤ n ≤ 1000`，`1 ≤ R ≤ 200`，`0 ≤ x, y ≤ 120`，`1 ≤ w ≤ 1000`。',
      sampleNotes: [
        '边长 `R=2` 可同时框住 `(0,0)` 与 `(1,1)` 两个目标，总价值为 `3+5=8`。',
        '同一坐标 `(2,3)` 上的价值先叠加为 12，再加上相邻目标得到最大覆盖。',
        '`R` 大于等于地图最大跨度时，一枚炸弹可摧毁全部目标。',
        '单个目标无论 `R` 多大，最大价值就是它本身。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int MAXC = 125;
long long s[MAXC + 5][MAXC + 5];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, R;
    if (!(cin >> n >> R)) return 0;
    int maxX = 0, maxY = 0;
    for (int i = 0; i < n; i++) {
        int x, y;
        long long w;
        cin >> x >> y >> w;
        s[x + 1][y + 1] += w;
        if (x + 1 > maxX) maxX = x + 1;
        if (y + 1 > maxY) maxY = y + 1;
    }
    int H = max(maxX, R);
    int W = max(maxY, R);
    if (H > MAXC) H = MAXC;
    if (W > MAXC) W = MAXC;
    for (int i = 1; i <= H; i++) {
        for (int j = 1; j <= W; j++) {
            s[i][j] += s[i - 1][j] + s[i][j - 1] - s[i - 1][j - 1];
        }
    }
    if (R >= H && R >= W) {
        cout << s[H][W] << '\\n';
        return 0;
    }
    int rH = min(R, H), rW = min(R, W);
    long long ans = 0;
    for (int i = rH; i <= H; i++) {
        for (int j = rW; j <= W; j++) {
            long long val = s[i][j] - s[i - rH][j] - s[i][j - rW] + s[i - rH][j - rW];
            if (val > ans) ans = val;
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '将所有目标坐标平移为 1-based：`s[x+1][y+1] += w`，注意同一位置价值要**累加**而不是覆盖。',
        '构造二维前缀和后，枚举所有 `R × R` 正方形的右下角 `(i, j)`，用容斥公式 `O(1)` 计算覆盖价值。',
        '注意 `R` 可能大于地图边界 `120`，此时直接使用 `min(R, H)` 与 `min(R, W)` 覆盖全图即可。',
      ],
      cases: [
        ['样例 1：2x2 覆盖双目标', '3 2\n0 0 3\n1 1 5\n4 4 7'],
        ['样例 2：同坐标叠加目标', '4 2\n2 3 5\n2 3 7\n3 3 4\n10 10 15'],
        ['样例 3：炸弹范围覆盖全图', '3 200\n0 0 10\n50 50 20\n120 120 30'],
        ['样例 4：单目标', '1 1\n12 34 999'],
        ['测试点 5：R=1 选最富格', '5 1\n1 1 10\n1 1 15\n2 2 20\n2 2 10\n3 3 25'],
        ['测试点 6：边界坐标 0 与 120', '4 2\n0 0 50\n0 1 50\n120 120 60\n119 120 55'],
        ['测试点 7：恰好相隔 R 的点', '4 3\n0 0 10\n2 2 10\n3 3 25\n5 5 25'],
        ['测试点 8：四角高价值散点', '4 10\n0 0 100\n0 120 200\n120 0 300\n120 120 400'],
        ['测试点 9：小地图 15 目标', makeTargets(15, 3, 10, 50)],
        ['测试点 10：中等地图 40 目标', makeTargets(40, 5, 25, 100)],
        ['测试点 11：密集重叠 80 目标', makeTargets(80, 4, 15, 200)],
        ['测试点 12：大地图 150 目标', makeTargets(150, 12, 80, 500)],
        ['测试点 13：全图 300 目标', makeTargets(300, 20, 120, 800)],
        ['测试点 14：500 目标中等炸弹', makeTargets(500, 15, 120, 1000)],
        ['测试点 15：800 目标大炸弹', makeTargets(800, 50, 120, 1000)],
        ['测试点 16：1000 目标压测', makeTargets(1000, 30, 120, 1000)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-3-d');
    const makeOps = (n, m, q, vLo, vHi) => {
      const lines = [`${n} ${m} ${q}`];
      for (let i = 0; i < q; i++) {
        let x1 = rng.int(1, n), x2 = rng.int(1, n);
        let y1 = rng.int(1, m), y2 = rng.int(1, m);
        if (x1 > x2) { const t = x1; x1 = x2; x2 = t; }
        if (y1 > y2) { const t = y1; y1 = y2; y2 = t; }
        let v = rng.int(vLo, vHi);
        if (v === 0) v = 1;
        lines.push(`${x1} ${y1} ${x2} ${y2} ${v}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-3', partNo: 4, grade: 4,
      title: '二维前缀与差分进阶：批量矩形加极值计数',
      desc: '有一张 `n × m` 的网格，初始所有格子的数值均为 `0`。\n\n接下来依次执行 `q` 次矩形加减操作：每次给出 `x1 y1 x2 y2 v`，将左上角 `(x1, y1)` 到右下角 `(x2, y2)` 子矩形内的所有格子全部加上 `v`（`v` 可为负数）。\n\n全部操作完成后，请输出网格中的**全局最大值**，以及**数值恰好等于该最大值的格子数量**。',
      input: '第一行三个整数 `n m q`。\n\n接下来 `q` 行，每行五个整数 `x1 y1 x2 y2 v`。',
      output: '一行两个整数 `maxVal cnt`，分别表示全局最大值与达到该最大值的格子个数。',
      range: '`1 ≤ n, m ≤ 200`，`1 ≤ q ≤ 500`，`-10^9 ≤ v ≤ 10^9`。',
      sampleNotes: [
        '两次矩形加操作重叠在 `(2,2)`，其值为 `5+3=8`，仅 1 格达到最大值。',
        '两个完全独立的同值区域各自贡献 2 个最大值格子，合计 4 格。',
        '所有操作都是减法且整张网格被扣完后，最大值为 `0` 或负数，也要正确统计计数。',
        '单格网格累加三次结果直接得到 `maxVal` 与计数 1。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long d[205][205];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m, q;
    if (!(cin >> n >> m >> q)) return 0;
    while (q--) {
        int x1, y1, x2, y2;
        long long v;
        cin >> x1 >> y1 >> x2 >> y2 >> v;
        d[x1][y1] += v;
        d[x2 + 1][y1] -= v;
        d[x1][y2 + 1] -= v;
        d[x2 + 1][y2 + 1] += v;
    }
    long long maxVal = 0;
    long long cnt = 0;
    bool first = true;
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= m; j++) {
            d[i][j] += d[i - 1][j] + d[i][j - 1] - d[i - 1][j - 1];
            if (first || d[i][j] > maxVal) {
                maxVal = d[i][j];
                cnt = 1;
                first = false;
            } else if (d[i][j] == maxVal) {
                cnt++;
            }
        }
    }
    cout << maxVal << ' ' << cnt << '\\n';
    return 0;
}
`,
      hints: [
        '使用二维差分数组 `d`：对 `(x1, y1) ~ (x2, y2)` 整体加 `v`，只需修改 4 个角：`d[x1][y1] += v`、`d[x2+1][y1] -= v`、`d[x1][y2+1] -= v`、`d[x2+1][y2+1] += v`。',
        '所有修改完成后，做一次二维前缀和即可还原每个格子的最终值。',
        '注意 `v` 可为负数，因此 `maxVal` 不能简单初始化为 `0`，建议用第一个格子的值或 `first` 标志初始化，并使用 `long long`。',
      ],
      cases: [
        ['样例 1：单格重叠最大值', '3 3 2\n1 1 2 2 5\n2 2 3 3 3'],
        ['样例 2：多格并列最大值', '3 4 2\n1 1 2 1 7\n2 4 3 4 7'],
        ['样例 3：全员扣减为负数', '2 2 2\n1 1 2 2 -5\n1 1 1 1 -3'],
        ['样例 4：1x1 多次加减', '1 1 3\n1 1 1 1 10\n1 1 1 1 -4\n1 1 1 1 2'],
        ['测试点 5：单次全覆盖加', '10 10 1\n1 1 10 10 42'],
        ['测试点 6：加后完全抵消归零', '4 4 2\n1 1 4 4 100\n1 1 4 4 -100'],
        ['测试点 7：十子交叉', '5 5 2\n1 3 5 3 10\n3 1 3 5 10'],
        ['测试点 8：大数值防溢出', '2 2 3\n1 1 2 2 1000000000\n1 1 1 2 1000000000\n2 1 2 1 1000000000'],
        ['测试点 9：小网格正负混合', makeOps(8, 8, 20, -20, 30)],
        ['测试点 10：15x15 全负操作', makeOps(15, 15, 30, -100, -1)],
        ['测试点 11：25x25 随机 50 次', makeOps(25, 25, 50, -50, 50)],
        ['测试点 12：40x40 随机 80 次', makeOps(40, 40, 80, -1000, 1000)],
        ['测试点 13：60x60 仅加法 120 次', makeOps(60, 60, 120, 1, 100000)],
        ['测试点 14：80x80 正负大值 150 次', makeOps(80, 80, 150, -1000000, 1000000)],
        ['测试点 15：100x100 混合 200 次', makeOps(100, 100, 200, -100000000, 100000000)],
        ['测试点 16：150x150 随机 300 次', makeOps(150, 150, 300, -1000000000, 1000000000)],
        ['测试点 17：200x200 边界高频 400 次', makeOps(200, 200, 400, -1000000000, 1000000000)],
        ['测试点 18：200x200 全极值 500 次', makeOps(200, 200, 500, 100000000, 1000000000)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-3-e');
    const makeLimCase = (n, m, K, lo, hi) => `${n} ${m} ${K}\n${makeMatrix(rng, n, m, lo, hi)}`;
    out.push(makeProblem({
      parentSlug: 'g4-matrix-3', partNo: 5, grade: 4,
      title: '二维前缀与差分进阶：受限面积最大子矩阵和',
      desc: '给定一个 `n × m` 的整数矩阵（元素可为正、负或零），以及一个正整数面积上限 `K`。\n\n请选出一个非空子矩形，满足其包含的格子总数（即面积 `(x2 - x1 + 1) × (y2 - y1 + 1)`）**不超过 `K`**，使得该子矩形内所有元素的总和**最大**。输出这个最大和。',
      input: '第一行三个整数 `n m K`。\n\n接下来 `n` 行，每行 `m` 个整数，表示矩阵。',
      output: '一行一个整数，表示满足面积不超过 `K` 的非空子矩形的最大元素和。',
      range: '`1 ≤ n, m ≤ 50`，`1 ≤ K ≤ n × m`，`-10^6 ≤ a[i][j] ≤ 10^6`。',
      sampleNotes: [
        '整张矩阵总和为 20 但面积为 6 > 4；面积 ≤ 4 的最大子矩形是右两列 `[[2,3],[5,6]]`，和为 16。',
        '所有元素都为负数时，不能选空矩形，只能选最大的单个元素 `-1`。',
        '面积上限为 1 时，答案就是矩阵中的最大值。',
        '面积上限放宽至整张矩阵时，选右下角正值子块。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long colSum[55];
long long pref[55];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m, K;
    if (!(cin >> n >> m >> K)) return 0;
    vector<vector<long long> > a(n, vector<long long>(m));
    for (int i = 0; i < n; i++)
        for (int j = 0; j < m; j++)
            cin >> a[i][j];

    long long ans = a[0][0];
    for (int r1 = 0; r1 < n; r1++) {
        for (int j = 0; j < m; j++) colSum[j] = 0;
        for (int r2 = r1; r2 < n; r2++) {
            int h = r2 - r1 + 1;
            if (h > K) break;
            int maxW = min(m, K / h);
            for (int j = 0; j < m; j++) {
                colSum[j] += a[r2][j];
                pref[j + 1] = pref[j] + colSum[j];
            }
            // Find max(pref[j] - pref[i]) with 1 <= j - i <= maxW using monotonic deque
            deque<int> dq;
            dq.push_back(0);
            for (int j = 1; j <= m; j++) {
                while (!dq.empty() && j - dq.front() > maxW) dq.pop_front();
                long long cand = pref[j] - pref[dq.front()];
                if (cand > ans) ans = cand;
                while (!dq.empty() && pref[dq.back()] >= pref[j]) dq.pop_back();
                dq.push_back(j);
            }
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '枚举上下行边界 `[r1, r2]`，把每一列在这两行之间的元素和压缩成一维数组 `colSum[0..m-1]`。',
        '当前高度为 `h = r2 - r1 + 1`，若 `h > K` 直接跳出；否则宽度上限为 `maxW = min(m, K / h)`。',
        '问题转化为“长度在 `[1, maxW]` 内的最大子段和”，用前缀和 + 单调队列即可 `O(m)` 求解，总时间复杂度 `O(n^2 m)`。',
      ],
      cases: [
        ['样例 1：受面积 4 限制', '2 3 4\n1 2 3\n4 5 6'],
        ['样例 2：全负矩阵选单格', '2 2 4\n-5 -2\n-1 -8'],
        ['样例 3：K=1 选最大单格', '3 3 1\n-3 7 2\n4 1 6\n5 9 3'],
        ['样例 4：正负混合 K=6', '3 3 6\n-2 5 3\n4 -10 8\n1 6 7'],
        ['测试点 5：1x1 负值', '1 1 1\n-1000000'],
        ['测试点 6：全零矩阵', '4 4 7\n0 0 0 0\n0 0 0 0\n0 0 0 0\n0 0 0 0'],
        ['测试点 7：单行限长最大子段', '1 8 3\n5 -2 4 3 -1 6 -5 2'],
        ['测试点 8：单列限长最大子段', '8 1 3\n-4\n7\n2\n-1\n5\n-6\n3\n4'],
        ['测试点 9：大数值防溢出', '3 3 9\n1000000 1000000 1000000\n1000000 1000000 1000000\n1000000 1000000 1000000'],
        ['测试点 10：5x5 随机正负', makeLimCase(5, 5, 8, -20, 20)],
        ['测试点 11：8x8 全负随机', makeLimCase(8, 8, 12, -100, -1)],
        ['测试点 12：10x10 狭窄上限', makeLimCase(10, 10, 6, -50, 50)],
        ['测试点 13：15x15 中等上限', makeLimCase(15, 15, 25, -200, 180)],
        ['测试点 14：20x20 偏负分布', makeLimCase(20, 20, 40, -1000, 600)],
        ['测试点 15：25x25 全范围随机', makeLimCase(25, 25, 60, -10000, 10000)],
        ['测试点 16：30x30 面积恰好一半', makeLimCase(30, 30, 450, -50000, 50000)],
        ['测试点 17：35x35 小 K 考验', makeLimCase(35, 35, 11, -100000, 100000)],
        ['测试点 18：40x40 全正极值', makeLimCase(40, 40, 1600, 1, 1000000)],
        ['测试点 19：45x45 剧烈波动', makeLimCase(45, 45, 100, -1000000, 1000000)],
        ['测试点 20：50x50 压测综合', makeLimCase(50, 50, 333, -1000000, 1000000)],
      ],
    }));
  }

  // =========================================================================
  // 4. g4-matrix-4 (高精度与大数运算进阶)
  // =========================================================================
  {
    const rng = makeRng('g4-matrix-4');
    const bigNum = (len) => {
      let s = String(rng.int(1, 9));
      for (let i = 1; i < len; i++) s += String(rng.int(0, 9));
      return s;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-4', partNo: 1, grade: 4,
      title: '高精度与大数运算进阶：大数除以小整数',
      desc: '给定一个非负大整数 `A`（可能多达 1000 位）和一个正整数 `b`。\n\n请你模拟竖式除法，计算 `A ÷ b` 的整数商 `q` 和余数 `r`（满足 `A = b × q + r` 且 `0 ≤ r < b`），分别输出在两行中。',
      input: '第一行一个非负整数字符串 `A`。\n\n第二行一个正整数 `b`。',
      output: '第一行输出整数商 `q`（无多余前导零）。\n\n第二行输出余数 `r`。',
      range: '`0 ≤ A < 10^1000`，`1 ≤ b ≤ 10^9`。',
      sampleNotes: [
        '`12345678901234567890 ÷ 12345` 竖式逐位试商即可得到商与余数。',
        '被除数小于除数时，商为 `0`，余数等于被除数自身。',
        '被除数为 `0` 时，商和余数均为 `0`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string A;
    long long b;
    if (!(cin >> A >> b)) return 0;
    string q;
    long long rem = 0;
    for (size_t i = 0; i < A.size(); i++) {
        rem = rem * 10 + (A[i] - '0');
        char digit = (char)('0' + rem / b);
        rem %= b;
        if (!(q.empty() && digit == '0')) q.push_back(digit);
    }
    if (q.empty()) q = "0";
    cout << q << '\\n' << rem << '\\n';
    return 0;
}
`,
      hints: [
        '从高位到低位逐位扫描字符串 `A`，维护当前余数 `rem = rem * 10 + (A[i] - \'0\')`。',
        '当前商位为 `rem / b`，更新 `rem %= b`；只在已经出现非零位后才追加 `0` 以自动去除前导零。',
        '因为 `b <= 10^9`，`rem * 10 + 9` 最大约 `10^10`，必须使用 `long long` 存放 `rem`。',
      ],
      cases: [
        ['样例 1：20 位大数除法', '12345678901234567890\n12345'],
        ['样例 2：被除数小于除数', '999\n1000'],
        ['样例 3：被除数为零', '0\n7'],
        ['测试点 4：除数为 1', '98765432109876543210\n1'],
        ['测试点 5：恰好整除', '100000000000000000000\n25'],
        ['测试点 6：中间含连续零商位', '1000000000001\n1000000'],
        ['测试点 7：最大除数 10^9', `${bigNum(40)}\n1000000000`],
        ['测试点 8：全 9 除以 9', `${'9'.repeat(60)}\n9`],
        ['测试点 9：80 位随机除以质数', `${bigNum(80)}\n999983`],
        ['测试点 10：200 位随机除法', `${bigNum(200)}\n${rng.int(10000, 99999999)}`],
        ['测试点 11：500 位大数除法', `${bigNum(500)}\n${rng.int(100000000, 999999999)}`],
        ['测试点 12：1000 位极限压测', `${bigNum(1000)}\n999999937`],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-4-b');
    const bigNum = (len) => {
      let s = String(rng.int(1, 9));
      for (let i = 1; i < len; i++) s += String(rng.int(0, 9));
      return s;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-4', partNo: 2, grade: 4,
      title: '高精度与大数运算进阶：大数乘小整数与数位和',
      desc: '给定一个非负大整数 `A` 和一个非负整数 `b`。\n\n请你模拟竖式乘法精确计算乘积 `P = A × b`，并在第一行输出 `P`，第二行输出 `P` 的各位数字之和。',
      input: '第一行一个非负整数字符串 `A`。\n\n第二行一个非负整数 `b`。',
      output: '第一行输出精确乘积 `A × b`（无多余前导零）。\n\n第二行输出乘积的各位数字之和。',
      range: '`0 ≤ A < 10^1000`，`0 ≤ b ≤ 10^9`。',
      sampleNotes: [
        '`123456789 × 9 = 1111111101`，各位数字之和为 9。',
        '任意数乘以 `0` 结果均为 `0`，数位和也为 `0`。',
        '`9999 × 9999 = 99980001`，各位数字之和为 36。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string A;
    long long b;
    if (!(cin >> A >> b)) return 0;
    if (b == 0 || A == "0") {
        cout << "0\\n0\\n";
        return 0;
    }
    vector<int> res;
    long long carry = 0;
    for (int i = (int)A.size() - 1; i >= 0; i--) {
        long long cur = 1LL * (A[i] - '0') * b + carry;
        res.push_back((int)(cur % 10));
        carry = cur / 10;
    }
    while (carry > 0) {
        res.push_back((int)(carry % 10));
        carry /= 10;
    }
    long long digitSum = 0;
    for (int i = (int)res.size() - 1; i >= 0; i--) {
        cout << res[i];
        digitSum += res[i];
    }
    cout << '\\n' << digitSum << '\\n';
    return 0;
}
`,
      hints: [
        '特判 `b == 0` 或 `A == "0"` 时直接输出 `0` 和 `0`。',
        '从低位（字符串末尾）向高位逐位计算 `cur = (A[i] - \'0\') * b + carry`，当前位是 `cur % 10`，进位是 `cur / 10`。',
        '循环结束后不要忘记用 `while (carry > 0)` 处理剩余进位，使用 `long long` 防止 `9 * 10^9 + carry` 溢出。',
      ],
      cases: [
        ['样例 1：123456789 乘 9', '123456789\n9'],
        ['样例 2：乘数为零', '987654321987654321\n0'],
        ['样例 3：全 9 相乘', '9999\n9999'],
        ['测试点 4：被乘数为零', '0\n123456789'],
        ['测试点 5：乘数为 1', `${bigNum(30)}\n1`],
        ['测试点 6：乘以整十亿', '12345\n1000000000'],
        ['测试点 7：100 位全 9 乘最大 b', `${'9'.repeat(100)}\n1000000000`],
        ['测试点 8：50 位随机乘质数', `${bigNum(50)}\n1000003`],
        ['测试点 9：120 位随机', `${bigNum(120)}\n${rng.int(1000, 999999)}`],
        ['测试点 10：250 位随机', `${bigNum(250)}\n${rng.int(1000000, 99999999)}`],
        ['测试点 11：400 位随机', `${bigNum(400)}\n${rng.int(100000000, 999999999)}`],
        ['测试点 12：600 位全 9 压测', `${'9'.repeat(600)}\n999999999`],
        ['测试点 13：800 位随机', `${bigNum(800)}\n${rng.int(100000000, 999999999)}`],
        ['测试点 14：1000 位极限压测', `${bigNum(1000)}\n987654321`],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-4-c');
    out.push(makeProblem({
      parentSlug: 'g4-matrix-4', partNo: 3, grade: 4,
      title: '高精度与大数运算进阶：高精度阶乘与位数统计',
      desc: '给定一个非负整数 `n`，请你使用高精度算法计算阶乘 `n!` 的精确值（约定 `0! = 1`）。\n\n第一行输出 `n!` 的完整十进制数值，第二行输出 `n!` 的十进制位数。',
      input: '一行一个非负整数 `n`。',
      output: '第一行输出 `n!` 的精确数值。\n\n第二行输出一个整数，表示 `n!` 的位数。',
      range: '`0 ≤ n ≤ 500`。',
      sampleNotes: [
        '`5! = 120`，共 3 位。',
        '`0! = 1`，共 1 位。',
        '`10! = 3628800`，共 7 位。',
        '`20! = 2432902008176640000`，共 19 位。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> a(1, 1); // little-endian base 10000
    const int BASE = 10000;
    for (int k = 2; k <= n; k++) {
        long long carry = 0;
        for (size_t i = 0; i < a.size(); i++) {
            long long cur = 1LL * a[i] * k + carry;
            a[i] = (int)(cur % BASE);
            carry = cur / BASE;
        }
        while (carry > 0) {
            a.push_back((int)(carry % BASE));
            carry /= BASE;
        }
    }
    stringstream ss;
    ss << a.back();
    for (int i = (int)a.size() - 2; i >= 0; i--) {
        ss << setw(4) << setfill('0') << a[i];
    }
    string ans = ss.str();
    cout << ans << '\\n' << ans.size() << '\\n';
    return 0;
}
`,
      hints: [
        '使用 `vector<int>` 低位在前存储大整数，从 `k = 2` 循环到 `n` 不断做高精度乘低精度。',
        '为了提升速度，可以压位（如万进制 `BASE = 10000`），输出时除最高位块外其余块需用 `setw(4) << setfill(\'0\')` 补零。',
        '构造出完整字符串 `ans` 后，`ans.size()` 就是十进制位数。',
      ],
      cases: [
        ['样例 1：5 的阶乘', '5'],
        ['样例 2：0 的阶乘', '0'],
        ['样例 3：10 的阶乘', '10'],
        ['样例 4：20 的阶乘', '20'],
        ['测试点 5：1 的阶乘', '1'],
        ['测试点 6：21 超过 unsigned long long', '21'],
        ['测试点 7：30 的阶乘', '30'],
        ['测试点 8：50 的阶乘', '50'],
        ['测试点 9：75 的阶乘', '75'],
        ['测试点 10：100 的阶乘', '100'],
        ['测试点 11：150 的阶乘', '150'],
        ['测试点 12：200 的阶乘', '200'],
        ['测试点 13：250 随机邻值', `${rng.int(240, 290)}`],
        ['测试点 14：320 的阶乘', '320'],
        ['测试点 15：400 的阶乘', '400'],
        ['测试点 16：500 的阶乘压测', '500'],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-4-d');
    out.push(makeProblem({
      parentSlug: 'g4-matrix-4', partNo: 4, grade: 4,
      title: '高精度与大数运算进阶：高精度斐波那契数列',
      desc: '斐波那契数列定义为：`F(0) = 0`，`F(1) = 1`，`F(2) = 1`，且对所有 `n ≥ 3` 有 `F(n) = F(n - 1) + F(n - 2)`。\n\n给定一个非负整数 `n`，请你用高精度加法精确输出第 `n` 项 `F(n)`。',
      input: '一行一个非负整数 `n`。',
      output: '一行一个整数，表示 `F(n)` 的精确十进制值。',
      range: '`0 ≤ n ≤ 1000`。',
      sampleNotes: [
        '`F(1) = 1`。',
        '`F(7) = 13`。',
        '`F(10) = 55`。',
        '`F(0) = 0`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

vector<int> addBig(const vector<int>& a, const vector<int>& b) {
    const int BASE = 100000000;
    vector<int> c;
    size_t n = max(a.size(), b.size());
    int carry = 0;
    for (size_t i = 0; i < n || carry; i++) {
        long long s = carry;
        if (i < a.size()) s += a[i];
        if (i < b.size()) s += b[i];
        c.push_back((int)(s % BASE));
        carry = (int)(s / BASE);
    }
    return c;
}

int main() {
    int n;
    if (!(cin >> n)) return 0;
    if (n == 0) {
        cout << "0\\n";
        return 0;
    }
    if (n <= 2) {
        cout << "1\\n";
        return 0;
    }
    vector<int> f0(1, 1), f1(1, 1);
    for (int i = 3; i <= n; i++) {
        vector<int> f2 = addBig(f0, f1);
        f0.swap(f1);
        f1.swap(f2);
    }
    cout << f1.back();
    for (int i = (int)f1.size() - 2; i >= 0; i--) {
        cout << setw(8) << setfill('0') << f1[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '斐波那契数列从第 93 项起就会超过 64 位整数上限，必须使用高精度加法。',
        '用滚动两个高精度数组 `f0`、`f1` 递推，空间复杂度极小。',
        '可使用压位（如 `10^8` 进制）加快加法速度；输出时除最高块外补齐 8 位前导零。',
      ],
      cases: [
        ['样例 1：第 1 项', '1'],
        ['样例 2：第 7 项', '7'],
        ['样例 3：第 10 项', '10'],
        ['样例 4：第 0 项', '0'],
        ['测试点 5：第 2 项', '2'],
        ['测试点 6：第 50 项', '50'],
        ['测试点 7：第 92 项 LL 边界', '92'],
        ['测试点 8：第 93 项溢出点', '93'],
        ['测试点 9：第 120 项', '120'],
        ['测试点 10：第 200 项', '200'],
        ['测试点 11：第 300 项', '300'],
        ['测试点 12：第 450 项', '450'],
        ['测试点 13：第 520 随机邻值', `${rng.int(500, 600)}`],
        ['测试点 14：第 650 项', '650'],
        ['测试点 15：第 777 项', '777'],
        ['测试点 16：第 888 项', '888'],
        ['测试点 17：第 999 项', '999'],
        ['测试点 18：第 1000 项压测', '1000'],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-4-e');
    out.push(makeProblem({
      parentSlug: 'g4-matrix-4', partNo: 5, grade: 4,
      title: '高精度与大数运算进阶：大数幂次比较与回文',
      desc: '给定四个非负整数 `a, b, c, d`，表示两个幂次大数 `X = a^b` 和 `Y = c^d`（约定 `a^0 = 1`）。\n\n请你使用高精度快速幂（或高精度乘法）精确计算 `X` 与 `Y`，并输出三行：\n1. 第一行输出比较符号：`>`（若 `X > Y`）、`=`（若 `X == Y`）或 `<`（若 `X < Y`）；\n2. 第二行输出较大者 `M = max(X, Y)` 的十进制位数；\n3. 第三行判断 `M` 的十进制表示是否为回文数，是则输出 `YES`，否则输出 `NO`。',
      input: '一行四个非负整数 `a b c d`，用单个空格隔开。',
      output: '三行：依次为比较符号、较大值的位数、较大值是否为回文数（`YES` / `NO`）。',
      range: '`1 ≤ a, c ≤ 1000`，`0 ≤ b, d ≤ 200`。',
      sampleNotes: [
        '`2^10 = 1024`，`3^6 = 729`，所以 `>`，较大值 1024 有 4 位，不是回文数（`NO`）。',
        '`4^3 = 64`，`2^6 = 64`，相等输出 `=`，2 位，非回文。',
        '`11^2 = 121`，`10^2 = 100`，`121` 是 3 位回文数，输出 `YES`。',
        '`11^3 = 1331` 是 4 位回文数，大于 `1^200 = 1`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int BASE = 10000;
typedef vector<int> Big;

Big fromInt(int x) {
    if (x == 0) return Big(1, 0);
    Big r;
    while (x > 0) {
        r.push_back(x % BASE);
        x /= BASE;
    }
    return r;
}

Big mulBig(const Big& a, const Big& b) {
    Big c(a.size() + b.size(), 0);
    for (size_t i = 0; i < a.size(); i++) {
        long long carry = 0;
        for (size_t j = 0; j < b.size() || carry; j++) {
            long long cur = c[i + j] + 1LL * a[i] * (j < b.size() ? b[j] : 0) + carry;
            c[i + j] = (int)(cur % BASE);
            carry = cur / BASE;
        }
    }
    while (c.size() > 1 && c.back() == 0) c.pop_back();
    return c;
}

Big powBig(int base, int exp) {
    Big res = fromInt(1);
    Big cur = fromInt(base);
    while (exp > 0) {
        if (exp & 1) res = mulBig(res, cur);
        exp >>= 1;
        if (exp > 0) cur = mulBig(cur, cur);
    }
    return res;
}

int cmpBig(const Big& a, const Big& b) {
    if (a.size() != b.size()) return a.size() < b.size() ? -1 : 1;
    for (int i = (int)a.size() - 1; i >= 0; i--) {
        if (a[i] != b[i]) return a[i] < b[i] ? -1 : 1;
    }
    return 0;
}

string toStr(const Big& a) {
    stringstream ss;
    ss << a.back();
    for (int i = (int)a.size() - 2; i >= 0; i--) {
        ss << setw(4) << setfill('0') << a[i];
    }
    return ss.str();
}

int main() {
    int a, b, c, d;
    if (!(cin >> a >> b >> c >> d)) return 0;
    Big X = powBig(a, b);
    Big Y = powBig(c, d);
    int cmp = cmpBig(X, Y);
    cout << (cmp > 0 ? '>' : (cmp < 0 ? '<' : '=')) << '\\n';
    string M = toStr(cmp >= 0 ? X : Y);
    cout << M.size() << '\\n';
    bool pal = true;
    for (size_t i = 0, j = M.size() - 1; i < j; i++, j--) {
        if (M[i] != M[j]) { pal = false; break; }
    }
    cout << (pal ? "YES" : "NO") << '\\n';
    return 0;
}
`,
      hints: [
        '使用高精度快速幂计算 `a^b` 与 `c^d`，`1000^200` 最多 601 位，速度非常快。',
        '两个正高精度数比较大小：先比较长度（位数/块数），长度相同则从最高位往低位逐位比较。',
        '把较大数转成十进制字符串 `M`，`M.size()` 即位数，双指针从首尾向中间判定回文。',
      ],
      cases: [
        ['样例 1：大于且非回文', '2 10 3 6'],
        ['样例 2：不同底数幂相等', '4 3 2 6'],
        ['样例 3：11 的平方回文', '11 2 10 2'],
        ['样例 4：11 的立方回文', '11 3 1 200'],
        ['测试点 5：双零次幂相等', '999 0 123 0'],
        ['测试点 6：11 的四次回文', '11 4 121 2'],
        ['测试点 7：101 的平方回文', '101 2 100 2'],
        ['测试点 8：1001 平方回文', '1000 2 10 6'],
        ['测试点 9：极大数相等 16^50 vs 2^200', '16 50 2 200'],
        ['测试点 10：经典近似比较 2^100 vs 3^63', '2 100 3 63'],
        ['测试点 11：接近比较 99^100 vs 100^99', '99 100 100 99'],
        ['测试点 12：999 的高次方', '999 50 1000 49'],
        ['测试点 13：极近值 2^199 vs 3^125', '2 199 3 125'],
        ['测试点 14：十的幂次与 11', '10 10 11 9'],
        ['测试点 15：随机中幂次', `${rng.int(2, 50)} ${rng.int(20, 60)} ${rng.int(2, 50)} ${rng.int(20, 60)}`],
        ['测试点 16：随机大底数', `${rng.int(100, 500)} ${rng.int(30, 80)} ${rng.int(100, 500)} ${rng.int(30, 80)}`],
        ['测试点 17：极端 1000^200 vs 999^200', '1000 200 999 200'],
        ['测试点 18：相等大数 8^60 vs 4^90', '8 60 4 90'],
        ['测试点 19：大底随机 1', `${rng.int(600, 999)} ${rng.int(150, 200)} ${rng.int(600, 999)} ${rng.int(150, 200)}`],
        ['测试点 20：大底随机 2 压测', `${rng.int(800, 1000)} 200 ${rng.int(800, 1000)} 200`],
      ],
    }));
  }

  // =========================================================================
  // 5. g4-matrix-5 (STL 容器实战)
  // =========================================================================
  {
    const rng = makeRng('g4-matrix-5');
    const makeSetOps = (q, maxVal) => {
      const lines = [String(q)];
      for (let i = 0; i < q; i++) {
        const op = rng.int(1, 10);
        const x = rng.int(-maxVal, maxVal);
        if (op <= 4) lines.push(`ADD ${x}`);
        else if (op <= 6) lines.push(`DEL ${x}`);
        else if (op <= 9) lines.push(`ASK ${x}`);
        else lines.push('CNT');
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-5', partNo: 1, grade: 4,
      title: 'STL容器实战：集合增删与存在查询',
      desc: '请你使用 C++ STL 的 `std::set` 维护一个初始为空的**去重整数集合**，依次处理 `q` 条操作指令：\n- `ADD x`：将整数 `x` 加入集合（若已存在则忽略）；\n- `DEL x`：将整数 `x` 从集合中删除（若不存在则忽略）；\n- `ASK x`：查询 `x` 是否在集合中，在则输出 `YES`，否则输出 `NO`；\n- `CNT`：输出当前集合中不同元素的个数。',
      input: '第一行一个整数 `q`。\n\n接下来 `q` 行，每行一条操作指令（`ADD x`、`DEL x`、`ASK x` 或 `CNT`）。',
      output: '对于每条 `ASK` 和 `CNT` 指令，各输出一行对应结果。',
      range: '`1 ≤ q ≤ 1500`，`-10^9 ≤ x ≤ 10^9`。保证至少包含一条 `ASK` 或 `CNT` 指令。',
      sampleNotes: [
        '连续两次 `ADD 5` 只保留一个 `5`，因此 `CNT` 为 1；删除 `5` 后再查询输出 `NO`。',
        '空集合执行 `CNT` 与 `DEL` 都不会报错，查询任意数均为 `NO`。',
        '负数与 `0` 同样可以正常存入 `set`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int q;
    if (!(cin >> q)) return 0;
    set<long long> s;
    while (q--) {
        string op;
        cin >> op;
        if (op == "ADD") {
            long long x; cin >> x;
            s.insert(x);
        } else if (op == "DEL") {
            long long x; cin >> x;
            s.erase(x);
        } else if (op == "ASK") {
            long long x; cin >> x;
            cout << (s.count(x) ? "YES" : "NO") << '\\n';
        } else if (op == "CNT") {
            cout << s.size() << '\\n';
        }
    }
    return 0;
}
`,
      hints: [
        '`std::set<long long>` 会自动保持元素唯一，插入、删除、查询时间复杂度均为 `O(log n)`。',
        '`s.erase(x)` 在元素不存在时安全无副作用；`s.count(x)` 返回 `1` 或 `0`。',
        '`CNT` 指令直接输出 `s.size()`。',
      ],
      cases: [
        ['样例 1：重复插入与删除', '6\nADD 5\nADD 5\nCNT\nASK 5\nDEL 5\nASK 5'],
        ['样例 2：空集操作', '4\nCNT\nDEL 10\nASK 10\nCNT'],
        ['样例 3：负数与零混合', '7\nADD 0\nADD -1000000000\nADD 1000000000\nASK -1000000000\nDEL 0\nASK 0\nCNT'],
        ['测试点 4：多次删同一元素', '7\nADD 42\nDEL 42\nDEL 42\nASK 42\nADD 42\nASK 42\nCNT'],
        ['测试点 5：全查询无插入', '5\nASK 1\nASK 2\nASK 3\nASK 4\nCNT'],
        ['测试点 6：仅增查极值', '6\nADD 1000000000\nADD -1000000000\nADD 999999999\nASK 999999999\nASK 999999998\nCNT'],
        ['测试点 7：小值域高频增删', makeSetOps(30, 5)],
        ['测试点 8：随机 60 指令', makeSetOps(60, 20)],
        ['测试点 9：随机 150 指令', makeSetOps(150, 50)],
        ['测试点 10：大值域 300 指令', makeSetOps(300, 1000000000)],
        ['测试点 11：密集重复 600 指令', makeSetOps(600, 15)],
        ['测试点 12：全规模 1200 指令压测', makeSetOps(1200, 1000000)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-5-b');
    const makeWin = (n, k, lo, hi) => `${n} ${k}\n${rng.arr(n, lo, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g4-matrix-5', partNo: 2, grade: 4,
      title: 'STL容器实战：滑动窗口众数追踪',
      desc: '给定一个长度为 `n` 的整数序列 `a[1..n]` 和一个正整数窗口大小 `k`。\n\n窗口从左向右每次滑动 1 格，共形成 `n - k + 1` 个长度为 `k` 的连续子数组。对于每个窗口，请你使用 `std::map` 统计窗口内各元素的出现次数，并输出**出现次数最多的元素 `val`** 以及它的**出现次数 `cnt`**。如果窗口内有多个元素的出现次数并列最多，输出**数值最小**的那个元素。',
      input: '第一行两个整数 `n k`。\n\n第二行 `n` 个整数 `a[1] ... a[n]`。',
      output: '共 `n - k + 1` 行，每行两个整数 `val cnt`，用单个空格隔开。',
      range: '`1 ≤ k ≤ n ≤ 1500`，`-10^9 ≤ a[i] ≤ 10^9`。',
      sampleNotes: [
        '窗口 `[1,2,2]` 众数为 `2`(2 次)；`[2,2,3]` 众数为 `2`(2 次)；`[2,3,3]` 众数为 `3`(2 次)。',
        '所有元素都只出现 1 次时，按规则选择数值最小的元素。',
        '窗口大小等于序列长度时，只输出 1 行整个序列的众数与次数。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];

    map<int, int> freq;
    // store (-count, value) so *best.begin() is highest count, smallest value
    set<pair<int, int> > best;

    auto addVal = [&](int x) {
        int old = freq[x];
        if (old > 0) best.erase(make_pair(-old, x));
        freq[x] = old + 1;
        best.insert(make_pair(-(old + 1), x));
    };
    auto remVal = [&](int x) {
        int old = freq[x];
        best.erase(make_pair(-old, x));
        if (old == 1) {
            freq.erase(x);
        } else {
            freq[x] = old - 1;
            best.insert(make_pair(-(old - 1), x));
        }
    };

    for (int i = 0; i < k; i++) addVal(a[i]);
    pair<int, int> top = *best.begin();
    cout << top.second << ' ' << -top.first << '\\n';
    for (int i = k; i < n; i++) {
        addVal(a[i]);
        remVal(a[i - k]);
        top = *best.begin();
        cout << top.second << ' ' << -top.first << '\\n';
    }
    return 0;
}
`,
      hints: [
        '使用 `map<int, int> freq` 实时维护当前窗口内每个数字的出现次数。',
        '为了快速取出“次数最大、数值最小”的元素，可同时维护一个 `set<pair<int, int>>`，存入 `(-freq[x], x)`。',
        '这样 `*best.begin()` 就是最优元素，`O(n log k)` 完成全部窗口。',
      ],
      cases: [
        ['样例 1：众数随窗口切换', '4 3\n1 2 2 3'],
        ['样例 2：全异元素取最小', '5 3\n9 4 7 2 5'],
        ['样例 3：单窗口整段统计', '6 6\n5 1 5 2 1 5'],
        ['测试点 4：窗口长度为 1', '5 1\n10 -3 0 10 -3'],
        ['测试点 5：全员相同', '8 4\n7 7 7 7 7 7 7 7'],
        ['测试点 6：双元素交替并列', '8 4\n2 1 2 1 2 1 2 1'],
        ['测试点 7：含正负极值坐标', '6 3\n-1000000000 1000000000 -1000000000 0 1000000000 1000000000'],
        ['测试点 8：单元素序列', '1 1\n42'],
        ['测试点 9：小值域频繁并列', makeWin(20, 5, 1, 3)],
        ['测试点 10：中等随机窗口', makeWin(50, 10, -5, 5)],
        ['测试点 11：百元素窄窗口', makeWin(100, 7, 1, 4)],
        ['测试点 12：三百元素宽窗口', makeWin(300, 40, -10, 10)],
        ['测试点 13：六百元素大值域', makeWin(600, 25, -1000000, 1000000)],
        ['测试点 14：一千元素高频并列压测', makeWin(1000, 50, 1, 8)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-5-c');
    const makeMsetOps = (q, maxVal) => {
      const lines = [String(q)];
      for (let i = 0; i < q; i++) {
        const r = rng.int(1, 10);
        const x = rng.int(-maxVal, maxVal);
        if (r <= 4) lines.push(`1 ${x}`);
        else if (r <= 5) lines.push(`2 ${x}`);
        else if (r <= 7) lines.push(`3 ${x}`);
        else lines.push(`4 ${x}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-5', partNo: 3, grade: 4,
      title: 'STL容器实战：多重集合前驱与后继',
      desc: '请你使用 C++ STL 的 `std::multiset` 维护一个允许重复元素的整数多重集合（初始为空），依次处理 `q` 条操作：\n- `1 x`：插入一个整数 `x`；\n- `2 x`：删除**一个**等于 `x` 的元素（若存在多个只删一个；若不存在则忽略）；\n- `3 x`：查询 `x` 的**前驱**，即集合中**严格小于 `x`** 的最大元素；若不存在则输出 `NONE`；\n- `4 x`：查询 `x` 的**后继**，即集合中**严格大于 `x`** 的最小元素；若不存在则输出 `NONE`。',
      input: '第一行一个整数 `q`。\n\n接下来 `q` 行，每行两个整数 `op x`。',
      output: '对于每条 `3`、`4` 查询指令，各输出一行结果（整数或 `NONE`）。',
      range: '`1 ≤ q ≤ 1500`，`-10^9 ≤ x ≤ 10^9`。保证至少包含一条查询指令。',
      sampleNotes: [
        '插入两个 `5` 后删除一个 `5`，集合中仍保留一个 `5`，故查询 `3 6` 返回 `5`。',
        '空集合查前驱与后继均返回 `NONE`。',
        '严格小于/大于意味着等于 `x` 的元素自身不算作前驱或后继。',
        '多个相同元素存在时，前驱和后继依然正确跳过所有等于 `x` 的副本。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int q;
    if (!(cin >> q)) return 0;
    multiset<long long> ms;
    while (q--) {
        int op;
        long long x;
        cin >> op >> x;
        if (op == 1) {
            ms.insert(x);
        } else if (op == 2) {
            multiset<long long>::iterator it = ms.find(x);
            if (it != ms.end()) ms.erase(it);
        } else if (op == 3) {
            multiset<long long>::iterator it = ms.lower_bound(x);
            if (it == ms.begin()) {
                cout << "NONE\\n";
            } else {
                --it;
                cout << *it << '\\n';
            }
        } else if (op == 4) {
            multiset<long long>::iterator it = ms.upper_bound(x);
            if (it == ms.end()) {
                cout << "NONE\\n";
            } else {
                cout << *it << '\\n';
            }
        }
    }
    return 0;
}
`,
      hints: [
        '删除单个副本务必写 `auto it = ms.find(x); if (it != ms.end()) ms.erase(it);`，直接 `ms.erase(x)` 会把所有等于 `x` 的副本全部删光！',
        '前驱查询：`lower_bound(x)` 返回首个 `≥ x` 的迭代器；若不为 `ms.begin()`，前移一位 `--it` 即严格小于 `x` 的最大值。',
        '后继查询：`upper_bound(x)` 直接返回首个严格大于 `x` 的迭代器。',
      ],
      cases: [
        ['样例 1：重复元素仅删一个', '6\n1 5\n1 5\n2 5\n3 6\n4 4\n2 5'],
        ['样例 2：空集查前后继', '2\n3 0\n4 0'],
        ['样例 3：严格不等边界', '6\n1 10\n1 10\n3 10\n4 10\n3 11\n4 9'],
        ['样例 4：重复副本跳跃', '8\n1 1\n1 5\n1 5\n1 5\n1 9\n3 5\n4 5\n2 5'],
        ['测试点 5：删除不存在的值', '5\n1 3\n2 99\n2 -99\n3 5\n4 1'],
        ['测试点 6：极值边界 10^9', '6\n1 -1000000000\n1 1000000000\n3 -1000000000\n4 1000000000\n3 1000000000\n4 -1000000000'],
        ['测试点 7：删空后再查', '6\n1 7\n1 7\n2 7\n2 7\n3 100\n4 -100'],
        ['测试点 8：密集重复小值域 30 次', makeMsetOps(30, 4)],
        ['测试点 9：随机 60 次', makeMsetOps(60, 20)],
        ['测试点 10：随机 120 次', makeMsetOps(120, 50)],
        ['测试点 11：大值域 200 次', makeMsetOps(200, 1000000000)],
        ['测试点 12：极小值域多副本 300 次', makeMsetOps(300, 6)],
        ['测试点 13：混合 500 次', makeMsetOps(500, 100)],
        ['测试点 14：混合 800 次', makeMsetOps(800, 100000)],
        ['测试点 15：全范围 1200 次', makeMsetOps(1200, 1000000000)],
        ['测试点 16：压测 1500 次', makeMsetOps(1500, 500)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-5-d');
    const makeLru = (cap, n, keyMax) => `${cap} ${n}\n${rng.arr(n, 1, keyMax).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g4-matrix-5', partNo: 4, grade: 4,
      title: 'STL容器实战：双端队列 LRU 缓存模拟',
      desc: '请你使用 `std::deque` 模拟一个容量为 `C` 的 **LRU（最近最少使用）缓存**：\n\n依次访问 `n` 个页面编号：\n- 若该页面**已在缓存中（命中）**：命中次数加 1，并将该页面移动到队首（标记为最近使用）；\n- 若该页面**不在缓存中（缺页）**：缺页次数加 1，若缓存已满 `C` 则淘汰队尾（最久未使用）的页面，再将新页面插入队首。\n\n请输出两行：第一行两个整数 `hits misses`（命中次数与缺页次数）；第二行按**从最近使用到最久未使用**的顺序输出最终缓存中的所有页面编号。',
      input: '第一行两个正整数 `C n`。\n\n第二行 `n` 个正整数，表示依次访问的页面编号。',
      output: '第一行两个整数 `hits misses`。\n\n第二行若干个整数，表示最终缓存内容（从队首到队尾），用单个空格隔开。',
      range: '`1 ≤ C ≤ 50`，`1 ≤ n ≤ 1500`，`1 ≤ page ≤ 10^9`。',
      sampleNotes: [
        '访问 `1,2,3` 全部缺页缓存为 `[3,2,1]`；访问 `2` 命中移到队首为 `[2,3,1]`；访问 `4` 淘汰 `1` 得 `[4,2,3]`。',
        '容量为 1 时，只有连续访问同一页面才会命中。',
        '所有页面均不重复时，命中次数为 0，最后保留最近访问的 `C` 个页面逆序。',
        '重复访问同一页面时，除首次缺页外全部命中。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int C, n;
    if (!(cin >> C >> n)) return 0;
    deque<int> dq;
    int hits = 0, misses = 0;
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        deque<int>::iterator it = find(dq.begin(), dq.end(), x);
        if (it != dq.end()) {
            hits++;
            dq.erase(it);
            dq.push_front(x);
        } else {
            misses++;
            if ((int)dq.size() == C) dq.pop_back();
            dq.push_front(x);
        }
    }
    cout << hits << ' ' << misses << '\\n';
    for (size_t i = 0; i < dq.size(); i++) {
        if (i) cout << ' ';
        cout << dq[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '`deque` 支持 `push_front` 和 `pop_back`，非常适合表达“队首最近使用、队尾最久未使用”。',
        '由于 `C <= 50`，每次访问可以直接用 `std::find` 在 `dq` 中查找是否命中。',
        '命中时先 `erase(it)` 再 `push_front(x)`；缺页时若 `dq.size() == C` 先 `pop_back()` 再 `push_front(x)`。',
      ],
      cases: [
        ['样例 1：经典容量 3 访问', '3 5\n1 2 3 2 4'],
        ['样例 2：容量为 1', '1 5\n3 3 2 2 1'],
        ['样例 3：全不重复零命中', '3 6\n1 2 3 4 5 6'],
        ['样例 4：全访问同页', '4 6\n9 9 9 9 9 9'],
        ['测试点 5：容量大于访问数', '10 4\n5 2 5 8'],
        ['测试点 6：颠簸访问恰好满+1', '3 9\n1 2 3 4 1 2 3 4 1'],
        ['测试点 7：大页号边界', '2 5\n1000000000 999999999 1000000000 1 999999999'],
        ['测试点 8：单次访问', '5 1\n77'],
        ['测试点 9：容量 4 小访问 25', makeLru(4, 25, 6)],
        ['测试点 10：容量 5 高局部性', makeLru(5, 40, 7)],
        ['测试点 11：容量 8 随机 80', makeLru(8, 80, 15)],
        ['测试点 12：容量 10 随机 120', makeLru(10, 120, 20)],
        ['测试点 13：容量 15 抖动 200', makeLru(15, 200, 16)],
        ['测试点 14：容量 20 混合 350', makeLru(20, 350, 40)],
        ['测试点 15：容量 25 宽页号 500', makeLru(25, 500, 100)],
        ['测试点 16：容量 30 集中 800', makeLru(30, 800, 35)],
        ['测试点 17：容量 40 随机 1200', makeLru(40, 1200, 60)],
        ['测试点 18：容量 50 全规模压测', makeLru(50, 1500, 75)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-5-e');
    const makeValidHtml = (depthMax, lenTarget) => {
      const tags = ['div', 'span', 'p', 'b', 'i', 'ul', 'li', 'h1', 'code'];
      const brOpen = ['(', '[', '{'];
      const brClose = [')', ']', '}'];
      const st = [];
      let s = '';
      while (s.length < lenTarget) {
        if (st.length < depthMax && rng.bool(0.55)) {
          if (rng.bool(0.5)) {
            const t = rng.pick(tags);
            st.push({ type: 'tag', val: t });
            s += `<${t}>`;
          } else {
            const idx = rng.int(0, 2);
            st.push({ type: 'br', val: idx });
            s += brOpen[idx];
          }
        } else if (st.length > 0) {
          const top = st.pop();
          s += top.type === 'tag' ? `</${top.val}>` : brClose[top.val];
        } else {
          s += rng.pick(['a', 'b', 'x', '0', '1', '_']);
        }
      }
      while (st.length > 0) {
        const top = st.pop();
        s += top.type === 'tag' ? `</${top.val}>` : brClose[top.val];
      }
      return s;
    };
    const makeBrokenHtml = (lenTarget) => {
      let s = makeValidHtml(4, lenTarget);
      const mode = rng.int(1, 3);
      if (mode === 1) return s + ')';
      if (mode === 2) return '<div>' + s;
      const pos = rng.int(0, s.length - 1);
      return s.slice(0, pos) + ']' + s.slice(pos);
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-5', partNo: 5, grade: 4,
      title: 'STL容器实战：括号与简易标签校验',
      desc: '请你使用 `std::stack` 和 `std::map` 校验一段不含空白字符的简易标记文本 `s` 是否合法。\n\n文本中包含：\n- 成对的 HTML 简易标签：开始标签 `<name>` 与结束标签 `</name>`（其中 `name` 仅由小写英文字母或数字组成，非空）；\n- 三种成对括号：`()`、`[]`、`{}`；\n- 其他普通字符（忽略嵌套校验）。\n\n合法条件：所有标签和括号都必须严格按**后开先闭（LIFO）**原则正确嵌套配对，结束时栈为空。\n\n若不合法，输出一行 `INVALID`；若合法，第一行输出 `VALID`，随后按标签名字典序每行输出 `name count`（表示该标签成对出现的次数）；若合法但没有任何标签，第二行输出 `EMPTY`。',
      input: '一行一个不含空格的字符串 `s`。',
      output: '若不合法输出 `INVALID`；否则第一行输出 `VALID`，后续按字典序输出每个标签及出现次数（无标签时输出 `EMPTY`）。',
      range: '`1 ≤ |s| ≤ 2000`，保证每个 `<` 都有对应的 `>` 且中间内容为合法标签名或 `/标签名`。',
      sampleNotes: [
        '`<div>` 嵌套 `[...]` 与 `<b>...</b>` 严格匹配，输出 `VALID` 及各标签计数。',
        '`<b>(</b>)` 出现交叉嵌套，违反栈的后进先出原则，输出 `INVALID`。',
        '仅有合法括号没有 HTML 标签，输出 `VALID` 与 `EMPTY`。',
        '缺少闭合标签 `</p>` 时，遍历结束栈非空，输出 `INVALID`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    string s;
    if (!(cin >> s)) return 0;
    vector<string> st; // tags stored as "tag:name", brackets as "(", "[", "{"
    map<string, int> cnt;
    bool ok = true;
    for (size_t i = 0; i < s.size() && ok; i++) {
        char c = s[i];
        if (c == '<') {
            size_t j = s.find('>', i + 1);
            if (j == string::npos) { ok = false; break; }
            string inner = s.substr(i + 1, j - i - 1);
            i = j;
            if (inner.empty()) { ok = false; break; }
            if (inner[0] == '/') {
                string name = inner.substr(1);
                if (name.empty() || st.empty() || st.back() != "T:" + name) {
                    ok = false; break;
                }
                st.pop_back();
            } else {
                st.push_back("T:" + inner);
                cnt[inner]++;
            }
        } else if (c == '(' || c == '[' || c == '{') {
            st.push_back(string(1, c));
        } else if (c == ')' || c == ']' || c == '}') {
            string need = (c == ')') ? "(" : (c == ']' ? "[" : "{");
            if (st.empty() || st.back() != need) {
                ok = false; break;
            }
            st.pop_back();
        }
    }
    if (!ok || !st.empty()) {
        cout << "INVALID\\n";
        return 0;
    }
    cout << "VALID\\n";
    if (cnt.empty()) {
        cout << "EMPTY\\n";
    } else {
        for (map<string, int>::iterator it = cnt.begin(); it != cnt.end(); ++it) {
            cout << it->first << ' ' << it->second << '\\n';
        }
    }
    return 0;
}
`,
      hints: [
        '用一个统一的栈同时保存未闭合的标签与未闭合的左括号；为了避免标签名恰好叫 `"("` 等混淆，可以给标签加上前缀 `"T:"`。',
        '遇到 `<` 时用 `s.find(\'>\', i + 1)` 取出标签名：若以 `/` 开头则检查栈顶是否匹配并弹出；否则入栈并在 `map<string,int>` 中计数加 1。',
        '遍历结束后别忘了检查 `!st.empty()`（存在未闭合标签/括号也判为 `INVALID`）。',
      ],
      cases: [
        ['样例 1：标签与括号合法嵌套', '<div>[hi<b>ok</b>]</div>'],
        ['样例 2：交叉嵌套非法', '<b>(</b>)'],
        ['样例 3：仅括号无标签', '{[()()]}'],
        ['样例 4：未闭合标签', '<p>hello'],
        ['测试点 5：纯普通字符', 'abcdef123'],
        ['测试点 6：多余右括号', '<a>ok</a>]'],
        ['测试点 7：孤立闭合标签', '</div>'],
        ['测试点 8：标签内部括号不闭合', '<div>(abc</div>)'],
        ['测试点 9：同标签多层嵌套', '<div><div><div>x</div></div></div>'],
        ['测试点 10：多标签字典序输出', '<z><a1>x</a1><m>y</m></z><a1>z</a1>'],
        ['测试点 11：短合法随机 1', makeValidHtml(3, 40)],
        ['测试点 12：短非法随机 1', makeBrokenHtml(35)],
        ['测试点 13：中等合法随机 2', makeValidHtml(5, 100)],
        ['测试点 14：中等非法随机 2', makeBrokenHtml(90)],
        ['测试点 15：深嵌套合法', makeValidHtml(8, 220)],
        ['测试点 16：标签内错配', '<ul><li>(ok)</li><li>[bad}</li></ul>'],
        ['测试点 17：长合法随机 3', makeValidHtml(6, 500)],
        ['测试点 18：长非法随机 3', makeBrokenHtml(480)],
        ['测试点 19：超长合法压测', makeValidHtml(10, 1200)],
        ['测试点 20：超长非法压测', makeBrokenHtml(1200)],
      ],
    }));
  }

  // =========================================================================
  // 6. g4-matrix-6 (递归回溯与排列组合)
  // =========================================================================
  {
    const rng = makeRng('g4-matrix-6');
    out.push(makeProblem({
      parentSlug: 'g4-matrix-6', partNo: 1, grade: 4,
      title: '递归回溯与排列组合：组合数与第 k 个组合',
      desc: '从 `1, 2, ..., n` 中选出 `r` 个不同的整数并按升序排列，所有合法组合按字典序排列（从第 1 个开始编号）。\n\n给定 `n, r, k`，请你：\n1. 第一行输出组合总数 `C(n, r)`；\n2. 第二行按升序输出字典序第 `k` 个组合中的 `r` 个数字，用单个空格隔开。',
      input: '一行三个正整数 `n r k`。',
      output: '第一行一个整数，表示 `C(n, r)`。\n\n第二行 `r` 个升序整数，表示第 `k` 个组合。',
      range: '`1 ≤ r ≤ n ≤ 20`，`1 ≤ k ≤ C(n, r)`。',
      sampleNotes: [
        '从 1..4 选 2 个共 6 个组合：`(1,2), (1,3), (1,4), (2,3), (2,4), (3,4)`，第 4 个是 `2 3`。',
        '选 1 个元素时，第 3 个组合就是 `3`。',
        '选满全部元素时，只有 1 个组合 `1 2 3 4 5`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long C[25][25];

int main() {
    for (int i = 0; i <= 20; i++) {
        C[i][0] = C[i][i] = 1;
        for (int j = 1; j < i; j++) C[i][j] = C[i - 1][j - 1] + C[i - 1][j];
    }
    int n, r;
    long long k;
    if (!(cin >> n >> r >> k)) return 0;
    cout << C[n][r] << '\\n';
    int cur = 1;
    for (int pos = 0; pos < r; pos++) {
        int need = r - pos - 1;
        for (int x = cur; x <= n - need; x++) {
            long long cnt = C[n - x][need];
            if (k <= cnt) {
                if (pos > 0) cout << ' ';
                cout << x;
                cur = x + 1;
                break;
            }
            k -= cnt;
        }
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '先用杨辉三角预处理 `C[i][j] = C[i-1][j-1] + C[i-1][j]`（`n <= 20` 时 `C(20, 10) = 184756`，绝不会溢出）。',
        '逐位确定第 `k` 个组合：如果当前位选 `x`，后面还需从 `x+1..n` 选 `need = r - pos - 1` 个数，共有 `C[n - x][need]` 种方案。',
        '若 `k <= cnt` 说明当前位就是 `x`；否则令 `k -= cnt` 继续尝试下一个更大的 `x`。',
      ],
      cases: [
        ['样例 1：C(4,2) 第 4 个', '4 2 4'],
        ['样例 2：C(5,1) 第 3 个', '5 1 3'],
        ['样例 3：全选唯一组合', '5 5 1'],
        ['测试点 4：最小规模 1 选 1', '1 1 1'],
        ['测试点 5：C(6,3) 第 1 个', '6 3 1'],
        ['测试点 6：C(6,3) 最后一个', '6 3 20'],
        ['测试点 7：C(10,5) 中位数', '10 5 126'],
        ['测试点 8：C(12,4) 第 300 个', '12 4 300'],
        ['测试点 9：C(15,7) 随机 k', `15 7 ${rng.int(1000, 6000)}`],
        ['测试点 10：C(18,9) 随机 k', `18 9 ${rng.int(10000, 48000)}`],
        ['测试点 11：C(20,10) 第 1 个', '20 10 1'],
        ['测试点 12：C(20,10) 最后一个', '20 10 184756'],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-6-b');
    const makeSub = (n, lo, hi, target) => `${n} ${target}\n${rng.arr(n, lo, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g4-matrix-6', partNo: 2, grade: 4,
      title: '递归回溯与排列组合：子集和剪枝计数',
      desc: '给定 `n` 个正整数 `a[1..n]`（可能存在重复数值，但不同下标视为不同元素）和一个目标整数 `T`。\n\n请你使用**带剪枝的深度优先搜索（DFS）**统计有多少个子集（可以为空集）的元素之和恰好等于 `T`。',
      input: '第一行两个整数 `n T`。\n\n第二行 `n` 个正整数 `a[1] ... a[n]`。',
      output: '一行一个整数，表示元素和恰好等于 `T` 的子集个数。',
      range: '`1 ≤ n ≤ 22`，`0 ≤ T ≤ 10^9`，`1 ≤ a[i] ≤ 10^7`。',
      sampleNotes: [
        '`{1, 2, 3}`、`{2, 4}`、`{1, 5}` 共 3 个子集的和为 6。',
        '目标为 `0` 时，只有空集一种方案。',
        '所有数之和都小于 `T` 时，无解输出 `0`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int n;
long long T, ans = 0;
long long a[25], suf[25];

void dfs(int idx, long long sum) {
    if (sum == T) {
        // Since all a[i] > 0, no further element can keep sum == T
        ans++;
        return;
    }
    if (idx == n || sum > T || sum + suf[idx] < T) return;
    dfs(idx + 1, sum + a[idx]);
    dfs(idx + 1, sum);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    if (!(cin >> n >> T)) return 0;
    for (int i = 0; i < n; i++) cin >> a[i];
    sort(a, a + n, greater<long long>());
    suf[n] = 0;
    for (int i = n - 1; i >= 0; i--) suf[i] = suf[i + 1] + a[i];
    dfs(0, 0);
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '关键剪枝 1：所有元素均为正整数，一旦 `sum == T` 直接 `ans++` 返回；一旦 `sum > T` 立即剪枝。',
        '关键剪枝 2：预处理后缀和 `suf[idx]`，若 `sum + suf[idx] < T` 则即使全选剩下元素也不够，直接剪枝。',
        '将数组**从大到小**排序能更快触发 `sum > T` 剪枝，大幅缩短搜索时间。',
      ],
      cases: [
        ['样例 1：多种子集凑 6', '5 6\n1 2 3 4 5'],
        ['样例 2：目标为零选空集', '4 0\n2 4 6 8'],
        ['样例 3：目标超过总和', '4 100\n10 20 30 39'],
        ['测试点 4：全为 1 组合数验证', '10 5\n1 1 1 1 1 1 1 1 1 1'],
        ['测试点 5：单元素命中', '1 7\n7'],
        ['测试点 6：单元素未命中', '1 7\n6'],
        ['测试点 7：恰好全选', '6 21\n1 2 3 4 5 6'],
        ['测试点 8：2 的幂次唯一表示', '12 2730\n1 2 4 8 16 32 64 128 256 512 1024 2048'],
        ['测试点 9：大数值无解剪枝', '15 999999999\n10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000 10000000'],
        ['测试点 10：16 元素随机', makeSub(16, 1, 12, 20)],
        ['测试点 11：18 元素稀疏解', makeSub(18, 10, 80, 200)],
        ['测试点 12：20 元素全为 2', `20 20\n${Array(20).fill(2).join(' ')}`],
        ['测试点 13：21 元素随机大值', makeSub(21, 100, 500, 1800)],
        ['测试点 14：22 元素压测', makeSub(22, 1, 30, 80)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-6-c');
    out.push(makeProblem({
      parentSlug: 'g4-matrix-6', partNo: 3, grade: 4,
      title: '递归回溯与排列组合：N 皇后总解与首列定解',
      desc: '经典 `N` 皇后问题：在 `n × n` 的国际象棋棋盘上放置 `n` 个皇后，要求任意两个皇后不能处在同一行、同一列或同一条斜线上。\n\n给定棋盘大小 `n` 和一个列号 `c`（`1 ≤ c ≤ n`），请你输出两行：\n1. 第一行：`n` 皇后问题的总解数；\n2. 第二行：当**第 1 行的皇后固定放在第 `c` 列**时的合法解数。',
      input: '一行两个正整数 `n c`。',
      output: '第一行一个整数，表示总解数。\n\n第二行一个整数，表示第 1 行皇后位于第 `c` 列时的解数。',
      range: '`1 ≤ n ≤ 12`，`1 ≤ c ≤ n`。',
      sampleNotes: [
        '4 皇后总共有 2 个解，第一行放在第 2 列时恰有 1 个解。',
        '经典的 8 皇后问题共有 92 个解，第一行第 1 列有 4 个解。',
        '2 皇后和 3 皇后无解，输出均为 0。',
        '1 皇后只有 1 种放法。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int n, fixC;
long long totalSol = 0, fixedSol = 0;
bool col[15], d1[30], d2[30];
int firstCol = 0;

void dfs(int r) {
    if (r == n) {
        totalSol++;
        if (firstCol == fixC) fixedSol++;
        return;
    }
    for (int c = 0; c < n; c++) {
        if (col[c] || d1[r + c] || d2[r - c + n]) continue;
        if (r == 0) firstCol = c + 1;
        col[c] = d1[r + c] = d2[r - c + n] = true;
        dfs(r + 1);
        col[c] = d1[r + c] = d2[r - c + n] = false;
    }
}

int main() {
    if (!(cin >> n >> fixC)) return 0;
    dfs(0);
    cout << totalSol << '\\n' << fixedSol << '\\n';
    return 0;
}
`,
      hints: [
        '逐行递归放置皇后，第 `r` 行尝试列 `c = 0..n-1`，天然保证不同行。',
        '使用三个布尔数组 `col[c]`、`d1[r+c]`（主/副斜线之和相同）、`d2[r-c+n]`（差相同，加 `n` 防负下标）实现 `O(1)` 冲突判定。',
        '记录 `r == 0` 时选择的列号 `firstCol = c + 1`，到达终点时顺带累加 `fixedSol`。',
      ],
      cases: [
        ['样例 1：4 皇后首列 2', '4 2'],
        ['样例 2：8 皇后首列 1', '8 1'],
        ['样例 3：3 皇后无解', '3 2'],
        ['样例 4：1 皇后唯一解', '1 1'],
        ['测试点 5：2 皇后无解', '2 1'],
        ['测试点 6：4 皇后首列 1 无定解', '4 1'],
        ['测试点 7：5 皇后首列 3', '5 3'],
        ['测试点 8：6 皇后首列 2', '6 2'],
        ['测试点 9：7 皇后首列 4', '7 4'],
        ['测试点 10：8 皇后首列 4', '8 4'],
        ['测试点 11：9 皇后首列 5', '9 5'],
        ['测试点 12：9 皇后随机首列', `9 ${rng.int(1, 9)}`],
        ['测试点 13：10 皇后首列 2', '10 2'],
        ['测试点 14：10 皇后首列 5', '10 5'],
        ['测试点 15：11 皇后首列 6', '11 6'],
        ['测试点 16：12 皇后压测', '12 4'],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-6-d');
    const BASE_SUDOKU = [
      '534678912',
      '672195348',
      '198342567',
      '859761423',
      '426853791',
      '713924856',
      '961537284',
      '287419635',
      '345286179',
    ];
    const punchSudoku = (holes, extraPerm = true) => {
      let g = BASE_SUDOKU.map((r) => r.split(''));
      if (extraPerm) {
        const dMap = rng.perm(9);
        g = g.map((row) => row.map((ch) => String(dMap[Number(ch) - 1])));
      }
      const idxs = rng.shuffle(Array.from({ length: 81 }, (_, i) => i));
      for (let i = 0; i < holes; i++) {
        const p = idxs[i];
        g[Math.floor(p / 9)][p % 9] = '0';
      }
      return g.map((r) => r.join(' ')).join('\n');
    };
    const makeInvalid = (type) => {
      const g = BASE_SUDOKU.map((r) => r.split(''));
      if (type === 'row') g[0][1] = g[0][0];
      else if (type === 'col') g[3][2] = g[0][2];
      else g[1][1] = g[0][0];
      g[4][4] = '0';
      g[8][8] = '0';
      return g.map((r) => r.join(' ')).join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-6', partNo: 4, grade: 4,
      title: '递归回溯与排列组合：数独检验与回溯填补',
      desc: '给定一个 `9 × 9` 的数独棋盘，数字 `1~9` 表示已填数字，`0` 表示待填的空缺格子。\n\n请你完成以下两步：\n1. 首先检验**初始已填数字**是否符合数独规则（每行、每列、每个 `3×3` 九宫格内均不能出现重复的非零数字）。若违反规则，直接输出一行 `INVALID`；\n2. 若初始合法，则使用回溯搜索尝试填补全部空缺。若无解输出一行 `UNSOLVABLE`；若有解，输出补全后的 `9 × 9` 数独矩阵（保证有解测试点均存在**唯一解**）。',
      input: '共 `9` 行，每行 `9` 个整数（范围 `0~9`），用单个空格隔开。',
      output: '若初始不合法输出 `INVALID`；若无解输出 `UNSOLVABLE`；否则输出 `9` 行，每行 `9` 个用空格隔开的整数。',
      range: '输入固定为 `9 × 9` 网格，空缺格子数不超过 `25`。',
      sampleNotes: [
        '仅挖空 1 格的合法残局，直接填入缺失的数字即可。',
        '第 1 行出现两个相同的 `5`，初始即违反行规则，输出 `INVALID`。',
        '第 1 个 `3×3` 宫内出现重复数字，输出 `INVALID`。',
        '合法残局挖空多格后通过回溯补全唯一解。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int g[9][9];
bool rowU[9][10], colU[9][10], boxU[9][10];
vector<pair<int, int> > blanks;

bool solve(int idx) {
    if (idx == (int)blanks.size()) return true;
    int r = blanks[idx].first;
    int c = blanks[idx].second;
    int b = (r / 3) * 3 + (c / 3);
    for (int d = 1; d <= 9; d++) {
        if (rowU[r][d] || colU[c][d] || boxU[b][d]) continue;
        g[r][c] = d;
        rowU[r][d] = colU[c][d] = boxU[b][d] = true;
        if (solve(idx + 1)) return true;
        g[r][c] = 0;
        rowU[r][d] = colU[c][d] = boxU[b][d] = false;
    }
    return false;
}

int main() {
    for (int i = 0; i < 9; i++) {
        for (int j = 0; j < 9; j++) {
            cin >> g[i][j];
            if (g[i][j] != 0) {
                int d = g[i][j];
                int b = (i / 3) * 3 + (j / 3);
                if (rowU[i][d] || colU[j][d] || boxU[b][d]) {
                    cout << "INVALID\\n";
                    return 0;
                }
                rowU[i][d] = colU[j][d] = boxU[b][d] = true;
            } else {
                blanks.push_back(make_pair(i, j));
            }
        }
    }
    if (!solve(0)) {
        cout << "UNSOLVABLE\\n";
        return 0;
    }
    for (int i = 0; i < 9; i++) {
        for (int j = 0; j < 9; j++) {
            if (j) cout << ' ';
            cout << g[i][j];
        }
        cout << '\\n';
    }
    return 0;
}
`,
      hints: [
        '使用 `rowU[r][d]`、`colU[c][d]`、`boxU[b][d]`（其中 `b = (r/3)*3 + c/3`）在读入阶段同时完成合法性校验和状态初始化。',
        '将所有空缺坐标存入 `blanks` 列表，回溯时只需按顺序填充 `blanks[idx]`，尝试 `1..9` 并及时回滚标记。',
        '先判 `INVALID`，合法但 `solve(0)` 返回 `false` 时输出 `UNSOLVABLE`。',
      ],
      cases: [
        ['样例 1：挖空 1 格填补', punchSudoku(1, false)],
        ['样例 2：行冲突非法', makeInvalid('row')],
        ['样例 3：宫冲突非法', makeInvalid('box')],
        ['样例 4：挖空 6 格回溯', punchSudoku(6, false)],
        ['测试点 5：列冲突非法', makeInvalid('col')],
        ['测试点 6：已填满合法终盘', punchSudoku(0, false)],
        ['测试点 7：对角双空唯一解', '0 3 4 6 7 8 9 1 2\n6 7 2 1 9 5 3 4 8\n1 9 8 3 4 2 5 6 7\n8 5 9 7 6 1 4 2 3\n4 2 6 8 5 3 7 9 1\n7 1 3 9 2 4 8 5 6\n9 6 1 5 3 7 2 8 4\n2 8 7 4 1 9 6 3 5\n3 4 5 2 8 6 1 7 0'],
        ['测试点 8：初始合法但严格无解', '0 3 4 6 7 8 9 1 2\n6 7 2 1 9 5 3 4 8\n1 9 8 3 4 2 5 6 7\n5 8 9 7 6 1 4 2 3\n4 2 6 8 5 3 7 9 1\n7 1 3 9 2 4 8 5 6\n9 6 1 5 3 7 2 8 4\n2 0 7 4 1 9 6 3 5\n3 4 5 2 8 6 1 7 9'],
        ['测试点 9：挖空 3 格置换', punchSudoku(3, true)],
        ['测试点 10：挖空 5 格置换', punchSudoku(5, true)],
        ['测试点 11：挖空 8 格置换', punchSudoku(8, true)],
        ['测试点 12：挖空 10 格置换', punchSudoku(10, true)],
        ['测试点 13：挖空 12 格置换', punchSudoku(12, true)],
        ['测试点 14：挖空 14 格置换', punchSudoku(14, true)],
        ['测试点 15：挖空 16 格置换', punchSudoku(16, true)],
        ['测试点 16：挖空 18 格置换', punchSudoku(18, true)],
        ['测试点 17：挖空 20 格置换', punchSudoku(20, true)],
        ['测试点 18：挖空 22 格压测', punchSudoku(22, true)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-6-e');
    const makeWordCase = (r, c, alpha, words) => {
      const grid = [];
      for (let i = 0; i < r; i++) grid.push(rng.str(c, alpha));
      return `${r} ${c}\n${grid.join('\n')}\n${words.length}\n${words.join('\n')}`;
    };
    const embedWordCase = (r, c, q, maxLen) => {
      const alpha = 'ABCDE';
      const grid = [];
      for (let i = 0; i < r; i++) grid.push(rng.str(c, alpha).split(''));
      const words = [];
      const dx = [-1, 1, 0, 0], dy = [0, 0, -1, 1];
      for (let k = 0; k < q; k++) {
        if (k % 2 === 0) {
          // walk a valid simple path
          let x = rng.int(0, r - 1), y = rng.int(0, c - 1);
          const vis = new Set([`${x},${y}`]);
          let w = grid[x][y];
          const L = rng.int(2, Math.min(maxLen, r * c));
          for (let step = 1; step < L; step++) {
            const cands = [];
            for (let d = 0; d < 4; d++) {
              const nx = x + dx[d], ny = y + dy[d];
              if (nx >= 0 && nx < r && ny >= 0 && ny < c && !vis.has(`${nx},${ny}`)) cands.push([nx, ny]);
            }
            if (!cands.length) break;
            const nxt = rng.pick(cands);
            x = nxt[0]; y = nxt[1];
            vis.add(`${x},${y}`);
            w += grid[x][y];
          }
          words.push(w);
        } else {
          words.push(rng.str(rng.int(3, maxLen), alpha + 'Z'));
        }
      }
      return `${r} ${c}\n${grid.map((row) => row.join('')).join('\n')}\n${q}\n${words.join('\n')}`;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-6', partNo: 5, grade: 4,
      title: '递归回溯与排列组合：网格四向单词搜索',
      desc: '给定一个 `r × c` 的大写字母网格，以及 `q` 个待查询单词。\n\n判断每个单词是否可以由网格中的字母按**上、下、左、右四个相邻方向**依次连接而成，且同一路径中**同一个格子不能被重复使用**。对每个单词，能找到则输出 `YES`，否则输出 `NO`。',
      input: '第一行两个整数 `r c`。\n\n接下来 `r` 行，每行一个长度为 `c` 的大写字母字符串。\n\n接下来一行一个整数 `q`。\n\n接下来 `q` 行，每行一个由大写字母组成的查询单词。',
      output: '共 `q` 行，每行 `YES` 或 `NO`。',
      range: '`1 ≤ r, c ≤ 10`，`1 ≤ q ≤ 15`，`1 ≤ |word| ≤ 20`。',
      sampleNotes: [
        '`ABCCED` 与 `SEE` 均存在合法四方向不重访路径，`ABCB` 因不能回头复用 `B` 而输出 `NO`。',
        '单格网格只能匹配恰好为该字母且长度为 1 的单词。',
        '全相同字母的网格中，长度不超过 `r×c` 的同字母串均可拼出。',
        '包含网格中不存在的字母时可直接剪枝判 `NO`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

const int DX[4] = {-1, 1, 0, 0};
const int DY[4] = {0, 0, -1, 1};
int r, c;
string grid[12];
bool vis[12][12];
string word;

bool dfs(int x, int y, int idx) {
    if (grid[x][y] != word[idx]) return false;
    if (idx + 1 == (int)word.size()) return true;
    vis[x][y] = true;
    for (int d = 0; d < 4; d++) {
        int nx = x + DX[d], ny = y + DY[d];
        if (nx >= 0 && nx < r && ny >= 0 && ny < c && !vis[nx][ny]) {
            if (dfs(nx, ny, idx + 1)) {
                vis[x][y] = false;
                return true;
            }
        }
    }
    vis[x][y] = false;
    return false;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    if (!(cin >> r >> c)) return 0;
    int gridCnt[26] = {0};
    for (int i = 0; i < r; i++) {
        cin >> grid[i];
        for (int j = 0; j < c; j++) gridCnt[grid[i][j] - 'A']++;
    }
    int q;
    cin >> q;
    while (q--) {
        cin >> word;
        // Frequency pruning
        int wCnt[26] = {0};
        bool possible = ((int)word.size() <= r * c);
        for (size_t i = 0; i < word.size() && possible; i++) {
            int ch = word[i] - 'A';
            wCnt[ch]++;
            if (wCnt[ch] > gridCnt[ch]) possible = false;
        }
        // Reverse if last char is rarer than first char to shrink branching factor
        if (possible && gridCnt[word.back() - 'A'] < gridCnt[word.front() - 'A']) {
            reverse(word.begin(), word.end());
        }
        bool found = false;
        if (possible) {
            memset(vis, 0, sizeof(vis));
            for (int i = 0; i < r && !found; i++) {
                for (int j = 0; j < c && !found; j++) {
                    if (grid[i][j] == word[0] && dfs(i, j, 0)) found = true;
                }
            }
        }
        cout << (found ? "YES" : "NO") << '\\n';
    }
    return 0;
}
`,
      hints: [
        '标准的网格回溯模板：进入 `(x, y)` 时标记 `vis[x][y] = true`，递归四个方向，返回前务必回溯重置 `vis[x][y] = false`。',
        '剪枝优化 1：先统计网格与单词中每个字母的频次，若单词所需某字母超过网格拥有数直接判 `NO`。',
        '剪枝优化 2：如果单词尾字母在网格中出现次数少于首字母，将单词反转后搜索，可大幅减少无效分支（防全 `A` 末尾 `B` 陷阱）。',
      ],
      cases: [
        ['样例 1：经典 ABC 网格', '3 4\nABCE\nSFCS\nADEE\n3\nABCCED\nSEE\nABCB'],
        ['样例 2：单格网格', '1 1\nA\n2\nA\nAA'],
        ['样例 3：全同字母长度判定', '2 2\nAA\nAA\n3\nAAAA\nAAAAA\nAAA'],
        ['样例 4：缺少字母快速剪枝', '2 3\nABC\nDEF\n3\nABED\nAG\nFEDCB'],
        ['测试点 5：全 A 末尾 B 反搜剪枝', `6 6\n${Array(6).fill('AAAAAA').join('\n')}\n2\n${'A'.repeat(15)}B\n${'A'.repeat(18)}`],
        ['测试点 6：单行往返禁止', '1 5\nABCBA\n3\nABCBA\nABCA\nCBC'],
        ['测试点 7：单列搜索', '5 1\nA\nB\nC\nD\nE\n3\nEDCBA\nABD\nBCD'],
        ['测试点 8：4x4 随机多词', embedWordCase(4, 4, 8, 7)],
        ['测试点 9：5x5 随机多词', embedWordCase(5, 5, 10, 9)],
        ['测试点 10：6x6 混合二字元', makeWordCase(6, 6, 'AB', ['ABABABAB', 'BABABABA', 'AAAAAABB', 'AABBAAAB', 'BBBBBBBB'])],
        ['测试点 11：6x6 嵌入路径', embedWordCase(6, 6, 12, 12)],
        ['测试点 12：7x7 嵌入路径', embedWordCase(7, 7, 10, 14)],
        ['测试点 13：8x8 嵌入路径', embedWordCase(8, 8, 12, 15)],
        ['测试点 14：8x8 双字母长路径', makeWordCase(8, 8, 'XY', ['XYXYXYXYXY', 'YYYYYYYYYY', 'XXXXXXXXXX', 'XYYXXYYXXY', 'YXYYXYYXYY'])],
        ['测试点 15：9x9 嵌入路径', embedWordCase(9, 9, 12, 16)],
        ['测试点 16：9x9 全 A 加单 Z', `9 9\n${Array(8).fill('AAAAAAAAA').join('\n')}\nAAAAAAAAZ\n3\nAAAAAAAAZ\nAAAAAAAAAAAAAAA\nZAAAAAAAAAAAAAA`],
        ['测试点 17：10x10 嵌入 12 词', embedWordCase(10, 10, 12, 18)],
        ['测试点 18：10x10 极端同字反搜', `10 10\n${Array(9).fill('AAAAAAAAAA').join('\n')}\nAAAAAAAAAB\n2\n${'A'.repeat(19)}B\n${'A'.repeat(20)}`],
        ['测试点 19：10x10 满问嵌入', embedWordCase(10, 10, 15, 15)],
        ['测试点 20：10x10 综合压测', embedWordCase(10, 10, 15, 20)],
      ],
    }));
  }

  // =========================================================================
  // 7. g4-matrix-7 (四级综合算法实战)
  // =========================================================================
  {
    const rng = makeRng('g4-matrix-7');
    const makeBoxes = (n, V, lo, hi) => `${n} ${V}\n${rng.arr(n, lo, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g4-matrix-7', partNo: 1, grade: 4,
      title: '四级综合算法实战：快递双指针装箱',
      desc: '快递驿站有 `n` 件待打包的包裹，第 `i` 件包裹的体积为 `a[i]`。每只标准快递箱的容积上限为 `V`，并且**每只箱子最多只能装 2 件包裹**（保证每件包裹自身体积均不超过 `V`）。\n\n请你使用排序与双指针贪心策略，计算至少需要多少只快递箱才能装完所有包裹。',
      input: '第一行两个整数 `n V`。\n\n第二行 `n` 个正整数 `a[1] ... a[n]`（`1 ≤ a[i] ≤ V`）。',
      output: '一行一个整数，表示所需最少快递箱数量。',
      range: '`1 ≤ n ≤ 2000`，`1 ≤ a[i] ≤ V ≤ 10^9`。',
      sampleNotes: [
        '排序后为 `[1,2,2,3]`：`1+2≤3` 配一箱，剩下的 `2`、`3` 各占一箱，共 3 箱。',
        '两两首尾配对 `(1,4)` 与 `(2,3)` 恰好装满 2 只箱子。',
        '任意两件体积之和都超过上限 `V`，只能每件单独装箱。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    long long V;
    if (!(cin >> n >> V)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    sort(a.begin(), a.end());
    int l = 0, r = n - 1, boxes = 0;
    while (l <= r) {
        if (l < r && a[l] + a[r] <= V) {
            l++;
        }
        r--;
        boxes++;
    }
    cout << boxes << '\\n';
    return 0;
}
`,
      hints: [
        '将包裹按体积升序排序，设左指针 `l = 0`（最轻）、右指针 `r = n - 1`（最重）。',
        '每次优先尝试让最重的 `a[r]` 与最轻的 `a[l]` 配对：若 `a[l] + a[r] <= V` 则两件同箱 `l++, r--`；否则最重件只能独占一箱 `r--`。',
        '注意 `V` 与 `a[i]` 可达 `10^9`，相加可能超过 `int` 上限，务必用 `long long`。',
      ],
      cases: [
        ['样例 1：经典配对', '4 3\n3 2 2 1'],
        ['样例 2：刚好两两满箱', '4 5\n4 1 3 2'],
        ['样例 3：无法配对各自成箱', '4 10\n6 7 8 9'],
        ['测试点 4：单件包裹', '1 100\n100'],
        ['测试点 5：全部刚好半箱', '6 10\n5 5 5 5 5 5'],
        ['测试点 6：大数相加防溢出', '4 1000000000\n500000000 500000000 600000000 400000000'],
        ['测试点 7：奇数个全相同可配', '7 10\n4 4 4 4 4 4 4'],
        ['测试点 8：极值 1 与 V 混合', '8 100\n1 100 1 99 2 98 50 51'],
        ['测试点 9：小规模随机 20', makeBoxes(20, 50, 1, 50)],
        ['测试点 10：中等规模 100', makeBoxes(100, 1000, 100, 900)],
        ['测试点 11：大体积 500', makeBoxes(500, 1000000000, 1, 1000000000)],
        ['测试点 12：全规模 1500 压测', makeBoxes(1500, 1000000, 200000, 800000)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-7-b');
    const makeExpr = (depth, maxNum) => {
      if (depth === 0) return String(rng.int(1, maxNum));
      const op = rng.pick(['+', '-', '*']);
      const wrap = (s) => (rng.bool(0.45) ? `(${s})` : s);
      return `${wrap(makeExpr(depth - 1, maxNum))}${op}${wrap(makeExpr(depth - 1, maxNum))}`;
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-7', partNo: 2, grade: 4,
      title: '四级综合算法实战：带括号整数中缀计算器',
      desc: '给定一个不含空格的合法整数中缀算术表达式字符串 `s`，支持以下运算：\n- 二元运算：`+`、`-`、`*`、`/`（整数除法按 C++ 规则向零取整，保证除数不为 0）；\n- 一元负号：例如 `-5`、`(-3+2)*4`、`10*-2`；\n- 圆括号 `(` 和 `)`。\n\n请按照常规运算符优先级（括号 > 乘除 > 加减，同级从左到右）计算并输出表达式的精确值（中间结果与最终结果均在 `long long` 范围内）。',
      input: '一行一个不含空格的字符串 `s`，表示合法的中缀表达式。',
      output: '一行一个整数，表示表达式的计算结果。',
      range: '`1 ≤ |s| ≤ 300`，所有中间结果与最终结果绝对值不超过 `9 × 10^18`。',
      sampleNotes: [
        '先算乘除再算加减：`2 * 3 = 6`，`8 / 4 = 2`，`1 + 6 - 2 = 5`。',
        '先算括号内 `1 + 2 = 3`，再算 `3 * (4 - 6) = -6`。',
        '向零取整：`-7 / 2 = -3`，注意不是向下取整的 `-4`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

string s;
size_t pos;

long long parseExpr();

long long parseFactor() {
    if (s[pos] == '+') {
        pos++;
        return parseFactor();
    }
    if (s[pos] == '-') {
        pos++;
        return -parseFactor();
    }
    if (s[pos] == '(') {
        pos++; // skip '('
        long long val = parseExpr();
        pos++; // skip ')'
        return val;
    }
    long long num = 0;
    while (pos < s.size() && isdigit((unsigned char)s[pos])) {
        num = num * 10 + (s[pos] - '0');
        pos++;
    }
    return num;
}

long long parseTerm() {
    long long val = parseFactor();
    while (pos < s.size() && (s[pos] == '*' || s[pos] == '/')) {
        char op = s[pos++];
        long long rhs = parseFactor();
        if (op == '*') val *= rhs;
        else val /= rhs;
    }
    return val;
}

long long parseExpr() {
    long long val = parseTerm();
    while (pos < s.size() && (s[pos] == '+' || s[pos] == '-')) {
        char op = s[pos++];
        long long rhs = parseTerm();
        if (op == '+') val += rhs;
        else val -= rhs;
    }
    return val;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    if (!(cin >> s)) return 0;
    pos = 0;
    cout << parseExpr() << '\\n';
    return 0;
}
`,
      hints: [
        '使用递归下降法（或双栈法）处理优先级最不易出错：`parseExpr` 处理加减，`parseTerm` 处理乘除，`parseFactor` 处理数字、括号与一元正负号。',
        '在 `parseFactor` 开头遇到 `+` 或 `-` 时，递归调用 `parseFactor()` 即可自然支持 `-5`、`--3`、`10*-2`、`-(2+3)` 等情况。',
        '所有数值均用 `long long` 保存，C++ 整数除法 `/` 天然满足向零取整。',
      ],
      cases: [
        ['样例 1：四则混合优先级', '1+2*3-8/4'],
        ['样例 2：括号嵌套含负结果', '(1+2)*(4-6)'],
        ['样例 3：负数向零取整', '-7/2'],
        ['测试点 4：单个正整数', '42'],
        ['测试点 5：单个负整数', '-12345'],
        ['测试点 6：双重负号与乘负', '10*-2+--5'],
        ['测试点 7：括号前带负号', '-(3+4*(2-5))'],
        ['测试点 8：连续左结合除减', '100/5/4-10-3-2'],
        ['测试点 9：大数乘法防 int 溢出', '1000000*1000000+123456789'],
        ['测试点 10：深层嵌套括号', '((((1+2)*3+4)*5+6)*7+8)'],
        ['测试点 11：混合整除与余数', '17/3*3+17-17/3*3'],
        ['测试点 12：随机表达式 1', makeExpr(3, 15)],
        ['测试点 13：随机表达式 2', makeExpr(4, 9)],
        ['测试点 14：长链加减乘压测', '1*2*3*4*5*6*7*8*9*10+1000000000000/1000-(99999*99999)'],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-7-c');
    const makeMemOps = (M, q, maxAlloc) => {
      const lines = [`${M} ${q}`];
      const alive = [];
      let nextId = 1;
      for (let i = 0; i < q; i++) {
        const r = rng.int(1, 10);
        if (r <= 5) {
          const id = nextId++;
          const sz = rng.int(1, maxAlloc);
          lines.push(`ALLOC ${id} ${sz}`);
          alive.push(id);
        } else if (r <= 8 && alive.length > 0) {
          const idx = rng.int(0, alive.length - 1);
          const id = alive[idx];
          alive.splice(idx, 1);
          lines.push(`FREE ${id}`);
        } else if (r === 9) {
          lines.push(`FREE ${rng.int(9000, 9999)}`);
        } else {
          lines.push('QUERY');
        }
      }
      if (!lines.some((l) => l === 'QUERY')) lines[lines.length - 1] = 'QUERY';
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-7', partNo: 3, grade: 4,
      title: '四级综合算法实战：内存块分配与空闲合并',
      desc: '请你模拟一个简易的内存管理器。初始时有一整块连续空闲内存，地址范围为 `[0, M - 1]`（总长度为 `M`）。\n\n依次处理 `q` 条指令：\n- `ALLOC id sz`：采用**首次适应（First-Fit）**策略，从低地址向高地址查找**第一段**长度 `≥ sz` 的连续空闲块。若找到，从该空闲块的起始地址切出长度 `sz` 分配给编号 `id`（保证成功的 `id` 当前未被占用），并输出分配得到的**起始地址**；若无满足条件的空闲块，输出 `-1`；\n- `FREE id`：释放编号 `id` 占用的内存块，并将所有相邻的空闲块立即**合并**成更大的连续空闲块；若当前不存在编号 `id` 的已分配块，输出 `ERR`；\n- `QUERY`：输出一行两个整数 `freeCnt maxFree`，分别表示当前**空闲块段数**与**最大单个空闲块的长度**（若无空闲块则输出 `0 0`）。',
      input: '第一行两个正整数 `M q`。\n\n接下来 `q` 行，每行一条指令（`ALLOC id sz`、`FREE id` 或 `QUERY`）。',
      output: '每条 `ALLOC` 输出起始地址或 `-1`；每条失败的 `FREE` 输出 `ERR`（成功释放不输出）；每条 `QUERY` 输出 `freeCnt maxFree`。',
      range: '`1 ≤ M ≤ 10^9`，`1 ≤ q ≤ 500`，`1 ≤ id ≤ 10^6`，`1 ≤ sz ≤ M`。',
      sampleNotes: [
        '分配 1(长3) 得 `0`，分配 2(长4) 得 `3`，剩余 `[7,9]` 长 3；释放 1 后空闲块为 `[0,2]` 与 `[7,9]` 共 2 段最大长 3。',
        '相邻的两个已分配块先后释放时，必须与中间或两侧的空闲块完全合并成 1 整段。',
        '释放不存在的编号输出 `ERR`；内存耗尽时 `QUERY` 输出 `0 0`。',
        '首次适应总是优先填入**低地址**中首个容得下的空洞。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

struct Seg {
    long long l, r; // inclusive [l, r]
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    long long M;
    int q;
    if (!(cin >> M >> q)) return 0;
    vector<Seg> freeList;
    Seg init; init.l = 0; init.r = M - 1;
    freeList.push_back(init);
    map<int, Seg> used;

    while (q--) {
        string op;
        cin >> op;
        if (op == "ALLOC") {
            int id; long long sz;
            cin >> id >> sz;
            int found = -1;
            for (size_t i = 0; i < freeList.size(); i++) {
                if (freeList[i].r - freeList[i].l + 1 >= sz) {
                    found = (int)i;
                    break;
                }
            }
            if (found == -1) {
                cout << "-1\\n";
            } else {
                long long start = freeList[found].l;
                Seg u; u.l = start; u.r = start + sz - 1;
                used[id] = u;
                if (freeList[found].l + sz > freeList[found].r) {
                    freeList.erase(freeList.begin() + found);
                } else {
                    freeList[found].l += sz;
                }
                cout << start << '\\n';
            }
        } else if (op == "FREE") {
            int id;
            cin >> id;
            map<int, Seg>::iterator it = used.find(id);
            if (it == used.end()) {
                cout << "ERR\\n";
            } else {
                Seg seg = it->second;
                used.erase(it);
                size_t pos = 0;
                while (pos < freeList.size() && freeList[pos].l < seg.l) pos++;
                freeList.insert(freeList.begin() + pos, seg);
                // Merge with next
                if (pos + 1 < freeList.size() && freeList[pos].r + 1 == freeList[pos + 1].l) {
                    freeList[pos].r = freeList[pos + 1].r;
                    freeList.erase(freeList.begin() + pos + 1);
                }
                // Merge with prev
                if (pos > 0 && freeList[pos - 1].r + 1 == freeList[pos].l) {
                    freeList[pos - 1].r = freeList[pos].r;
                    freeList.erase(freeList.begin() + pos);
                }
            }
        } else if (op == "QUERY") {
            long long maxLen = 0;
            for (size_t i = 0; i < freeList.size(); i++) {
                long long len = freeList[i].r - freeList[i].l + 1;
                if (len > maxLen) maxLen = len;
            }
            cout << freeList.size() << ' ' << maxLen << '\\n';
        }
    }
    return 0;
}
`,
      hints: [
        '使用按起始地址 `l` 有序排列的区间数组 `freeList` 维护所有空闲块，使用 `map<int, Seg> used` 记录每个活跃 `id` 的占用区间。',
        '`ALLOC` 顺序扫描 `freeList` 找到第一个长度 `r - l + 1 >= sz` 的区间并切出前缀（若恰好用完则删除该空闲段）。',
        '`FREE` 按序插回 `freeList` 后，务必先检查右侧相邻合并再检查左侧相邻合并，确保最多只需两次判断就完成三段合一。',
      ],
      cases: [
        ['样例 1：基础分配释放查询', '10 4\nALLOC 1 3\nALLOC 2 4\nFREE 1\nQUERY'],
        ['样例 2：三段连续合并', '12 7\nALLOC 1 4\nALLOC 2 4\nALLOC 3 4\nFREE 1\nFREE 3\nFREE 2\nQUERY'],
        ['样例 3：异常释放与耗尽', '8 5\nALLOC 1 8\nALLOC 2 1\nFREE 99\nFREE 1\nQUERY'],
        ['样例 4：首次适应低址优先', '10 7\nALLOC 1 3\nALLOC 2 2\nALLOC 3 3\nFREE 1\nFREE 3\nALLOC 4 2\nQUERY'],
        ['测试点 5：重复释放报错', '10 4\nALLOC 1 5\nFREE 1\nFREE 1\nQUERY'],
        ['测试点 6：刚好填满再全清', '100 6\nALLOC 10 30\nALLOC 20 70\nQUERY\nFREE 10\nFREE 20\nQUERY'],
        ['测试点 7：大地址 10^9 内存池', '1000000000 6\nALLOC 1 400000000\nALLOC 2 500000000\nALLOC 3 200000000\nFREE 1\nALLOC 4 300000000\nQUERY'],
        ['测试点 8：碎片化无法分配大块', '10 7\nALLOC 1 2\nALLOC 2 3\nALLOC 3 2\nALLOC 4 3\nFREE 1\nFREE 3\nALLOC 5 4'],
        ['测试点 9：小内存池高频 25 次', makeMemOps(30, 25, 10)],
        ['测试点 10：碎片合并测试 50 次', makeMemOps(60, 50, 15)],
        ['测试点 11：中等 100 次混合', makeMemOps(200, 100, 40)],
        ['测试点 12：大块请求 150 次', makeMemOps(500, 150, 120)],
        ['测试点 13：极小碎片 200 次', makeMemOps(100, 200, 8)],
        ['测试点 14：高并发 300 次', makeMemOps(10000, 300, 800)],
        ['测试点 15：十亿地址池 400 次', makeMemOps(1000000000, 400, 100000000)],
        ['测试点 16：全规模 500 次压测', makeMemOps(50000, 500, 2500)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-7-d');
    const makeSpiralQ = (n, m, q) => {
      const lines = [`${n} ${m} ${q}`];
      const tot = n * m;
      for (let i = 0; i < q; i++) {
        lines.push(`${rng.int(1, tot)} ${rng.int(1, tot)}`);
      }
      return lines.join('\n');
    };
    out.push(makeProblem({
      parentSlug: 'g4-matrix-7', partNo: 4, grade: 4,
      title: '四级综合算法实战：螺旋矩阵填数曼哈顿距',
      desc: '将整数 `1, 2, ..., n × m` 按照**从左上角出发、顺时针由外向内螺旋**的顺序填入一个 `n × m` 的矩阵中。\n\n随后给定 `q` 次查询，每次给出两个矩阵中的数字 `a` 和 `b`，请你计算它们在螺旋矩阵中所在格子的**曼哈顿距离**：`|r(a) - r(b)| + |c(a) - c(b)|`。',
      input: '第一行三个正整数 `n m q`。\n\n接下来 `q` 行，每行两个正整数 `a b`（`1 ≤ a, b ≤ n × m`）。',
      output: '共 `q` 行，每行一个整数，表示对应的曼哈顿距离。',
      range: '`1 ≤ n, m ≤ 200`，`1 ≤ q ≤ 1000`。',
      sampleNotes: [
        '`3×3` 螺旋矩阵中，`1` 在 `(0,0)`、`9` 在 `(1,1)` 距离为 2，`4` 在 `(1,2)`、`8` 在 `(1,0)` 距离为 2。',
        '`2×4` 非方阵螺旋：`[1,2,3,4; 8,7,6,5]`，按顺时针外圈向内填充。',
        '查询两个相同数字时，曼哈顿距离必为 `0`。',
        '单行矩阵中两数字距离就是它们之差的绝对值。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int posR[40005], posC[40005];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n, m, q;
    if (!(cin >> n >> m >> q)) return 0;
    int top = 0, bot = n - 1, left = 0, right = m - 1;
    int cur = 1;
    while (top <= bot && left <= right) {
        for (int j = left; j <= right; j++) { posR[cur] = top; posC[cur] = j; cur++; }
        top++;
        for (int i = top; i <= bot; i++) { posR[cur] = i; posC[cur] = right; cur++; }
        right--;
        if (top <= bot) {
            for (int j = right; j >= left; j--) { posR[cur] = bot; posC[cur] = j; cur++; }
            bot--;
        }
        if (left <= right) {
            for (int i = bot; i >= top; i--) { posR[cur] = i; posC[cur] = left; cur++; }
            left++;
        }
    }
    while (q--) {
        int a, b;
        cin >> a >> b;
        cout << abs(posR[a] - posR[b]) + abs(posC[a] - posC[b]) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '维护四个边界 `top, bot, left, right` 按“右 → 下 → 左 → 上”顺时针螺旋填数。',
        '关键防错：非方阵时在走完“右”和“下”之后，必须再判断 `if (top <= bot)` 与 `if (left <= right)`，避免重复覆盖同一行/列！',
        '不必真的存下矩阵值，只需在填入 `cur` 时直接记录坐标 `posR[cur], posC[cur]`，即可 `O(1)` 回答每次查询。',
      ],
      cases: [
        ['样例 1：3x3 方阵查询', '3 3 2\n1 9\n4 8'],
        ['样例 2：2x4 扁长矩阵', '2 4 3\n1 5\n2 8\n4 7'],
        ['样例 3：同值零距离', '4 4 2\n1 1\n16 16'],
        ['样例 4：单行矩阵', '1 7 3\n1 7\n3 5\n2 6'],
        ['测试点 5：单列矩阵', '7 1 3\n1 7\n2 5\n4 4'],
        ['测试点 6：1x1 最小矩阵', '1 1 1\n1 1'],
        ['测试点 7：3x5 奇偶非方阵', '3 5 4\n1 15\n6 14\n10 12\n3 13'],
        ['测试点 8：5x3 竖长非方阵', '5 3 4\n1 15\n5 12\n9 14\n2 8'],
        ['测试点 9：10x10 随机 15 查', makeSpiralQ(10, 10, 15)],
        ['测试点 10：17x23 随机 30 查', makeSpiralQ(17, 23, 30)],
        ['测试点 11：30x30 随机 50 查', makeSpiralQ(30, 30, 50)],
        ['测试点 12：50x40 随机 100 查', makeSpiralQ(50, 40, 100)],
        ['测试点 13：80x80 随机 200 查', makeSpiralQ(80, 80, 200)],
        ['测试点 14：100x120 随机 300 查', makeSpiralQ(100, 120, 300)],
        ['测试点 15：150x150 随机 500 查', makeSpiralQ(150, 150, 500)],
        ['测试点 16：1x200 极限单行', makeSpiralQ(1, 200, 100)],
        ['测试点 17：200x1 极限单列', makeSpiralQ(200, 1, 100)],
        ['测试点 18：200x200 满规模压测', makeSpiralQ(200, 200, 1000)],
      ],
    }));
  }

  {
    const rng = makeRng('g4-matrix-7-e');
    const makePrices = (n, lo, hi) => `${n}\n${rng.arr(n, lo, hi).join(' ')}`;
    out.push(makeProblem({
      parentSlug: 'g4-matrix-7', partNo: 5, grade: 4,
      title: '四级综合算法实战：股票单次与两次最大利润',
      desc: '给定一支股票连续 `n` 天的价格序列 `p[1..n]`。\n\n规则：你**同一时间最多持有一股**股票（必须先卖出当前持有的股票，才能再次买入）；同一天内允许先卖后买（收益不变）。若不进行任何交易，利润为 `0`。\n\n请你使用状态机递推分别计算：\n1. 第一行：最多完成 **1 次交易**（一次买入 + 一次卖出）所能获得的最大利润；\n2. 第二行：最多完成 **2 次交易**所能获得的最大利润。',
      input: '第一行一个整数 `n`。\n\n第二行 `n` 个整数 `p[1] ... p[n]`，表示每天的股价。',
      output: '第一行一个整数，表示最多 1 次交易的最大利润。\n\n第二行一个整数，表示最多 2 次交易的最大利润。',
      range: '`1 ≤ n ≤ 2000`，`0 ≤ p[i] ≤ 10^9`。',
      sampleNotes: [
        '单次交易选 `0→3`（利润 3）；两次交易选 `0→3` 与 `1→4`（利润 `3+3=6`）。',
        '单调递增时，1 次与 2 次交易最大利润相同，均为 `p[n] - p[1]`。',
        '单调递减时无法盈利，两次输出均为 `0`。',
        '仅有 1 天数据时无法完成交易，利润为 `0`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(NULL);
    int n;
    if (!(cin >> n)) return 0;
    const long long NEG_INF = -(1LL << 60);
    long long buy1 = NEG_INF, sell1 = 0;
    long long buy2 = NEG_INF, sell2 = 0;
    for (int i = 0; i < n; i++) {
        long long p;
        cin >> p;
        if (-p > buy1) buy1 = -p;
        if (buy1 + p > sell1) sell1 = buy1 + p;
        if (sell1 - p > buy2) buy2 = sell1 - p;
        if (buy2 + p > sell2) sell2 = buy2 + p;
    }
    cout << sell1 << '\\n' << sell2 << '\\n';
    return 0;
}
`,
      hints: [
        '维护 4 个状态的最大资产余额：`buy1`（完成第 1 次买入）、`sell1`（完成第 1 次卖出）、`buy2`（完成第 2 次买入）、`sell2`（完成第 2 次卖出）。',
        '第 `i` 天股价为 `p` 时按顺序更新：`buy1 = max(buy1, -p)`，`sell1 = max(sell1, buy1 + p)`，`buy2 = max(buy2, sell1 - p)`，`sell2 = max(sell2, buy2 + p)`。',
        '注意股价上限为 `10^9`，初始化 `buy1 = buy2 = -(1LL << 60)` 并全程使用 `long long`。',
      ],
      cases: [
        ['样例 1：经典双峰交易', '8\n3 3 5 0 0 3 1 4'],
        ['样例 2：严格递增', '5\n1 2 3 4 5'],
        ['样例 3：严格递减零利润', '5\n7 6 4 3 1'],
        ['样例 4：单天无交易', '1\n100'],
        ['测试点 5：全价相同', '6\n5 5 5 5 5 5'],
        ['测试点 6：双波峰大价差防溢出', '5\n0 1000000000 0 1000000000 500000000'],
        ['测试点 7：三波峰挑两段最优', '9\n1 4 2 9 1 6 2 8 1'],
        ['测试点 8：V 字反弹', '7\n10 7 4 1 3 6 12'],
        ['测试点 9：两段不相连极值', '6\n2 1 4 5 2 97'],
        ['测试点 10：两天上涨', '2\n10 99'],
        ['测试点 11：两天下跌', '2\n99 10'],
        ['测试点 12：随机 20 天', makePrices(20, 0, 50)],
        ['测试点 13：随机 50 天', makePrices(50, 10, 200)],
        ['测试点 14：锯齿波动 100 天', `${100}\n${Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 10 : 100) + rng.int(-3, 3)).join(' ')}`],
        ['测试点 15：随机 200 天大价', makePrices(200, 0, 1000000)],
        ['测试点 16：随机 500 天', makePrices(500, 0, 100000000)],
        ['测试点 17：随机 1000 天', makePrices(1000, 0, 1000000000)],
        ['测试点 18：递增后暴跌 1500 天', `${1500}\n${Array.from({ length: 1500 }, (_, i) => (i < 750 ? i * 1000000 : (1500 - i) * 1000000)).join(' ')}`],
        ['测试点 19：大额随机 1800 天', makePrices(1800, 100000000, 1000000000)],
        ['测试点 20：二千天极值压测', makePrices(2000, 0, 1000000000)],
      ],
    }));
  }

  return out;
}

module.exports = build;

'use strict';
/**
 * cpp-templates.js —— 80 个经典 C++ 竞赛与课程实战代码模板库（10 大分类 × 每类 8 个）
 *
 * 每个模板均包含可直接编译的完整核心逻辑，支持在学习工具箱中：
 *   · 按分类 / GESP 等级 / 关键词即时检索
 *   · 一键复制到剪贴板、收藏置顶、或在关卡编辑器中一键插入
 */
(function () {
  const T = [
    // ── 1. 基础与输入输出 (8) ────────────────────────────────────────────────
    {
      id: 'io-fast-starter',
      cat: '基础与输入输出',
      title: '竞赛万能开头与 I/O 加速',
      level: 'GESP 1级',
      note: '包含万能头文件并关闭 cin/cout 同步流，写题首选起手式',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  ios::sync_with_stdio(false);
  cin.tie(nullptr);

  // 在这里编写解题代码
  return 0;
}`,
    },
    {
      id: 'io-freopen',
      cat: '基础与输入输出',
      title: 'CSP / GESP 文件读写 freopen',
      level: 'GESP 2级',
      note: '线下评测从 .in / .out 读写时放在 main 函数第一行',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  freopen("problem.in", "r", stdin);
  freopen("problem.out", "w", stdout);
  ios::sync_with_stdio(false);
  cin.tie(nullptr);

  int a, b;
  if (cin >> a >> b) cout << a + b << "\\n";
  return 0;
}`,
    },
    {
      id: 'io-fast-read',
      cat: '基础与输入输出',
      title: '手写整数快读 read()',
      level: 'GESP 5级',
      note: '百万级数字输入比 cin 更快，支持负数与 long long',
      code: `long long read() {
  long long x = 0, f = 1;
  int c = getchar();
  while (c < '0' || c > '9') {
    if (c == '-') f = -1;
    c = getchar();
  }
  while (c >= '0' && c <= '9') {
    x = x * 10 + (c - '0');
    c = getchar();
  }
  return x * f;
}`,
    },
    {
      id: 'io-precision-align',
      cat: '基础与输入输出',
      title: '固定小数位、前导零与场宽对齐',
      level: 'GESP 1级',
      note: 'iomanip 格式化输出小数位数、右对齐和补零',
      code: `#include <iostream>
#include <iomanip>
using namespace std;

int main() {
  double x = 3.1415926;
  cout << fixed << setprecision(3) << x << "\\n";        // 3.142
  cout << setw(5) << setfill('0') << 42 << "\\n";        // 00042
  cout << left << setw(8) << setfill(' ') << 99 << "|\\n";
  return 0;
}`,
    },
    {
      id: 'io-getline-ws',
      cat: '基础与输入输出',
      title: 'getline 读取含空格整行（防吃换行）',
      level: 'GESP 3级',
      note: 'cin >> n 后紧跟 getline 必须加 cin >> ws 清掉残留换行',
      code: `#include <iostream>
#include <string>
using namespace std;

int main() {
  int n;
  cin >> n;
  string line;
  getline(cin >> ws, line); // >> ws 会跳过行尾换行与前导空白
  cout << n << ": " << line << "\\n";
  return 0;
}`,
    },
    {
      id: 'io-multi-case',
      cat: '基础与输入输出',
      title: '多组测试数据框架 (T 组 / 多组直到 EOF)',
      level: 'GESP 2级',
      note: '多测每组开始时务必重置局部变量或清空数组',
      code: `void solve() {
  int n;
  cin >> n;
  // 每组单独求解，避免残留脏数据
  cout << n * 2 << "\\n";
}

int main() {
  ios::sync_with_stdio(false);
  cin.tie(nullptr);
  int T = 1;
  cin >> T;
  while (T--) solve();
  return 0;
}`,
    },
    {
      id: 'io-eof-char',
      cat: '基础与输入输出',
      title: 'EOF 逐字符读取与字符分类统计',
      level: 'GESP 3级',
      note: '使用 cin.get() 读取直到文件结束，避免跳过空格与换行',
      code: `#include <iostream>
#include <cctype>
using namespace std;

int main() {
  char ch;
  int digits = 0, letters = 0, spaces = 0;
  while (cin.get(ch)) {
    if (isdigit(static_cast<unsigned char>(ch))) ++digits;
    else if (isalpha(static_cast<unsigned char>(ch))) ++letters;
    else if (isspace(static_cast<unsigned char>(ch))) ++spaces;
  }
  cout << letters << ' ' << digits << ' ' << spaces << "\\n";
  return 0;
}`,
    },
    {
      id: 'io-ceil-round',
      cat: '基础与输入输出',
      title: '整数向上取整与防浮点误差技巧',
      level: 'GESP 2级',
      note: '正整数 a/b 向上取整写作 (a + b - 1) / b，杜绝 double 精度损失',
      code: `#include <iostream>
using namespace std;

int main() {
  long long a, b;
  cin >> a >> b; // 假设 a >= 0, b > 0
  long long ceilDiv = (a + b - 1) / b;
  long long roundHalfUp = (a + b / 2) / b;
  cout << ceilDiv << ' ' << roundHalfUp << "\\n";
  return 0;
}`,
    },

    // ── 2. 语法与 STL 容器 (8) ───────────────────────────────────────────────
    {
      id: 'stl-vector-unique',
      cat: '语法与 STL 容器',
      title: 'vector 排序并原地去重 (unique)',
      level: 'GESP 4级',
      note: '先 sort 再 unique + erase，是离散化和去重的标准三连招',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  vector<int> v = {5, 1, 3, 5, 2, 3, 1};
  sort(v.begin(), v.end());
  v.erase(unique(v.begin(), v.end()), v.end());
  for (int x : v) cout << x << ' ';
  return 0;
}`,
    },
    {
      id: 'stl-string-ops',
      cat: '语法与 STL 容器',
      title: 'string 切片、查找与数值互转',
      level: 'GESP 3级',
      note: '涵盖 substr / find / stoi / stoll / to_string 高频操作',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  string s = "GESP-2026-CPP";
  size_t pos = s.find("2026");
  if (pos != string::npos) cout << s.substr(pos, 4) << "\\n";
  long long num = stoll("123456789012");
  string back = to_string(num + 1);
  cout << back << "\\n";
  return 0;
}`,
    },
    {
      id: 'stl-map-freq',
      cat: '语法与 STL 容器',
      title: 'map / unordered_map 词频统计',
      level: 'GESP 5级',
      note: 'map 按键自动升序 O(log n)；unordered_map 平均 O(1)',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  vector<string> words = {"cpp", "stl", "cpp", "algo"};
  map<string, int> freq;
  for (const string& w : words) freq[w]++;
  for (const auto& [word, count] : freq) {
    cout << word << ": " << count << "\\n";
  }
  return 0;
}`,
    },
    {
      id: 'stl-set-bounds',
      cat: '语法与 STL 容器',
      title: 'set 有序集合与前驱 / 后继查询',
      level: 'GESP 6级',
      note: '使用集合自带的 st.lower_bound(x) 保证 O(log n) 复杂度',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  set<int> st = {10, 20, 35, 50};
  int x = 25;
  auto it = st.lower_bound(x); // 第一个 >= x（后继）
  if (it != st.end()) cout << "后继: " << *it << "\\n";
  if (it != st.begin()) cout << "前驱: " << *prev(it) << "\\n";
  return 0;
}`,
    },
    {
      id: 'stl-stack-brackets',
      cat: '语法与 STL 容器',
      title: 'stack 栈实现括号合法匹配',
      level: 'GESP 5级',
      note: '左括号入栈，右括号与栈顶配对并弹出，空栈特判防 RE',
      code: `bool isValidBrackets(const string& s) {
  stack<char> st;
  for (char c : s) {
    if (c == '(' || c == '[' || c == '{') {
      st.push(c);
    } else {
      if (st.empty()) return false;
      char top = st.top();
      st.pop();
      if ((c == ')' && top != '(') || (c == ']' && top != '[') || (c == '}' && top != '{'))
        return false;
    }
  }
  return st.empty();
}`,
    },
    {
      id: 'stl-queue-deque',
      cat: '语法与 STL 容器',
      title: 'queue 队列与 deque 双端队列',
      level: 'GESP 5级',
      note: 'queue 常用于 BFS；deque 支持头尾 O(1) 插入弹出（0-1 BFS / 单调队列）',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  queue<int> q;
  q.push(1); q.push(2);
  while (!q.empty()) { int x = q.front(); q.pop(); cout << x << ' '; }

  deque<int> dq;
  dq.push_back(10);
  dq.push_front(5);
  cout << "\\nfront=" << dq.front() << " back=" << dq.back() << "\\n";
  return 0;
}`,
    },
    {
      id: 'stl-priority-queue',
      cat: '语法与 STL 容器',
      title: 'priority_queue 大根堆与小根堆',
      level: 'GESP 6级',
      note: '默认顶部最大；小根堆须传入 greater<T>',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  priority_queue<int> maxHeap; // 大根堆
  priority_queue<int, vector<int>, greater<int>> minHeap; // 小根堆
  for (int x : {4, 1, 7, 3}) {
    maxHeap.push(x);
    minHeap.push(x);
  }
  cout << "max=" << maxHeap.top() << " min=" << minHeap.top() << "\\n";
  return 0;
}`,
    },
    {
      id: 'stl-struct-sort',
      cat: '语法与 STL 容器',
      title: 'pair 与结构体多关键字排序',
      level: 'GESP 4级',
      note: '严格弱序比较规则，相等条件必须返回 false',
      code: `#include <bits/stdc++.h>
using namespace std;

struct Student {
  string name;
  int score, id;
};

int main() {
  vector<Student> a = {{"Alice", 95, 2}, {"Bob", 95, 1}, {"Carl", 88, 3}};
  sort(a.begin(), a.end(), [](const Student& x, const Student& y) {
    if (x.score != y.score) return x.score > y.score; // 总分降序
    return x.id < y.id;                               // 同分学号升序
  });
  for (const auto& s : a) cout << s.name << ' ' << s.score << "\\n";
  return 0;
}`,
    },

    // ── 3. 排序与查找 (8) ────────────────────────────────────────────────────
    {
      id: 'sort-custom-cmp',
      cat: '排序与查找',
      title: '自定义 cmp 字符串字典序与长度排序',
      level: 'GESP 4级',
      note: '常见字符串/数字拼接最小字典序（a+b < b+a）技巧',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  vector<string> nums = {"3", "30", "34", "5", "9"};
  sort(nums.begin(), nums.end(), [](const string& a, const string& b) {
    return a + b > b + a; // 拼接成最大数字
  });
  for (const string& s : nums) cout << s;
  return 0;
}`,
    },
    {
      id: 'sort-merge-inversions',
      cat: '排序与查找',
      title: '归并排序与统计逆序对数量',
      level: 'GESP 5级',
      note: '稳定 O(n log n) 排序并顺带求出数组逆序对总数（注意用 long long）',
      code: `long long mergeSort(vector<int>& a, int l, int r, vector<int>& tmp) {
  if (l >= r) return 0;
  int mid = l + (r - l) / 2;
  long long inv = mergeSort(a, l, mid, tmp) + mergeSort(a, mid + 1, r, tmp);
  int i = l, j = mid + 1, k = l;
  while (i <= mid && j <= r) {
    if (a[i] <= a[j]) tmp[k++] = a[i++];
    else {
      tmp[k++] = a[j++];
      inv += (mid - i + 1); // 左半剩余元素均大于 a[j]
    }
  }
  while (i <= mid) tmp[k++] = a[i++];
  while (j <= r) tmp[k++] = a[j++];
  for (int p = l; p <= r; ++p) a[p] = tmp[p];
  return inv;
}`,
    },
    {
      id: 'sort-counting-bucket',
      cat: '排序与查找',
      title: '计数 / 桶排序（值域较小 O(n + V)）',
      level: 'GESP 4级',
      note: '当数值在 [0, 100000] 内且数据规模大时比 sort 更快',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
  const int MAXV = 100000;
  vector<int> cnt(MAXV + 1, 0);
  vector<int> input = {5, 2, 5, 0, 9, 2};
  for (int x : input) cnt[x]++;
  for (int v = 0; v <= MAXV; ++v) {
    while (cnt[v]--) cout << v << ' ';
  }
  return 0;
}`,
    },
    {
      id: 'sort-discretize',
      cat: '排序与查找',
      title: '数组离散化模板（保序映射）',
      level: 'GESP 6级',
      note: '将 [-10^9, 10^9] 的稀疏坐标映射到 [1, m] 便于树状数组/前缀和',
      code: `vector<int> vals = a; // a 为原始数组
sort(vals.begin(), vals.end());
vals.erase(unique(vals.begin(), vals.end()), vals.end());

auto getId = [&](int x) {
  return int(lower_bound(vals.begin(), vals.end(), x) - vals.begin()) + 1; // 1-based
};`,
    },
    {
      id: 'bs-lower-bound',
      cat: '排序与查找',
      title: '手写二分：寻找首个 >= target 的位置',
      level: 'GESP 5级',
      note: '闭区间收敛模板，找不到返回 n，不会死循环',
      code: `int lowerBound(const vector<int>& a, int target) {
  int l = 0, r = (int)a.size();
  while (l < r) {
    int mid = l + (r - l) / 2;
    if (a[mid] >= target) r = mid;
    else l = mid + 1;
  }
  return l;
}`,
    },
    {
      id: 'bs-upper-last-le',
      cat: '排序与查找',
      title: '手写二分：寻找末个 <= target 的位置',
      level: 'GESP 5级',
      note: '右移取 mid = l + (r - l + 1) / 2，防止 l = mid 死循环',
      code: `int lastLessEqual(const vector<int>& a, int target) {
  int l = -1, r = (int)a.size() - 1;
  while (l < r) {
    int mid = l + (r - l + 1) / 2;
    if (a[mid] <= target) l = mid;
    else r = mid - 1;
  }
  return l; // 若全部 > target 返回 -1
}`,
    },
    {
      id: 'bs-answer',
      cat: '排序与查找',
      title: '二分答案（最小化合法最大值）',
      level: 'GESP 5级',
      note: '常见于「最小值最大化 / 最大值最小化」，check(mid) 满足单调性',
      code: `// 假设 check(mid) 表示答案 <= mid 是否可行，且存在单调分界点
long long binarySearchAnswer(long long lo, long long hi, auto check) {
  long long ans = hi;
  while (lo <= hi) {
    long long mid = lo + (hi - lo) / 2;
    if (check(mid)) {
      ans = mid;
      hi = mid - 1; // 尝试更小的合法答案
    } else {
      lo = mid + 1;
    }
  }
  return ans;
}`,
    },
    {
      id: 'bs-real',
      cat: '排序与查找',
      title: '实数二分（固定 100 次迭代无精度死循环）',
      level: 'GESP 6级',
      note: '用固定次数循环替代 while(r - l > eps)，稳妥避免浮点精度卡死',
      code: `double realBinarySearch(double l, double r, auto check) {
  for (int step = 0; step < 100; ++step) {
    double mid = (l + r) * 0.5;
    if (check(mid)) r = mid;
    else l = mid;
  }
  return (l + r) * 0.5;
}`,
    },

    // ── 4. 前缀和、差分与双指针 (8) ───────────────────────────────────────────
    {
      id: 'ps-prefix-1d',
      cat: '前缀和、差分与双指针',
      title: '一维前缀和（区间和 O(1)）',
      level: 'GESP 4级',
      note: '下标从 1 开始写，[l, r] 区间和等于 s[r] - s[l - 1]',
      code: `vector<long long> s(n + 1, 0);
for (int i = 1; i <= n; ++i) s[i] = s[i - 1] + a[i];

auto query = [&](int l, int r) -> long long {
  return s[r] - s[l - 1];
};`,
    },
    {
      id: 'ps-prefix-2d',
      cat: '前缀和、差分与双指针',
      title: '二维子矩阵前缀和',
      level: 'GESP 5级',
      note: '预处理 O(nm)，每次查询任意子矩形 [x1,y1]..[x2,y2] 和为 O(1)',
      code: `// s 为 (n+1) x (m+1) 初始化全 0 的二维数组
for (int i = 1; i <= n; ++i)
  for (int j = 1; j <= m; ++j)
    s[i][j] = a[i][j] + s[i - 1][j] + s[i][j - 1] - s[i - 1][j - 1];

auto rectSum = [&](int x1, int y1, int x2, int y2) -> long long {
  return s[x2][y2] - s[x1 - 1][y2] - s[x2][y1 - 1] + s[x1 - 1][y1 - 1];
};`,
    },
    {
      id: 'ps-diff-1d',
      cat: '前缀和、差分与双指针',
      title: '一维区间差分数组（多次区间加 O(1)）',
      level: 'GESP 5级',
      note: '给 [l, r] 全部加 v：d[l]+=v, d[r+1]-=v，最后做一次前缀和还原',
      code: `vector<long long> d(n + 2, 0);
auto rangeAdd = [&](int l, int r, long long v) {
  d[l] += v;
  d[r + 1] -= v;
};
// 所有修改结束后前缀和还原：
for (int i = 1; i <= n; ++i) d[i] += d[i - 1];`,
    },
    {
      id: 'ps-diff-2d',
      cat: '前缀和、差分与双指针',
      title: '二维矩阵区间差分',
      level: 'GESP 6级',
      note: '批量给子矩形 (x1,y1)..(x2,y2) 加 v，最后对 d 做二维前缀和还原',
      code: `auto addRect = [&](int x1, int y1, int x2, int y2, long long v) {
  d[x1][y1] += v;
  d[x2 + 1][y1] -= v;
  d[x1][y2 + 1] -= v;
  d[x2 + 1][y2 + 1] += v;
};
// 最后还原：
for (int i = 1; i <= n; ++i)
  for (int j = 1; j <= m; ++j)
    d[i][j] += d[i - 1][j] + d[i][j - 1] - d[i - 1][j - 1];`,
    },
    {
      id: 'tp-sliding-minlen',
      cat: '前缀和、差分与双指针',
      title: '滑动窗口：和 >= S 的最短子数组',
      level: 'GESP 5级',
      note: '右指针扩张、左指针在满足条件时不断收缩，总体 O(n)',
      code: `int minSubArrayLen(long long S, const vector<int>& a) {
  int n = a.size(), ans = n + 1, l = 0;
  long long sum = 0;
  for (int r = 0; r < n; ++r) {
    sum += a[r];
    while (sum >= S) {
      ans = min(ans, r - l + 1);
      sum -= a[l++];
    }
  }
  return ans > n ? 0 : ans;
}`,
    },
    {
      id: 'tp-two-sum-sorted',
      cat: '前缀和、差分与双指针',
      title: '相向双指针：有序数组两数之和',
      level: 'GESP 4级',
      note: 'l 从头、r 从尾相向逼近，O(n) 时间 O(1) 空间',
      code: `pair<int, int> twoSumSorted(const vector<int>& a, long long target) {
  int l = 0, r = (int)a.size() - 1;
  while (l < r) {
    long long s = (long long)a[l] + a[r];
    if (s == target) return {l, r};
    if (s < target) ++l;
    else --r;
  }
  return {-1, -1};
}`,
    },
    {
      id: 'tp-dedup-inplace',
      cat: '前缀和、差分与双指针',
      title: '快慢指针原地去除有序重复元素',
      level: 'GESP 4级',
      note: '不开额外数组，返回去重后的有效长度',
      code: `int removeDuplicates(vector<int>& a) {
  if (a.empty()) return 0;
  int slow = 1;
  for (int fast = 1; fast < (int)a.size(); ++fast) {
    if (a[fast] != a[slow - 1]) a[slow++] = a[fast];
  }
  return slow;
}`,
    },
    {
      id: 'tp-dutch-flag',
      cat: '前缀和、差分与双指针',
      title: '三指针分区（荷兰国旗 0 / 1 / 2 排序）',
      level: 'GESP 5级',
      note: '单趟 O(n) 原地将数组按三色区域划分完成',
      code: `void sortColors(vector<int>& a) {
  int lo = 0, mid = 0, hi = (int)a.size() - 1;
  while (mid <= hi) {
    if (a[mid] == 0) swap(a[lo++], a[mid++]);
    else if (a[mid] == 1) ++mid;
    else swap(a[mid], a[hi--]);
  }
}`,
    },

    // ── 5. 数论与数学 (8) ────────────────────────────────────────────────────
    {
      id: 'math-gcd-lcm',
      cat: '数论与数学',
      title: '最大公约数 GCD 与防溢出 LCM',
      level: 'GESP 3级',
      note: '先除后乘防中间乘法溢出，支持负整数取绝对值',
      code: `long long gcd(long long a, long long b) {
  return b == 0 ? llabs(a) : gcd(b, a % b);
}

long long lcm(long long a, long long b) {
  if (a == 0 || b == 0) return 0;
  return llabs(a / gcd(a, b) * b);
}`,
    },
    {
      id: 'math-exgcd',
      cat: '数论与数学',
      title: '扩展欧几里得 exgcd（求解 ax + by = gcd）',
      level: 'GESP 7级',
      note: '用于求解线性同余方程及非素数模数下的乘法逆元',
      code: `long long exgcd(long long a, long long b, long long& x, long long& y) {
  if (b == 0) {
    x = 1;
    y = 0;
    return a;
  }
  long long d = exgcd(b, a % b, y, x);
  y -= (a / b) * x;
  return d;
}`,
    },
    {
      id: 'math-qpow',
      cat: '数论与数学',
      title: '快速幂取模 qpow (a^b mod m)',
      level: 'GESP 5级',
      note: 'O(log b) 计算大指数取模；注意 base 先对 mod 取模',
      code: `long long qpow(long long a, long long b, long long mod) {
  long long res = 1 % mod;
  a = (a % mod + mod) % mod;
  while (b > 0) {
    if (b & 1) res = (res * a) % mod;
    a = (a * a) % mod;
    b >>= 1;
  }
  return res;
}`,
    },
    {
      id: 'math-is-prime',
      cat: '数论与数学',
      title: '试除法素数判定 O(√n)',
      level: 'GESP 2级',
      note: '使用 i <= n / i 或 1LL * i * i <= n 避免乘法溢出',
      code: `bool isPrime(long long n) {
  if (n < 2) return false;
  if (n == 2 || n == 3) return true;
  if (n % 2 == 0 || n % 3 == 0) return false;
  for (long long i = 5; i <= n / i; i += 6) {
    if (n % i == 0 || n % (i + 2) == 0) return false;
  }
  return true;
}`,
    },
    {
      id: 'math-sieve-eratosthenes',
      cat: '数论与数学',
      title: '埃氏筛法求 1..N 全部质数',
      level: 'GESP 5级',
      note: '简洁高效 O(n log log n)，适合千万级以内素数表预处理',
      code: `vector<int> eratosthenes(int n) {
  vector<bool> isP(n + 1, true);
  isP[0] = isP[1] = false;
  for (int i = 2; 1LL * i * i <= n; ++i) {
    if (isP[i]) {
      for (int j = i * i; j <= n; j += i) isP[j] = false;
    }
  }
  vector<int> primes;
  for (int i = 2; i <= n; ++i) if (isP[i]) primes.push_back(i);
  return primes;
}`,
    },
    {
      id: 'math-sieve-euler',
      cat: '数论与数学',
      title: '欧拉线性筛 O(n) 与最小质因子',
      level: 'GESP 6级',
      note: '每个合数只会被它的最小质因子筛掉一次，严格线性复杂度',
      code: `vector<int> linearSieve(int n, vector<int>& minPrime) {
  minPrime.assign(n + 1, 0);
  vector<int> primes;
  for (int i = 2; i <= n; ++i) {
    if (!minPrime[i]) {
      minPrime[i] = i;
      primes.push_back(i);
    }
    for (int p : primes) {
      if (p > minPrime[i] || 1LL * i * p > n) break;
      minPrime[i * p] = p;
    }
  }
  return primes;
}`,
    },
    {
      id: 'math-prime-factor',
      cat: '数论与数学',
      title: '试除法质因数分解',
      level: 'GESP 5级',
      note: '返回 (质因数, 指数) 列表，最后大于 1 的余数本身也是质因子',
      code: `vector<pair<long long, int>> factorize(long long n) {
  vector<pair<long long, int>> res;
  for (long long i = 2; i <= n / i; ++i) {
    if (n % i == 0) {
      int cnt = 0;
      while (n % i == 0) { n /= i; ++cnt; }
      res.push_back({i, cnt});
    }
  }
  if (n > 1) res.push_back({n, 1});
  return res;
}`,
    },
    {
      id: 'math-comb-mod',
      cat: '数论与数学',
      title: '组合数 C(n, k)（费马逆元大范围版）',
      level: 'GESP 7级',
      note: '预处理阶乘与逆元后，每次 O(1) 查询模质数 1e9+7 组合数',
      code: `const long long MOD = 1000000007LL;
vector<long long> fac, invFac;

long long qpowMod(long long a, long long b) {
  long long r = 1;
  while (b) {
    if (b & 1) r = r * a % MOD;
    a = a * a % MOD;
    b >>= 1;
  }
  return r;
}

void initComb(int N) {
  fac.assign(N + 1, 1);
  invFac.assign(N + 1, 1);
  for (int i = 1; i <= N; ++i) fac[i] = fac[i - 1] * i % MOD;
  invFac[N] = qpowMod(fac[N], MOD - 2);
  for (int i = N - 1; i >= 0; --i) invFac[i] = invFac[i + 1] * (i + 1) % MOD;
}

long long C(int n, int k) {
  if (k < 0 || k > n) return 0;
  return fac[n] * invFac[k] % MOD * invFac[n - k] % MOD;
}`,
    },

    // ── 6. 高精度大数运算 (8) ────────────────────────────────────────────────
    {
      id: 'big-add',
      cat: '高精度大数运算',
      title: '高精度非负整数加法 (A + B)',
      level: 'GESP 4级',
      note: '字符串倒序按位相加处理进位，支持任意长度整数',
      code: `string bigAdd(const string& a, const string& b) {
  string res;
  int i = (int)a.size() - 1, j = (int)b.size() - 1, carry = 0;
  while (i >= 0 || j >= 0 || carry) {
    int sum = carry + (i >= 0 ? a[i--] - '0' : 0) + (j >= 0 ? b[j--] - '0' : 0);
    res.push_back(char('0' + sum % 10));
    carry = sum / 10;
  }
  reverse(res.begin(), res.end());
  return res;
}`,
    },
    {
      id: 'big-sub',
      cat: '高精度大数运算',
      title: '高精度非负整数减法 (A - B 含负号)',
      level: 'GESP 4级',
      note: '先比较大小保证大减小，若 a < b 自动前置负号并去除前导零',
      code: `bool bigLess(const string& a, const string& b) {
  return a.size() != b.size() ? a.size() < b.size() : a < b;
}

string bigSub(string a, string b) {
  bool neg = bigLess(a, b);
  if (neg) swap(a, b);
  string res;
  int i = (int)a.size() - 1, j = (int)b.size() - 1, borrow = 0;
  while (i >= 0) {
    int d = (a[i--] - '0') - borrow - (j >= 0 ? b[j--] - '0' : 0);
    if (d < 0) { d += 10; borrow = 1; }
    else borrow = 0;
    res.push_back(char('0' + d));
  }
  while (res.size() > 1 && res.back() == '0') res.pop_back();
  reverse(res.begin(), res.end());
  return neg && res != "0" ? "-" + res : res;
}`,
    },
    {
      id: 'big-mul-int',
      cat: '高精度大数运算',
      title: '高精度乘单精度 (大数 × int)',
      level: 'GESP 5级',
      note: '阶乘、幂次累乘最常用的高精度乘法写法',
      code: `string bigMulInt(const string& a, long long b) {
  if (a == "0" || b == 0) return "0";
  string res;
  long long carry = 0;
  for (int i = (int)a.size() - 1; i >= 0 || carry; --i) {
    long long cur = carry + (i >= 0 ? 1LL * (a[i] - '0') * b : 0);
    res.push_back(char('0' + cur % 10));
    carry = cur / 10;
  }
  reverse(res.begin(), res.end());
  return res;
}`,
    },
    {
      id: 'big-mul-big',
      cat: '高精度大数运算',
      title: '高精度乘高精度 (A × B)',
      level: 'GESP 5级',
      note: '第 i 位与第 j 位乘积累加到 i + j 位置后统一处理进位',
      code: `string bigMul(const string& a, const string& b) {
  if (a == "0" || b == "0") return "0";
  int n = a.size(), m = b.size();
  vector<int> c(n + m, 0);
  for (int i = n - 1; i >= 0; --i)
    for (int j = m - 1; j >= 0; --j)
      c[i + j + 1] += (a[i] - '0') * (b[j] - '0');
  for (int i = n + m - 1; i > 0; --i) {
    c[i - 1] += c[i] / 10;
    c[i] %= 10;
  }
  string res;
  for (int d : c) if (!(res.empty() && d == 0)) res.push_back(char('0' + d));
  return res.empty() ? "0" : res;
}`,
    },
    {
      id: 'big-div-int',
      cat: '高精度大数运算',
      title: '高精度除以单精度（返回商与余数）',
      level: 'GESP 5级',
      note: '从最高位向最低位模拟手工长除法，返回 {quotient, remainder}',
      code: `pair<string, long long> bigDivInt(const string& a, long long b) {
  string q;
  long long rem = 0;
  for (char ch : a) {
    rem = rem * 10 + (ch - '0');
    long long digit = rem / b;
    rem %= b;
    if (!(q.empty() && digit == 0)) q.push_back(char('0' + digit));
  }
  if (q.empty()) q = "0";
  return {q, rem};
}`,
    },
    {
      id: 'big-cmp',
      cat: '高精度大数运算',
      title: '高精度大数字符串比较排序',
      level: 'GESP 4级',
      note: '先比长度再按字典序比，注意先去掉多余前导零',
      code: `string trimZero(const string& s) {
  size_t p = s.find_first_not_of('0');
  return p == string::npos ? "0" : s.substr(p);
}

int bigCompare(string a, string b) {
  a = trimZero(a); b = trimZero(b);
  if (a.size() != b.size()) return a.size() < b.size() ? -1 : 1;
  if (a == b) return 0;
  return a < b ? -1 : 1;
}`,
    },
    {
      id: 'big-factorial',
      cat: '高精度大数运算',
      title: '高精度计算 N 的阶乘 (N!)',
      level: 'GESP 5级',
      note: '逆序数组存储每一位，轻松算出 1000! 全部数字',
      code: `string bigFactorial(int n) {
  vector<int> d = {1};
  for (int x = 2; x <= n; ++x) {
    int carry = 0;
    for (int& v : d) {
      int cur = v * x + carry;
      v = cur % 10;
      carry = cur / 10;
    }
    while (carry) { d.push_back(carry % 10); carry /= 10; }
  }
  string res;
  for (int i = (int)d.size() - 1; i >= 0; --i) res.push_back(char('0' + d[i]));
  return res;
}`,
    },
    {
      id: 'big-fib',
      cat: '高精度大数运算',
      title: '高精度斐波那契数列第 N 项',
      level: 'GESP 5级',
      note: '结合滚动双变量与大数加法，突破 long long 第 93 项上限',
      code: `string bigFibonacci(int n) {
  if (n <= 1) return to_string(n);
  string f0 = "0", f1 = "1";
  for (int i = 2; i <= n; ++i) {
    string f2 = bigAdd(f0, f1); // 依赖 bigAdd 函数
    f0 = move(f1);
    f1 = move(f2);
  }
  return f1;
}`,
    },

    // ── 7. 搜索与回溯 (8) ────────────────────────────────────────────────────
    {
      id: 'dfs-grid-cc',
      cat: '搜索与回溯',
      title: '网格迷宫 DFS 连通块计数（Flood Fill）',
      level: 'GESP 5级',
      note: '四方向偏移数组模板，访问即标记避免重复走入死循环',
      code: `const int DX[4] = {1, -1, 0, 0};
const int DY[4] = {0, 0, 1, -1};

void dfsGrid(vector<string>& g, int x, int y) {
  int n = g.size(), m = g[0].size();
  g[x][y] = '#'; // 就地标记已访问
  for (int k = 0; k < 4; ++k) {
    int nx = x + DX[k], ny = y + DY[k];
    if (nx >= 0 && nx < n && ny >= 0 && ny < m && g[nx][ny] == '.') {
      dfsGrid(g, nx, ny);
    }
  }
}`,
    },
    {
      id: 'bfs-grid-shortest',
      cat: '搜索与回溯',
      title: '网格迷宫 BFS 求最短步数',
      level: 'GESP 5级',
      note: '首次出队/入队即是最短距离，入队前必须立刻标记 dist',
      code: `int bfsShortest(const vector<string>& g, int sx, int sy, int tx, int ty) {
  int n = g.size(), m = g[0].size();
  vector<vector<int>> dist(n, vector<int>(m, -1));
  queue<pair<int, int>> q;
  dist[sx][sy] = 0;
  q.push({sx, sy});
  const int dx[4] = {1, -1, 0, 0}, dy[4] = {0, 0, 1, -1};
  while (!q.empty()) {
    auto [x, y] = q.front(); q.pop();
    if (x == tx && y == ty) return dist[x][y];
    for (int k = 0; k < 4; ++k) {
      int nx = x + dx[k], ny = y + dy[k];
      if (nx >= 0 && nx < n && ny >= 0 && ny < m && g[nx][ny] != '#' && dist[nx][ny] == -1) {
        dist[nx][ny] = dist[x][y] + 1;
        q.push({nx, ny});
      }
    }
  }
  return -1;
}`,
    },
    {
      id: 'bt-perm',
      cat: '搜索与回溯',
      title: '全排列 DFS 回溯模板（1..n）',
      level: 'GESP 5级',
      note: '标准「选数 -> 递归 -> 撤销现场」三步结构',
      code: `void dfsPerm(int n, vector<int>& path, vector<bool>& used) {
  if ((int)path.size() == n) {
    for (int x : path) cout << x << ' ';
    cout << "\\n";
    return;
  }
  for (int i = 1; i <= n; ++i) {
    if (used[i]) continue;
    used[i] = true;
    path.push_back(i);
    dfsPerm(n, path, used);
    path.pop_back();
    used[i] = false;
  }
}`,
    },
    {
      id: 'bt-comb',
      cat: '搜索与回溯',
      title: '组合型回溯：从 1..n 选 k 个数',
      level: 'GESP 5级',
      note: '通过 start 参数保证递增顺序不重复，含可行性剪枝',
      code: `void dfsComb(int start, int n, int k, vector<int>& path) {
  if ((int)path.size() == k) {
    for (int x : path) cout << x << ' ';
    cout << "\\n";
    return;
  }
  // 剪枝：剩余元素不够凑满 k 个则停止
  for (int i = start; i <= n - (k - (int)path.size()) + 1; ++i) {
    path.push_back(i);
    dfsComb(i + 1, n, k, path);
    path.pop_back();
  }
}`,
    },
    {
      id: 'bt-subsets',
      cat: '搜索与回溯',
      title: '子集枚举（回溯法与位运算状压两版）',
      level: 'GESP 5级',
      note: '位掩码 0..(1<<n)-1 枚举子集代码极短，适合 n <= 20',
      code: `void enumSubsetsBitmask(const vector<int>& a) {
  int n = a.size();
  for (int mask = 0; mask < (1 << n); ++mask) {
    for (int i = 0; i < n; ++i) {
      if (mask & (1 << i)) cout << a[i] << ' ';
    }
    cout << "\\n";
  }
}`,
    },
    {
      id: 'bt-nqueens',
      cat: '搜索与回溯',
      title: 'N 皇后问题回溯 + 对角线 O(1) 判冲突',
      level: 'GESP 6级',
      note: '主对角线 row - col + n 恒定，副对角线 row + col 恒定',
      code: `int solveNQueens(int n) {
  int ans = 0;
  vector<bool> col(n), d1(2 * n), d2(2 * n);
  auto dfs = [&](auto& self, int r) -> void {
    if (r == n) { ++ans; return; }
    for (int c = 0; c < n; ++c) {
      if (col[c] || d1[r - c + n] || d2[r + c]) continue;
      col[c] = d1[r - c + n] = d2[r + c] = true;
      self(self, r + 1);
      col[c] = d1[r - c + n] = d2[r + c] = false;
    }
  };
  dfs(dfs, 0);
  return ans;
}`,
    },
    {
      id: 'bfs-multisource',
      cat: '搜索与回溯',
      title: '多源 BFS（同时从多个起点出发扩展）',
      level: 'GESP 6级',
      note: '将所有初始源点同时放入队列 dist=0，再按常规 BFS 扩展即可',
      code: `vector<vector<int>> multiSourceBFS(const vector<vector<int>>& grid) {
  int n = grid.size(), m = grid[0].size();
  vector<vector<int>> dist(n, vector<int>(m, -1));
  queue<pair<int, int>> q;
  for (int i = 0; i < n; ++i)
    for (int j = 0; j < m; ++j)
      if (grid[i][j] == 1) { dist[i][j] = 0; q.push({i, j}); }
  const int dx[4] = {1, -1, 0, 0}, dy[4] = {0, 0, 1, -1};
  while (!q.empty()) {
    auto [x, y] = q.front(); q.pop();
    for (int k = 0; k < 4; ++k) {
      int nx = x + dx[k], ny = y + dy[k];
      if (nx >= 0 && nx < n && ny >= 0 && ny < m && dist[nx][ny] == -1) {
        dist[nx][ny] = dist[x][y] + 1;
        q.push({nx, ny});
      }
    }
  }
  return dist;
}`,
    },
    {
      id: 'dfs-memo',
      cat: '搜索与回溯',
      title: '记忆化搜索 DFS 骨架（滑雪 / DAG 最长路）',
      level: 'GESP 6级',
      note: '用 memo[][] 缓存已算过的状态，将指数复杂度降到多项式',
      code: `int n, m;
int grid[205][205], memo[205][205];
const int DX[4] = {1, -1, 0, 0}, DY[4] = {0, 0, 1, -1};

int dfsMemo(int x, int y) {
  if (memo[x][y] != -1) return memo[x][y];
  int best = 1;
  for (int k = 0; k < 4; ++k) {
    int nx = x + DX[k], ny = y + DY[k];
    if (nx >= 0 && nx < n && ny >= 0 && ny < m && grid[nx][ny] < grid[x][y]) {
      best = max(best, 1 + dfsMemo(nx, ny));
    }
  }
  return memo[x][y] = best;
}`,
    },

    // ── 8. 动态规划 (DP) (8) ─────────────────────────────────────────────────
    {
      id: 'dp-01knapsack',
      cat: '动态规划 (DP)',
      title: '0-1 背包一维滚动数组（容量倒序）',
      level: 'GESP 6级',
      note: '每件物品最多选一次，容量循环必须从 W 倒序到 w[i]',
      code: `long long knapsack01(int W, const vector<int>& w, const vector<int>& v) {
  vector<long long> dp(W + 1, 0);
  for (size_t i = 0; i < w.size(); ++i) {
    for (int j = W; j >= w[i]; --j) {
      dp[j] = max(dp[j], dp[j - w[i]] + v[i]);
    }
  }
  return dp[W];
}`,
    },
    {
      id: 'dp-unbounded-knapsack',
      cat: '动态规划 (DP)',
      title: '完全背包模板（容量正序遍历）',
      level: 'GESP 6级',
      note: '每件物品可无限次选用，容量循环从 w[i] 正序到 W',
      code: `long long knapsackComplete(int W, const vector<int>& w, const vector<int>& v) {
  vector<long long> dp(W + 1, 0);
  for (size_t i = 0; i < w.size(); ++i) {
    for (int j = w[i]; j <= W; ++j) {
      dp[j] = max(dp[j], dp[j - w[i]] + v[i]);
    }
  }
  return dp[W];
}`,
    },
    {
      id: 'dp-bounded-knapsack',
      cat: '动态规划 (DP)',
      title: '多重背包二进制拆分优化 O(NW log C)',
      level: 'GESP 7级',
      note: '把数量 c 拆成 1,2,4,...,余数 若干新物品后跑 0-1 背包',
      code: `long long knapsackBounded(int W, const vector<int>& w, const vector<int>& v, const vector<int>& c) {
  vector<long long> dp(W + 1, 0);
  for (size_t i = 0; i < w.size(); ++i) {
    int rem = c[i];
    for (int k = 1; rem > 0; k <<= 1) {
      int take = min(k, rem);
      int cw = take * w[i], cv = take * v[i];
      for (int j = W; j >= cw; --j) dp[j] = max(dp[j], dp[j - cw] + cv);
      rem -= take;
    }
  }
  return dp[W];
}`,
    },
    {
      id: 'dp-lis-nlogn',
      cat: '动态规划 (DP)',
      title: '最长上升子序列 LIS (O(n log n) 贪心+二分)',
      level: 'GESP 6级',
      note: '严格递增用 lower_bound；非严格不降用 upper_bound',
      code: `int lengthOfLIS(const vector<int>& a) {
  vector<int> tail;
  for (int x : a) {
    auto it = lower_bound(tail.begin(), tail.end(), x);
    if (it == tail.end()) tail.push_back(x);
    else *it = x;
  }
  return (int)tail.size();
}`,
    },
    {
      id: 'dp-lcs',
      cat: '动态规划 (DP)',
      title: '最长公共子序列 LCS (O(nm))',
      level: 'GESP 6级',
      note: '两个序列经典匹配转移，dp[i][j] 表示前 i 与前 j 个字符的 LCS',
      code: `int lcsLength(const string& s, const string& t) {
  int n = s.size(), m = t.size();
  vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
  for (int i = 1; i <= n; ++i) {
    for (int j = 1; j <= m; ++j) {
      if (s[i - 1] == t[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
      else dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[n][m];
}`,
    },
    {
      id: 'dp-edit-distance',
      cat: '动态规划 (DP)',
      title: '字符串编辑距离（插入/删除/替换最少次数）',
      level: 'GESP 7级',
      note: 'Levenshtein 距离 DP 经典实现，注意 i=0 与 j=0 边界初始化',
      code: `int editDistance(const string& a, const string& b) {
  int n = a.size(), m = b.size();
  vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
  for (int i = 0; i <= n; ++i) dp[i][0] = i;
  for (int j = 0; j <= m; ++j) dp[0][j] = j;
  for (int i = 1; i <= n; ++i) {
    for (int j = 1; j <= m; ++j) {
      if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
      else dp[i][j] = 1 + min({dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]});
    }
  }
  return dp[n][m];
}`,
    },
    {
      id: 'dp-interval-merge',
      cat: '动态规划 (DP)',
      title: '区间 DP 骨架（石子合并最小代价）',
      level: 'GESP 7级',
      note: '外层枚举区间长度 len = 2..n，再枚举左端点与断点 k',
      code: `long long mergeStones(const vector<int>& a) {
  int n = a.size();
  vector<long long> pre(n + 1, 0);
  for (int i = 1; i <= n; ++i) pre[i] = pre[i - 1] + a[i - 1];
  const long long INF = 1e18;
  vector<vector<long long>> dp(n + 1, vector<long long>(n + 1, INF));
  for (int i = 1; i <= n; ++i) dp[i][i] = 0;
  for (int len = 2; len <= n; ++len) {
    for (int l = 1; l + len - 1 <= n; ++l) {
      int r = l + len - 1;
      for (int k = l; k < r; ++k) {
        dp[l][r] = min(dp[l][r], dp[l][k] + dp[k + 1][r] + pre[r] - pre[l - 1]);
      }
    }
  }
  return dp[1][n];
}`,
    },
    {
      id: 'dp-tree-indep',
      cat: '动态规划 (DP)',
      title: '树形 DP 骨架（没有上司的舞会 / 最大权独立集）',
      level: 'GESP 8级',
      note: 'dp[u][0] 不选 u 的最大收益，dp[u][1] 选 u 时儿子不可选',
      code: `void dfsTreeDP(int u, int fa, const vector<vector<int>>& g,
               const vector<long long>& val, vector<array<long long, 2>>& dp) {
  dp[u][0] = 0;
  dp[u][1] = val[u];
  for (int v : g[u]) {
    if (v == fa) continue;
    dfsTreeDP(v, u, g, val, dp);
    dp[u][0] += max(dp[v][0], dp[v][1]);
    dp[u][1] += dp[v][0];
  }
}`,
    },

    // ── 9. 图论与树 (8) ──────────────────────────────────────────────────────
    {
      id: 'graph-adj-list',
      cat: '图论与树',
      title: '邻接表 vector 建图（支持带权与无向图）',
      level: 'GESP 7级',
      note: '竞赛首选建图方式，内存与遍历效率远超邻接矩阵',
      code: `struct Edge { int to; long long w; };
vector<vector<Edge>> adj(n + 1);

auto addEdge = [&](int u, int v, long long w, bool directed = false) {
  adj[u].push_back({v, w});
  if (!directed) adj[v].push_back({u, w});
};`,
    },
    {
      id: 'graph-dsu',
      cat: '图论与树',
      title: '并查集 DSU（路径压缩 + 按秩合并）',
      level: 'GESP 6级',
      note: '近乎 O(1) 判断连通性与合并集合，含连通分量大小 sz[]',
      code: `struct DSU {
  vector<int> fa, sz;
  DSU(int n) : fa(n + 1), sz(n + 1, 1) {
    iota(fa.begin(), fa.end(), 0);
  }
  int find(int x) { return fa[x] == x ? x : fa[x] = find(fa[x]); }
  bool unite(int a, int b) {
    a = find(a); b = find(b);
    if (a == b) return false;
    if (sz[a] < sz[b]) swap(a, b);
    fa[b] = a;
    sz[a] += sz[b];
    return true;
  }
};`,
    },
    {
      id: 'graph-kruskal',
      cat: '图论与树',
      title: 'Kruskal 最小生成树 MST (O(m log m))',
      level: 'GESP 7级',
      note: '边按权值排序 + 并查集连边，稀疏图首选，不连通返回 -1',
      code: `struct KEdge { int u, v; long long w; };

long long kruskal(int n, vector<KEdge>& edges) {
  sort(edges.begin(), edges.end(), [](const KEdge& a, const KEdge& b) {
    return a.w < b.w;
  });
  DSU dsu(n);
  long long total = 0;
  int picked = 0;
  for (const auto& e : edges) {
    if (dsu.unite(e.u, e.v)) {
      total += e.w;
      if (++picked == n - 1) return total;
    }
  }
  return n <= 1 ? 0 : -1;
}`,
    },
    {
      id: 'graph-prim',
      cat: '图论与树',
      title: 'Prim 最小生成树（稠密图邻接矩阵版 O(n²)）',
      level: 'GESP 7级',
      note: '点数较小且边极多时优于 Kruskal，不依赖额外排序',
      code: `long long primDense(int n, const vector<vector<long long>>& g) {
  const long long INF = 1e18;
  vector<long long> minE(n + 1, INF);
  vector<bool> vis(n + 1, false);
  minE[1] = 0;
  long long total = 0;
  for (int i = 1; i <= n; ++i) {
    int u = -1;
    for (int j = 1; j <= n; ++j)
      if (!vis[j] && (u == -1 || minE[j] < minE[u])) u = j;
    if (u == -1 || minE[u] >= INF) return -1;
    vis[u] = true;
    total += minE[u];
    for (int v = 1; v <= n; ++v)
      if (!vis[v] && g[u][v] < minE[v]) minE[v] = g[u][v];
  }
  return total;
}`,
    },
    {
      id: 'graph-dijkstra',
      cat: '图论与树',
      title: 'Dijkstra 堆优化非负权最短路 O(m log n)',
      level: 'GESP 7级',
      note: '出队时检查 d > dist[u] 跳过过期状态，防重复松弛',
      code: `vector<long long> dijkstra(int n, int src, const vector<vector<pair<int, long long>>>& adj) {
  const long long INF = 1e18;
  vector<long long> dist(n + 1, INF);
  using P = pair<long long, int>;
  priority_queue<P, vector<P>, greater<P>> pq;
  dist[src] = 0;
  pq.push({0, src});
  while (!pq.empty()) {
    auto [d, u] = pq.top(); pq.pop();
    if (d != dist[u]) continue;
    for (auto [v, w] : adj[u]) {
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        pq.push({dist[v], v});
      }
    }
  }
  return dist;
}`,
    },
    {
      id: 'graph-spfa',
      cat: '图论与树',
      title: 'SPFA 最短路与负环判定',
      level: 'GESP 8级',
      note: '存在负权边或需要检测从 src 可达的负环时使用',
      code: `bool spfa(int n, int src, const vector<vector<pair<int, long long>>>& adj, vector<long long>& dist) {
  const long long INF = 1e18;
  dist.assign(n + 1, INF);
  vector<int> cnt(n + 1, 0);
  vector<bool> inQ(n + 1, false);
  queue<int> q;
  dist[src] = 0; q.push(src); inQ[src] = true;
  while (!q.empty()) {
    int u = q.front(); q.pop(); inQ[u] = false;
    for (auto [v, w] : adj[u]) {
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        cnt[v] = cnt[u] + 1;
        if (cnt[v] >= n) return false; // 发现负环
        if (!inQ[v]) { q.push(v); inQ[v] = true; }
      }
    }
  }
  return true;
}`,
    },
    {
      id: 'graph-floyd',
      cat: '图论与树',
      title: 'Floyd-Warshall 全源最短路 O(n³)',
      level: 'GESP 7级',
      note: '中间点 k 必须放在最外层循环！注意 INF 相加防溢出',
      code: `void floyd(int n, vector<vector<long long>>& d) {
  const long long INF = 1e18;
  for (int k = 1; k <= n; ++k) {
    for (int i = 1; i <= n; ++i) {
      if (d[i][k] >= INF) continue;
      for (int j = 1; j <= n; ++j) {
        if (d[k][j] < INF) {
          d[i][j] = min(d[i][j], d[i][k] + d[k][j]);
        }
      }
    }
  }
}`,
    },
    {
      id: 'graph-topo-kahn',
      cat: '图论与树',
      title: '拓扑排序 Kahn 算法（顺便判有向图环）',
      level: 'GESP 7级',
      note: '若输出顶点数 < n，则图中存在环，常配合 DAG DP 使用',
      code: `vector<int> topoSort(int n, const vector<vector<int>>& adj, vector<int>& indeg) {
  queue<int> q;
  for (int i = 1; i <= n; ++i) if (indeg[i] == 0) q.push(i);
  vector<int> order;
  while (!q.empty()) {
    int u = q.front(); q.pop();
    order.push_back(u);
    for (int v : adj[u]) {
      if (--indeg[v] == 0) q.push(v);
    }
  }
  return order; // order.size() == n 说明是 DAG
}`,
    },

    // ── 10. 数据结构与字符串 (8) ─────────────────────────────────────────────
    {
      id: 'ds-bit-fenwick',
      cat: '数据结构与字符串',
      title: '树状数组 Fenwick Tree (单点加/区间和)',
      level: 'GESP 7级',
      note: '代码极短、常数极小；下标严格从 1 开始，lowbit(x) = x & -x',
      code: `struct BIT {
  int n;
  vector<long long> tr;
  BIT(int n) : n(n), tr(n + 1, 0) {}
  void add(int idx, long long val) {
    for (; idx <= n; idx += idx & -idx) tr[idx] += val;
  }
  long long sum(int idx) const {
    long long r = 0;
    for (; idx > 0; idx -= idx & -idx) r += tr[idx];
    return r;
  }
  long long rangeSum(int l, int r) const { return sum(r) - sum(l - 1); }
};`,
    },
    {
      id: 'ds-segtree-lazy',
      cat: '数据结构与字符串',
      title: '线段树（区间加 Lazy 懒标记 + 区间和）',
      level: 'GESP 8级',
      note: '开 4N 空间，每次下传 pushDown 保证单次修改查询 O(log n)',
      code: `struct SegTree {
  int n;
  vector<long long> tr, lazy;
  SegTree(int n) : n(n), tr(4 * n + 5, 0), lazy(4 * n + 5, 0) {}
  void apply(int u, int l, int r, long long v) {
    tr[u] += v * (r - l + 1);
    lazy[u] += v;
  }
  void pushDown(int u, int l, int r) {
    if (!lazy[u] || l == r) return;
    int m = (l + r) >> 1;
    apply(u << 1, l, m, lazy[u]);
    apply(u << 1 | 1, m + 1, r, lazy[u]);
    lazy[u] = 0;
  }
  void update(int u, int l, int r, int ql, int qr, long long v) {
    if (ql <= l && r <= qr) { apply(u, l, r, v); return; }
    pushDown(u, l, r);
    int m = (l + r) >> 1;
    if (ql <= m) update(u << 1, l, m, ql, qr, v);
    if (qr > m) update(u << 1 | 1, m + 1, r, ql, qr, v);
    tr[u] = tr[u << 1] + tr[u << 1 | 1];
  }
  long long query(int u, int l, int r, int ql, int qr) {
    if (ql <= l && r <= qr) return tr[u];
    pushDown(u, l, r);
    int m = (l + r) >> 1;
    long long res = 0;
    if (ql <= m) res += query(u << 1, l, m, ql, qr);
    if (qr > m) res += query(u << 1 | 1, m + 1, r, ql, qr);
    return res;
  }
};`,
    },
    {
      id: 'ds-sparse-table',
      cat: '数据结构与字符串',
      title: 'ST 表 Sparse Table（静态 RMQ O(1) 查询）',
      level: 'GESP 7级',
      note: '无修改条件下查询区间最值 O(1)，预处理 O(n log n)',
      code: `struct SparseTable {
  vector<vector<int>> st;
  vector<int> lg;
  SparseTable(const vector<int>& a) { // a[1..n]
    int n = (int)a.size() - 1;
    lg.assign(n + 1, 0);
    for (int i = 2; i <= n; ++i) lg[i] = lg[i >> 1] + 1;
    int K = lg[n] + 1;
    st.assign(K, vector<int>(n + 1));
    for (int i = 1; i <= n; ++i) st[0][i] = a[i];
    for (int k = 1; k < K; ++k)
      for (int i = 1; i + (1 << k) - 1 <= n; ++i)
        st[k][i] = max(st[k - 1][i], st[k - 1][i + (1 << (k - 1))]);
  }
  int query(int l, int r) const {
    int k = lg[r - l + 1];
    return max(st[k][l], st[k][r - (1 << k) + 1]);
  }
};`,
    },
    {
      id: 'ds-monotonic-queue',
      cat: '数据结构与字符串',
      title: '单调队列：滑动窗口区间最大值 O(n)',
      level: 'GESP 6级',
      note: 'deque 内保存下标，队头存窗口内最大值、超出窗口范围立刻弹出',
      code: `vector<int> slidingWindowMax(const vector<int>& a, int k) {
  deque<int> dq;
  vector<int> ans;
  for (int i = 0; i < (int)a.size(); ++i) {
    while (!dq.empty() && dq.front() <= i - k) dq.pop_front();
    while (!dq.empty() && a[dq.back()] <= a[i]) dq.pop_back();
    dq.push_back(i);
    if (i >= k - 1) ans.push_back(a[dq.front()]);
  }
  return ans;
}`,
    },
    {
      id: 'ds-monotonic-stack',
      cat: '数据结构与字符串',
      title: '单调栈：查找右侧第一个更大元素 O(n)',
      level: 'GESP 6级',
      note: '栈内存下标，遇到更大元素时批量结算栈顶，常用于直方图面积',
      code: `vector<int> nextGreater(const vector<int>& a) {
  int n = a.size();
  vector<int> ans(n, -1);
  stack<int> st;
  for (int i = 0; i < n; ++i) {
    while (!st.empty() && a[i] > a[st.top()]) {
      ans[st.top()] = a[i];
      st.pop();
    }
    st.push(i);
  }
  return ans;
}`,
    },
    {
      id: 'str-kmp',
      cat: '数据结构与字符串',
      title: 'KMP 字符串线性匹配算法 O(n + m)',
      level: 'GESP 7级',
      note: '返回所有匹配起始下标，next 数组同时反映最短循环节长度',
      code: `vector<int> kmpSearch(const string& text, const string& pat) {
  int m = pat.size();
  vector<int> pi(m, 0), hits;
  for (int i = 1; i < m; ++i) {
    int j = pi[i - 1];
    while (j > 0 && pat[i] != pat[j]) j = pi[j - 1];
    if (pat[i] == pat[j]) ++j;
    pi[i] = j;
  }
  for (int i = 0, j = 0; i < (int)text.size(); ++i) {
    while (j > 0 && text[i] != pat[j]) j = pi[j - 1];
    if (text[i] == pat[j]) ++j;
    if (j == m) { hits.push_back(i - m + 1); j = pi[j - 1]; }
  }
  return hits;
}`,
    },
    {
      id: 'str-trie',
      cat: '数据结构与字符串',
      title: 'Trie 字典树（前缀插入与词频查询）',
      level: 'GESP 7级',
      note: '小写字母高效前缀检索，支持统计相同前缀词数与完整匹配',
      code: `struct Trie {
  vector<array<int, 26>> ch;
  vector<int> endCnt;
  Trie() { ch.push_back({}); endCnt.push_back(0); }
  void insert(const string& s) {
    int u = 0;
    for (char c : s) {
      int idx = c - 'a';
      if (!ch[u][idx]) {
        ch[u][idx] = ch.size();
        ch.push_back({});
        endCnt.push_back(0);
      }
      u = ch[u][idx];
    }
    endCnt[u]++;
  }
  int countWord(const string& s) const {
    int u = 0;
    for (char c : s) {
      int idx = c - 'a';
      if (!ch[u][idx]) return 0;
      u = ch[u][idx];
    }
    return endCnt[u];
  }
};`,
    },
    {
      id: 'str-rolling-hash',
      cat: '数据结构与字符串',
      title: '字符串双哈希模板（抗冲突 O(1) 判等）',
      level: 'GESP 8级',
      note: '使用双底数与双大质数，任意子串哈希 O(1) 计算防卡单哈希',
      code: `struct DoubleHash {
  static constexpr long long B1 = 131, M1 = 1000000007LL;
  static constexpr long long B2 = 13331, M2 = 1000000009LL;
  vector<long long> h1, p1, h2, p2;
  DoubleHash(const string& s) {
    int n = s.size();
    h1.assign(n + 1, 0); p1.assign(n + 1, 1);
    h2.assign(n + 1, 0); p2.assign(n + 1, 1);
    for (int i = 0; i < n; ++i) {
      p1[i + 1] = p1[i] * B1 % M1;
      p2[i + 1] = p2[i] * B2 % M2;
      h1[i + 1] = (h1[i] * B1 + s[i]) % M1;
      h2[i + 1] = (h2[i] * B2 + s[i]) % M2;
    }
  }
  pair<long long, long long> get(int l, int r) const { // 1-based [l, r]
    long long x1 = (h1[r] - h1[l - 1] * p1[r - l + 1] % M1 + M1) % M1;
    long long x2 = (h2[r] - h2[l - 1] * p2[r - l + 1] % M2 + M2) % M2;
    return {x1, x2};
  }
};`,
    },
  ];

  window.CQCppTemplates = T;
})();

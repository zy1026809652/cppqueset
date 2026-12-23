'use strict';

/* STL 补充内容 · 第 5 章 unordered_map（来源：《C++ STL 容器趣味教程》第 5 章） */
module.exports = {
  slug: 'stl-unordered-map',
  orderIndex: 9,
  title: 'unordered_map：算一下就知道在哪',
  hook: 'map 是翻花名册（比大小），unordered_map 是快递柜（算柜号）——十七步和一步的差别。',
  estimatedMinutes: 6,
  relatedLevelSlugs: [],
  storyMd: `> **外号：哈希表 · 性格：一步定位、不排队、翻脸不认顺序**

小区门口那排快递柜你一定见过。快递员把包裹塞进某个格子，你收到一串取件码；到楼下，你不用从 01 号一路翻到 100 号，看一眼码，直接冲到 07 号柜。

\`unordered_map\` 就是这排柜子：你给它一个 **key**（比如「张三」），它算一下，直接告诉你东西在哪个格子。

## 和 map 的差别，一句话

\`map\` 是**翻**花名册：按学号排好，找人就翻中间问「大了还是小了」，十万人最多问 17 次。
\`unordered_map\` 是**算**柜号：不排队，算一次走一步。

十七步和一步的差别，就是「树」和「桶」的差别。

## 代价是什么

**它没有顺序。** 你让它按 key 从小到大报一遍，它做不到——只能一格一格开柜门，报出来的顺序看着像随机数。想排序？把东西全掏进 \`vector\`，交给 \`sort\`。

| 事情 | map | unordered_map |
|---|---|---|
| 查一个 key | O(log n)，十万条约 17 次 | 平均 O(1)，约 1 次 |
| 顺序 | 永远按 key 升序 | 没有顺序，看桶号 |
| 范围查询 | \`lower_bound\` 好用 | 用不了，只能一个个翻 |

## ⚠️ 最危险的一行：\`um[key]\`

\`\`\`cpp
unordered_map<string, int> um;
if (um["小明"] == 0) {        // 小明不在，也会当场给他造一个 0
    cout << "没来过";
}
\`\`\`

这一下不只是「读」：key 不存在时它**新建**一个，值默认 0，\`size\` 悄悄加一。判断「在不在」请用 \`count\` 或 \`find\`：

\`\`\`cpp
if (um.count("小明")) { /* 真的来过 */ }
\`\`\`

## 它怎么做到一步到位

1. key 丢进哈希函数，得到一个整数；
2. 整数对桶数取余，余数是几就进几号桶；
3. 桶里若挂了不止一个，再挨个比对 key。

所以「一步到位」严格说是「**一步到桶**」：桶里只挂一个人，才是一步；两个 key 撞进同一个桶，就得顺着链子找。桶太满（负载因子到 0.7）它会翻倍重排，叫 rehash——**所有迭代器当场作废**。`,
  conceptMd: `**unordered_map**：\`<unordered_map>\` 里的哈希表，存 key → value，平均 O(1) 查找，**完全无序**。

- \`um[key] = v\`：没有就新建、有就覆盖；**读 \`um[key]\` 也会新建**，这是最常见的坑
- \`um.count(key)\`：返回 0 或 1，判断「在不在」最省事
- \`um.find(key)\`：返回迭代器，找不到返回 \`end()\`
- \`for (auto &p : um)\`：遍历顺序按桶号来，不保证任何顺序
- \`um.erase(key)\`：删除一个 key
- \`um.reserve(n)\`：预留桶数，减少 rehash（遍历中插入前尤其该做）
- rehash 之后所有迭代器失效；key 必须是可哈希的（int、string 等）`,
  codeSample: `#include <iostream>
#include <unordered_map>
#include <string>
using namespace std;

int main() {
    unordered_map<string, int> bag;       // 名字 → 几颗糖

    bag["小明"] += 3;                      // 没有就新建，值为 0，再加 3
    bag["小红"] += 5;
    bag["小明"] += 2;                      // 同一个 key，累加到 5

    cout << "小明有 " << bag["小明"] << " 颗" << endl;
    cout << "一共有 " << bag.size() << " 个人" << endl;

    // 判断「在不在」用 count，别用 bag[name]（会凭空造一个）
    cout << "小刚在不在：" << (bag.count("小刚") ? "在" : "不在") << endl;

    for (auto &p : bag) {                  // 顺序不保证，别指望它排队
        cout << p.first << " = " << p.second << endl;
    }
    return 0;
}`,
  pitfalls: [
    '用 um[key] 判断存在：key 不在时会新建一个值为 0 的项，size 悄悄加一',
    '指望它按 key 顺序遍历：顺序由桶号和插入历史决定，换编译器还会变',
    'rehash 之后还握着旧迭代器：桶一翻倍，所有元素搬家，旧迭代器全部作废',
    '把值可能是 0 的计数用 [] 读出来判空：分不清「不存在」和「存在但为 0」',
  ],
  examples: [
    {
      tag: '模板',
      q: `**模板题｜两数之和**

在 n 个整数里找两个**不同位置**的数，使它们的和等于 t，输出这两个下标（小的在前）。保证有解。

**输入**：第一行两个整数 n、t（2 ≤ n ≤ 10⁵，-10⁹ ≤ t ≤ 10⁹）。第二行 n 个整数，每个在 -10⁹ 到 10⁹ 之间。
**输出**：一行两个整数 i、j（i < j），表示 a[i] + a[j] = t，中间一个空格。

**样例输入**
\`\`\`text
5 9
2 11 7 15 4
\`\`\`

**样例输出**
\`\`\`text
0 2
\`\`\`

**问**：写出这个程序（两层循环会超时）。`,
      a: `思路：站在第 i 个数前，问自己「我缺一个 t - a[i] 的搭档」。走过一个数就把它记进柜子（数 → 下标），要用时算一下取出来。只记**前面**走过的数，既不会用同一个数两次，也保证下标小的先出现。

\`\`\`cpp
#include <iostream>
#include <unordered_map>
using namespace std;

int main() {
    int n;
    long long t;
    cin >> n >> t;

    unordered_map<long long, int> pos;     // 数 → 下标
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        long long need = t - x;            // 我缺的那个搭档
        if (pos.count(need)) {             // 判断在不在，用 count
            cout << pos[need] << " " << i << endl;
            return 0;
        }
        pos[x] = i;                        // 把自己记进柜子
    }
    return 0;
}
\`\`\`

坑：这里值就是下标，用 \`pos[need]\` 读是安全的——但前提是先 \`count\` 过；直接读会凭空建项。`,
    },
    {
      tag: '边界',
      q: `**边界题｜读一下也会多一个人**

下面这段程序没有任何输入，注意最后一行做了什么。

\`\`\`cpp
#include <iostream>
#include <unordered_map>
#include <string>
using namespace std;

int main() {
    unordered_map<string, int> um;
    um["a"] = 1;
    um["a"] = 2;              // 同一个 key 再插一次
    um["b"] = 3;
    um["c"];                  // 只是「读一下」
    cout << um.size() << " " << um["a"] << " " << um["c"] << endl;
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：一行，三个用空格隔开的整数。

**问**：输出是什么？为什么 \`um["c"];\` 这一行会改变结果？`,
      a: `输出是 \`3 2 0\`。

- \`um["a"] = 1\` 再 \`um["a"] = 2\`：同一个 key 只占一格，值被覆盖成 2；
- 此时有 a、b 两格；
- \`um["c"];\` 看着像「读」，但 \`operator[]\` 的语义是「**没有就建一个**」，于是 c 被建出来，值默认 0，size 变成 3；
- 最后一行读 \`um["c"]\` 拿到 0。

坑：判断「在不在」永远用 \`count\` 或 \`find\`；只要写了 \`um[key]\`，就要做好「它可能凭空多一项」的准备。

\`\`\`cpp
if (um.count("c")) {          // 只查，不建
    cout << um["c"] << endl;  // 确认存在后再读才安全
}
\`\`\``,
    },
    {
      tag: '找错',
      q: `**找错题｜用 [] 判断名字来没来过**

同学要统计谁来过，写了这样一段：

\`\`\`cpp
#include <iostream>
#include <unordered_map>
#include <string>
using namespace std;

int main() {
    unordered_map<string, int> seen;
    string name = "小明";

    if (seen[name] == 0) {          // 想判断「没来过」
        cout << name << " 没来过" << endl;
    }
    cout << "记录数：" << seen.size() << endl;
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：程序本意是先报「没来过」，再报记录数。

**问**：这段代码的输出是什么？它在逻辑上错在哪？应该怎么写？`,
      a: `输出是：

\`\`\`text
小明 没来过
记录数：1
\`\`\`

明明没来过，记录数却是 1——因为 \`seen[name]\` 在 key 不存在时会**新建**一项，值默认 0，于是判断成立、size 也加了 1。这就是拿 \`[]\` 当「查询」用。

正确写法：

\`\`\`cpp
if (seen.count(name) == 0) {     // 或在 seen.find(name) == seen.end()
    cout << name << " 没来过" << endl;
}
\`\`\`

坑：就算值不可能是 0，\`[]\` 也不是查询——它是「读写一体」；只有 \`count\` / \`find\` 才是只读。`,
    },
    {
      tag: '变形',
      q: `**变形题｜谁出现得最多**

读入 n 个整数，输出出现最多的次数，以及所有达到这个次数的数（从小到大，并列的全要）。

**输入**：第一行一个整数 n（1 ≤ n ≤ 10⁵）。第二行 n 个整数，每个在 -10⁹ 到 10⁹ 之间。
**输出**：第一行一个整数，表示最多的出现次数；第二行若干整数，是所有达到这个次数的数，从小到大，空格隔开，行末没有多余空格。

**样例输入**
\`\`\`text
5
4 7 4 7 2
\`\`\`

**样例输出**
\`\`\`text
2
4 7
\`\`\`

**问**：写出这个程序。`,
      a: `思路：柜子只管记账（数 → 次数），顺便记下最高纪录；挑人时再遍历柜子，把次数等于纪录的 key 抓进 \`vector\`，最后 \`sort\` 一下——柜子自己不会排队，排队交给 \`vector\`。

\`\`\`cpp
#include <iostream>
#include <vector>
#include <unordered_map>
#include <algorithm>
using namespace std;

int main() {
    int n;
    cin >> n;

    unordered_map<long long, int> cnt;
    int best = 0;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        int c = ++cnt[x];                  // 记账：这一下是安全的，本来就要建
        if (c > best) best = c;
    }

    vector<long long> win;
    for (auto &p : cnt) {
        if (p.second == best) win.push_back(p.first);
    }
    sort(win.begin(), win.end());          // 无序的柜子，排一下才好交卷

    cout << best << endl;
    for (size_t i = 0; i < win.size(); i++) {
        if (i) cout << " ";
        cout << win[i];
    }
    cout << endl;
    return 0;
}
\`\`\`

坑：并列的赢家可能不止一个；输出顺序要靠 \`sort\`，不是靠柜子。`,
    },
  ],
  notes: [
    '只关心「key 对应什么」、不关心顺序，就用 `unordered_map`。',
    '要按 key 从小到大遍历，用 `map`，不是这个。',
    '判断在不在用 `count(key)`，别用 `um[key]`。',
    '`um[key]` 在 key 不存在时会新建一项，值默认 0，`size` 会加一。',
    '计数场景 `++cnt[x]` 是安全的，因为本来就要建。',
    '要顺序就倒进 `vector` 再 `sort`，别指望它自己排队。',
    '遍历时 `p.first` 是 key，`p.second` 是值。',
    'rehash 会让所有迭代器失效，遍历中别插元素。',
    '预计元素多，先 `reserve` 一下，减少 rehash。',
    '「我缺什么」型问题：先算 `t - x`，再去柜子里查。',
    '只把走过的数记进柜子，天然避免同一个数用两次。',
    'key 可以是 string，`um[name]` 一样能用。',
    '值可能很大用 `long long`，别用 int 装 10⁹ 以上的累加。',
    '并列结果要全部输出，挑人时用 `==best`，不是 `>best`。',
    '无序容器遍历顺序不是随机的，但也不是你能依赖的——每次跑都可能不同。',
    '想边遍历边删，用 `it = um.erase(it)`，别删完还 `++it`。',
  ],
};

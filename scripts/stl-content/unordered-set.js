'use strict';

/* STL 补充内容 · 第 6 章 unordered_set（来源：《C++ STL 容器趣味教程》第 6 章） */
module.exports = {
  slug: 'stl-unordered-set',
  orderIndex: 10,
  title: 'unordered_set：只记「来过没有」',
  hook: '它不排顺序、不存值、不让你改元素，只回答一个问题：在不在。',
  estimatedMinutes: 5,
  relatedLevelSlugs: [],
  storyMd: `> **外号：哈希集合 · 性格：查得飞快、完全不排队、元素不许改**

运动会那天，门口摆一张签到表。你走过去报个名字，志愿者查一下，盖一个红章——「已签到」。他不管你排第几，也不管你是第几个来的，只关心一件事：**你来过没有**。

\`unordered_set\` 就是这张表：只存「谁来过」，不存别的，也不排队。

## 和 set、和 unordered_map 的关系

- \`set\`：自动去重，**还替你排好队**（按大小）。
- \`unordered_set\`：自动去重，**但不排队**——插入时不用找位置，算个桶号扔进去就行。
- \`unordered_map\`：存 key → value 两样；\`unordered_set\` 只存 key 一样，所以更瘦。

## 一句话记住它

它只回答一个问题：**在不在**。查得飞快（平均 O(1)），代价是「乱」——遍历顺序没承诺。

\`\`\`cpp
#include <unordered_set>
unordered_set<int> seen;
seen.insert(7);
seen.insert(7);          // 插十次 size 还是 1
cout << seen.count(7);   // 1
cout << seen.count(9);   // 0
\`\`\`

## 什么时候用它

- 查重：这堆数里有没有重复？
- 判在不在：这个词出现过没有？
- 统计有几种：\`size()\` 就是答案。
- 求交集：两边都有的元素。

**只要题干里出现「按顺序」「第几个」「比它小的最大那个」，就不该用它**——那是 \`set\` 的活。

## 两个硬限制

1. **元素不能改**。\`*it = 5\` 编译不过：它在表里的位置是按值算出来的，改了值就再也找不到它。要改只能 \`erase\` 掉再 \`insert\` 新的。
2. **遍历顺序不可依赖**。今天跑出来是 A B C，明天加两个元素就变了，这不是 bug。`,
  conceptMd: `**unordered_set**：\`<unordered_set>\` 里的哈希集合，元素不重复、平均 O(1) 查找、**完全无序**。

- \`insert(x)\`：插入，重复元素插不进去（size 不变），平均 O(1)
- \`count(x)\`：返回 0 或 1，判断「在不在」
- \`find(x)\`：返回迭代器，找不到返回 \`end()\`
- \`erase(x)\`：按值删除；\`erase(it)\` 按迭代器删除，返回下一个迭代器
- \`size()\`：不同元素的个数（天然去重）
- 元素是 const 的，不能 \`*it = ...\`
- 遍历顺序不保证；要顺序必须倒进 \`vector\` 再 \`sort\``,
  codeSample: `#include <iostream>
#include <unordered_set>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int a[] = {5, 3, 5, 8, 3, 1};

    unordered_set<int> s;
    for (int x : a) s.insert(x);           // 重复的插不进去

    cout << "不同的一共 " << s.size() << " 个" << endl;   // 4
    cout << "8 在不在：" << (s.count(8) ? "在" : "不在") << endl;

    vector<int> v(s.begin(), s.end());     // 要顺序，先倒进 vector
    sort(v.begin(), v.end());
    for (int x : v) cout << x << " ";
    cout << endl;
    return 0;
}`,
  pitfalls: [
    '想按顺序遍历：顺序由桶号决定，加了元素就变，要顺序必须倒进 vector 再 sort',
    '用 *it = 5 改元素：元素是 const 的，编译不通过；只能 erase 再 insert',
    '拿 size() 当「插入次数」：重复元素插不进去，size 只数不同元素',
    '边遍历边 insert 触发 rehash：迭代器全部失效，遍历会崩',
  ],
  examples: [
    {
      tag: '模板',
      q: `**模板题｜数一数有几种**

读入 n 个整数，输出其中**不同数字**的个数。

**输入**：第一行一个整数 n（1 ≤ n ≤ 10⁵）。第二行 n 个整数，每个在 -10⁹ 到 10⁹ 之间。
**输出**：一行一个整数，表示不同数字的个数。

**样例输入**
\`\`\`text
6
1 2 2 3 3 3
\`\`\`

**样例输出**
\`\`\`text
3
\`\`\`

**问**：写出这个程序。`,
      a: `思路：往集合里塞，重复的自然进不去，最后 \`size()\` 就是不同数字的个数。一趟读完就出结果，不用两两比较。

\`\`\`cpp
#include <iostream>
#include <unordered_set>
using namespace std;

int main() {
    int n;
    cin >> n;

    unordered_set<long long> s;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        s.insert(x);                 // 重复的插不进去
    }

    cout << s.size() << endl;
    return 0;
}
\`\`\`

坑：\`size()\` 是无符号数，直接输出没问题；但要拿它参与减法（比如 \`n - s.size()\`），先转成 \`int\`。`,
    },
    {
      tag: '边界',
      q: `**边界题｜同一个名字签三次**

下面这段程序没有输入，注意它插了几次、插了几个不同的值。

\`\`\`cpp
#include <iostream>
#include <unordered_set>
using namespace std;

int main() {
    unordered_set<int> s;
    for (int i = 0; i < 3; i++) {
        s.insert(7);
    }
    s.insert(9);
    cout << s.size() << " " << s.count(7) << " " << s.count(8) << endl;
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：一行，三个用空格隔开的整数。

**问**：输出是什么？为什么插了三次 7，size 却不是 3？`,
      a: `输出是 \`2 1 0\`。

集合的规则是「同一个值只留一份」：三次 \`insert(7)\` 只有第一次真正插进去，后两次什么也没发生；再加上 9，一共两个不同元素，所以 \`size()\` 是 2。\`count(7)\` 是 1（在），\`count(8)\` 是 0（不在）。

坑：\`size()\` 数的是**不同元素**，不是插入次数；想统计「插了多少次」得自己开个计数器。

\`\`\`cpp
int times = 0;                       // 插入次数
for (int i = 0; i < 3; i++) {
    s.insert(7);
    times++;
}
cout << times << " " << s.size();    // 3 1
\`\`\``,
    },
    {
      tag: '找错',
      q: `**找错题｜指望它按顺序排队**

同学想按从小到大输出，写了这样一段：

\`\`\`cpp
#include <iostream>
#include <unordered_set>
using namespace std;

int main() {
    unordered_set<int> s;
    s.insert(3);
    s.insert(1);
    s.insert(2);

    for (int x : s) cout << x << " ";
    cout << endl;
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：程序本意是按 1 2 3 的顺序输出。

**问**：这段代码的输出一定是 1 2 3 吗？为什么？要保证顺序应该怎么写？`,
      a: `不一定。\`unordered_set\` 按哈希桶存放，遍历顺序由桶号和插入历史决定，和数值大小无关——这台机器上可能凑巧是 1 2 3，换个环境、多加两个元素就变了。**顺序从来没有承诺**。

要保证从小到大：

\`\`\`cpp
vector<int> v(s.begin(), s.end());
sort(v.begin(), v.end());
for (int x : v) cout << x << " ";
\`\`\`

或者一开始就用 \`set\`（它自动按大小排）。

坑：题干里出现「按顺序输出」，就不该选 \`unordered_set\`；它只答应你「查得快」。`,
    },
    {
      tag: '变形',
      q: `**变形题｜是不是全都不一样**

读入 n 个数，判断它们是不是两两不同：是输出 \`yes\`，否则输出 \`no\`。

**输入**：第一行一个整数 n（1 ≤ n ≤ 10⁵）。第二行 n 个整数。
**输出**：一行，\`yes\` 或 \`no\`。

**样例输入**
\`\`\`text
4
1 2 3 4
\`\`\`

**样例输出**
\`\`\`text
yes
\`\`\`

**问**：写出这个程序。`,
      a: `思路：往集合里塞，塞完看 \`size()\` 还等不等于 n——少了就说明有重复。

\`\`\`cpp
#include <iostream>
#include <unordered_set>
using namespace std;

int main() {
    int n;
    cin >> n;

    unordered_set<long long> s;
    bool dup = false;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        if (!s.insert(x).second) dup = true;   // 插不进去 = 之前就有
    }

    cout << (dup ? "no" : "yes") << endl;
    return 0;
}
\`\`\`

坑：也可以在最后比较 \`s.size() == (size_t)n\`；两种都行，但边读边判能早点知道答案，不必等读完。`,
    },
  ],
  notes: [
    '只关心「在不在」，用 `unordered_set`；要顺序，用 `set`。',
    '插入用 `insert`，重复的插不进去，`size` 不变。',
    '判断在不在用 `count(x)`，返回 0 或 1。',
    '`size()` 数的是不同元素，不是插入次数。',
    '元素是 const 的，`*it = x` 编译不过。',
    '要改元素只能 `erase` 旧的再 `insert` 新的。',
    '要按顺序输出，先倒进 `vector` 再 `sort`。',
    '遍历顺序不可依赖，别拿它写逻辑。',
    '`s.insert(x).second` 是 bool：true 表示真的插进去了。',
    '判两两不同：看 `size()` 是否等于 n，或边插边看 `.second`。',
    '边遍历边插会触发 rehash，迭代器失效，别这么干。',
    '求交集：把一个集合的元素逐个到另一个里 `count`。',
    '去重后还要保留原顺序：用 `vector` + `unordered_set` 配合。',
    '元素类型要可哈希，int、long long、string 都可以。',
    '值域很大（10⁹）也能用，哈希表不要求连续。',
    '`erase(it)` 返回下一个迭代器，循环里用它接住。',
  ],
};

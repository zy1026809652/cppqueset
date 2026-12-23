'use strict';

/* STL 补充内容 · 第 3 章 deque（来源：《C++ STL 容器趣味教程》第 3 章） */
module.exports = {
  slug: 'stl-deque',
  orderIndex: 8,
  title: 'deque：两头都能塞的羽毛球筒',
  hook: '队头也要进人的时候，vector 会让全队往后退；deque 只是往左边加挂一节。',
  estimatedMinutes: 6,
  relatedLevelSlugs: [],
  storyMd: `> **外号：双端队列 · 性格：两头都快、中间照样慢、没有「总容量」这个概念**

羽毛球筒两头都有盖子。你从这头塞一个球进去，也能从那头塞——中间那几个球只是被挤了挤，谁都没挪窝。\`deque\`（念 "dek"，全名 double-ended queue）就是这个筒：前面插、后面插、前面拔、后面拔，一样快。

## 先想一个 vector 做不到的场面

食堂窗口排队。普通同学站队尾，VIP 直接站到窗口前。用 \`vector\` 的话，每来一个 VIP，\`insert(v.begin(), name)\` 都要把已有的几十个人整体往后挪一格；来 n 个人就是 n² 次搬运。

\`deque\` 的做法是：往左加挂一节车厢，别人原地不动。

## 三个关键词

- **两头快**：\`push_front\` / \`push_back\` / \`pop_front\` / \`pop_back\` 都是 O(1)。
- **分段存**：内存不是一整块，而是一节节车厢 + 一张「车厢目录表」。所以按下标取 \`d[i]\` 要先翻目录再进车厢，比 \`vector\` 多一步。
- **中间照样慢**：\`d.insert(d.begin() + 500, x)\` 仍然要把后面的人挨个挪，O(n)。两头快 ≠ 到处快。

## 它长这样

\`\`\`cpp
#include <deque>
deque<int> d;          // 空筒
d.push_back(3);        // 队尾塞 → 3
d.push_front(1);       // 队头塞 → 1 3
d.push_back(5);        // 1 3 5
cout << d.front();     // 1
cout << d.back();      // 5
d.pop_front();         // 3 5
\`\`\`

## 和 vector 比，差在哪

| 事情 | vector | deque |
|---|---|---|
| 尾部塞 | 快（满了才搬一次家） | 快（满了往右加挂一节） |
| 队头塞 | 慢，全体后移 | 快 |
| 按下标取 | 一步 | 两步（先目录后车厢） |
| 中间插 | O(n) | O(n) |
| 预留容量 | \`reserve\` 可以 | **没有** \`reserve\` / \`capacity\` |

最后一行是新手最常踩的：\`deque\` 是分段长的，它连「总共能装多少」都没有，写 \`d.reserve(100)\` 直接编译报错。`,
  conceptMd: `**deque**：\`<deque>\` 里的双端队列，两头插入删除都是 O(1)。

- \`push_front(x)\` / \`push_back(x)\`：队头 / 队尾插入，O(1)
- \`pop_front()\` / \`pop_back()\`：队头 / 队尾删除，O(1)；**调用前必须判空**
- \`front()\` / \`back()\`：读两头，不删除；空容器上调用是未定义行为
- \`d[i]\`：随机访问，O(1) 但要「先翻目录再进车厢」，比 vector 多一步
- \`insert\` / \`erase\` 中间位置：O(n)，和 vector 一样要挪
- 没有 \`capacity()\` / \`reserve()\`：内存分段，没有「总容量」这个概念
- 迭代器比 vector 复杂（记着「第几节车厢 + 车厢内第几格」），\`push_front\` 后旧迭代器可能失效`,
  codeSample: `#include <iostream>
#include <deque>
#include <string>
using namespace std;

int main() {
    deque<string> line;                 // 一条两头都能进人的队

    line.push_back("小王");              // 普通同学：队尾
    line.push_back("小李");
    line.push_front("校长");              // VIP：直接站到窗口前

    cout << "队头是 " << line.front() << endl;   // 校长
    cout << "队尾是 " << line.back() << endl;    // 小李
    cout << "一共 " << line.size() << " 人" << endl;

    while (!line.empty()) {              // 从队头一个个打饭
        cout << line.front() << " ";
        line.pop_front();
    }
    cout << endl;
    return 0;
}`,
  pitfalls: [
    '写 d.reserve(100) 想预留空间：deque 没有 reserve / capacity，直接编译报错',
    '以为两头快就等于到处快：d.insert(d.begin() + 500, x) 照样 O(n)，后面的人全要挪',
    '空 deque 上调用 front() / back() / pop_front()：未定义行为，可能崩也可能给垃圾值',
    '以为 d[i] 和 v[i] 一样快：它要先翻目录再进车厢，一百万次循环里差距就出来了',
  ],
  examples: [
    {
      tag: '模板',
      q: `**模板题｜两头交替取数**

读入 n 个整数放进 deque，然后先从队尾取一个、再从队头取一个，交替取出，直到取完。输出取出的顺序。

**输入**：第一行一个整数 n（1 ≤ n ≤ 1000）。第二行 n 个整数，用空格隔开。
**输出**：一行 n 个整数，就是取出的顺序，数与数之间一个空格，行末没有多余空格。

**样例输入**
\`\`\`text
5
1 2 3 4 5
\`\`\`

**样例输出**
\`\`\`text
5 1 4 2 3
\`\`\`

**问**：写出这个程序。`,
      a: `思路：两头交替，就老老实实交替调用 \`back()\` 和 \`front()\`，每取一个就把它从那一头弹掉；用 \`turn\` 记录这一轮该取哪头。

\`\`\`cpp
#include <iostream>
#include <deque>
using namespace std;

int main() {
    int n;
    cin >> n;
    deque<int> d;
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        d.push_back(x);
    }

    bool fromBack = true;                  // 先取队尾
    for (int i = 0; i < n; i++) {
        if (fromBack) {                    // 取队尾
            cout << d.back();
            d.pop_back();
        } else {                           // 取队头
            cout << d.front();
            d.pop_front();
        }
        if (i + 1 < n) cout << " ";        // 行末不留空格
        fromBack = !fromBack;
    }
    cout << endl;
    return 0;
}
\`\`\`

坑：取之前不用判空，但循环次数必须是「取之前」的 n——\`d.size()\` 会随着 pop 变小，拿它当循环条件会少取一半。`,
    },
    {
      tag: '边界',
      q: `**边界题｜空筒子还想拿最上面那个**

下面这段程序没有任何输入，直接在一个空 deque 上取队头。

\`\`\`cpp
#include <iostream>
#include <deque>
using namespace std;

int main() {
    deque<int> d;
    cout << d.front() << endl;
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：程序本意是输出队头那个数。

**问**：这段程序运行会发生什么？为什么？应该怎么改？`,
      a: `它不会输出 0，也不会乖乖报错——\`front()\` 只是把内部指针指向的那个位置读出来，空的时候那个位置根本没有元素，属于**未定义行为**：可能打印一个垃圾值，可能直接崩，也可能在你电脑上看着正常、换个环境就炸。

正确写法是先问一句「有没有」：

\`\`\`cpp
if (!d.empty()) cout << d.front() << endl;
else cout << "空的" << endl;
\`\`\`

坑：\`empty()\` 是 O(1) 的一句判断，能挡掉这一类崩溃；\`front()\`、\`back()\`、\`pop_front()\`、\`pop_back()\` 四个都要先判空。`,
    },
    {
      tag: '找错',
      q: `**找错题｜给 deque 预留容量**

同学想让 deque 提前开好空间，写了下面这段：

\`\`\`cpp
#include <iostream>
#include <deque>
using namespace std;

int main() {
    deque<int> d;
    d.reserve(100);          // 想预留 100 个位置
    d.push_back(1);
    cout << d.size() << endl;
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：程序本意是输出 deque 里元素的个数。

**问**：这段代码能编译吗？问题出在哪一行？应该怎么改？`,
      a: `编译不过。\`deque\` 是**分段**长的（一节节车厢），它没有「总共能装多少」这个概念，所以既没有 \`capacity()\`，也没有 \`reserve()\`——这两样是 \`vector\` 才有的。

改法：直接删掉 \`d.reserve(100);\` 这一行。deque 自己会按需加挂车厢，不需要你提前预订。

\`\`\`cpp
deque<int> d;
// d.reserve(100);   ← 删掉这一行
d.push_back(1);
cout << d.size() << endl;   // 1
\`\`\`

坑：把 vector 的习惯照搬到 deque 上，最容易犯的就是 \`reserve\` 和 \`capacity\`；判空、取大小（\`empty\` / \`size\`）这两样才是两者都有的。`,
    },
    {
      tag: '变形',
      q: `**变形题｜窗口里的最大值**

给 n 个整数和一个窗口大小 k。一个宽度为 k 的框从左往右滑过这排数，每滑一格输出框里最大的那个数。

**输入**：第一行两个整数 n、k（1 ≤ k ≤ n ≤ 10⁵）。第二行 n 个整数，每个都在 -10⁹ 到 10⁹ 之间。
**输出**：一行 n-k+1 个整数，依次是每个窗口的最大值，空格隔开，行末没有多余空格。

**样例输入**
\`\`\`text
6 3
3 1 4 1 5 2
\`\`\`

**样例输出**
\`\`\`text
4 4 5 5
\`\`\`

**问**：写出这个程序（每个窗口都扫一遍会超时）。`,
      a: `思路：维护一个「下标队列」，让队列里对应的值从队头到队尾**递减**。新数进来前，把队尾比它小的全弹掉——又小又老，永远没机会当最大值了；队头滑出窗口就弹掉。这样每个下标最多进出各一次，总共 O(n)。

\`\`\`cpp
#include <iostream>
#include <deque>
using namespace std;

const int MAXN = 100005;
int a[MAXN];

int main() {
    int n, k;
    cin >> n >> k;
    for (int i = 1; i <= n; i++) cin >> a[i];

    deque<int> q;                          // 存下标，对应的值从大到小
    for (int i = 1; i <= n; i++) {
        while (!q.empty() && a[q.back()] <= a[i]) q.pop_back();
        q.push_back(i);
        if (q.front() <= i - k) q.pop_front();   // 队头已经滑出窗口
        if (i >= k) {
            cout << a[q.front()];
            if (i < n) cout << " ";
        }
    }
    cout << endl;
    return 0;
}
\`\`\`

坑：队列里存的是**下标**不是数值——存数值就判断不出队头有没有滑出窗口。`,
    },
  ],
  notes: [
    '要在队头插人，就用 `deque` 的 `push_front`，别用 `vector` 的 `insert(begin())`。',
    '两头取数：队头 `front()` + `pop_front()`，队尾 `back()` + `pop_back()`。',
    '取之前先 `if (!d.empty())`，空容器上取队头是未定义行为。',
    '`deque` 没有 `reserve()` 和 `capacity()`，写了编译不过。',
    '`d[i]` 能用，但比 `vector` 多一步（先目录后车厢），能顺着走就别死磕下标。',
    '在中间插人仍然是 O(n)，两头快不代表到处快。',
    '循环次数要在 pop 之前定好，别拿随时变小的 `size()` 当条件。',
    '输出一串数时用「不是最后一个才打空格」的写法，行末不留空格。',
    '滑动窗口最值用单调队列：新数进来前，把队尾比它小的全弹掉。',
    '单调队列里存**下标**，才能判断队头是否滑出窗口。',
    '队列为空时 `q.front()` 不能调用，弹之前先判空。',
    '`deque` 也有 `clear()`，但循环 pop 更适合边取边处理。',
    '既有队头插入又有队尾插入，就选 `deque`；只在尾巴加，`vector` 更省。',
    '按位置随机访问多、又要两头插，才值得用 `deque`；只按下标读，`vector` 更快。',
    '`deque` 的迭代器在 `push_front` 后可能失效，别长期保存。',
    '写模拟题时，队列里存「名字」还是「下标」，取决于后面要不要按位置找人。',
  ],
};

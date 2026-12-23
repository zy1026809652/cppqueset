'use strict';

/* STL 补充内容 · 第 8 章 list（来源：《C++ STL 容器趣味教程》第 8 章） */
module.exports = {
  slug: 'stl-list',
  orderIndex: 12,
  title: 'list：手拉手的一队人，插队只松两只手',
  hook: '插入删除只改几根手指，一秒搞定；可要走到那个位置，只能一个个数过去。',
  estimatedMinutes: 6,
  relatedLevelSlugs: [],
  storyMd: `> **外号：双向链表 · 性格：插队最快、找人最慢、没有下标**

list 是一队手拉手的同学。每个人只认识左右两个人：想插个人进来，让这两位松手、把新人接上就行；想有人先走，让左右两边直接拉上也就完了。但你要找第 5 个人？对不起，只能从第一个开始一个个数。

## 和 vector 的差别，说穿了就是「住法」

- \`vector\` 是一排**连号座位**：所有人挨着坐，你报个号就能直接找到人。
- \`list\` 是各自**散住**：每个人手里攥着前后两人的门牌号，找人得顺着门牌一家家敲。

所以 \`vector\` 擅长「按号找人」，\`list\` 擅长「中途插队」。

## 一句话记住它

**插入、删除只改几根手指（O(1)），但前提是你已经站在那个位置；走到那个位置要 O(n)。**

\`\`\`cpp
#include <list>
list<int> l = {1, 2, 3};
auto it = l.begin();
++it;                 // 走到 2
l.insert(it, 9);      // 在 2 前面插入 9 → 1 9 2 3
l.erase(it);          // 删掉 2 → 1 9 3
\`\`\`

## 三个坏消息，先说清楚

1. **没有下标**：\`l[3]\` 编译不过，\`it + 3\` 也不行——它的迭代器只能 \`++\` / \`--\`，不能跳。
2. **不能随机访问**：想取第 4 个，只能 \`advance(it, 3)\`，代价是走 3 步。
3. **每个节点多背两个指针**：内存翻倍，节点散在堆上，遍历时频繁跳内存。数据量大又主要是遍历，\`vector\` 往往更快。

## 那它什么时候划算

你已经**拿着迭代器**，还要在它旁边反复插入、删除——比如约瑟夫环、维护一个不断有人进出中间位置的队伍。这时候 \`vector\` 每次都要整体搬家，\`list\` 只改指针。

还有一个彩蛋：\`splice\` 能把另一个链表的一段整块剪过来，一个元素都不复制。`,
  conceptMd: `**list**：\`<list>\` 里的双向链表，任意位置插入删除 O(1)，但定位 O(n)。

- \`push_back\` / \`push_front\` / \`pop_back\` / \`pop_front\`：两头操作，O(1)
- \`insert(it, x)\`：在迭代器 it **前面**插入，O(1)
- \`erase(it)\`：删除 it 指向的元素，**返回下一个迭代器**
- \`find(l.begin(), l.end(), x)\`：按值查找，O(n)
- \`advance(it, k)\`：把迭代器移动 k 步，O(k)
- 没有 \`operator[]\`，没有随机访问迭代器，不能 \`it + 3\`
- 每个节点存两个指针（前驱 + 后继），内存开销比 vector 大`,
  codeSample: `#include <iostream>
#include <list>
#include <string>
using namespace std;

int main() {
    list<string> line = {"小明", "小红", "小刚"};

    auto it = line.begin();
    ++it;                                   // 走到「小红」
    line.insert(it, "插队的人");             // 插到小红前面
    // 现在：小明 插队的人 小红 小刚

    it = line.begin();
    ++it;
    it = line.erase(it);                    // 删掉「插队的人」，接住下一个

    for (auto &name : line) cout << name << " ";
    cout << endl;                           // 小明 小红 小刚
    return 0;
}`,
  pitfalls: [
    '写 l[3] 或 it + 3：list 没有下标、也不是随机访问迭代器，编译不过',
    'erase(it) 之后还 ++it：it 指向的节点已经没了，再 ++ 是野指针，正确写法是 it = erase(it)',
    '以为 list 一定比 vector 快：每个节点多两个指针、内存翻倍，纯遍历时 vector 更快',
    '以为「插到第 k 个」是 O(1)：找位置要走 k 步，整体仍是 O(n)',
  ],
  examples: [
    {
      tag: '模板',
      q: `**模板题｜插到某人后面**

读入一队名字，再读两个名字 a、b，把 b 插到 a 的后面，输出新队伍。如果 a 不在队里，就原样输出。

**输入**：第一行一个整数 n（1 ≤ n ≤ 1000）。第二行 n 个名字，用空格隔开（只含字母）。第三行两个名字 a、b。
**输出**：一行 n 或 n+1 个名字，按队伍顺序，空格隔开，行末没有多余空格。

**样例输入**
\`\`\`text
4
alice bob carol dave
bob xiaoming
\`\`\`

**样例输出**
\`\`\`text
alice bob xiaoming carol dave
\`\`\`

**问**：用 list 写出这个程序。`,
      a: `思路：先用 \`find\` 找到 a 的位置；找到后把迭代器往后挪一格（\`++it\`），在那一格**前面**插入 b——正好就是 a 的后面。a 不存在就什么都不做。

\`\`\`cpp
#include <iostream>
#include <list>
#include <string>
#include <algorithm>
using namespace std;

int main() {
    int n;
    cin >> n;

    list<string> line;
    for (int i = 0; i < n; i++) {
        string name;
        cin >> name;
        line.push_back(name);
    }

    string a, b;
    cin >> a >> b;

    auto it = find(line.begin(), line.end(), a);
    if (it != line.end()) {
        ++it;                       // 走到 a 的后面那一格
        line.insert(it, b);         // 在它前面插入 = 插到 a 后面
    }

    bool first = true;
    for (auto &name : line) {
        if (!first) cout << " ";
        cout << name;
        first = false;
    }
    cout << endl;
    return 0;
}
\`\`\`

坑：\`insert(it, x)\` 是插在 it **前面**；想插到 a 后面必须先 \`++it\`，写反了就插到 a 前面去了。注意 a 是最后一个时 \`++it\` 正好到 \`end()\`，插在 \`end()\` 前面就是追加，仍然正确。`,
    },
    {
      tag: '边界',
      q: `**边界题｜想按下标取第 4 个**

同学按 vector 的习惯写了这段：

\`\`\`cpp
#include <iostream>
#include <list>
using namespace std;

int main() {
    list<int> l = {1, 2, 3, 4};
    cout << l[3] << endl;        // 想输出第 4 个
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：程序本意是输出 4。

**问**：这段代码能编译吗？为什么？要取第 4 个元素应该怎么写？`,
      a: `编译不过。\`list\` 是链表，节点散在内存各处，没有「起点 + 下标 × 格宽」这种算法，所以它**没有** \`operator[]\`，也没有随机访问迭代器——\`l[3]\` 和 \`it + 3\` 都不合法。

正确写法是「从头走 3 步」：

\`\`\`cpp
auto it = l.begin();
advance(it, 3);          // 走 3 步，到第 4 个
cout << *it << endl;
\`\`\`

坑：\`advance\` 是 O(k)，不是 O(1)；如果代码里频繁「取第 k 个」，说明你其实该用 \`vector\`。`,
    },
    {
      tag: '找错',
      q: `**找错题｜删完还用旧迭代器**

同学想把链表里的偶数全删掉，写成了这样：

\`\`\`cpp
#include <iostream>
#include <list>
using namespace std;

int main() {
    list<int> l = {1, 2, 3, 4, 5, 6};

    for (auto it = l.begin(); it != l.end(); ++it) {
        if (*it % 2 == 0) {
            l.erase(it);          // 删掉偶数
        }
    }

    for (int x : l) cout << x << " ";
    cout << endl;
    return 0;
}
\`\`\`

**输入**：没有输入，代码里写死了。
**输出**：程序本意是输出 1 3 5。

**问**：这段代码错在哪？为什么？应该怎么写？`,
      a: `错在 \`erase(it)\` 之后又执行了循环的 \`++it\`。\`erase\` 会把 it 指向的那个节点销毁，此时 it 已经失效；再 \`++it\` 就是在野指针上走一步，属于未定义行为——可能崩，可能跳过一个元素，也可能看着没事。

正确写法是用 \`erase\` 的返回值接住下一个位置，并且**跳过** for 里的 \`++it\`：

\`\`\`cpp
for (auto it = l.begin(); it != l.end(); ) {
    if (*it % 2 == 0) it = l.erase(it);   // erase 返回下一个
    else ++it;                            // 没删才手动前进
}
\`\`\`

坑：所有容器的 \`erase\` 都会让被删元素的迭代器失效；链表只是「其它迭代器不受影响」，被删的那个照样作废。`,
    },
    {
      tag: '变形',
      q: `**变形题｜约瑟夫环**

n 个人围成一圈，编号 1 到 n。从 1 号开始报数，报到 m 的人出列；下一个人重新从 1 开始报，直到所有人出列。输出出列顺序。

**输入**：一行两个整数 n、m（1 ≤ n ≤ 1000，1 ≤ m ≤ 1000）。
**输出**：一行 n 个整数，是出列顺序，空格隔开，行末没有多余空格。

**样例输入**
\`\`\`text
5 3
\`\`\`

**样例输出**
\`\`\`text
3 1 5 2 4
\`\`\`

**问**：用 list 写出这个程序。`,
      a: `思路：把 1..n 放进 list，用一个迭代器绕圈走：每报一个数就 \`++it\`，走到末尾就绕回开头；数到 m 就输出并 \`erase\`，用返回值接着走。因为 \`erase\` 返回的就是下一个人，正好接着报 1。

\`\`\`cpp
#include <iostream>
#include <list>
using namespace std;

int main() {
    int n, m;
    cin >> n >> m;

    list<int> ring;
    for (int i = 1; i <= n; i++) ring.push_back(i);

    auto it = ring.begin();
    bool first = true;
    while (!ring.empty()) {
        for (int k = 1; k < m; k++) {       // 走 m-1 步，停在要出列的人身上
            ++it;
            if (it == ring.end()) it = ring.begin();
        }
        if (!first) cout << " ";
        cout << *it;
        first = false;
        it = ring.erase(it);                // 删掉，接住下一个人
        if (it == ring.end()) it = ring.begin();
    }
    cout << endl;
    return 0;
}
\`\`\`

坑：\`erase\` 返回的可能是 \`end()\`（删的是最后一个），必须马上绕回 \`begin()\`；另外 m = 1 时内层循环一次都不走，直接删当前这个人，这也是对的。`,
    },
  ],
  notes: [
    '要在中间反复插入删除、而且已经拿着迭代器，才用 `list`。',
    '`list` 没有下标，`l[3]` 编译不过。',
    '取第 k 个只能用 `advance(it, k)`，代价 O(k)。',
    '`insert(it, x)` 插在 it 前面，插到某人后面要先 `++it`。',
    '`erase(it)` 让 it 失效，必须用 `it = l.erase(it)` 接住下一个。',
    '循环里删元素时，for 的第三个表达式别再 `++it`。',
    '`find` 是 O(n)，别在循环里反复 find。',
    '`splice` 可以整段搬移，不复制元素。',
    '每个节点多存两个指针，内存比 vector 大。',
    '纯遍历、按下标访问多，`vector` 比 `list` 快。',
    '约瑟夫环：迭代器走到 `end()` 要绕回 `begin()`。',
    '`erase` 返回 `end()` 时也要绕回开头。',
    '两头插入删除用 `push_front` / `pop_front`，也是 O(1)。',
    '`list` 的迭代器只有 `++` / `--`，不能 `it + 3`。',
    '输出一串名字时，用「不是第一个才打空格」避免行末空格。',
    '数据量小（几千）时，`list` 和 `vector` 都能过，别为选型纠结太久。',
  ],
};

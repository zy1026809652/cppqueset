/**
 * 给 6 个新关各补两道关内题（第二题 partNo=2 / 第三题 partNo=3），
 * 让每一关都满足「三道题」的约定。order_index / parent_level_id 由 bootstrap 自动计算。
 *
 * 生成到 content/levels/parts/，然后部署 + 重启重灌即可。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'content/levels/parts');
const STARTER = '#include<bits/stdc++.h>\nusing namespace std;\nint main(){\nreturn 0;\n}\n';
const CASE = (seq, name, visibility, stdin, stdout) => ({ seq, name, visibility, stdin, expectedStdout: stdout });

const PARTS = [
  /* ---------- 1. for-greet：编号问候 ---------- */
  {
    slug: 'for-greet-b', parentSlug: 'for-greet', partNo: 2,
    title: '循环：编号问候',
    statementMd: '## 题目描述\n\n这次问候要带编号：第 1 行是 `1: hello`，第 2 行是 `2: hello`……第 n 行是 `n: hello`。\n\n上一题循环变量 i 只是用来数圈数，这一题它要**走进输出**里当编号。\n\n**数据范围与提示**\n\n1 ≤ n ≤ 50。',
    inputFormatMd: '一行一个整数 n。',
    outputFormatMd: '输出 n 行，第 i 行格式为 `i: hello`。',
    hints: [
      '循环变量 i 不只控制次数，它本身也是一个可以输出的数。把 `i`、冒号、空格、`hello` 依次输出即可。',
      '骨架：`for (int i = 1; i <= n; i++) { cout << i << ": hello" << "\\n"; }`',
      '注意冒号是英文冒号，冒号后面有一个空格。行末换行别忘。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', '1: hello\n2: hello\n3: hello\n'),
      CASE(2, '样例 2', 'sample', '1\n', '1: hello\n'),
      CASE(3, '测试点 3', 'hidden', '2\n', '1: hello\n2: hello\n'),
      CASE(4, '测试点 4', 'hidden', '5\n', '1: hello\n2: hello\n3: hello\n4: hello\n5: hello\n'),
      CASE(5, '测试点 5', 'hidden', '10\n', '1: hello\n2: hello\n3: hello\n4: hello\n5: hello\n6: hello\n7: hello\n8: hello\n9: hello\n10: hello\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int n = 0;\n    cin >> n;\n    for (int i = 1; i <= n; i++) {\n        cout << i << ": hello" << "\\n";\n    }\n    return 0;\n}\n',
  },
  /* ---------- 2. for-greet：自定义问候 ---------- */
  {
    slug: 'for-greet-c', parentSlug: 'for-greet', partNo: 3,
    title: '循环：自定义问候',
    statementMd: '## 题目描述\n\n问候的话也换个花样：输入一个单词 word 和一个整数 n，把 word 输出 n 行。\n\n这次循环里输出的是**读进来的字符串**，不是一个固定句子。\n\n**数据范围与提示**\n\nword 只含小写字母，长度不超过 20；1 ≤ n ≤ 50。',
    inputFormatMd: '第一行一个单词 word，第二行一个整数 n。',
    outputFormatMd: '输出 n 行，每行都是 word。',
    hints: [
      '先读 word 再读 n：`string word; int n; cin >> word >> n;`——`>>` 可以连着写，自动跳过空白。',
      '然后就是最普通的计数循环：`for (int i = 0; i < n; i++) cout << word << "\\n";`',
      '循环条件 `i < n`（从 0 数 n 次）和 `i <= n`（从 1 数到 n）都可以，只要次数是 n 就行。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', 'hi\n3\n', 'hi\nhi\nhi\n'),
      CASE(2, '样例 2', 'sample', 'cpp\n1\n', 'cpp\n'),
      CASE(3, '测试点 3', 'hidden', 'code\n2\n', 'code\ncode\n'),
      CASE(4, '测试点 4', 'hidden', 'x\n5\n', 'x\nx\nx\nx\nx\n'),
    ],
    referenceCode: '#include <iostream>\n#include <string>\nusing namespace std;\nint main() {\n    string word;\n    int n = 0;\n    cin >> word >> n;\n    for (int i = 0; i < n; i++) {\n        cout << word << "\\n";\n    }\n    return 0;\n}\n',
  },
  /* ---------- 3. for-sumk：倍数个数 ---------- */
  {
    slug: 'for-sumk-b', parentSlug: 'for-sumk', partNo: 2,
    title: '循环：k 的倍数个数',
    statementMd: '## 题目描述\n\n上一题算倍数之和，这一题只数**个数**：1 到 n 里有多少个 k 的倍数？\n\n从 k 出发每次跳 k 步（k、2k、3k……），跳一次数一下，数到超过 n 就停。\n\n**数据范围与提示**\n\n1 ≤ k ≤ n ≤ 10000。',
    inputFormatMd: '一行两个整数 n 和 k。',
    outputFormatMd: '一行一个整数，表示 1 到 n 中 k 的倍数的个数。',
    hints: [
      '跟求和那题比，累加变成计数：每次循环把计数器 +1。计数器记得初始化为 0。',
      '骨架：`int cnt = 0; for (int i = k; i <= n; i += k) cnt++;`',
      '也可以直接用整除：n 里面有几个 k，就是 `n / k` 个（本题范围内同样正确，且不用循环）。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '10 3\n', '3\n'),
      CASE(2, '样例 2', 'sample', '20 5\n', '4\n'),
      CASE(3, '测试点 3', 'hidden', '1 1\n', '1\n'),
      CASE(4, '测试点 4', 'hidden', '5 6\n', '0\n'),
      CASE(5, '测试点 5', 'hidden', '100 7\n', '14\n'),
      CASE(6, '测试点 6', 'hidden', '1000 999\n', '1\n'),
      CASE(7, '测试点 7', 'hidden', '10000 1\n', '10000\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int n = 0, k = 0, cnt = 0;\n    cin >> n >> k;\n    for (int i = k; i <= n; i += k) cnt++;\n    cout << cnt << endl;\n    return 0;\n}\n',
  },
  /* ---------- 4. for-sumk：跳过倍数 ---------- */
  {
    slug: 'for-sumk-c', parentSlug: 'for-sumk', partNo: 3,
    title: '循环：跳过 k 的倍数',
    statementMd: '## 题目描述\n\n把规则倒过来：1 到 n 里，**不是** k 的倍数的数求和。\n\n从 1 数到 n，遇到 k 的倍数就跳过（`continue`），其余都加进去。\n\n**数据范围与提示**\n\n1 ≤ k ≤ n ≤ 10000。',
    inputFormatMd: '一行两个整数 n 和 k。',
    outputFormatMd: '一行一个整数，表示 1 到 n 中不是 k 的倍数的数字之和。',
    hints: [
      '判断「是不是倍数」用取余：`i % k == 0` 就是 k 的倍数。',
      '骨架：`for (int i = 1; i <= n; i++) { if (i % k == 0) continue; sum += i; }`——continue 会直接跳到下一轮。',
      '用「总和 - 倍数和」也行；但练一下 continue 更值。n 到 1 万，和最大约 5 千万，int 够用，long long 更稳。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '10 3\n', '37\n'),
      CASE(2, '样例 2', 'sample', '20 5\n', '160\n'),
      CASE(3, '测试点 3', 'hidden', '1 1\n', '0\n'),
      CASE(4, '测试点 4', 'hidden', '5 6\n', '15\n'),
      CASE(5, '测试点 5', 'hidden', '100 7\n', '4315\n'),
      CASE(6, '测试点 6', 'hidden', '1000 997\n', '499503\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    long long n = 0, k = 0, sum = 0;\n    cin >> n >> k;\n    for (long long i = 1; i <= n; i++) {\n        if (i % k == 0) continue;\n        sum += i;\n    }\n    cout << sum << endl;\n    return 0;\n}\n',
  },
  /* ---------- 5. for-stairs：倒立阶梯 ---------- */
  {
    slug: 'for-stairs-b', parentSlug: 'for-stairs', partNo: 2,
    title: '循环：倒立的星号阶梯',
    statementMd: '## 题目描述\n\n把阶梯倒过来：第 1 行 n 个星，第 2 行 n-1 个星……最后一行 1 个星。\n\n内层循环的次数要跟着行号**减少**：第 i 行有 `n - i + 1` 个星。\n\n**数据范围与提示**\n\n1 ≤ n ≤ 20。',
    inputFormatMd: '一行一个整数 n。',
    outputFormatMd: '输出 n 行，第 i 行有 n-i+1 个星号。',
    hints: [
      '外层循环还是从 1 到 n；变了的是内层的终点——不再是 i，而是 n - i + 1。',
      '骨架：`for (int i = 1; i <= n; i++) { for (int j = 1; j <= n - i + 1; j++) cout << \'*\'; cout << "\\n"; }`',
      '也可以外层直接倒着数（i 从 n 到 1），内层 j 从 1 到 i——两种写法都对，挑一种写顺手的。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', '***\n**\n*\n'),
      CASE(2, '样例 2', 'sample', '1\n', '*\n'),
      CASE(3, '测试点 3', 'hidden', '2\n', '**\n*\n'),
      CASE(4, '测试点 4', 'hidden', '5\n', '*****\n****\n***\n**\n*\n'),
      CASE(5, '测试点 5', 'hidden', '10\n', '**********\n*********\n********\n*******\n******\n*****\n****\n***\n**\n*\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int n = 0;\n    cin >> n;\n    for (int i = 1; i <= n; i++) {\n        for (int j = 1; j <= n - i + 1; j++) cout << \'*\';\n        cout << "\\n";\n    }\n    return 0;\n}\n',
  },
  /* ---------- 6. for-stairs：数字阶梯 ---------- */
  {
    slug: 'for-stairs-c', parentSlug: 'for-stairs', partNo: 3,
    title: '循环：数字阶梯',
    statementMd: '## 题目描述\n\n星号换成数字：第 i 行重复输出 i 个数字 i。\n\n比如 n = 3：\n\n```\n1\n22\n333\n```\n\n内层循环输出的内容换成了循环变量本身。\n\n**数据范围与提示**\n\n1 ≤ n ≤ 9。',
    inputFormatMd: '一行一个整数 n。',
    outputFormatMd: '输出 n 行，第 i 行是 i 个数字 i。',
    hints: [
      '外层 i 从 1 到 n，内层 j 从 1 到 i，内层每轮输出的是 `i`（不是 j）。',
      '骨架：`for (int i = 1; i <= n; i++) { for (int j = 1; j <= i; j++) cout << i; cout << "\\n"; }`',
      '两层循环变量千万别混：外层是「第几行」，内层是「这一行第几个」。输出的是行号 i。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', '1\n22\n333\n'),
      CASE(2, '样例 2', 'sample', '1\n', '1\n'),
      CASE(3, '测试点 3', 'hidden', '2\n', '1\n22\n'),
      CASE(4, '测试点 4', 'hidden', '5\n', '1\n22\n333\n4444\n55555\n'),
      CASE(5, '测试点 5', 'hidden', '9\n', '1\n22\n333\n4444\n55555\n666666\n7777777\n88888888\n999999999\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int n = 0;\n    cin >> n;\n    for (int i = 1; i <= n; i++) {\n        for (int j = 1; j <= i; j++) cout << i;\n        cout << "\\n";\n    }\n    return 0;\n}\n',
  },
  /* ---------- 7. branch-season：月份天数 ---------- */
  {
    slug: 'branch-season-b', parentSlug: 'branch-season', partNo: 2,
    title: '多分支：月份天数',
    statementMd: '## 题目描述\n\n给定月份，输出这个月有多少天（不考虑闰年，2 月固定 28 天）。\n\n大月 31 天：1、3、5、7、8、10、12；小月 30 天：4、6、9、11。\n\n这个条件不好用区间写，正好练「或」（`||`）和 `switch`。\n\n**数据范围与提示**\n\n1 ≤ month ≤ 12。',
    inputFormatMd: '一行一个整数 month。',
    outputFormatMd: '一行一个整数，表示这个月的天数。',
    hints: [
      '月份是「离散点名」而不是连续区间，用 `||` 把大月列出来：`if (m == 1 || m == 3 || ...)`。',
      '骨架：`if (m == 2) cout << 28; else if (m == 4 || m == 6 || m == 9 || m == 11) cout << 30; else cout << 31;`',
      '用 switch 也可以：`switch (m) { case 4: case 6: case 9: case 11: cout << 30; break; ... }`——case 可以叠着写。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '1\n', '31\n'),
      CASE(2, '样例 2', 'sample', '2\n', '28\n'),
      CASE(3, '测试点 3', 'hidden', '4\n', '30\n'),
      CASE(4, '测试点 4', 'hidden', '7\n', '31\n'),
      CASE(5, '测试点 5', 'hidden', '9\n', '30\n'),
      CASE(6, '测试点 6', 'hidden', '12\n', '31\n'),
      CASE(7, '测试点 7', 'hidden', '6\n', '30\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int m = 0;\n    cin >> m;\n    if (m == 2) cout << 28 << endl;\n    else if (m == 4 || m == 6 || m == 9 || m == 11) cout << 30 << endl;\n    else cout << 31 << endl;\n    return 0;\n}\n',
  },
  /* ---------- 8. branch-season：季度判断 ---------- */
  {
    slug: 'branch-season-c', parentSlug: 'branch-season', partNo: 3,
    title: '多分支：季度判断',
    statementMd: '## 题目描述\n\n把月份翻译成季度：1～3 月是 Q1，4～6 月是 Q2，7～9 月是 Q3，10～12 月是 Q4。\n\n和季节那题结构完全一样，只是边界挪了位置——正好检验「条件里的数字有没有看准」。\n\n**数据范围与提示**\n\n1 ≤ month ≤ 12。',
    inputFormatMd: '一行一个整数 month。',
    outputFormatMd: '一行一个字符串，取值为 Q1、Q2、Q3、Q4。',
    hints: [
      '跟季节题一样的四出口结构：if / else if / else if / else。',
      '骨架：`if (m >= 1 && m <= 3) cout << "Q1"; else if (m >= 4 && m <= 6) cout << "Q2"; ...`',
      '每季三个月，边界的月份（3、6、9、12）归上一季——`<=` 别写成 `<`。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', 'Q1\n'),
      CASE(2, '样例 2', 'sample', '8\n', 'Q3\n'),
      CASE(3, '测试点 3', 'hidden', '1\n', 'Q1\n'),
      CASE(4, '测试点 4', 'hidden', '5\n', 'Q2\n'),
      CASE(5, '测试点 5', 'hidden', '6\n', 'Q2\n'),
      CASE(6, '测试点 6', 'hidden', '11\n', 'Q4\n'),
      CASE(7, '测试点 7', 'hidden', '12\n', 'Q4\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int m = 0;\n    cin >> m;\n    if (m >= 1 && m <= 3) cout << "Q1" << endl;\n    else if (m >= 4 && m <= 6) cout << "Q2" << endl;\n    else if (m >= 7 && m <= 9) cout << "Q3" << endl;\n    else cout << "Q4" << endl;\n    return 0;\n}\n',
  },
  /* ---------- 9. loop-table：倒序口诀行 ---------- */
  {
    slug: 'loop-table-b', parentSlug: 'loop-table', partNo: 2,
    title: '单层循环：倒序口诀行',
    statementMd: '## 题目描述\n\n口诀行从后往前背：输入 k，从 `9*k=...` 倒数到 `1*k=...`，同样空格分隔、行末无多余空格。\n\n只需要把循环反过来写（i 从 9 到 1）；格式控制和上一题一模一样。\n\n**数据范围与提示**\n\n1 ≤ k ≤ 9。',
    inputFormatMd: '一行一个整数 k。',
    outputFormatMd: '一行 9 段口诀，从 9*k 到 1*k，段间一个空格。',
    hints: [
      '循环反过来：`for (int i = 9; i >= 1; i--)`——起点 9、条件 ≥1、步进 -1。',
      '格式照旧：输出 `i*k=积`，`if (i > 1) cout << \' \';` 或写完第一段后每段前补空格。',
      '这次「最后一段」是 i = 1，空格条件要写 `i > 1`（不是 `i < 9`），想清楚再写。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', '9*3=27 8*3=24 7*3=21 6*3=18 5*3=15 4*3=12 3*3=9 2*3=6 1*3=3\n'),
      CASE(2, '样例 2', 'sample', '1\n', '9*1=9 8*1=8 7*1=7 6*1=6 5*1=5 4*1=4 3*1=3 2*1=2 1*1=1\n'),
      CASE(3, '测试点 3', 'hidden', '5\n', '9*5=45 8*5=40 7*5=35 6*5=30 5*5=25 4*5=20 3*5=15 2*5=10 1*5=5\n'),
      CASE(4, '测试点 4', 'hidden', '9\n', '9*9=81 8*9=72 7*9=63 6*9=54 5*9=45 4*9=36 3*9=27 2*9=18 1*9=9\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int k = 0;\n    cin >> k;\n    for (int i = 9; i >= 1; i--) {\n        cout << i << \'*\' << k << \'=\' << i * k;\n        if (i > 1) cout << \' \';\n    }\n    cout << endl;\n    return 0;\n}\n',
  },
  /* ---------- 10. loop-table：口诀求和 ---------- */
  {
    slug: 'loop-table-c', parentSlug: 'loop-table', partNo: 3,
    title: '单层循环：口诀行的和',
    statementMd: '## 题目描述\n\n输入 k，把整行口诀里的 9 个**积**加起来输出（不输出口诀本身）。\n\n循环里输出 + 累加两种动作，这次只留下累加——循环除了「印出来」，还能「算出来」。\n\n**数据范围与提示**\n\n1 ≤ k ≤ 9。',
    inputFormatMd: '一行一个整数 k。',
    outputFormatMd: '一行一个整数，表示 1*k + 2*k + … + 9*k 的和。',
    hints: [
      '循环变量 i 从 1 到 9，每轮把 `i * k` 加进 sum。',
      '骨架：`int sum = 0; for (int i = 1; i <= 9; i++) sum += i * k;`',
      '结果最大 9 行 9*k（k = 9 时 405），int 完全够。也可以先算 1+2+…+9 = 45，再乘 k——两种都行。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', '135\n'),
      CASE(2, '样例 2', 'sample', '1\n', '45\n'),
      CASE(3, '测试点 3', 'hidden', '5\n', '225\n'),
      CASE(4, '测试点 4', 'hidden', '9\n', '405\n'),
      CASE(5, '测试点 5', 'hidden', '7\n', '315\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int k = 0, sum = 0;\n    cin >> k;\n    for (int i = 1; i <= 9; i++) sum += i * k;\n    cout << sum << endl;\n    return 0;\n}\n',
  },
  /* ---------- 11. loop-countdown：正数到 n ---------- */
  {
    slug: 'loop-countdown-b', parentSlug: 'loop-countdown', partNo: 2,
    title: '循环：正数到 n',
    statementMd: '## 题目描述\n\n倒数会的，正数当然也要会：输入 n，从 1 数到 n，每行一个数字。\n\n和倒数题正好是一对——一个 i++ 一个 i--，对比着写一遍就记住了。\n\n**数据范围与提示**\n\n1 ≤ n ≤ 99。',
    inputFormatMd: '一行一个整数 n。',
    outputFormatMd: '输出 n 行，依次是 1、2、……、n。',
    hints: [
      '最标准的计数循环：起点 1、条件 `i <= n`、步进 i++。',
      '骨架：`for (int i = 1; i <= n; i++) cout << i << "\\n";`',
      '这题没有任何额外要求（不喊发射），循环里只干输出一件事。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', '1\n2\n3\n'),
      CASE(2, '样例 2', 'sample', '1\n', '1\n'),
      CASE(3, '测试点 3', 'hidden', '5\n', '1\n2\n3\n4\n5\n'),
      CASE(4, '测试点 4', 'hidden', '10\n', '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n'),
      CASE(5, '测试点 5', 'hidden', '20\n', '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12\n13\n14\n15\n16\n17\n18\n19\n20\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int n = 0;\n    cin >> n;\n    for (int i = 1; i <= n; i++) cout << i << "\\n";\n    return 0;\n}\n',
  },
  /* ---------- 12. loop-countdown：倒数和 ---------- */
  {
    slug: 'loop-countdown-c', parentSlug: 'loop-countdown', partNo: 3,
    title: '循环：倒数和',
    statementMd: '## 题目描述\n\n输出 n + (n-1) + … + 1 的和。\n\n倒着数的循环 + 累加：每数一个就加进 sum。这是循环最常用的两种用途（输出、求和）的第一次合体。\n\n**数据范围与提示**\n\n1 ≤ n ≤ 1000。',
    inputFormatMd: '一行一个整数 n。',
    outputFormatMd: '一行一个整数，表示 1 到 n 的和。',
    hints: [
      '循环还是倒着走：`for (int i = n; i >= 1; i--)`，循环体里 `sum += i;`。',
      'sum 要初始化为 0，并在循环**外面**定义——放里面每轮都会被清零。',
      'n 最大 1000，和最大 500500，int 够用；也可以用公式 n*(n+1)/2 直接算。',
    ],
    testCases: [
      CASE(1, '样例 1', 'sample', '3\n', '6\n'),
      CASE(2, '样例 2', 'sample', '1\n', '1\n'),
      CASE(3, '测试点 3', 'hidden', '10\n', '55\n'),
      CASE(4, '测试点 4', 'hidden', '99\n', '4950\n'),
      CASE(5, '测试点 5', 'hidden', '1000\n', '500500\n'),
    ],
    referenceCode: '#include <iostream>\nusing namespace std;\nint main() {\n    int n = 0, sum = 0;\n    cin >> n;\n    for (int i = n; i >= 1; i--) sum += i;\n    cout << sum << endl;\n    return 0;\n}\n',
  },
];

let written = 0;
for (const p of PARTS) {
  const data = {
    slug: p.slug,
    parentSlug: p.parentSlug,
    partNo: p.partNo,
    title: p.title,
    statementMd: p.statementMd,
    inputFormatMd: p.inputFormatMd,
    outputFormatMd: p.outputFormatMd,
    starterCode: STARTER,
    hints: p.hints,
    testCases: p.testCases,
    referenceCode: p.referenceCode,
  };
  fs.writeFileSync(path.join(DIR, `${p.slug}.json`), JSON.stringify(data, null, 1) + '\n');
  written += 1;
}
console.log('parts written:', written);

/* 自检：每个新关都有 b/c 两道，且 JSON 可解析 */
const parents = ['for-greet', 'for-sumk', 'for-stairs', 'branch-season', 'loop-table', 'loop-countdown'];
for (const parent of parents) {
  const list = fs.readdirSync(DIR).filter((f) => f.startsWith(parent + '-'));
  const parsed = list.map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')));
  console.log(parent, '→', parsed.map((x) => `${x.slug}(partNo ${x.partNo})`).join(', '));
}

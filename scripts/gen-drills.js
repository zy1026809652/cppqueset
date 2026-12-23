/**
 * gen-drills.js —— 生成「知识配套题」（drills）
 *
 * 这些题不进 52 关地图，只挂在知识文章下面，用来保证
 * 「每篇文章都有 4 道真正考这篇文章知识点的题」。
 *
 * 每题固定 10 组数据：前 2 组 sample（题面展示），后 8 组 hidden（判题）。
 * 期望输出由本脚本的 JS 解法现算，与 referenceCode 的 C++ 逻辑一一对应，
 * 避免手写数据出现口径不一致。
 *
 * 用法：node scripts/gen-drills.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'content', 'drills');
fs.mkdirSync(OUT, { recursive: true });

const STARTER = `#include <bits/stdc++.h>
using namespace std;

int main() {
    // 在这里写你的代码
    return 0;
}
`;

const tc = (stdin, expectedStdout, visibility = 'hidden') => ({
  stdin,
  expectedStdout,
  visibility,
  compareMode: 'trimmed',
});

/* ---------------------------------------------------------------- 1. main 问好 */
{
  const names = ['Alice', 'Bob', 'Cindy', 'David', 'Emma', 'Frank', 'Grace', 'Henry', 'Ivy', 'Jack'];
  const cases = names.map((n, i) => tc(`${n}\n`, `Hello, ${n}!\n`, i < 2 ? 'sample' : 'hidden'));
  const data = {
    slug: 'drill-main-hello',
    title: 'main 的第一句话：向世界问好',
    section: '知识配套',
    topic: '输入输出',
    difficulty: 1,
    statementMd: [
      '每一段旅程都从第一句话开始。C++ 程序的第一句话，写在 `main` 里面。',
      '',
      '读入一个英文名字，向这个名字问好。',
      '',
      '```',
      '输入：Alice',
      '输出：Hello, Alice!',
      '```',
      '',
      '> 注意：逗号后面有一个空格，感叹号是英文的 `!`。',
    ].join('\n'),
    inputFormatMd: '一行一个英文名字（只含字母，长度 1–20）。',
    outputFormatMd: '一行：`Hello, <名字>!`',
    starterCode: STARTER,
    testCases: cases,
    referenceCode: `#include <iostream>
#include <string>
using namespace std;

int main() {
    string name;
    cin >> name;
    cout << "Hello, " << name << "!" << endl;
    return 0;
}
`,
  };
  fs.writeFileSync(path.join(OUT, '01-main-hello.json'), JSON.stringify(data, null, 2) + '\n');
}

/* ---------------------------------------------------------------- 2. 语句顺序 */
{
  const rows = [
    [3, 1, 2], [10, 20, 30], [-5, 0, 7], [100, -100, 50],
    [9, 8, 7], [0, 0, 0], [42, 17, 99], [-3, -2, -1], [6, 5, 4], [1000, 1, 500],
  ];
  const cases = rows.map(([a, b, c], i) => tc(`${a} ${b} ${c}\n`, `${a}\n${b}\n${c}\ndone\n`, i < 2 ? 'sample' : 'hidden'));
  const data = {
    slug: 'drill-main-order',
    title: '语句的顺序：从第一行到最后一行',
    section: '知识配套',
    topic: '输入输出',
    difficulty: 1,
    statementMd: [
      '`main` 里的语句像排队打饭：一条接一条，不会插队。',
      '',
      '读入三个整数 a、b、c，**按读进来的顺序**各输出一行，最后再输出一行 `done`。',
      '',
      '```',
      '输入：3 1 2',
      '输出：',
      '3',
      '1',
      '2',
      'done',
      '```',
      '',
      '> 这道题不考算法，只考一件事：你写的语句，是不是按你想要的顺序执行。',
    ].join('\n'),
    inputFormatMd: '一行三个整数 a、b、c（-1000 ≤ a,b,c ≤ 1000），用空格隔开。',
    outputFormatMd: '前三行分别是 a、b、c，第四行是 `done`。',
    starterCode: STARTER,
    testCases: cases,
    referenceCode: `#include <iostream>
using namespace std;

int main() {
    int a, b, c;
    cin >> a >> b >> c;
    cout << a << endl;
    cout << b << endl;
    cout << c << endl;
    cout << "done" << endl;
    return 0;
}
`,
  };
  fs.writeFileSync(path.join(OUT, '02-main-order.json'), JSON.stringify(data, null, 2) + '\n');
}

/* ---------------------------------------------------------------- 3. 函数被 main 调用 */
{
  const rows = [
    [3, 7], [-5, -9], [12, 12], [100, 1], [0, -1], [-200, 200], [45, 54], [7, 3], [-8, -8], [999, 1000],
  ];
  const cases = rows.map(([a, b], i) => tc(`${a} ${b}\n`, `${Math.max(a, b)}\n`, i < 2 ? 'sample' : 'hidden'));
  const data = {
    slug: 'drill-main-function',
    title: '只有被 main 调用的函数才会跑',
    section: '知识配套',
    topic: '函数',
    difficulty: 2,
    statementMd: [
      '你可以在 `main` 外面定义函数，但**定义本身不会执行任何东西**——',
      '只有 `main` 里调用它的那一行，才会真正跑起来。',
      '',
      '请定义一个函数 `int myMax(int a, int b)`，返回较大的那个数；',
      '然后在 `main` 里读入两个整数，调用它并输出结果。',
      '',
      '```',
      '输入：3 7',
      '输出：7',
      '```',
    ].join('\n'),
    inputFormatMd: '一行两个整数 a、b（-10^6 ≤ a,b ≤ 10^6）。',
    outputFormatMd: '一行一个整数，表示较大的那个数（相等时输出任意一个，值相同）。',
    starterCode: `#include <bits/stdc++.h>
using namespace std;

// 在这里定义 myMax

int main() {
    int a, b;
    cin >> a >> b;
    // 在这里调用 myMax 并输出
    return 0;
}
`,
    testCases: cases,
    referenceCode: `#include <iostream>
using namespace std;

int myMax(int a, int b) {
    return a > b ? a : b;
}

int main() {
    int a, b;
    cin >> a >> b;
    cout << myMax(a, b) << endl;
    return 0;
}
`,
  };
  fs.writeFileSync(path.join(OUT, '03-main-function.json'), JSON.stringify(data, null, 2) + '\n');
}

/* ---------------------------------------------------------------- 4. 变量交换 */
{
  const rows = [
    [3, 5], [10, 20], [-1, 8], [0, 0], [7, -7], [100, 200], [42, 24], [-5, -6], [1, 1000], [9, 3],
  ];
  const cases = rows.map(([a, b], i) => tc(`${a} ${b}\n`, `${b} ${a}\n`, i < 2 ? 'sample' : 'hidden'));
  const data = {
    slug: 'drill-main-variable',
    title: '变量：给数据起个名字',
    section: '知识配套',
    topic: '变量',
    difficulty: 1,
    statementMd: [
      '变量是一个带名字的盒子。把读进来的数放进盒子，交换两个盒子里的东西，再倒出来。',
      '',
      '读入两个整数 a、b，**交换它们的值**，先输出 a，再输出 b。',
      '',
      '```',
      '输入：3 5',
      '输出：5 3',
      '```',
      '',
      '> 不许直接输出 `b a` 糊弄过去——请真的用一个临时变量把两个盒子换过来。',
    ].join('\n'),
    inputFormatMd: '一行两个整数 a、b（-1000 ≤ a,b ≤ 1000）。',
    outputFormatMd: '一行两个整数：交换后的 a 和 b，用空格隔开。',
    starterCode: STARTER,
    testCases: cases,
    referenceCode: `#include <iostream>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    int t = a;
    a = b;
    b = t;
    cout << a << " " << b << endl;
    return 0;
}
`,
  };
  fs.writeFileSync(path.join(OUT, '04-main-variable.json'), JSON.stringify(data, null, 2) + '\n');
}

console.log('生成完成：', fs.readdirSync(OUT).join(', '));

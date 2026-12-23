'use strict';

/**
 * 创意 18：题面故事换校园场景（01–05 试点）
 *
 * 只替换 statementMd 的叙述外壳：人名、场景、开场一两句。
 * 输入/输出格式、样例说明、hints、所有 testCases 一个字都不动。
 * 用 JSON.parse 读出旧串、再用 JSON.stringify 精确替换同一段，
 * 避免整文件重新序列化带来的无关 diff。
 */

const fs = require('node:fs');
const path = require('node:path');

const DIR = path.resolve(__dirname, '../content/levels');

const STORIES = {
  '01-io-ab': `## 题目描述

开学第一天，同桌把作业本推过来，上面写着两个数：「你先心算一下它们的和。」

现在轮到程序来算。你刚敲下几行，编译器就先给了个下马威：第一次说 \`cin\` 和 \`cout\` 都找不到——忘了写 \`#include <iostream>\`；补上头文件后，又在 \`endl\` 那里报错——忘了写 \`std::\`。

请你把这段最基础的「读两个数、输出和」写对，别在开学第一天被这两个坑拦住。

## 样例说明

输入 \`3 5\`，两个数分别是 3 和 5，和是 8，所以输出 \`8\`。`,

  '02-order-divmod': `## 题目描述

数学课刚下课，课代表在黑板上留了一道口算：123 的各位数字加起来是多少？1 + 2 + 3 = 6。

你决定让程序替你算，可一上来就写错了：以为 \`123 / 10\` 会得到 12.3，程序却给出 12——在 C++ 里，两个整数相除，小数部分会被直接丢掉。后来又把 \`/\` 和 \`%\` 用反了，算出 1 + 0 + 3 这种莫名其妙的答案。

请你写一个程序，输入一个三位数，输出它百位、十位、个位三个数字的和。`,

  '03-branch-grade': `## 题目描述

期末成绩出来，班主任抱着一摞卷子走进教室，要按等级登记：

- 90 分及以上：A
- 80 到 89 分：B
- 70 到 79 分：C
- 60 到 69 分：D
- 60 分以下：E

前排同学写了一个 \`if\` 就交上去，结果 95 分被评成了 E——把「大于」和「小于」写反了。后排同学更冤，\`==\` 敲成了 \`=\`，程序直接没编译过。

请你写一个程序，输入一个分数，输出对应的等级。`,

  '04-loop-sum': `## 题目描述

数学老师讲过高斯的故事：上小学时，老师让全班算 1 加到 100，高斯很快写出 5050，因为他发现了首尾配对。

今天不用找规律，让循环替你跑一遍：输入一个 n，把 1、2、3……一直加到 n。

注意，上次有同学用 \`int\` 存结果，n 填 1000000 时程序输出了一个负数——数字太大，装不下了。`,

  '05-array-max': `## 题目描述

校运会结束，体育老师在走廊上贴出跳绳成绩，想请你找出跳得最多的那个人是第几个上场的。

你顺手把「最大值」的初值设成了 0，结果这一组数据全是负数（老师记的是「比标准少跳几个」），程序输出的最大值变成了 0，位置也不对。

请你写程序：读入 n 个数，输出其中的最大值，以及它第一次出现的位置（位置从 1 开始数）。`,
};

const crypto = require('node:crypto');
const hash = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex');

let changed = 0;
for (const [slug, next] of Object.entries(STORIES)) {
  const file = path.join(DIR, slug + '.json');
  const raw = fs.readFileSync(file, 'utf8');
  const before = JSON.parse(raw);
  const oldJson = JSON.stringify(before.statementMd);
  if (!raw.includes(oldJson)) {
    throw new Error(`${slug}: 找不到原 statementMd，拒绝继续`);
  }
  const testHash = hash(before.testCases);
  const nextRaw = raw.replace(oldJson, JSON.stringify(next));
  const after = JSON.parse(nextRaw);
  if (hash(after.testCases) !== testHash) {
    throw new Error(`${slug}: testCases 被改动了，回滚`);
  }
  fs.writeFileSync(file, nextRaw, 'utf8');
  changed += 1;
  console.log(`✓ ${slug} 题面已换成校园场景（${before.testCases.length} 个测试点原样未动）`);
}
console.log(`完成：${changed} 关`);

# 知识库「四道例题 + 考场笔记」写作规范

> 这份文件是唯一标准。所有子代理都按它写，写完必须自己跑校验通过才算交付。

## 一、要交付什么

`content/knowledge/modules/*.json` 里每个知识点（point）追加两个字段：

```json
{
  "examples": [
    { "tag": "输入", "q": "题干 markdown", "a": "讲解 markdown（含 ```cpp 代码块）" }
  ],
  "notes": ["规则一", "规则二"]
}
```

- `examples`：**正好 4 条**，顺序固定为这四类，不要写成一类四遍：
  1. **模板题**：看完就能照着敲的最小完整程序。
  2. **边界题**：0、1、负数、空、相等、极值这类容易漏的情况。
  3. **找错题**：给一段有 bug 的代码，问「错在哪 / 输出什么 / 为什么」。题干里用 ```cpp 给出代码。
  4. **变形题**：把本篇知识点套到一个稍复杂但不出范围的小场景上。
- `notes`：**15–18 条**（少于 15 直接不合格）。

## 二、硬性质量线

| 项 | 要求 |
|---|---|
| 题面长度 | 2–6 行，必须写清「输入什么、输出什么」或用 ```cpp 给出待分析代码 |
| 讲解结构 | 思路 2–4 句 → ```cpp 完整可编译代码``` → 1 句易错点（以「坑：」开头） |
| 代码 | C++11 可编译；`#include <iostream>` 或 `<bits/stdc++.h>` + `using namespace std;`；变量名说人话 |
| 范围 | **只能用本模块及更早模块教过的语法**（见第四节禁令表）；本篇没出现的写法不要用 |
| 计算量 | 数据规模 ≤ 10^5、无需求复杂度分析；不写算法竞赛黑话 |
| 语言 | 简体中文，第二人称，不用「显然」「易得」；不出现「多练习」「要理解」这类空话 |
| 笔记 | 每条 10–60 字，必须能在上面四道题里立刻用上 |

### 笔记的四种成分（凑够 15 条就靠这个结构）

1. **模板句（6–8 条）**：「要 X，就写 `Y`」——固定搭配、固定写法。
2. **边界清单（3–4 条）**：「输入可能是 0 / 1 / 负数时，先 ……」。
3. **踩坑句（3–4 条）**：「`a/b` 之前先判 ……，否则 ……」。
4. **自查句（2–3 条）**：「交之前用样例 `…` 走一遍，看第 N 步是不是 ……」。

写法示例（这就是合格的样子，别写成感悟）：

- ✅「要读一整行含空格的名字，用 `getline(cin, s)`，且前面用过 `cin >>` 时要先 `cin.ignore()`。」
- ✅「`int` 最大约 2.1×10⁹，累加超过 10⁹ 就把累加器写成 `long long`。」
- ❌「要注意边界情况。」（空话，不合格）

## 三、怎么写进文件

不要自己写 JSON 读写逻辑，用现成脚本（它会校验并回写）：

```bash
# 1) 把你要补的内容写成补丁（只写 point slug，模块自动定位）
#    /tmp/kb-<module>.json  →  { "points": { "<slug>": { "examples": [...], "notes": [...] } } }

# 2) 写入
node scripts/kb-apply.js /tmp/kb-<module>.json

# 3) 校验（必须 0 不合格）
node scripts/validate-kb-examples.js <module-slug>
```

`kb-apply.js` 只要有一条不合格就整份拒绝并列出原因，不会写半成品。

**只加 `examples` / `notes`，不要改动 `storyMd`、`conceptMd`、`codeSample` 等任何已有字段。**

## 四、范围禁令（校验脚本会查代码块，命中即不合格）

| 模块 slug | 代码块里禁止出现 |
|---|---|
| first-program | `if` `else` `for` `while` `vector` `sort` `struct` |
| branch | `for` `while` `vector` `sort` `struct` |
| loop | `vector` `sort` `struct` `queue` `stack` `priority_queue` |
| container | `sort` `priority_queue` `struct` `map<` `set<` |
| function-recursion | `priority_queue` `map<` `set<` `sort` |
| basic-algorithm | `priority_queue` `struct` |
| data-structure | `priority_queue` |
| 其余模块 | 无额外禁令，但仍要「本篇没讲过的不炫技」 |

> 注释和字符串里的词不算（校验前会先剥掉），但别故意绕。

## 五、自检清单（交之前逐条过）

- [ ] 4 条例题分别属于模板 / 边界 / 找错 / 变形，没有两道重复题型
- [ ] 每道题的代码粘到本地能编译，样例输出和题面完全一致
- [ ] 讲解里点出了「为什么这行这么写」，不是只贴代码
- [ ] 15 条以上笔记，每条都能指到一道具体的题
- [ ] `node scripts/validate-kb-examples.js <slug>` 输出 0 不合格

## 六、各模块的知识点清单

见 `docs/kb-modules-map.md`（每个模块 7 篇，标题 + hook 已列全）。

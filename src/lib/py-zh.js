'use strict';

/**
 * 【判题引擎部 · judge】Python 3 报错中文解读
 *
 * 与 src/lib/gcc-zh.js 保持完全相同的返回契约：
 *   explain(rawOutput) -> { summary, tips: [{ id, pattern, meaning, fix, line }] }
 */

const MAX_TIPS = 5;

const RULES = [
  {
    id: 'security-blocked',
    test: /安全限制：/,
    meaning: '代码中使用了判题环境禁止的系统模块或危险函数',
    fix: '算法题只需用到 math、collections、bisect、heapq、itertools、functools、sys 等标准算法库，请删除 os / subprocess / open 等操作',
  },
  {
    id: 'cn-punctuation',
    test: /invalid character\s+'[：；，。？！（）【】“”‘’]/,
    meaning: '代码里混入了中文标点符号（例如 ：（）“”，）',
    fix: '把报错箭头指到的中文标点换成英文半角标点，输入代码时注意切换回英文输入法',
  },
  {
    id: 'expected-colon',
    test: /SyntaxError:\s*expected\s+':'/,
    meaning: '这一行末尾漏写了英文冒号 :',
    fix: '在 if / elif / else / for / while / def 这一行的最后补上英文冒号 :',
  },
  {
    id: 'tab-error',
    test: /TabError:/,
    meaning: '同一段代码混用了 Tab 键和空格缩进',
    fix: 'Python 推荐统一使用 4 个空格缩进，删掉这一行开头的 Tab 重新按空格对齐',
  },
  {
    id: 'indentation-error',
    test: /IndentationError:\s*(?:unexpected indent|expected an indented block|unindent does not match)/,
    meaning: '代码缩进没有对齐（多空了格、忘了缩进，或和上一层缩进不一致）',
    fix: '冒号 : 下面的语句要统一向右缩进 4 个空格；同一层级的语句左边要完全对齐',
  },
  {
    id: 'missing-paren',
    test: /SyntaxError:\s*'(?:[([{])'\s+was never closed|unmatched\s+'[)\]}]'/,
    meaning: '括号 ( )、[ ] 或 { } 没有配对闭合',
    fix: '从报错行往上数一遍左括号和右括号数量，确保每一个都成对出现',
  },
  {
    id: 'unterminated-string',
    test: /SyntaxError:\s*unterminated string literal|EOL while scanning string literal/,
    meaning: '字符串引号没有闭合（少了另一半引号）',
    fix: '检查这一行的单引号 \' 或双引号 " 是否成对，别混用中文引号 “”',
  },
  {
    id: 'syntax-generic',
    test: /SyntaxError:\s*(?:invalid syntax|cannot assign to)/,
    meaning: '语法格式有误（常见于把 == 写成 =、少了冒号、漏了逗号或拼错关键字）',
    fix: '先检查报错行本身，再往上看一行——很多时候是上一行少了右括号或冒号',
  },
  {
    id: 'eof-error',
    test: /EOFError:/,
    meaning: '程序多读了一行不存在的输入（input() 次数比测试点行数多）',
    fix: '如果两个数字在同一行，不要写两次 input()，改用 a, b = map(int, input().split())',
  },
  {
    id: 'value-error-int',
    test: /ValueError:\s*invalid literal for int\(\)/,
    meaning: '把带空格或字母的文本直接用 int() 转成整数了',
    fix: '一行多个数要先 .split() 拆开再转换：a, b = map(int, input().split())',
  },
  {
    id: 'value-error-unpack',
    test: /ValueError:\s*(?:not enough|too many) values to unpack/,
    meaning: '左边接收的变量个数和右边拆出来的数据个数不一样',
    fix: '检查输入格式：一行到底有几个数？或者用 nums = list(map(int, input().split())) 整个收进列表',
  },
  {
    id: 'name-error',
    test: /NameError:\s*name\s+'(?<name>[^']+)'\s+is not defined/,
    meaning: '用了一个还没定义的名字（变量名拼错、大小写不一致或忘了先赋值）',
    fix: 'Python 区分大小写，检查变量或函数名的拼写，确保在使用之前已经定义过',
  },
  {
    id: 'zero-division',
    test: /ZeroDivisionError:/,
    meaning: '除数变成了 0，程序无法继续计算',
    fix: '在做 /、// 或 % 运算前先判断除数是否为 0',
  },
  {
    id: 'index-error',
    test: /IndexError:\s*(?:list|string|tuple)?\s*index out of range/,
    meaning: '列表或字符串下标越界了',
    fix: '长度为 n 的列表有效下标是 0 到 n-1；检查循环边界 range(...) 和访问下标是不是写大了',
  },
  {
    id: 'key-error',
    test: /KeyError:\s*(?<name>.+)/,
    meaning: '在字典里查了一个不存在的键（Key）',
    fix: '查字典时建议用 d.get(k, 0) 给默认值，或先判断 if k in d:',
  },
  {
    id: 'type-error',
    test: /TypeError:/,
    meaning: '不同类型的数据混在一起算了（比如把文字和数字直接相加，或函数参数个数不对）',
    fix: '先确认变量类型：文字转整数用 int(x)，数字拼进文字用 str(x) 或 f"{x}"',
  },
  {
    id: 'recursion-error',
    test: /RecursionError:/,
    meaning: '递归调用太深了（可能漏写了结束条件）',
    fix: '先检查递归出口 if ...: return 是否正确；数据大时可改用循环写法或 sys.setrecursionlimit',
  },
  {
    id: 'memory-error',
    test: /MemoryError/,
    meaning: '内存使用超限了',
    fix: '检查是不是创建了过大的列表（比如 [0] * 10**9），或循环里不停往列表 append 导致爆内存',
  },
];

function pickLine(output) {
  const lines = String(output || '').match(/line\s+(\d+)/gi);
  if (!lines || !lines.length) return null;
  const last = lines[lines.length - 1];
  const m = /(\d+)/.exec(last);
  return m ? Number.parseInt(m[1], 10) : null;
}

function firstErrorLine(output) {
  const lines = String(output || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hit = lines.find((l) => /(?:Error|Exception|安全限制)/.test(l));
  return (hit || lines[lines.length - 1] || '').slice(0, 160);
}

function clip(text, max = 120) {
  const oneLine = String(text ?? '').replace(/\s+/g, ' ').trim();
  return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine;
}

function explain(rawOutput) {
  const output = String(rawOutput ?? '');
  if (output.trim() === '') return { summary: '', tips: [] };

  const line = pickLine(output);
  const tips = [];
  const seen = new Set();

  for (const rule of RULES) {
    if (seen.has(rule.id)) continue;
    const match = rule.test.exec(output);
    if (!match) continue;
    seen.add(rule.id);
    const matchedName = (match.groups && match.groups.name) ? String(match.groups.name).trim() : null;
    tips.push({
      id: rule.id,
      pattern: clip(match[0]),
      meaning: matchedName ? `${rule.meaning}（这一处是「${matchedName}」）` : rule.meaning,
      fix: rule.fix,
      line,
    });
    if (tips.length >= MAX_TIPS) break;
  }

  if (tips.length === 0) {
    return {
      summary: 'Python 运行或检查报错了，看看最后一行的错误类型与行号提示。',
      tips: [
        {
          id: 'generic',
          pattern: firstErrorLine(output),
          meaning: '这段报错没有匹配到常见模式，可能是逻辑或边界条件引发的异常',
          fix: '从报错信息最后一行往上看，对照行号检查变量值、输入格式与缩进',
          line,
        },
      ],
    };
  }

  const where = line == null ? '' : `先看第 ${line} 行 —— `;
  return {
    summary: `Python 提示了 ${tips.length} 类问题：${where}${tips[0].meaning}。`,
    tips,
  };
}

module.exports = { explain, RULES };

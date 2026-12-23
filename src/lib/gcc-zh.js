'use strict';

/**
 * 【判题引擎部 · judge】gcc 报错中文解读
 *
 * 契约：explain(compileOutput) -> { summary, tips: [{ pattern, meaning, fix, line? }] }
 *
 * 设计意图：初中生看到 "expected ';' before '}' token" 会直接放弃。
 * 界面左边放 gcc 原文（他要适应真实编译器），右边放中文解读。
 *
 * 实现原则：
 *   - 只做「正则匹配常见错误」，不试图解析全部 gcc 语法树（会写不完）
 *   - 一个错误往往被 gcc 连带报出三四行，按规则去重，最多给 5 条
 *   - 匹配不到也要给出「看第一行 error」的通用建议，绝不能返回空解读
 *   - 说人话：不说「语法分析器期望分号终结符」，说「这一行末尾少了个分号」
 */

// 顺序有意义：越具体的规则放越前面，避免被泛规则抢走
const RULES = [
  {
    id: 'missing-semicolon',
    test: /expected\s+(?:','\s*or\s*)?';'\s*(?:before|at end of input)/,
    meaning: '这一行末尾少了个分号',
    fix: '在箭头指的位置补一个英文分号 ; —— 注意别打成中文的「；」',
  },
  {
    id: 'missing-initializer',
    test: /expected\s+initializer\s+before/,
    meaning: '上一行声明变量时少了个分号，编译器把下一行当成同一句了',
    fix: '找到上一行的变量定义，在末尾补上 ;',
  },
  {
    id: 'missing-brace',
    test: /expected\s+'}'?\s*(?:before|at end of input)|expected\s+unqualified-id\s+before\s+'}'/,
    meaning: '大括号 { } 没有配对',
    fix: '从函数开头数一遍 { 和 }，多打或少打一个都会报这个错',
  },
  {
    id: 'missing-paren',
    test: /expected\s+'\)'\s*(?:before|at end of input)/,
    meaning: '圆括号 ( ) 没有配对',
    fix: '检查这一行的 ( 和 ) 是不是成对，常见于 if / for / cout 后面少一个右括号',
  },
  {
    id: 'not-declared',
    test: /'(?<name>[A-Za-z_]\w*)'\s+was not declared in this scope|use of undeclared identifier\s+'(?<name2>[A-Za-z_]\w*)'/,
    meaning: '用了一个没定义的名字（变量名拼错、忘了定义，或定义在别的大括号里）',
    fix: '先确认这个名字拼写对不对；如果是在 if/for 里定义的，要在外面用就得定义到外面',
  },
  {
    id: 'no-matching-function',
    test: /no matching function for call to\s+'(?<name>[^']+)'/,
    meaning: '调用函数时参数的类型或个数对不上',
    fix: '对照函数定义，逐个检查传进去的参数：个数一样吗？类型一样吗？',
  },
  {
    id: 'too-few-args',
    test: /too few arguments to function/,
    meaning: '调用函数时少传了参数',
    fix: '看函数定义里有几个参数，调用时就要给几个',
  },
  {
    id: 'too-many-args',
    test: /too many arguments to function/,
    meaning: '调用函数时多传了参数',
    fix: '看函数定义里有几个参数，多出来的要去掉',
  },
  {
    id: 'main-must-return-int',
    test: /'main'\s+must return\s+'int'/,
    meaning: 'main 函数写成了 void main()',
    fix: '改成 int main()，并在最后 return 0;',
  },
  {
    id: 'lvalue-assignment',
    test: /lvalue required as left operand of assignment/,
    meaning: '赋值号左边必须是变量 —— 多半是把 == 写成了 =',
    fix: '判断相等要用两个等号 ==；一个 = 是赋值，不能放在 if( ) 的条件里',
  },
  {
    id: 'primary-expression',
    test: /expected primary-expression before/,
    meaning: '这里少了一个能算出值的东西（表达式写残了）',
    fix: '常见于多打了一个运算符，或 if / cout 后面括号里是空的，检查这一行',
  },
  {
    id: 'iostream-missing',
    test: /iostream:\s*No such file or directory|'iostream'\s+file not found|cannot open source file\s+"iostream"/,
    meaning: '找不到 iostream 头文件（拼错了，或者用了引号）',
    fix: '第一行写成 #include <iostream>，用尖括号，iostream 全小写，别加 .h',
  },
  {
    id: 'redefinition',
    test: /redefinition of\s+'(?<name>[^']+)'/,
    meaning: '同一个名字定义了两次',
    fix: '同一个大括号里不能有两个同名变量；如果两处都想用，改个名字',
  },
  {
    id: 'undefined-main',
    test: /undefined reference to\s+[`'"]main['`"]/,
    meaning: '整个程序里找不到 main 函数',
    fix: '每个程序必须有且只有一个 int main() { ... }，检查是不是拼成了 mian / Main',
  },
  {
    id: 'undefined-reference',
    test: /undefined reference to\s+[`'"](?<name>[^'"`]+)['`"]/,
    meaning: '函数只写了声明，没有写实现（或者名字拼错了）',
    fix: '找到这个函数，把 { ... } 函数体补上；如果是标准库函数，检查头文件和参数',
  },
  {
    id: 'signed-unsigned',
    test: /comparison (?:of integer expressions )?of different signedness|comparison between signed and unsigned/,
    meaning: '拿有符号数和无符号数比大小（不一定是错，但容易出隐蔽 bug）',
    fix: '把两边统一成 int，或者把 size() 的结果先存进 int 变量再比较',
  },
  {
    id: 'invalid-array-subscript',
    test: /invalid types .* for array subscript/,
    meaning: '数组下标用错了（比如把数组当成普通变量，或下标不是整数）',
    fix: '取数组元素要写 a[i]，i 必须是整数；二维数组不能只写一个下标',
  },
  {
    id: 'conversion',
    test: /invalid conversion from|cannot convert .* to/,
    meaning: '类型对不上，编译器不知道该不该转换',
    fix: '检查这一行变量的类型：字符串要加双引号，整数不要加引号',
  },
  {
    id: 'unterminated-string',
    test: /missing terminating\s+"|unterminated (?:string|character constant)/,
    meaning: '字符串的引号没有闭合',
    fix: '找到这一行，把缺失的双引号 " 补上（中文的「」也不行）',
  },
  {
    id: 'stray-char',
    test: /stray\s+'\\[0-9]+'/,
    meaning: '代码里混进了中文标点或全角空格',
    fix: '把中文的「；」「，」「（」「）」和全角空格换成英文半角符号',
  },
  {
    id: 'segfault',
    test: /Segmentation fault|SIGSEGV|EXC_BAD_ACCESS/,
    meaning: '程序访问了不该访问的内存（数组越界 / 用了空指针）',
    fix: '检查数组下标有没有超过大小，比如 int a[10] 只能用 a[0] 到 a[9]',
  },
  {
    id: 'stack-overflow',
    test: /stack overflow|Stack overflow|SIGXFSZ.*stack/i,
    meaning: '递归太深把栈撑爆了（通常是递归没有终止条件）',
    fix: '给递归加终止条件，比如 if (n == 0) return; 递归层数一般不要超过几万层',
  },
  {
    id: 'div-zero',
    test: /division by zero|divide by zero|Floating point exception|SIGFPE/,
    meaning: '出现了除以 0',
    fix: '除法之前先判断除数是不是 0，尤其是循环里算平均值的时候',
  },
  {
    id: 'linker-error',
    test: /collect2: error: ld returned/,
    meaning: '链接失败，通常是某个函数只有声明没有实现',
    fix: '看上面第一条 undefined reference，它明确说了缺哪个函数',
  },
  {
    id: 'no-input-file',
    test: /No such file or directory.*\.cpp|error: .*\.cpp: No such file/,
    meaning: '编译器找不到源文件',
    fix: '这通常是平台问题，不是你的代码问题，点「重新评测」再试一次',
  },
];

const MAX_TIPS = 5;

function pickLine(text) {
  // main.cpp:5:9: error: ...  → 5
  const withCol = /:(\d+):(\d+):\s*(?:fatal\s+)?error:/.exec(text);
  if (withCol) return Number.parseInt(withCol[1], 10);
  const noCol = /:(\d+):\s*(?:fatal\s+)?error:/.exec(text);
  return noCol ? Number.parseInt(noCol[1], 10) : null;
}

function firstErrorLine(output) {
  const lines = output.split('\n');
  const hit = lines.find((line) => /:\s*(?:fatal\s+)?error:/.test(line));
  return (hit || lines.find((line) => line.trim() !== '') || '').trim().slice(0, 160);
}

function clip(text, max = 120) {
  const oneLine = String(text ?? '').replace(/\s+/g, ' ').trim();
  return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine;
}

function explain(compileOutput) {
  // GCC 在部分语言环境下会把 ';' 打印成弯引号（U+2018/U+2019）而不是直引号。
  // 实测 Judge0 的 C++ 输出就是弯引号，规则里写死 "';\'" 会一条都匹配不上。
  // 所以先统一折成 ASCII 引号，后面所有规则就可以只按直引号来写。
  const output = String(compileOutput ?? '')
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"');
  if (output.trim() === '') return { summary: '', tips: [] };

  const line = pickLine(output);
  const tips = [];
  const seen = new Set();

  for (const rule of RULES) {
    if (seen.has(rule.id)) continue;
    const match = rule.test.exec(output);
    if (!match) continue;

    seen.add(rule.id);
    const matchedName = (match.groups && (match.groups.name || match.groups.name2)) || null;
    tips.push({
      id: rule.id,
      // pattern 给前端做高亮/定位用：原始报错里触发规则的那一段
      pattern: clip(match[0]),
      meaning: matchedName ? `${rule.meaning}（这一处是「${matchedName}」）` : rule.meaning,
      fix: rule.fix,
      line,
    });

    if (tips.length >= MAX_TIPS) break;
  }

  if (tips.length === 0) {
    return {
      summary: '编译器报错了，但这段信息不在常见错误库里。看左边第一条带 error 的行，问题就在那里。',
      tips: [
        {
          id: 'generic',
          pattern: firstErrorLine(output),
          meaning: '这段报错没有匹配到常见模式，可能是比较少见的写法问题',
          fix: '从第一条 error 的行号开始看，通常第一条才是真正的原因，后面的都是连带报错',
          line,
        },
      ],
    };
  }

  const where = line == null ? '' : `先看第 ${line} 行 —— `;
  return {
    summary: `编译器报了 ${tips.length} 类问题：${where}${tips[0].meaning}。`,
    tips,
  };
}

module.exports = { explain, RULES };

/**
 * gesp-enrich.js —— 给 GESP 题库补齐四样东西：
 *   1. 参考答案（referenceCode）：已编译 + 官方样例实跑通过的 C++ 参考程序
 *   2. 解析（solutionMd）：思路、样例解释、数据范围、完整参考程序
 *   3. 隐藏评测点（testCases / visibility=hidden）：由参考程序在合法变体输入上生成
 *   4. 三级提示（hints）：学生逐级解锁，不含完整答案
 *
 * 数据来源（都在 .cache/gc/，由服务器 /tmp/gc 取回）：
 *   verified.json —— punkkkid/gesp-cpp-markdown 解析出的 150 题，其中 140 题参考程序
 *                    经 g++ 编译并在全部官方样例上实跑通过
 *   hidden.json   —— 用这些参考程序批量生成的隐藏测试点
 *
 * 为什么按「参考程序记录」而不是本地 part 关联：
 *   洛谷镜像与官方试卷的编程题编号在部分场次并不一致（例如 2023-06 二级：
 *   本地是「找素数/自幂数判断」，官方是「画三角形/百鸡问题」）。
 *   verified.json / hidden.json 用的是同一套 part（来自 Markdown 仓库），
 *   所以只要把本地题目匹配到正确的参考程序记录，隐藏点就自动跟着走，
 *   绝不会出现「题面是 A、判题答案是 B」。
 *
 * 匹配优先级：官方样例 stdin 完全一致 > 归一化标题一致 > 标题包含。
 * 匹配不上的题不写参考答案/隐藏点，只写三级提示（基于题面生成），
 * 保证 212 道题每一道都有提示，但绝不塞入来源不明的判题答案。
 *
 * 用法：node scripts/gesp-enrich.js          写入
 *       node scripts/gesp-enrich.js --dry    只统计不写
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const GESP_DIR = path.join(ROOT, 'content', 'gesp');
const CACHE = path.join(ROOT, '.cache', 'gc');
const DRY = process.argv.includes('--dry');

const verified = JSON.parse(fs.readFileSync(path.join(CACHE, 'verified.json'), 'utf8')).filter((r) => r.ok);
const hidden = JSON.parse(fs.readFileSync(path.join(CACHE, 'hidden.json'), 'utf8'));

const nm = (s) => String(s || '').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
const titleKey = (s) =>
  String(s || '').normalize('NFKC').replace(/[\s*·、，,。.！!？?：:（）()\-—_+]/g, '').toLowerCase();

const hiddenByRef = new Map();
for (const h of hidden) hiddenByRef.set(`${h.session}|${h.grade}|${h.part}`, h.tests || []);

/* ---------------------------------------------------------------- 提示生成 */

/** 从题面 / 标题推断这一题大致考什么，用于生成「方向」级提示 */
function classify(title, statement, inputFmt, code) {
  const t = `${title} ${statement} ${inputFmt}`;
  const c = code || '';
  const tags = [];
  if (/字符串|字符|密码|字典|回文|字母|单词|编码|凯撒|大小写|拼接|词频|子串/.test(t) || /\bstring\b|char\s*\w*\[/.test(c)) tags.push('字符串处理');
  if (/矩阵|图形|方格|网格|打印|图案|三角形|日字|X 字|H 字|扫雷/.test(t)) tags.push('图形 / 矩阵输出');
  if (/素数|质数|因数|倍数|公约|进制|数位|完全平方|自幂|斐波|取余|整除|质因子/.test(t)) tags.push('数论 / 数学计算');
  if (/动态规划|递推|方案数|最少步|最优|最大价值/.test(t) || /\bdp\s*\[/.test(c)) tags.push('递推 / 动态规划');
  if (/排序|第\s*k|最大|最小|最多|最少|排名/.test(t) || /sort\s*\(/.test(c)) tags.push('排序 / 极值');
  if (/统计|计数|次数|共有|多少个|求和|累加/.test(t)) tags.push('枚举 / 计数');
  if (/树|图|连通|路径|队列|栈|链表|二叉树/.test(t)) tags.push('数据结构');
  if (!tags.length) tags.push('模拟 / 按题意逐步计算');
  return tags;
}

/** 从参考程序里挑 2~3 行核心语句（不含 include / main / 注释 / 括号行） */
function coreLines(code) {
  if (!code) return [];
  const lines = code.split('\n').map((l) => l.trim());
  const picked = [];
  for (const l of lines) {
    if (!l || /^(\/\/|\/\*|\*|#|using|int\s+main|\{|}|return\s+0;?)/.test(l)) continue;
    if (/\b(cin|cout|for|while|if|else|sort|max|min|push_back|printf|scanf)\b|=/.test(l)) {
      picked.push(l.replace(/\/\/.*$/, '').trim());
    }
    if (picked.length >= 3) break;
  }
  return picked.filter(Boolean).map((l) => (l.length > 78 ? l.slice(0, 75) + '…' : l));
}

function stripMd(s) {
  return String(s || '')
    .replace(/`{1,3}/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstSentence(s, max = 110) {
  const t = stripMd(s);
  if (!t) return '';
  const cut = t.split(/(?<=[。！？；])/)[0] || t;
  return cut.length > max ? cut.slice(0, max) + '…' : cut;
}

/** 三级提示：逐级深入，不含完整参考程序 */
function buildHints({ title, statementMd, inputFormatMd, outputFormatMd, constraints, note, code, sampleCount, hasRef }) {
  const tags = classify(title, statementMd, inputFormatMd, code);
  const inp = firstSentence(inputFormatMd, 90);
  const out = firstSentence(outputFormatMd, 90);
  const goal = firstSentence(statementMd, 90);
  const lines = coreLines(code);

  const L1 = [
    `先别急着写代码，把题目拆成三句：**输入**是什么、**要算**什么、**输出**什么。`,
    inp ? `输入：${inp}` : '',
    out ? `输出：${out}` : '',
    goal ? `要算的是：${goal}` : '',
    sampleCount ? `拿这 ${sampleCount} 组样例手算一遍，确认你理解的输出和题目给的完全一致再动手。` : '先拿样例手算一遍再动手。',
    constraints ? `注意数据范围：${stripMd(constraints).slice(0, 90)}——范围会决定用不用 \`long long\`。` : '',
  ].filter(Boolean).join('\n\n');

  const steps = [
    `方向：这题属于 **${tags.join(' / ')}**，先想清楚「一个数据要怎么处理」，再想「所有数据怎么组织」。`,
    `1. 按输入格式把数据读进来；需要存多个数时，先决定用数组还是边读边算。`,
    `2. 写出核心的一步计算（${tags[0]} 的关键逻辑），确认对样例能得出正确结果。`,
    `3. 把这一步放到循环 / 条件里覆盖全部数据，最后按输出格式打印（注意空格与换行）。`,
    note ? `提示：${firstSentence(note, 130)}` : '',
    hasRef ? '卡住了就点开下一级，那里有更具体的实现要点。' : '本题官方未公开参考程序，卡住时可以点题面里的「官方解析」链接。',
  ].filter(Boolean).join('\n\n');

  const L2 = steps;

  const pitfalls = [
    `动手前再核对这几个最容易丢分的地方：`,
    `- **边界**：最小值、最大值、只有一个数据、刚好整除、0 和 1，都要试一遍。`,
    `- **类型**：累乘 / 累加 / 大范围计数优先用 \`long long\`，别让 \`int\` 悄悄溢出。`,
    `- **输出格式**：多组结果之间的空格、行末换行、大小写、保留几位小数，和样例逐字对齐。`,
    `- **读入**：看清楚是一组输入还是要读到文件结束（\`while (cin >> ...)\`）。`,
    lines.length ? `参考程序里最关键的是这几行（只给思路，不给完整代码）：\n\n\`\`\`cpp\n${lines.join('\n')}\n\`\`\`` : '',
    hasRef ? '完整参考程序老师端可见；自己先写到能通过样例，再看第 3 级也不迟。' : '',
  ].filter(Boolean).join('\n\n');

  return [L1, L2, pitfalls].map((contentMd, i) => ({ level: i + 1, contentMd }));
}

/* ---------------------------------------------------------------- 解析生成 */

function buildSolution({ title, statementMd, constraints, note, code, sampleCount, hiddenCount, session, grade, part }) {
  const tags = classify(title, statementMd, '', code);
  const parts = [
    `### 解题思路`,
    '',
    `本题（${session} ${grade} 级第 ${part} 题）考点属于 **${tags.join(' / ')}**。`,
    firstSentence(statementMd, 160) ? `\n${firstSentence(statementMd, 160)}\n` : '',
  ];
  if (note) parts.push(`### 样例解释`, '', stripMd(note).slice(0, 600), '');
  if (constraints) parts.push(`### 数据范围`, '', stripMd(constraints).slice(0, 400), '');
  parts.push(
    `### 参考程序（教师端可见）`,
    '',
    '```cpp',
    code.trim(),
    '```',
    '',
    `> 来源：punkkkid/gesp-cpp-markdown（GESP 历年真题 Markdown 版）。`,
    `> 该程序已用 g++ 编译，并在 ${sampleCount} 组官方样例上实跑全部通过。`,
    hiddenCount
      ? `> 本题另有 ${hiddenCount} 组隐藏评测点，由该参考程序在合法变体输入上生成，学生提交时会一并判题。`
      : `> 本题暂未生成隐藏评测点，按官方样例判题。`,
  );
  return parts.filter((x) => x !== undefined).join('\n');
}

/* ---------------------------------------------------------------- 主流程 */

const files = fs.readdirSync(GESP_DIR).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort();
const stats = { problems: 0, matched: 0, withRef: 0, withHidden: 0, hiddenCases: 0, hints: 0, noRef: [] };
const conflicts = [];

for (const file of files) {
  const fp = path.join(GESP_DIR, file);
  const doc = JSON.parse(fs.readFileSync(fp, 'utf8'));
  const session = doc.session || file.replace('.json', '');

  for (const paper of doc.papers || []) {
    const grade = paper.grade;
    const candidates = verified.filter((r) => r.session === session && r.grade === grade);

    for (const pr of paper.problems || []) {
      stats.problems += 1;
      const localSampleKeys = new Set(
        (pr.testCases || []).filter((c) => c.visibility === 'sample').map((c) => nm(c.stdin)),
      );
      const tk = titleKey(pr.title);

      let bySample = null;
      let byTitle = null;
      for (const r of candidates) {
        const refKeys = new Set((r.samples || []).map((s) => nm(s.stdin)));
        const overlap = [...localSampleKeys].filter((k) => k && refKeys.has(k)).length;
        if (overlap && (!bySample || (r.samples || []).length > (bySample.samples || []).length)) bySample = r;
        const rt = titleKey(r.title);
        if (tk && rt && (rt === tk || rt.includes(tk) || tk.includes(rt))) byTitle = r;
      }
      const ref = bySample || byTitle;
      if (bySample && byTitle && bySample !== byTitle) {
        conflicts.push(`${session} g${grade} p${pr.part} | ${pr.title} | sample→${bySample.title} title→${byTitle.title}`);
      }

      const sampleCount = (pr.testCases || []).filter((c) => c.visibility === 'sample').length;
      const gen = {
        title: pr.title,
        statementMd: pr.statementMd,
        inputFormatMd: pr.inputFormatMd,
        outputFormatMd: pr.outputFormatMd,
        constraints: ref ? ref.constraints : '',
        note: ref ? ref.note : '',
        code: ref ? ref.code : '',
        sampleCount,
        hasRef: !!ref,
        session,
        grade,
        part: pr.part,
      };

      // 三级提示：每道题都给，不管有没有参考程序
      pr.hints = buildHints(gen);
      stats.hints += pr.hints.length;

      if (ref) {
        stats.matched += 1;
        const tests = hiddenByRef.get(`${ref.session}|${ref.grade}|${ref.part}`) || [];
        const hiddenCount = tests.length;

        pr.referenceCode = ref.code;
        stats.withRef += 1;
        pr.solutionMd = buildSolution({ ...gen, code: ref.code, hiddenCount });

        // 隐藏评测点：seq 接在现有测试点之后，避免唯一约束冲突
        let seq = (pr.testCases || []).reduce((m, c) => Math.max(m, Number(c.seq) || 0), 0);
        for (const t of tests) {
          seq += 1;
          pr.testCases.push({
            seq,
            name: `隐藏 ${seq - sampleCount}`,
            visibility: 'hidden',
            stdin: t.stdin,
            expectedStdout: t.expectedStdout,
            compareMode: 'trimmed',
          });
        }
        if (hiddenCount) { stats.withHidden += 1; stats.hiddenCases += hiddenCount; }
      } else {
        stats.noRef.push(`${session} g${grade} p${pr.part} ${pr.title}`);
        // 没有参考程序：解析区给出说明与官方解析入口，不伪造答案
        if (!pr.solutionMd) {
          pr.solutionMd = [
            `### 关于本题的参考答案`,
            '',
            `本题（${session} ${grade} 级第 ${pr.part} 题）目前没有公开可验证的 C++ 参考程序。`,
            `官方只发布题面与官方解析，题面底部的「官方解析」链接可直接查看对应场次与级别的解析。`,
            ``,
            `> 判题按 ${sampleCount} 组官方样例进行；如需补充评测点，请先人工核验题目答案。`,
          ].join('\n');
        }
      }
    }
  }

  if (!DRY) fs.writeFileSync(fp, JSON.stringify(doc, null, 2) + '\n');
}

console.log(JSON.stringify({
  dry: DRY,
  files: files.length,
  ...stats,
  noRefCount: stats.noRef.length,
  conflicts: conflicts.length,
}, null, 1));
if (conflicts.length) console.log('CONFLICTS:\n' + conflicts.join('\n'));
if (DRY) console.log('dry-run: 未写入任何文件');

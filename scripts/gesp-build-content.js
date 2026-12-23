'use strict';

/**
 * 把洛谷抓下来的原始题面重组成站内题库格式
 *
 *   content/gesp/raw/*.json  →  content/gesp/<场次>.json
 *
 * 每条题目要做三件事：
 *   1. LaTeX 降级成可读文本（站内没有 KaTeX，$10^5$ 直接显示会很丑）
 *   2. 「说明/提示」并进题面，作为数据范围那一段
 *   3. 官方样例变成 visibility=sample 的测试点（GESP 不公开评测数据，
 *      隐藏测试点只能后续按题补，这里先保证样例是官方原样）
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'content', 'gesp', 'raw');
const OUT = path.join(ROOT, 'content', 'gesp');

const GRADE_CN = ['', '一级', '二级', '三级', '四级', '五级', '六级', '七级', '八级'];

/* 官方「真题解析」页：一场考试一页，八级的 PDF 都挂在上面 */
const SESSION_PAGE = {
  '2023-06': 'https://gesp.ccf.org.cn/101/1010/10100.html',
  '2023-09': 'https://gesp.ccf.org.cn/101/1010/10105.html',
  '2023-12': 'https://gesp.ccf.org.cn/101/1010/10119.html',
  '2024-03': 'https://gesp.ccf.org.cn/101/1010/10134.html',
  '2024-06': 'https://gesp.ccf.org.cn/101/1010/10147.html',
  '2024-09': 'https://gesp.ccf.org.cn/101/1010/10166.html',
  '2024-12': 'https://gesp.ccf.org.cn/101/1010/10178.html',
  '2025-03': 'https://gesp.ccf.org.cn/101/1010/10200.html',
  '2025-06': 'https://gesp.ccf.org.cn/101/1010/10217.html',
  '2025-09': 'https://gesp.ccf.org.cn/101/1010/10229.html',
  '2025-12': 'https://gesp.ccf.org.cn/101/1010/10242.html',
  '2026-03': 'https://gesp.ccf.org.cn/101/1010/10269.html',
  '2026-06': 'https://gesp.ccf.org.cn/101/1010/10284.html',
  '2026-09': 'https://gesp.ccf.org.cn/101/1010/10300.html',
};

/** LaTeX / 数学符号 → 纯文本，够读就行 */
function plain(text) {
  let s = String(text || '');
  s = s.replace(/\r/g, '');
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, (_, m) => ' ' + m + ' ');
  s = s.replace(/\$([^$\n]*)\$/g, (_, m) => m);
  const map = {
    '\\\\le': '≤', '\\\\leq': '≤', '\\\\ge': '≥', '\\\\geq': '≥', '\\\\ne': '≠', '\\\\neq': '≠',
    '\\\\times': '×', '\\\\cdot': '·', '\\\\div': '÷', '\\\\pm': '±',
    '\\\\ldots': '…', '\\\\cdots': '…', '\\\\dots': '…',
    '\\\\bmod': 'mod', '\\\\pmod': 'mod', '\\\\equiv': '≡', '\\\\approx': '≈',
    '\\\\infty': '∞', '\\\\sum': '∑', '\\\\prod': '∏', '\\\\sqrt': '√',
    '\\\\alpha': 'α', '\\\\beta': 'β', '\\\\gamma': 'γ', '\\\\theta': 'θ', '\\\\pi': 'π',
    '\\\\left': '', '\\\\right': '', '\\\\,': ' ', '\\\\;': ' ', '\\\\!': '',
    '\\\\quad': ' ', '\\\\qquad': '  ',
  };
  for (const [k, v] of Object.entries(map)) s = s.replace(new RegExp(k, 'g'), v);
  s = s.replace(/\\\\(text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, '$2');
  s = s.replace(/\\\\(begin|end)\{[^{}]*\}/g, '');
  s = s.replace(/\^\{([^{}]*)\}/g, '^$1').replace(/_\{([^{}]*)\}/g, '_$1');
  s = s.replace(/\\[a-zA-Z]+/g, '');
  s = s.replace(/[ \t]{2,}/g, ' ');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

function sessionLabel(session) {
  const [y, m] = session.split('-');
  return `${y} 年 ${Number(m)} 月`;
}

function pidOrder(pid) {
  const m = /^([A-Z])(\d+)$/.exec(pid);
  return m ? (m[1] === 'B' ? 0 : 500000) + Number(m[2]) : 999999;
}

/** 标题归一化：比对 PDF 里的题名与洛谷题名（空格、标点、全半角都可能不同） */
function normTitle(t) {
  /* 官方 PDF 用的是「康熙部首」码位（⽴⽅数），和正常汉字（立方数）不是一个字符，
     必须先 NFKC 归一，否则题名永远对不上。 */
  return String(t || '').normalize('NFKC')
    .replace(/[\s　]/g, '')
    .replace(/[·、，。：:；;""''（）()【】\[\]]/g, '')
    .toLowerCase();
}

/** 在 PDF 解析结果里找这道题的官方代码 / 思路 */
function findSolution(solutions, grade, title) {
  const list = solutions && solutions[grade];
  if (!Array.isArray(list)) return null;
  const key = normTitle(title);
  let hit = list.find((x) => normTitle(x.title) === key);
  if (!hit) hit = list.find((x) => key && (normTitle(x.title).includes(key) || key.includes(normTitle(x.title))));
  return hit || null;
}

function buildProblem(raw, grade, idx, sol) {
  const s = raw.sections || {};
  const desc = plain(s['题目描述'] || s['问题描述'] || '');
  const inFmt = plain(s['输入格式'] || s['输入描述'] || '');
  const outFmt = plain(s['输出格式'] || s['输出描述'] || '');
  const note = plain(s['说明/提示'] || s['提示'] || s['数据范围'] || '');

  const statement = note
    ? `${desc}\n\n**数据范围与提示**\n\n${note}`
    : desc;

  const tests = (raw.samples || [])
    .filter((x) => x && typeof x.input === 'string' && typeof x.output === 'string')
    .map((x, i) => ({
      seq: i + 1,
      name: `样例 ${i + 1}`,
      visibility: 'sample',
      stdin: x.input.replace(/\r/g, '').replace(/\n?$/, '\n'),
      expectedStdout: x.output.replace(/\r/g, '').replace(/\n?$/, '\n'),
    }));

  return {
    part: idx,
    title: raw.name,
    topic: '',
    statementMd: statement,
    inputFormatMd: inFmt || '见题目描述。',
    outputFormatMd: outFmt || '见题目描述。',
    referenceCode: sol && sol.code ? sol.code : null,
    solutionMd: sol && sol.idea
      ? `## 思路（官方解析）\n\n${sol.idea.split('\n').map((l) => l.trim()).filter(Boolean).join('\n\n')}`
      : (sol && sol.code
        ? '## 官方参考程序\n\n点右上角「参考答案」可以直接把官方代码填进编辑器，提交一次就能看到判题结果。'
        : ''),
    sourceName: `CCF GESP ${sessionLabel(raw.session)} C++ ${GRADE_CN[grade]}（洛谷 ${raw.pid}）`,
    testCases: tests,
  };
}

(function main() {
  try {
  if (!fs.existsSync(RAW)) throw new Error('没有 raw 数据，先跑 scripts/gesp-scrape-luogu.js');
  const files = fs.readdirSync(RAW).filter((f) => f.endsWith('.json') && f !== '_index.json');

  const solFile = path.join(RAW, '_solutions.json');
  const solRaw = fs.existsSync(solFile) ? JSON.parse(fs.readFileSync(solFile, 'utf8')) : {};
  /* 结构：{ "2023-06|1": [ {title, code, idea} ] } → { "2023-06": { 1: [...] } } */
  const solutions = {};
  for (const [key, list] of Object.entries(solRaw)) {
    const [session, grade] = key.split('|');
    if (!solutions[session]) solutions[session] = {};
    solutions[session][Number(grade)] = list;
  }

  const bySession = new Map();
  let skippedNoSample = 0;
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
    if (!raw.session || !raw.grade) continue;
    if (!(raw.samples || []).length) { skippedNoSample += 1; continue; }
    const key = raw.session;
    if (!bySession.has(key)) bySession.set(key, []);
    bySession.get(key).push(raw);
  }

  let totalProblems = 0;
  const summary = [];

  for (const [session, list] of [...bySession].sort()) {
    const papers = [];
    for (let g = 1; g <= 8; g++) {
      const items = list
        .filter((x) => Number(x.grade) === g)
        .sort((a, b) => pidOrder(a.pid) - pidOrder(b.pid));

      // 同名去重：洛谷偶尔同一题挂了两条
      const seen = new Set();
      const uniq = [];
      for (const it of items) {
        if (seen.has(it.name)) continue;
        seen.add(it.name);
        uniq.push(it);
      }
      if (!uniq.length) continue;

      const gradeSol = solutions[session] && solutions[session][g];
      papers.push({
        grade: g,
        problems: uniq.map((raw, i) => {
          /* 官方 PDF 的参考程序在末尾会被页脚/页码截断，90 段全部编译不过，
             与其给老师一段错代码，不如先空着，等逐题补写。 */
          const sol = null;
          void gradeSol;
          return buildProblem(raw, g, i + 1, sol);
        }),
      });
      totalProblems += uniq.length;
    }

    if (!papers.length) continue;
    const doc = {
      session,
      sessionLabel: sessionLabel(session),
      source: '洛谷 GESP 真题镜像（题面与样例），原始出处为 CCF GESP 官方试卷',
      sourcePage: SESSION_PAGE[session] || '',
      papers,
    };
    const out = path.join(OUT, session + '.json');
    fs.writeFileSync(out, JSON.stringify(doc, null, 2) + '\n', 'utf8');
    const n = papers.reduce((k, p) => k + p.problems.length, 0);
    summary.push(`${session}: ${n} 题（${papers.map((p) => GRADE_CN[p.grade]).join('、')}）`);
  }

  console.log(summary.join('\n'));
  console.log(`\n合计 ${totalProblems} 道（跳过多无样例 ${skippedNoSample} 条）`);
  } catch (e) {
    console.error('重建失败：', e);
    process.exit(1);
  }
})();

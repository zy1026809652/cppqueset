'use strict';

/**
 * 从官方 GESP 解析版 PDF 里提取「参考程序 + 解题思路」
 *
 * 为什么要单独做这一步：
 *   洛谷给了完整题面和样例，但不给题解（要登录），
 *   老师端想看到「答案与解析」就只能回到官方 PDF：
 *   PDF 里的代码和思路段落是文字，即使题面里的数字被做成了图片，
 *   这两段通常还是能抽出来的。
 *
 * 产出：content/gesp/raw/_solutions.json
 *   { "<session>|<grade>": [ { title, code, idea, source } ] }
 *
 * 用法：node scripts/gesp-pdf-solutions.js [--session 2023-06]
 */

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const CACHE = path.join(ROOT, '.cache', 'gesp-pdf');
const SOURCES = path.join(ROOT, 'content', 'gesp', 'sources.json');
const OUT = path.join(ROOT, 'content', 'gesp', 'raw', '_solutions.json');

const onlyArg = process.argv.indexOf('--session');
const ONLY = onlyArg > 0 ? process.argv[onlyArg + 1] : null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function download(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 20000) return;
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

/** pypdf 抽文本（本机没有 pdftotext） */
function pdfText(file) {
  const py = `
import sys, json
from pypdf import PdfReader
r = PdfReader(sys.argv[1])
t = "\\n".join((p.extract_text() or "") for p in r.pages)
sys.stdout.write(t.encode("utf-8", "replace").decode("utf-8"))
`;
  return execFileSync('python', ['-c', py, file], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}

/** 抽「参考程序」和「解题思路」 */
function parsePaper(text) {
  const t = text.replace(/\u3000/g, ' ').replace(/\r/g, '');
  const start = Math.max(t.lastIndexOf('编程题'), t.indexOf('三、编程'));
  if (start < 0) return [];
  const body = t.slice(start);

  /* 两种版式：
     2023–2024：1. 每月天数 / 【问题描述】
     2024-09 起：3.1 编程题 1 / 试题名称：小杨购物 / 3.1.1 题面描述
     新版一定有两段「编程题 1 / 编程题 2」，优先按它切；
     老版没有这个标记，退回按「编号 + 题名 + 【问题描述】」切。 */
  const marks = [];
  const reSplit = /(?:^|\n)\s*(?:\d+(?:\.\d+)?\s*)?编程题\s*([12])\b/g;
  let m;
  const splits = [];
  while ((m = reSplit.exec(body))) splits.push({ i: m.index, title: '' });

  if (splits.length >= 2) {
    for (const sp of splits) {
      const seg = body.slice(sp.i, sp.i + 400);
      const t = /试题名称[：:]\s*([^\n]{2,26})/.exec(seg);
      marks.push({ i: sp.i, title: t ? t[1].trim() : '' });
    }
  } else {
    const reA = /(?:^|\n)\s*(\d{1,2})[.、]\s*([^\n【]{2,26})\n\s*【(?:问题描述|题目描述)】/g;
    while ((m = reA.exec(body))) marks.push({ i: m.index, title: m[2].trim() });
  }
  marks.sort((a, b) => a.i - b.i);

  const out = [];
  for (let k = 0; k < marks.length; k++) {
    const seg = body.slice(marks[k].i, k + 1 < marks.length ? marks[k + 1].i : body.length);

    const codeStart = Math.max(seg.lastIndexOf('参考程序'), seg.lastIndexOf('参考代码'));
    let code = '';
    if (codeStart >= 0) {
      code = seg.slice(codeStart + 4);
      // 去掉后面的页码/页眉与「【…】」小标题
      code = code.replace(/【[^】]{1,12}】[\s\S]*$/, '');
      code = code.replace(/\n\s*\d{1,3}\s*\/\s*\d{1,3}\s*\n/g, '\n');
      code = code.replace(/^[】\]]+\s*/, '');
      /* 代码前后常混着样例数字、页码、行号：从第一个 #include 切到最后一个 } */
      const head = code.indexOf('#include');
      const tail = code.lastIndexOf('}');
      code = head >= 0 && tail > head ? code.slice(head, tail + 1) : '';
      if (!/int main|signed main/.test(code)) code = '';
    }

    const ideaStart = Math.max(seg.lastIndexOf('解题思路'), seg.lastIndexOf('题目大意'));
    let idea = '';
    if (ideaStart >= 0) {
      const end = codeStart > ideaStart ? codeStart : seg.length;
      idea = seg.slice(ideaStart + 4, end)
        .replace(/【[^】]{1,12}】/g, '')
        .replace(/\n\s*\d{1,3}\s*\/\s*\d{1,3}\s*\n/g, '\n')
        .replace(/^[】\]]+\s*/, '')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
    }

    if (!code && !idea) continue;
    out.push({ title: marks[k].title, code, idea });
  }
  return out;
}

(async () => {
  fs.mkdirSync(CACHE, { recursive: true });
  const src = JSON.parse(fs.readFileSync(SOURCES, 'utf8'));
  const store = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

  for (const ses of src.sessions) {
    if (ONLY && ses.session !== ONLY) continue;
    /* 去重：同一级别可能挂了多份附件，取第一份 */
    const byGrade = new Map();
    for (const p of ses.papers) if (!byGrade.has(p.grade)) byGrade.set(p.grade, p);

    for (const [grade, paper] of byGrade) {
      const key = `${ses.session}|${grade}`;
      if (store[key] && store[key].length) continue;
      const file = path.join(CACHE, `${ses.session}-L${grade}.pdf`);
      try {
        await download(paper.url, file);
        const text = pdfText(file);
        const items = parsePaper(text);
        if (items.length) {
          store[key] = items.map((x) => ({ ...x, source: paper.url }));
          console.log(`${key}：${items.length} 段（代码 ${items.filter((x) => x.code).length}）`);
        } else {
          console.log(`${key}：没解析出编程题`);
        }
      } catch (err) {
        console.log(`${key}：失败 ${err.message.slice(0, 60)}`);
      }
      fs.writeFileSync(OUT, JSON.stringify(store, null, 2) + '\n', 'utf8');
      await sleep(200);
    }
  }
  console.log('\n写入', path.relative(ROOT, OUT));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

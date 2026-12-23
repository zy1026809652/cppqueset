'use strict';

/**
 * GESP 真题索引抓取
 *
 * 官网的真题是按「场次」组织的：/101/1010/<id>.html 一页挂 8 个级别的 PDF。
 * 这里把 2023-06 ~ 2026-09 所有场次的 C++ 1~8 级 PDF 地址抓下来，存成
 * content/gesp/sources.json，后面的解析脚本照着它下载。
 *
 * 只抓 C++：站点同时挂图形化与 Python，我们这门课是 C++。
 */

const fs = require('node:fs');
const path = require('node:path');

const BASE = 'https://gesp.ccf.org.cn';
const OUT = path.join(__dirname, '..', 'content', 'gesp', 'sources.json');
const CACHE = path.join(__dirname, '..', '.cache', 'gesp-html');

const SESSION_PAGES = [
  // 第一页（2024-06 起）与第二页（更早）都由列表页给出，这里直接写死 id，
  // 避免每次跑都依赖列表页的翻页结构。
  { session: '2026-09', page: '/101/1010/10300.html' },
  { session: '2026-06', page: '/101/1010/10284.html' },
  { session: '2026-03', page: '/101/1010/10269.html' },
  { session: '2025-12', page: '/101/1010/10242.html' },
  { session: '2025-09', page: '/101/1010/10229.html' },
  { session: '2025-06', page: '/101/1010/10217.html' },
  { session: '2025-03', page: '/101/1010/10200.html' },
  { session: '2024-12', page: '/101/1010/10178.html' },
  { session: '2024-09', page: '/101/1010/10166.html' },
  { session: '2024-06', page: '/101/1010/10147.html' },
  { session: '2024-03', page: '/101/1010/10134.html' },
  { session: '2023-12', page: '/101/1010/10119.html' },
  { session: '2023-09', page: '/101/1010/10105.html' },
  { session: '2023-06', page: '/101/1010/10100.html' },
  { session: '2023-03', page: '/101/1010/10092.html' },
  { session: '2022-12', page: '/101/1010/10068.html' },
];

async function fetchText(url) {
  const res = await fetch(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; cpp-quest content importer)',
      accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return buf.toString('utf8');
}

/** 从一场考试的页面里抠出 C++ 各级 PDF */
function parseSessionPage(html) {
  const out = [];
  // 标题里一定带「C++ N级」，href 可能是绝对地址
  const re = /<a[^>]+href="([^"]*\/101\/attach\/\d+\.pdf)"[^>]*>([\s\S]{0,120}?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const url = m[1].startsWith('http') ? m[1] : BASE + m[1];
    const label = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!/C\+\+|C＋＋/.test(label)) continue;
    /* 早期场次的标题用中文数字（「C++一级真题」），2025 年之后改成「C++ 1级」，
       两种都要认，否则 2024-09 及更早的卷子会被整体漏掉。 */
    const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8 };
    const g = /([1-8])\s*级/.exec(label) || /([一二三四五六七八])\s*级/.exec(label);
    if (!g) continue;
    const grade = CN[g[1]] || Number(g[1]);
    out.push({ grade, label, url });
  }
  return out;
}

(async () => {
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });

  const sessions = [];
  for (const s of SESSION_PAGES) {
    const cacheFile = path.join(CACHE, s.session + '.html');
    let html;
    if (fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 1000) {
      html = fs.readFileSync(cacheFile, 'utf8');
    } else {
      html = await fetchText(BASE + s.page);
      fs.writeFileSync(cacheFile, html, 'utf8');
      await new Promise((r) => setTimeout(r, 300));
    }
    const papers = parseSessionPage(html);
    sessions.push({ session: s.session, page: BASE + s.page, papers });
    console.log(s.session, papers.map((p) => p.grade + '级').join(' ') || '（没抓到）');
  }

  const total = sessions.reduce((n, s) => n + s.papers.length, 0);
  fs.writeFileSync(OUT, JSON.stringify({ fetchedAt: new Date().toISOString(), sessions }, null, 2) + '\n', 'utf8');
  console.log(`\n共 ${sessions.length} 场，${total} 份 C++ 试卷 → ${path.relative(process.cwd(), OUT)}`);
})().catch((e) => {
  console.error('抓取失败：', e.message);
  process.exit(1);
});

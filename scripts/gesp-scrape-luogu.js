'use strict';

/**
 * 从洛谷抓 GESP 真题（题面 + 样例）
 *
 * 为什么不用官方 PDF：
 *   2024-09 之后的 PDF 把数字和公式做成了图片，pypdf 抽出来是
 *   「小杨有　　元钱」这种残句；洛谷的题面是服务端渲染的纯文本，
 *   数字、公式、样例都在，正好补上这个洞。
 *
 * 产出：
 *   content/gesp/raw/<pid>.json   每题一份（title/sections/samples/url）
 *   content/gesp/raw/_index.json  题目清单（pid/title/session/grade）
 *
 * 用法：node scripts/gesp-scrape-luogu.js [--limit 20]
 */

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const EXEC = process.env.CHROME_PATH ||
  'C:/Users/10268/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'content', 'gesp', 'raw');
/* tag=409 就是洛谷的 GESP 标签（232 条，含 8 道样题）。
   注意一~四级是 B 题号、五~八级是 P 题号，两种都要收。 */
const LIST_URL = 'https://www.luogu.com.cn/problem/list?tag=409&page=';

const FORCE = process.argv.includes('--force');       // 重抓已有文件（题面抽取逻辑改过时用）
const limitArg = process.argv.indexOf('--limit');
const LIMIT = limitArg > 0 ? Number(process.argv[limitArg + 1]) : Infinity;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 题名 → 场次 + 级别，例如「[GESP202609 八级] 生成树计数」 */
function parseTitle(title) {
  const m = /\[GESP\s*(\d{4})(\d{2})\s*([一二三四五六七八])级\]\s*(.+)$/.exec(title.trim());
  if (!m) return null;
  const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8 };
  return {
    session: `${m[1]}-${m[2]}`,
    grade: CN[m[3]],
    name: m[4].trim(),
  };
}

/** 抓列表：一页一页翻，直到没有新题号 */
async function collectList(page) {
  const seen = new Map();
  for (let p = 1; p <= 30; p++) {
    await page.goto(LIST_URL + p, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(1200 + Math.random() * 500);
    const rows = await page.$$eval('a[href^="/problem/"]', (as) =>
      as.map((a) => ({
        pid: a.getAttribute('href').replace('/problem/', ''),
        title: (a.textContent || '').trim(),
      })),
    );
    let added = 0;
    for (const r of rows) {
      if (!/^[A-Z]\d+$/.test(r.pid)) continue;      // B3834 / P10108 都算
      if (!/GESP/i.test(r.title)) continue;
      if (!seen.has(r.pid)) {
        seen.set(r.pid, r.title);
        added += 1;
      }
    }
    process.stdout.write(`  列表第 ${p} 页：+${added}（累计 ${seen.size}）\n`);
    if (!added) break;                      // 翻到底了
    if (seen.size >= 240) break;
  }
  return [...seen].map(([pid, title]) => ({ pid, title }));
}

/** 从渲染后的页面里取题面与样例 */
async function readProblem(page, pid) {
  await page.goto('https://www.luogu.com.cn/problem/' + pid, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await page.waitForFunction(() => document.querySelectorAll('pre').length > 0, { timeout: 15000 })
    .catch(() => {});
  await page.waitForTimeout(300);

  return page.evaluate(() => {
    /* 题面正文按 <h2> 切段：题目描述 / 输入格式 / 输出格式 / 说明/提示
       innerText 会把 KaTeX 的 <sub>/<sup> 拆成独立行（u\ni\n,v），
       所以先克隆、把块级元素换成换行，再取 textContent —— 公式保持行内。 */
    const readBox = (box) => {
      const c = box.cloneNode(true);
      c.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
      c.querySelectorAll('p, div, li, tr, h3, h4').forEach((el) => el.append('\n'));
      return (c.textContent || '')
        .replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, '')
        .replace(/\t+/g, ' ')
        .replace(/[ ]{2,}/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    };

    const sections = {};
    for (const h of document.querySelectorAll('h2')) {
      const name = (h.textContent || '').trim();
      const box = h.nextElementSibling;
      if (box && /题目描述|输入格式|输出格式|说明|提示/.test(name)) {
        sections[name] = readBox(box);
      }
    }

    /* 样例：页面正文里按「输入 #k / 输出 #k」成对出现，值在相邻 <pre> 里 */
    const pres = [...document.querySelectorAll('pre')].map((x) => x.innerText.replace(/\r/g, ''));
    const samples = [];
    for (let i = 0; i + 1 < pres.length; i += 2) {
      samples.push({ input: pres[i], output: pres[i + 1] });
    }

    return {
      title: (document.querySelector('h1') || {}).innerText || '',
      sections,
      samples,
    };
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  console.log('① 抓题目列表…');
  const list = await collectList(page);

  const wanted = [];
  for (const it of list) {
    const meta = parseTitle(it.title);
    if (!meta) continue;                                  // 样题、非 GESP 的都跳过
    if (meta.session < '2023-06' || meta.session > '2026-09') continue;
    wanted.push({ ...it, ...meta });
  }
  wanted.sort((a, b) =>
    a.session.localeCompare(b.session) || a.grade - b.grade || a.pid.localeCompare(b.pid));

  console.log(`② 命中 ${wanted.length} 道真题（2023-06 ~ 2026-09），开始抓题面…`);

  const index = [];
  let done = 0;
  for (const it of wanted) {
    if (done >= LIMIT) break;
    const file = path.join(OUT, it.pid + '.json');
    if (!FORCE && fs.existsSync(file)) {
      index.push({ ...it, file, cached: true });
      done += 1;
      continue;
    }
    try {
      const data = await readProblem(page, it.pid);
      fs.writeFileSync(file, JSON.stringify({ ...it, ...data, url: 'https://www.luogu.com.cn/problem/' + it.pid }, null, 2) + '\n', 'utf8');
      index.push({ ...it, file });
    } catch (err) {
      console.log(`  ✗ ${it.pid} ${it.name}：${err.message.slice(0, 80)}`);
    }
    done += 1;
    if (done % 10 === 0) {
      process.stdout.write(`  已抓 ${done}/${wanted.length}\n`);
      fs.writeFileSync(path.join(OUT, '_index.json'), JSON.stringify(index, null, 2) + '\n', 'utf8');
    }
    await sleep(250 + Math.random() * 350);              // 别把人家站点打疼
  }

  fs.writeFileSync(path.join(OUT, '_index.json'), JSON.stringify(index, null, 2) + '\n', 'utf8');
  console.log(`③ 完成：${index.length} 道 → ${path.relative(ROOT, OUT)}`);
  await browser.close();
})().catch((e) => {
  console.error('抓取失败：', e);
  process.exit(1);
});

'use strict';

/**
 * 把使用指南 Markdown 渲染成 docx 转换器可吃的单文件 HTML。
 * 只支持指南里用到的语法：标题 / 段落 / 表格 / 有序无序列表 / 引用 / 加粗 / 行内代码。
 * 目的：版式统一、可控，不引额外的 Markdown 依赖。
 */

const fs = require('node:fs');
const path = require('node:path');

const esc = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

function inline(s) {
  let out = esc(s);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

function renderMarkdown(md, { withIds = true } = {}) {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  const toc = [];
  let h1n = 0;
  let h2n = 0;
  let i = 0;

  const flushParagraph = (buf) => {
    if (!buf.length) return;
    const text = buf.join(' ').trim();
    if (text) out.push(`<p>${inline(text)}</p>`);
    buf.length = 0;
  };

  let para = [];
  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      flushParagraph(para);
      i += 1;
      continue;
    }

    /* 表格：当前行与下一行都是 | 开头，且下一行是分隔行 */
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      flushParagraph(para);
      const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      out.push('<table>');
      out.push('<thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead>');
      out.push('<tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>');
      out.push('</table>');
      continue;
    }

    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      flushParagraph(para);
      const level = h[1].length;
      const text = h[2].trim();
      if (level === 1) {
        h1n += 1;
        h2n = 0;
        const id = `section-${h1n}`;
        out.push(`<h1 id="${id}">${inline(text)}</h1>`);
        toc.push({ level: 1, id, text });
      } else if (level === 2) {
        h2n += 1;
        const id = `section-${h1n || 1}-${h2n}`;
        out.push(`<h2 id="${id}">${inline(text)}</h2>`);
        toc.push({ level: 2, id, text });
      } else {
        out.push(`<h3>${inline(text)}</h3>`);
      }
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushParagraph(para);
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      out.push(`<p class="callout">&nbsp;&nbsp;${inline(buf.join(' '))}</p>`);
      continue;
    }

    if (/^\s*(\d+\.|[-*])\s+/.test(line)) {
      flushParagraph(para);
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && /^\s*(\d+\.|[-*])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*(\d+\.|[-*])\s+/, ''));
        i += 1;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>` + items.map((t) => `<li>${inline(t)}</li>`).join('') + `</${tag}>`);
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      flushParagraph(para);
      i += 1;
      continue;
    }

    para.push(line.trim());
    i += 1;
  }
  flushParagraph(para);
  return { html: out.join('\n'), toc };
}

const CSS = `
:root {
  --color-primary: #0E7490;
  --color-primary-dark: #155E75;
  --color-accent: #06B6D4;
  --color-text: #1E293B;
  --color-muted: #64748B;
  --color-border: #CBD5E1;
  --color-panel: #ECFEFF;
  --color-cover-bg: #0B1220;
  --color-cover-text: #E2E8F0;
  --fs-cover-title: 32pt;
  --fs-cover-sub: 17pt;
  --fs-h1: 19pt;
  --fs-h2: 13.5pt;
  --fs-h3: 12pt;
  --fs-body: 12pt;
  --fs-small: 9.8pt;
  --ff-heading: "Microsoft YaHei";
  --ff-body: "Microsoft YaHei";
  --ff-mono: "Consolas";
  --spacing-section: 15pt;
  --spacing-paragraph: 4pt;
  --page-content-width: 16.6cm;
}
@page {
  margin: 2.1cm 2.0cm 1.9cm 2.2cm;
  @bottom-center { content: "第 " counter(page) " 页"; font-family: var(--ff-body); font-size: 9pt; color: #64748B; }
}
@page cover {
  margin: 2.1cm 2.0cm 1.9cm 2.2cm;
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-center { content: none; }
}
@page short {
  margin: 1.8cm 2.0cm 1.6cm 2.0cm;
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-center { content: "第 " counter(page) " 页"; font-family: var(--ff-body); font-size: 9pt; color: #64748B; }
}
section[role="cover"] { page: cover; }
section[role="body"] { page: body; }
@page body {
  @top-left { content: "小铁匠 · C++ 闯关站"; font-family: var(--ff-body); font-size: 9pt; color: #64748B; }
  @top-right { content: "使用指南 · 内部资料"; font-family: var(--ff-body); font-size: 9pt; color: #64748B; }
}
section[role="short"] { page: short; }
body {
  max-width: var(--page-content-width);
  margin: 0 auto;
  font-family: var(--ff-body);
  font-size: var(--fs-body);
  line-height: 1.55;
  color: var(--color-text);
}
p {
  margin: 0 0 var(--spacing-paragraph);
  text-indent: 2em;
  text-align: justify;
  font-size: var(--fs-body);
  color: var(--color-text);
}
section[role="cover"] p { text-indent: 0; text-align: left; }
h1 {
  margin: var(--spacing-section) 0 7pt;
  padding-bottom: 3pt;
  border-bottom: 1.5pt solid var(--color-primary);
  font-family: var(--ff-heading);
  font-size: var(--fs-h1);
  font-weight: 700;
  color: var(--color-primary-dark);
  text-indent: 0;
}
h2 {
  margin: 12pt 0 4pt;
  font-family: var(--ff-heading);
  font-size: var(--fs-h2);
  font-weight: 700;
  color: var(--color-primary);
  text-indent: 0;
}
h3 {
  margin: 9pt 0 3pt;
  font-family: var(--ff-heading);
  font-size: var(--fs-h3);
  font-weight: 700;
  color: var(--color-text);
  text-indent: 0;
}
table {
  width: 100%;
  border-collapse: collapse;
  margin: 6pt 0 9pt;
  font-size: var(--fs-small);
}
th {
  background: var(--color-primary);
  color: #FFFFFF;
  border: 0.75pt solid var(--color-border);
  padding: 3.5pt 5pt;
  font-family: var(--ff-heading);
  font-weight: 700;
  text-align: left;
  font-size: var(--fs-small);
}
td {
  border: 0.75pt solid var(--color-border);
  padding: 3.5pt 5pt;
  vertical-align: top;
  color: var(--color-text);
  font-size: var(--fs-small);
  text-indent: 0;
}
td p, th p, li p { text-indent: 0; margin: 0; }
tbody tr:nth-child(even) td { background: #F8FAFC; }
ul, ol { margin: 4pt 0 10pt 18pt; padding: 0; }
li { margin: 2pt 0; font-size: var(--fs-body); text-indent: 0; }
code {
  font-family: var(--ff-mono);
  font-size: 10.5pt;
  background: #F1F5F9;
  padding: 0 2pt;
}
.callout {
  margin: 8pt 0 12pt;
  padding: 7pt 10pt;
  border-left: 3pt solid var(--color-accent);
  background: var(--color-panel);
  text-indent: 0;
  font-size: var(--fs-small);
  color: var(--color-primary-dark);
}
.cover-band { width: 100%; border-collapse: collapse; margin: 24pt 0 0; }
.cover-band td {
  background: var(--color-cover-bg);
  padding: 46pt 40pt 40pt;
  border: none;
}
.cover-meta { width: 100%; border-collapse: collapse; margin: 22pt 0 0; }
.cover-meta td { border: none; border-bottom: 0.5pt solid var(--color-border); padding: 7pt 4pt; font-size: 10.5pt; }
.cover-meta-k { color: var(--color-muted); width: 22%; }
.cover-meta-v { color: var(--color-text); }
.cover-kicker {
  font-family: var(--ff-body);
  font-size: 11pt;
  letter-spacing: 3pt;
  color: #67E8F9;
  margin-bottom: 18pt;
}
.cover-title {
  font-family: var(--ff-heading);
  font-size: var(--fs-cover-title);
  font-weight: 700;
  color: #FFFFFF;
  line-height: 1.3;
  margin-bottom: 8pt;
}
.cover-sub {
  font-family: var(--ff-heading);
  font-size: var(--fs-cover-sub);
  color: #A5F3FC;
  margin-bottom: 26pt;
}
.cover-note {
  margin-top: 28pt;
  font-size: 10pt;
  color: var(--color-muted);
  border-top: 0.75pt solid var(--color-border);
  padding-top: 12pt;
}
.toc-page { padding: 36pt 42pt; }
.toc-title {
  font-family: var(--ff-heading);
  font-size: 20pt;
  font-weight: 700;
  color: var(--color-primary-dark);
  margin-bottom: 16pt;
  text-indent: 0;
}
.toc-list, .toc-list ol { list-style: none; margin: 0; padding: 0; }
.toc-list li {
  margin: 5pt 0;
  font-size: 11pt;
  color: var(--color-text);
  text-indent: 0;
}
.toc-list li a { color: var(--color-text); text-decoration: none; }
.toc-list > li > a { font-weight: 700; color: var(--color-primary-dark); }
.toc-list ol { margin: 3pt 0 3pt 16pt; }
.toc-list ol li { font-size: 10.5pt; color: var(--color-muted); margin: 2pt 0; }
`;

const SHORT_CSS = `
.doc-title {
  font-family: var(--ff-heading);
  font-size: 24pt;
  font-weight: 700;
  color: var(--color-primary-dark);
  text-indent: 0;
  margin: 0 0 4pt;
}
.doc-sub {
  font-size: 11pt;
  color: var(--color-muted);
  text-indent: 0;
  margin-bottom: 18pt;
}
section[role="short"] h1 { font-size: 15pt; margin-top: 7pt; margin-bottom: 4pt; }
section[role="short"] p { margin-bottom: 3pt; }
section[role="short"] p, section[role="short"] li { font-size: 11pt; }
section[role="short"] table { font-size: 9.5pt; }
section[role="short"] th, section[role="short"] td { font-size: 9.5pt; padding: 2.2pt 4pt; }
`;

function docHtml({ md, title, subtitle, coverMeta, mode }) {
  let bodyMd = String(md).replace(/\r\n/g, '\n').replace(/^#\s+.*\n/, '');
  bodyMd = bodyMd.replace(/^##\s+/gm, '# ');
  if (mode !== 'detailed') bodyMd = bodyMd.replace(/^\s*>\s+.*\n/, '').trimStart();
  const { html, toc } = renderMarkdown(bodyMd);
  const detailed = mode === 'detailed';

  const cover = detailed ? `
<section role="cover">
  <table class="cover-band"><tr><td>
    <p class="cover-kicker">INTERNAL · TEACHING TOOLKIT</p>
    <p class="cover-title">小铁匠 · C++ 闯关站</p>
    <p class="cover-sub">详细使用指南</p>
  </td></tr></table>
  <table class="cover-meta">
    ${coverMeta.map(([k, v]) => `<tr><td class="cover-meta-k">${esc(k)}</td><td class="cover-meta-v">${esc(v)}</td></tr>`).join('')}
  </table>
  <p class="cover-note">本手册供校内任课老师、备课组与机房管理员使用。账号与密码仅限校内传阅，对外分享前请删除账号章节。</p>
</section>
<section role="cover">
  <div class="toc-page">
    <nav class="doc-toc" aria-label="文档目录">
      <p class="toc-title">目录</p>
      <ol class="toc-list">
        ${toc.filter((t) => t.level === 1).map((t) => {
          const kids = toc.filter((x) => x.level === 2 && x.id.startsWith(t.id + '-'));
          return `<li><a href="#${t.id}">${esc(t.text)}</a>${kids.length ? `<ol>${kids.map((k) => `<li><a href="#${k.id}">${esc(k.text)}</a></li>`).join('')}</ol>` : ''}</li>`;
        }).join('')}
      </ol>
    </nav>
  </div>
</section>
<section role="body" data-page-restart="1">
${html}
</section>` : `
<section role="short">
  <p class="doc-title">${esc(title)}</p>
  <p class="doc-sub">${esc(subtitle)}</p>
  ${html}
</section>`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="docx-page-size" content="A4">
<title>${esc(title)}</title>
<style>${CSS}${detailed ? '' : SHORT_CSS}</style>
</head>
<body class="${detailed ? 'detailed' : 'short'}">
${cover}
</body>
</html>`;
}

const root = path.resolve(__dirname, '..');
const detailedMd = fs.readFileSync(path.join(root, 'docs/guides/cpp-quest-detailed-guide.md'), 'utf8');
const shortMd = fs.readFileSync(path.join(root, 'docs/guides/cpp-quest-one-page.md'), 'utf8');

fs.mkdirSync(path.join(root, 'deliverables'), { recursive: true });

fs.writeFileSync(
  path.join(root, 'deliverables/guide-detailed.html'),
  docHtml({
    md: detailedMd,
    title: '小铁匠 · C++ 闯关站 详细使用指南',
    subtitle: '',
    mode: 'detailed',
    coverMeta: [
      ['版本', '2026-11-23'],
      ['适用对象', '任课老师 / 备课组 / 机房管理员'],
      ['站点', 'http://129.204.5.3'],
      ['内容规模', '52 关 · 104 题 · 59 篇知识故事'],
    ],
  }),
  'utf8',
);

fs.writeFileSync(
  path.join(root, 'deliverables/guide-short.html'),
  docHtml({
    md: shortMd,
    title: '小铁匠 · C++ 闯关站 一页速览',
    subtitle: '给校领导 / 年级组 / 备课组 · 2026-11-23 · http://129.204.5.3',
    mode: 'short',
  }),
  'utf8',
);

console.log('HTML 已生成：deliverables/guide-detailed.html, deliverables/guide-short.html');

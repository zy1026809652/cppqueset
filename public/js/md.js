/**
 * md.js —— 极小的 Markdown 渲染器（服务题面与漫画风自学习知识库）
 *
 * 安全模型：**先整段 HTML 转义，再按白名单生成标签**。
 * 顺序不能反 —— 先渲染再过滤的话，`<img onerror=...>` 这类一旦漏掉规则就是 XSS。
 * 因为源头已经转义，渲染阶段只可能产出本文件里写死的白名单标签（p/h2/h3/pre/code/
 * strong/em/mark/span/a/ul/ol/li/blockquote/hr/table/thead/tbody/tr/th/td/figure），
 * 不存在任意 HTML 注入面。
 */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** 只放行 http/https，挡住 javascript: / data: */
function safeUrl(url) {
  const u = String(url || '').trim();
  if (/^https?:\/\/[^\s<>"']+$/i.test(u)) return u;
  return null;
}

/**
 * 图片地址：除了 http(s)，额外允许站内绝对路径（插图都存在 /img/knowledge/ 下）。
 * 注意 `(?!\/)` —— 挡掉 `//evil.com/x.svg` 这种协议相对写法。
 */
function safeImgSrc(url) {
  const u = String(url || '').trim();
  if (/^https?:\/\/[^\s<>"']+$/i.test(u)) return u;
  if (/^\/(?!\/)[^\s<>"']*$/.test(u)) return u;
  return null;
}

/** 行内元素。输入已经是转义过的文本，所以这里只管加标签。 */
function inline(escaped) {
  const stash = [];
  let out = escaped;

  // ① 行内代码先摘出来，避免里面的 * / = / O(...) / [ 被当成语法
  out = out.replace(/`([^`\n]+)`/g, (_, code) => {
    stash.push(`<code>${code}</code>`);
    return `\u0000${stash.length - 1}\u0000`;
  });

  // ② 图片：排在链接之前
  out = out.replace(/!\[([^\]\n]*)\]\(([^)\s]+)\)/g, (match, alt, url) => {
    const src = safeImgSrc(url);
    if (!src) return alt;
    const caption = alt ? `<figcaption>${alt}</figcaption>` : '';
    stash.push(`<figure class="md-fig"><img src="${src}" alt="${alt}" loading="lazy" decoding="async">${caption}</figure>`);
    return `\u0000${stash.length - 1}\u0000`;
  });

  // ③ 链接：只认 http(s)，一律新窗口 + noopener noreferrer
  out = out.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (match, text, url) => {
    const href = safeUrl(url);
    if (!href) return text;
    stash.push(`<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`);
    return `\u0000${stash.length - 1}\u0000`;
  });

  // ④ 荧光笔提亮：==重点词==
  out = out.replace(/==([^\n=]+?)==/g, '<mark class="kb-hl">$1</mark>');

  // ⑤ 粗体在前、斜体在后
  out = out.replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*\w])\*([^*\n]+?)\*(?=[^*\w]|$)/g, '$1<em>$2</em>');

  // ⑥ 复杂度胶囊自动提亮：O(1), O(n), O(log n), O(n log n), O(n²), O(V + E) 等
  out = out.replace(/\bO\(([0-9A-Za-z²³^+\-*/·\s]+)\)/g, (m, inner) => {
    if (inner.length > 22) return m;
    return `<span class="kb-cx">O(${inner.trim()})</span>`;
  });

  // ⑦ 放回行内代码、图片与链接
  out = out.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[Number(i)]);
  return out;
}

/** 切分 Markdown 表格行（兼容首尾竖线） */
function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

/** 判断是否为表格分隔行，例如 | --- | :---: | ---: | */
function isTableSep(line) {
  if (!line || !line.includes('|')) return false;
  const cells = splitTableRow(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export function render(markdown) {
  if (!markdown) return '';

  const source = escapeHtml(String(markdown).replace(/\r\n?/g, '\n'));
  const lines = source.split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 空行
    if (/^\s*$/.test(line)) {
      i += 1;
      continue;
    }

    // 围栏代码块：内容原样保留（已转义），语言名只做 class 前缀
    const fence = /^\s*```([\w+#-]*)\s*$/.exec(line);
    if (fence) {
      const lang = fence[1] || '';
      const body = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1; // 跳过收尾的 ```
      const cls = lang ? ` class="lang-${lang.toLowerCase()}"` : '';
      out.push(`<pre><code${cls}>${body.join('\n')}</code></pre>`);
      continue;
    }

    // 标题：# 和 ## 渲染成 h2，### 及以下渲染成 h3
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length <= 2 ? 2 : 3;
      out.push(`<h${level}>${inline(heading[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }

    // 整行只有一张图片：直接输出块级 <figure>
    if (/^!\[[^\]\n]*\]\([^)\s]+\)\s*$/.test(line)) {
      out.push(inline(line.trim()));
      i += 1;
      continue;
    }

    // Markdown 表格：表头行 + 分隔行 + 数据行
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows.map((r) => `<tr>${headers.map((_, idx) => `<td>${inline(r[idx] || '')}</td>`).join('')}</tr>`).join('')}</tbody>`
        : '';
      out.push(`<div class="md-table-wrap"><table class="md-table">${thead}${tbody}</table></div>`);
      continue;
    }

    // 分隔线
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push('<hr>');
      i += 1;
      continue;
    }

    // 引用
    if (/^\s*&gt;\s?/.test(line)) {
      const body = [];
      while (i < lines.length && /^\s*&gt;\s?/.test(lines[i])) {
        body.push(lines[i].replace(/^\s*&gt;\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote>${inline(body.join('<br>'))}</blockquote>`);
      continue;
    }

    // 无序列表
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*[-*+]\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // 有序列表
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*\d+[.)]\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // 普通段落：连续非空行合成一段。中文断行用 <br> 保留
    const para = [];
    while (
      i < lines.length
      && !/^\s*$/.test(lines[i])
      && !/^\s*(```|#{1,6}\s|[-*+]\s|\d+[.)]\s|&gt;)/.test(lines[i])
      && !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    if (para.length) out.push(`<p>${inline(para.join('<br>'))}</p>`);
  }

  return out.join('\n');
}

/** 只取纯文本（用于页面标题、按钮 aria-label 之类） */
export function plain(markdown) {
  return String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/[#>*`_\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

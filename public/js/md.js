/**
 * md.js —— 极小的 Markdown 渲染器（只服务题面）
 *
 * 安全模型：**先整段 HTML 转义，再按白名单生成标签**。
 * 顺序不能反 —— 先渲染再过滤的话，`<img onerror=... alt="" decoding="async">` 这类一旦漏掉规则就是 XSS。
 * 因为源头已经转义，渲染阶段只可能产出本文件里写死的那些标签（p/h2/pre/code/
 * strong/em/a/ul/ol/li/blockquote/hr），不存在任意 HTML 注入面。
 *
 * 支持的范围按题库实际用法裁剪：标题、段落、列表、引用、分隔线、
 * 围栏代码块、行内代码、粗体、斜体、链接（只允许 http/https）。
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
 * 注意 `(?!\/)` —— 挡掉 `//evil.com/x.svg` 这种协议相对写法，
 * 否则它会被当成站内路径放行，实际指向外部域名。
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

  // ① 行内代码先摘出来，避免里面的 * 和 [ 被当成语法
  out = out.replace(/`([^`\n]+)`/g, (_, code) => {
    stash.push(`<code>${code}</code>`);
    return `\u0000${stash.length - 1}\u0000`;
  });

  // ② 粗体在前、斜体在后，否则 **x** 会被 * 规则先咬掉一半
  out = out.replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*\w])\*([^*\n]+?)\*(?=[^*\w]|$)/g, '$1<em>$2</em>');

  // ③ 图片：必须排在链接之前，否则 ![](x) 的方括号会先被链接规则咬掉，
  //    变成 <a>!图注</a>。alt 已经被 escapeHtml 处理过，可以直接进属性。
  out = out.replace(/!\[([^\]\n]*)\]\(([^)\s]+)\)/g, (match, alt, url) => {
    const src = safeImgSrc(url);
    if (!src) return alt;
    const caption = alt ? `<figcaption>${alt}</figcaption>` : '';
    return `<figure class="md-fig"><img src="${src}" alt="${alt}" loading="lazy" decoding="async">${caption}</figure>`;
  });

  // ④ 链接：只认 http(s)，一律新窗口 + noopener
  out = out.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (match, text, url) => {
    const href = safeUrl(url);
    if (!href) return text;
    return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  });

  // ④ 放回行内代码
  out = out.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[Number(i)]);
  return out;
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

    // 围栏代码块：内容原样保留（已转义），语言名只做 class 前缀，不执行任何东西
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

    // 标题：题面里 # 和 ## 都是「大节」，统一渲染成 h2，避免和页面 h1 打架
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length <= 2 ? 2 : 3;
      out.push(`<h${level}>${inline(heading[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }

    // 整行只有一张图片：直接输出块级 <figure>，不要包进 <p>。
    // 包了会生成 <p><figure>…</figure></p>，浏览器解析时提前闭合 <p>，
    // 留下一个空段落 —— .kb-story p 的 1.1em 下边距会叠在 .md-fig 的 1.6em 上，
    // 图上方凭空多出一截空隙。
    if (/^!\[[^\]\n]*\]\([^)\s]+\)\s*$/.test(line)) {
      out.push(inline(line.trim()));
      i += 1;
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

    // 普通段落：连续非空行合成一段。中文断行通常是有意的，用 <br> 保留
    const para = [];
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^\s*(```|#{1,6}\s|[-*+]\s|\d+[.)]\s|&gt;)/.test(lines[i])) {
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
    .replace(/[#>*`_\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

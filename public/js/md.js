/**
 * md.js —— 极小的 Markdown 渲染器（服务题面与漫画风自学习知识库）
 *
 * 安全模型：**先整段 HTML 转义，再按白名单生成标签**。
 * 顺序不能反 —— 先渲染再过滤的话，`<img onerror=...>` 这类一旦漏掉规则就是 XSS。
 * 因为源头已经转义，渲染阶段只可能产出本文件里写死的白名单标签（p/h2/h3/pre/code/
 * strong/em/mark/span/sup/sub/a/ul/ol/li/blockquote/hr/table/thead/tbody/tr/th/td/figure），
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

/** 轻量无依赖 LaTeX 行内公式美化（输入已 HTML 转义，仅输出白名单标签） */
function formatMathExpr(rawEscaped) {
  let s = rawEscaped.trim();
  // 常见 LaTeX 符号与函数
  s = s
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^{}]*)\}/g, '$1')
    .replace(/\\mathbf\{([^{}]*)\}/g, '<strong>$1</strong>')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\lfloor\s*/g, '⌊').replace(/\\rfloor/g, '⌋')
    .replace(/\\lceil\s*/g, '⌈').replace(/\\rceil/g, '⌉')
    .replace(/\\left\s*/g, '').replace(/\\right\s*/g, '')
    .replace(/\\log\b/g, 'log')
    .replace(/\\ln\b/g, 'ln')
    .replace(/\\min\b/g, 'min')
    .replace(/\\max\b/g, 'max')
    .replace(/\\gcd\b/g, 'gcd')
    .replace(/\\bmod\b/g, ' mod ')
    .replace(/\\mod\b/g, ' mod ')
    .replace(/\\le(?:q)?\b/g, '≤')
    .replace(/\\ge(?:q)?\b/g, '≥')
    .replace(/\\ne(?:q)?\b/g, '≠')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\times\b/g, '×')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\div\b/g, '÷')
    .replace(/\\pm\b/g, '±')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\sum\b/g, 'Σ')
    .replace(/\\prod\b/g, 'Π')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\in\b/g, '∈')
    .replace(/\\notin\b/g, '∉')
    .replace(/\\subseteq\b/g, '⊆')
    .replace(/\\subset\b/g, '⊂')
    .replace(/\\cup\b/g, '∪')
    .replace(/\\cap\b/g, '∩')
    .replace(/\\to\b|\\rightarrow\b/g, '→')
    .replace(/\\leftarrow\b/g, '←')
    .replace(/\\leftrightarrow\b/g, '↔')
    .replace(/\\Rightarrow\b/g, '⇒')
    .replace(/\\dots\b|\\cdots\b|\\ldots\b/g, '…')
    .replace(/\\,/g, ' ')
    .replace(/\\;/g, ' ')
    .replace(/\\!/g, '')
    .replace(/\\_/g, '_')
    .replace(/\\\{/g, '{').replace(/\\\}/g, '}');

  // 上标与下标：^{...} / _{...} / ^x / _x
  s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
  s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/\^([0-9A-Za-z+\-])/g, '<sup>$1</sup>');
  s = s.replace(/_([0-9A-Za-z])/g, '<sub>$1</sub>');
  // 去掉剩余纯分组花括号
  s = s.replace(/[{}]/g, '');
  return `<span class="md-math">${s}</span>`;
}

/** 轻量无依赖 C++ 语法着色（输入已经过 escapeHtml 转义） */
const CPP_KW = new Set([
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue',
  'return', 'using', 'namespace', 'struct', 'class', 'public', 'private', 'const',
  'constexpr', 'static', 'inline', 'auto', 'true', 'false', 'nullptr', 'sizeof',
  'new', 'delete', 'try', 'catch', 'throw', 'template', 'typename', 'typedef',
]);
const CPP_TY = new Set([
  'int', 'long', 'short', 'char', 'bool', 'void', 'double', 'float', 'unsigned', 'signed',
  'string', 'vector', 'queue', 'stack', 'deque', 'set', 'map', 'unordered_map',
  'unordered_set', 'priority_queue', 'pair', 'bitset', 'array', 'size_t', 'std',
  'cin', 'cout', 'endl', 'ios',
]);

function highlightCpp(escapedCode) {
  const tokens = [];
  let out = escapedCode;

  // 1. 块注释 /* ... */
  out = out.replace(/\/\*[\s\S]*?\*\//g, (m) => {
    tokens.push(`<span class="hl-cm">${m}</span>`);
    return `\u0001${tokens.length - 1}\u0001`;
  });
  // 2. 单行注释 // ...
  out = out.replace(/\/\/[^\n]*/g, (m) => {
    tokens.push(`<span class="hl-cm">${m}</span>`);
    return `\u0001${tokens.length - 1}\u0001`;
  });
  // 3. 字符串与字符字面量（已转义为 &quot; / &#39;）
  out = out.replace(/&quot;(?:\\.|(?!&quot;)[^\\\n])*&quot;|&#39;(?:\\.|(?!&#39;)[^\\\n])*&#39;/g, (m) => {
    tokens.push(`<span class="hl-str">${m}</span>`);
    return `\u0001${tokens.length - 1}\u0001`;
  });
  // 4. 预处理指令 #include / #define
  out = out.replace(/^([ \t]*#\s*[a-zA-Z_]\w*[^\n]*)/gm, (m) => {
    tokens.push(`<span class="hl-pp">${m}</span>`);
    return `\u0001${tokens.length - 1}\u0001`;
  });
  // 5. 数字字面量
  out = out.replace(/\b(0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?:LL|ll|ULL|ull|U|u|L|l)?)\b/g, '<span class="hl-num">$1</span>');
  // 6. 关键字与常用类型
  out = out.replace(/\b([A-Za-z_]\w*)\b/g, (m, w) => {
    if (CPP_KW.has(w)) return `<span class="hl-kw">${w}</span>`;
    if (CPP_TY.has(w)) return `<span class="hl-ty">${w}</span>`;
    return m;
  });
  // 7. 还原注释/字符串/预处理
  out = out.replace(/\u0001(\d+)\u0001/g, (_, idx) => tokens[Number(idx)]);
  return out;
}

/** 行内元素。输入已经是转义过的文本，所以这里只管加标签。 */
function inline(escaped) {
  const stash = [];
  let out = escaped;

  // ① 行内代码先摘出来，避免里面的 * / = / $ / O(...) / [ 被当成语法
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

  // ④ 行内数学公式：$...$（避免把纯价格 $10 误判，且内部不含换行）
  out = out.replace(/\$([^$\n]+?)\$/g, (m, expr) => {
    if (/^\s|\s$/.test(expr)) return m;
    if (/^\d+(?:\.\d+)?$/.test(expr)) return m;
    stash.push(formatMathExpr(expr));
    return `\u0000${stash.length - 1}\u0000`;
  });

  // ⑤ 荧光笔提亮：==重点词==
  out = out.replace(/==([^\n=]+?)==/g, '<mark class="kb-hl">$1</mark>');

  // ⑥ 粗体在前、斜体在后
  out = out.replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*\w])\*([^*\n]+?)\*(?=[^*\w]|$)/g, '$1<em>$2</em>');

  // ⑦ 复杂度胶囊自动提亮：O(1), O(n), O(log n), O(n log n), O(n²), O(V + E) 等
  out = out.replace(/\bO\(([0-9A-Za-z²³^+\-*/·\s]+)\)/g, (m, inner) => {
    if (inner.length > 22) return m;
    return `<span class="kb-cx">O(${inner.trim()})</span>`;
  });

  // ⑧ 放回行内代码、公式、图片与链接
  out = out.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[Number(i)]);
  return out;
}

/** 供卡片摘要、速览标题等单行文本安全渲染行内反引号与公式 */
export function renderInline(text) {
  if (!text) return '';
  return inline(escapeHtml(String(text)));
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

    // 围栏代码块：内容原样保留（已转义），C++ 自动做轻量语法着色
    const fence = /^\s*```([\w+#-]*)\s*$/.exec(line);
    if (fence) {
      const lang = (fence[1] || '').toLowerCase();
      const body = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1; // 跳过收尾的 ```
      const rawBody = body.join('\n');
      const isCpp = lang === 'cpp' || lang === 'c++' || lang === 'cc' || lang === 'cxx' || lang === 'c';
      const renderedBody = isCpp ? highlightCpp(rawBody) : rawBody;
      const cls = lang ? ` class="lang-${lang}"` : '';
      out.push(`<pre><code${cls}>${renderedBody}</code></pre>`);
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
    .replace(/\$([^$\n]+?)\$/g, '$1')
    .replace(/[#>*`_\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

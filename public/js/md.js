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

/** 轻量无依赖 LaTeX 行内/块级公式美化（输入已 HTML 转义，仅输出白名单标签） */
function formatMathExpr(rawEscaped, isBlock = false) {
  let s = rawEscaped.trim();
  // 先保护 \{ 与 \} 字面量花括号，避免被末尾的分组花括号清理误删
  const L_BRACE = '\u0002L\u0002';
  const R_BRACE = '\u0002R\u0002';
  s = s.replace(/\\\{/g, L_BRACE).replace(/\\\}/g, R_BRACE);

  // 常见 LaTeX 符号与函数（用 (?![A-Za-z]) 替代 \b，防止 \sum_{i=1}^n 因 _ 属于 \w 匹配失败）
  s = s
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^{}]*)\}/g, '$1')
    .replace(/\\mathbf\{([^{}]*)\}/g, '<strong>$1</strong>')
    .replace(/\\lfloor\s*/g, '⌊').replace(/\\rfloor/g, '⌋')
    .replace(/\\lceil\s*/g, '⌈').replace(/\\rceil/g, '⌉')
    .replace(/\\left\s*/g, '').replace(/\\right\s*/g, '')
    .replace(/\\log(?![A-Za-z])/g, 'log')
    .replace(/\\ln(?![A-Za-z])/g, 'ln')
    .replace(/\\min(?![A-Za-z])/g, 'min')
    .replace(/\\max(?![A-Za-z])/g, 'max')
    .replace(/\\gcd(?![A-Za-z])/g, 'gcd')
    .replace(/\\bmod(?![A-Za-z])/g, ' mod ')
    .replace(/\\mod(?![A-Za-z])/g, ' mod ')
    .replace(/\\le(?:q)?(?![A-Za-z])/g, '≤')
    .replace(/\\ge(?:q)?(?![A-Za-z])/g, '≥')
    .replace(/\\ne(?:q)?(?![A-Za-z])/g, '≠')
    .replace(/\\approx(?![A-Za-z])/g, '≈')
    .replace(/\\times(?![A-Za-z])/g, '×')
    .replace(/\\cdot(?![A-Za-z])/g, '·')
    .replace(/\\div(?![A-Za-z])/g, '÷')
    .replace(/\\pm(?![A-Za-z])/g, '±')
    .replace(/\\infty(?![A-Za-z])/g, '∞')
    .replace(/\\sum(?![A-Za-z])/g, 'Σ')
    .replace(/\\prod(?![A-Za-z])/g, 'Π')
    .replace(/\\alpha(?![A-Za-z])/g, 'α')
    .replace(/\\beta(?![A-Za-z])/g, 'β')
    .replace(/\\theta(?![A-Za-z])/g, 'θ')
    .replace(/\\pi(?![A-Za-z])/g, 'π')
    .replace(/\\in(?![A-Za-z])/g, '∈')
    .replace(/\\notin(?![A-Za-z])/g, '∉')
    .replace(/\\subseteq(?![A-Za-z])/g, '⊆')
    .replace(/\\subset(?![A-Za-z])/g, '⊂')
    .replace(/\\cup(?![A-Za-z])/g, '∪')
    .replace(/\\cap(?![A-Za-z])/g, '∩')
    .replace(/\\to(?![A-Za-z])|\\rightarrow(?![A-Za-z])/g, '→')
    .replace(/\\leftarrow(?![A-Za-z])/g, '←')
    .replace(/\\leftrightarrow(?![A-Za-z])/g, '↔')
    .replace(/\\Rightarrow(?![A-Za-z])/g, '⇒')
    .replace(/\\dots(?![A-Za-z])|\\cdots(?![A-Za-z])|\\ldots(?![A-Za-z])/g, '…')
    .replace(/\\,/g, ' ')
    .replace(/\\;/g, ' ')
    .replace(/\\!/g, '')
    .replace(/\\_/g, '_');

  // 循环由内向外处理上下标、\frac、\sqrt，支持嵌套如 \frac{a^{2}}{b_{1}} 与 \frac{\frac{a}{b}}{c}
  for (let pass = 0; pass < 6; pass += 1) {
    const prev = s;
    s = s
      .replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>')
      .replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
    if (s === prev) break;
  }

  // 单字符上标与下标：^x / _x
  s = s.replace(/\^([0-9A-Za-z+\-])/g, '<sup>$1</sup>');
  s = s.replace(/_([0-9A-Za-z])/g, '<sub>$1</sub>');
  // 去掉剩余纯分组花括号，再还原转义字面量 \{ \}
  s = s.replace(/[{}]/g, '');
  s = s.replace(/\u0002L\u0002/g, '{').replace(/\u0002R\u0002/g, '}');
  return isBlock
    ? `<div class="md-math md-math-block">${s}</div>`
    : `<span class="md-math">${s}</span>`;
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

// 单遍词法扫描：按优先级一次性匹配注释/字符串/字符/预处理指令/数字/标识符，绝不对已生成 HTML 做二次替换
const CPP_TOKEN_RE = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|&quot;(?:\\.|(?!&quot;)[^\\\n])*&quot;|&#39;(?:\\.|(?!&#39;)[^\\\n])*&#39;|^[ \t]*#\s*[a-zA-Z_]\w*[^\n]*|\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?:LL|ll|ULL|ull|U|u|L|l)?)\b|\b[A-Za-z_]\w*\b/gm;

function highlightCpp(escapedCode) {
  return String(escapedCode || '').replace(CPP_TOKEN_RE, (m) => {
    if (m.startsWith('/*') || m.startsWith('//')) return `<span class="hl-cm">${m}</span>`;
    if (m.startsWith('&quot;') || m.startsWith('&#39;')) return `<span class="hl-str">${m}</span>`;
    if (/^[ \t]*#/.test(m)) return `<span class="hl-pp">${m}</span>`;
    if (/^\d/.test(m)) return `<span class="hl-num">${m}</span>`;
    if (CPP_KW.has(m)) return `<span class="hl-kw">${m}</span>`;
    if (CPP_TY.has(m)) return `<span class="hl-ty">${m}</span>`;
    return m;
  });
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

  // ④ 块级/双美元符号数学公式：$$...$$ 先剥离首尾 $$，避免残留 $
  out = out.replace(/\$\$([^$\n]+?)\$\$/g, (m, expr) => {
    stash.push(formatMathExpr(expr, true));
    return `\u0000${stash.length - 1}\u0000`;
  });

  // ⑤ 行内数学公式：$...$（避免把纯价格 $10 误判，且内部不含换行）
  out = out.replace(/\$([^$\n]+?)\$/g, (m, expr) => {
    if (/^\s|\s$/.test(expr)) return m;
    if (/^\d+(?:\.\d+)?$/.test(expr)) return m;
    stash.push(formatMathExpr(expr, false));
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

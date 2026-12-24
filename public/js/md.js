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

/** 按花括号平衡提取命令参数（支持嵌套 \frac / \sqrt） */
function readBracedArg(str, startIdx) {
  if (str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i += 1) {
    if (str[i] === '{') depth += 1;
    else if (str[i] === '}') {
      depth -= 1;
      if (depth === 0) return { content: str.slice(startIdx + 1, i), end: i + 1 };
    }
  }
  return null;
}

function replaceBalancedCmd(input, cmd, argc, renderFn) {
  const token = '\\' + cmd;
  let s = input;
  for (let pass = 0; pass < 4; pass += 1) {
    let changed = false;
    let out = '';
    let idx = 0;
    while (idx < s.length) {
      const pos = s.indexOf(token, idx);
      if (pos === -1) { out += s.slice(idx); break; }
      const after = pos + token.length;
      if (after < s.length && /[A-Za-z]/.test(s[after])) {
        out += s.slice(idx, after);
        idx = after;
        continue;
      }
      let cur = after;
      while (cur < s.length && s[cur] === ' ') cur += 1;
      const args = [];
      let ok = true;
      for (let a = 0; a < argc; a += 1) {
        while (cur < s.length && s[cur] === ' ') cur += 1;
        const grp = readBracedArg(s, cur);
        if (!grp) { ok = false; break; }
        args.push(grp.content);
        cur = grp.end;
      }
      if (!ok) {
        out += s.slice(idx, after);
        idx = after;
        continue;
      }
      out += s.slice(idx, pos) + renderFn(...args);
      idx = cur;
      changed = true;
    }
    s = out;
    if (!changed) break;
  }
  return s;
}

/** 轻量无依赖 LaTeX 行内公式美化（输入已 HTML 转义，仅输出白名单标签） */
function formatMathExpr(rawEscaped) {
  let s = rawEscaped.trim();
  // 先保护转义花括号 \{ \}，避免后续清理分组括号时被误删
  s = s.replace(/\\\{/g, '\u0002').replace(/\\\}/g, '\u0003');
  // 处理支持嵌套的命令
  s = replaceBalancedCmd(s, 'text', 1, (a) => a);
  s = replaceBalancedCmd(s, 'mathrm', 1, (a) => a);
  s = replaceBalancedCmd(s, 'mathbf', 1, (a) => `<strong>${a}</strong>`);
  s = replaceBalancedCmd(s, 'frac', 2, (a, b) => `(${a})/(${b})`);
  s = replaceBalancedCmd(s, 'sqrt', 1, (a) => `√(${a})`);

  // 常见 LaTeX 符号与函数（用 (?![A-Za-z]) 代替 \b，修复 \sum_{i=1}^n 等紧跟下划线的情况）
  s = s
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
    .replace(/\\mid(?![A-Za-z])/g, '|')
    .replace(/\\(?:to|rightarrow)(?![A-Za-z])/g, '→')
    .replace(/\\leftarrow(?![A-Za-z])/g, '←')
    .replace(/\\leftrightarrow(?![A-Za-z])/g, '↔')
    .replace(/\\Rightarrow(?![A-Za-z])/g, '⇒')
    .replace(/\\(?:dots|cdots|ldots)(?![A-Za-z])/g, '…')
    .replace(/\\,/g, ' ')
    .replace(/\\;/g, ' ')
    .replace(/\\!/g, '')
    .replace(/\\_/g, '_');

  // 上标与下标：^{...} / _{...} / ^x / _x（从内到外反复转换）
  for (let pass = 0; pass < 2; pass += 1) {
    s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  }
  s = s.replace(/\^([0-9A-Za-z+\-])/g, '<sup>$1</sup>');
  s = s.replace(/_([0-9A-Za-z])/g, '<sub>$1</sub>');
  // 去掉剩余纯分组花括号，最后还原转义花括号 \{ \}
  s = s.replace(/[{}]/g, '').replace(/\u0002/g, '{').replace(/\u0003/g, '}');
  return `<span class="md-math">${s}</span>`;
}

/** 轻量无依赖 C++ 语法着色（输入已经过 escapeHtml 转义；严格单遍词法扫描，零 HTML 污染） */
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

const CPP_TOKEN_RE = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|&quot;(?:\\.|(?!&quot;)[^\\\n])*&quot;|&#39;(?:\\.|(?!&#39;)[^\\\n])*&#39;|(^[ \t]*#\s*[a-zA-Z_]\w*[^\n]*)|&(?:amp|lt|gt|quot|#39);|\b(?:0x[0-9a-fA-F]+|0b[01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?(?:ULL|ull|LL|ll|U|u|L|l)?)\b|\b([A-Za-z_]\w*)\b/gm;

function highlightCpp(escapedCode) {
  return String(escapedCode || '').replace(CPP_TOKEN_RE, (m, pp, ident) => {
    if (m.startsWith('/*') || m.startsWith('//')) return `<span class="hl-cm">${m}</span>`;
    if (m.startsWith('&quot;') || m.startsWith('&#39;')) return `<span class="hl-str">${m}</span>`;
    if (pp) return `<span class="hl-pp">${m}</span>`;
    if (m.startsWith('&')) return m; // HTML 实体原样保留，绝不误染
    if (ident) {
      if (CPP_KW.has(ident)) return `<span class="hl-kw">${ident}</span>`;
      if (CPP_TY.has(ident)) return `<span class="hl-ty">${ident}</span>`;
      return ident;
    }
    return `<span class="hl-num">${m}</span>`;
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

  // ④ 行内数学公式：先匹配 $$...$$ 再匹配 $...$（避免把纯价格 $10 误判，且内部不含换行）
  out = out.replace(/\$\$([^$\n]+?)\$\$/g, (_, expr) => {
    stash.push(formatMathExpr(expr));
    return `\u0000${stash.length - 1}\u0000`;
  });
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

/**
 * editor.js —— 代码编辑器（自托管 CodeMirror 5，失败降级 textarea）
 *
 * 三个硬约束：
 *   1. CSP 是 script-src 'self'，所以 CodeMirror 必须从 /vendor/ 加载，
 *      而且**懒加载**：首屏（登录页、地图）不背 190KB 的编辑器，
 *      只有真进到关卡页才插入 <script>。
 *   2. 中文输入法：compositionstart ~ compositionend 期间不能响应 Tab。
 *      否则拼「zhe」还没上屏就按 Tab 会被当成缩进，光标乱跳、候选词丢失。
 *   3. 草稿必须活过一切故障：500ms 防抖写 localStorage，后端全挂也不丢。
 */

const DRAFT_PREFIX = 'cq:draft:';
const DRAFT_DEBOUNCE = 500;
const CMS_BASE = '/vendor/codemirror';

/* ------------------------------------------------------------ 草稿存储 */

export function draftKey(slug, language = 'cpp') {
  return language === 'python' ? `${DRAFT_PREFIX}${slug}:python` : `${DRAFT_PREFIX}${slug}`;
}

export function loadDraft(slug, language = 'cpp') {
  try {
    const raw = localStorage.getItem(draftKey(slug, language));
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.code !== 'string') return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * 每个关卡一个防抖器：学生连续敲键盘时不会每键一次 JSON.stringify。
 * 页面卸载前要调 flush()，否则最后 500ms 的编辑会丢。
 */
export function createDraftSaver(slug) {
  let timer = null;
  let pending = null;

  const write = (notify = false) => {
    timer = null;
    if (pending === null) return;
    try {
      localStorage.setItem(draftKey(slug), JSON.stringify({
        code: pending,
        savedAt: Date.now(),
      }));
      if (notify) {
        window.dispatchEvent(new CustomEvent('cq:draft-saved', { detail: { slug } }));
      }
    } catch {
      // 配额满（隐私模式/无痕窗口）时静默失败，不能因为存不了草稿就阻断写代码
    }
  };

  return {
    push(code) {
      pending = code;
      if (timer) return;
      timer = setTimeout(() => write(true), DRAFT_DEBOUNCE);
    },
    flush() {
      if (timer) clearTimeout(timer);
      write();
    },
  };
}

export function clearDraft(slug) {
  try {
    localStorage.removeItem(draftKey(slug));
  } catch {
    /* 忽略 */
  }
}

/* ------------------------------------------------------------ CodeMirror 懒加载 */

let cmPromise = null;

function injectScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`脚本加载失败：${src}`));
    document.head.appendChild(el);
  });
}

function injectStyle(href) {
  // 同一个 CSS 只插一次
  if (document.querySelector(`link[data-cq="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.cq = href;
  document.head.appendChild(link);
}

export function loadCodeMirror() {
  if (window.CodeMirror) return Promise.resolve(window.CodeMirror);
  if (cmPromise) return cmPromise;

  cmPromise = (async () => {
    // 样式一次全部注入，脚本分依赖层级并行拉取（core -> 无依赖 addon -> 依赖 addon），
    // 比 12 次串行等待快一个数量级，同时不破坏插件注册顺序。
    [
      'codemirror.min.css',
      'dialog.min.css',
      'show-hint.min.css',
      'foldgutter.min.css',
    ].forEach((f) => injectStyle(`${CMS_BASE}/${f}`));

    await injectScript(`${CMS_BASE}/codemirror.min.js`);
    if (!window.CodeMirror) throw new Error('CodeMirror 没挂到 window 上');

    await Promise.all([
      'clike.min.js',
      'closebrackets.min.js',
      'searchcursor.min.js',
      'dialog.min.js',
      'matchbrackets.min.js',
      'comment.min.js',
      'show-hint.min.js',
      'foldcode.min.js',
    ].map((f) => injectScript(`${CMS_BASE}/${f}`)));

    await Promise.all([
      'search.min.js',
      'brace-fold.min.js',
      'foldgutter.min.js',
    ].map((f) => injectScript(`${CMS_BASE}/${f}`)));

    // Python 模式按需挂载；失败不阻塞 C++ 编辑器
    await injectScript(`${CMS_BASE}/python.min.js`).catch(() => {});

    return window.CodeMirror;
  })();

  // 失败后允许下次重试（例如学生先离线后上线）
  cmPromise.catch(() => { cmPromise = null; });
  return cmPromise;
}

/** 加载超过 12 秒就当失败，直接降级 —— 机房网络卡住时不能让人干等 */
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('编辑器加载超时')), ms)),
  ]);
}

/* ------------------------------------------------------------ 降级编辑器 */

function createTextareaEditor(host, { value, language = 'cpp', onChange, onSave = null, onGoto = null, onEscape = null, examMode = false, onPasteBlocked = null } = {}) {
  let curLang = language === 'python' ? 'python' : 'cpp';
  host.innerHTML = `
    <p class="ed-degrade">简易编辑器已就绪，功能一样能用。</p>
    <div class="editor-fallback">
      <div class="gutter" aria-hidden="true">1</div>
      <textarea spellcheck="false" autocapitalize="off" autocorrect="off"
        autocomplete="off" wrap="off" aria-label="代码编辑器"></textarea>
    </div>`;

  const degrade = host.querySelector('.ed-degrade');
  if (degrade) setTimeout(() => degrade.remove(), 2600);
  const ta = host.querySelector('textarea');
  const gutter = host.querySelector('.gutter');
  ta.value = value || '';

  if (examMode) {
    const blockTa = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (onPasteBlocked) onPasteBlocked();
    };
    ta.addEventListener('paste', blockTa);
    ta.addEventListener('drop', blockTa);
    ta.addEventListener('contextmenu', blockTa);
    ta.addEventListener('keydown', (ev) => {
      if (((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'v') || (ev.shiftKey && ev.key === 'Insert')) {
        blockTa(ev);
      }
    }, true);
  }

  let composing = false;
  const pending = [];
  let pendingTip = null;
  const paintPending = () => {
    if (!pending.length) {
      if (pendingTip) { pendingTip.remove(); pendingTip = null; }
      return;
    }
    if (!pendingTip) {
      pendingTip = document.createElement('span');
      pendingTip.className = 'ed-sym-pending';
      host.appendChild(pendingTip);
    }
    pendingTip.textContent = pending.length > 1
      ? `打了 ${pending.length} 个符号，等拼音上屏一起放进去。`
      : `拼音打完就插入${pending[0]}`;
  };
  const insertNow = (t) => {
    const st = ta.selectionStart ?? ta.value.length;
    const en = ta.selectionEnd ?? st;
    ta.value = ta.value.slice(0, st) + t + ta.value.slice(en);
    ta.selectionStart = ta.selectionEnd = st + t.length;
    ta.focus();
    emit();
  };
  ta.addEventListener('compositionstart', () => { composing = true; });
  const endTaCompose = () => {
    composing = false;
    while (pending.length) insertNow(pending.shift());
    paintPending();
  };
  ta.addEventListener('compositionend', endTaCompose);
  ta.addEventListener('compositioncancel', endTaCompose);
  ta.addEventListener('blur', () => { composing = false; });

  const paint = () => {
    const lines = ta.value.split('\n').length;
    if (Number(gutter.dataset.lines) !== lines) {
      gutter.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
      gutter.dataset.lines = String(lines);
    }
    gutter.scrollTop = ta.scrollTop;
  };

  const emit = () => {
    paint();
    if (onChange) onChange(ta.value, ta.value.split('\n').length);
  };

  ta.addEventListener('input', () => {
    // 输入法组合过程中 input 会连续触发，草稿照写，但不要在这里做重活
    emit();
  });
  ta.addEventListener('scroll', paint, { passive: true });

  ta.addEventListener('keydown', (e) => {
    if (composing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (onSave) onSave();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
      e.preventDefault();
      if (onGoto) onGoto();
      return;
    }
    if (e.key === 'Escape') {
      if (onEscape) onEscape();
      return;
    }
    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
    const CLOSERS = new Set([')', ']', '}', '"', "'"]);
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (e.key === 'Backspace' && start === end && start > 0 && PAIRS[ta.value[start - 1]] === ta.value[start]) {
      e.preventDefault();
      ta.setRangeText('', start - 1, start + 1, 'start');
      emit();
      return;
    }
    if (CLOSERS.has(e.key) && start === end && ta.value[start] === e.key) {
      e.preventDefault();
      ta.selectionStart = ta.selectionEnd = start + 1;
      return;
    }
    if (Object.prototype.hasOwnProperty.call(PAIRS, e.key)) {
      e.preventDefault();
      const sel = ta.value.slice(start, end);
      ta.setRangeText(e.key + sel + PAIRS[e.key], start, end, 'end');
      if (sel) {
        ta.selectionStart = start + 1;
        ta.selectionEnd = end + 1;
      } else {
        ta.selectionStart = ta.selectionEnd = start + 1;
      }
      emit();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const lineStart = ta.value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
        const m = /^ {1,4}/.exec(ta.value.slice(lineStart));
        if (m) {
          ta.setRangeText('', lineStart, lineStart + m[0].length, 'end');
          ta.selectionStart = Math.max(lineStart, start - m[0].length);
          ta.selectionEnd = Math.max(lineStart, end - m[0].length);
          emit();
        }
      } else {
        ta.setRangeText('    ', start, end, 'end');
        emit();
      }
    }
  });

  paint();

  return {
    mode: 'fallback',
    rich: false,
    getValue: () => ta.value,
    undo: () => { try { document.execCommand('undo'); } catch { /* 忽略 */ } },
    redo: () => { try { document.execCommand('redo'); } catch { /* 忽略 */ } },
    canUndo: () => true,
    canRedo: () => true,
    exec: () => {},
    moveLineUp: () => false,
    moveLineDown: () => false,
    duplicateLine: () => {
      const lines = ta.value.split('\n');
      const pos = ta.selectionStart;
      let idx = 0;
      let acc = 0;
      for (let i = 0; i < lines.length; i += 1) {
        if (acc + lines[i].length >= pos) { idx = i; break; }
        acc += lines[i].length + 1;
        idx = i;
      }
      lines.splice(idx + 1, 0, lines[idx]);
      ta.value = lines.join('\n');
      emit();
      return true;
    },
    deleteLine: () => {
      const lines = ta.value.split('\n');
      const pos = ta.selectionStart;
      let idx = 0;
      let acc = 0;
      for (let i = 0; i < lines.length; i += 1) {
        if (acc + lines[i].length >= pos) { idx = i; break; }
        acc += lines[i].length + 1;
        idx = i;
      }
      lines.splice(idx, 1);
      ta.value = lines.join('\n');
      emit();
      return true;
    },
    selectNextOccurrence: () => false,
    sortSelection: () => false,
    dedupeSelection: () => false,
    upperSelection: () => false,
    lowerSelection: () => false,
    setLanguage: (lang) => { curLang = lang === 'python' ? 'python' : 'cpp'; },
    lint: () => lintCode(ta.value, curLang),
    getWrap: () => ta.wrap !== 'off',
    setWrap: (on) => { ta.wrap = on ? 'soft' : 'off'; return Boolean(on); },
    getFontSize: () => Number(ta.dataset.fs || 17),
    setFontSize: (px) => {
      const size = Math.max(13, Math.min(26, Number(px) || 17));
      ta.dataset.fs = String(size);
      ta.style.fontSize = size + 'px';
      return size;
    },
    format: () => {
      const src = ta.value.split('\n');
      let depth = 0;
      const out = src.map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return '';
        if (/^[}\])]/.test(trimmed)) depth = Math.max(0, depth - 1);
        const text = '    '.repeat(depth) + trimmed.replace(/\s+$/, '');
        const open = (trimmed.match(/[{\[]/g) || []).length;
        const close = (trimmed.match(/[}\]]/g) || []).length;
        depth = Math.max(0, depth + open - close);
        return text;
      });
      ta.value = out.join('\n');
      emit();
      return ta.value;
    },
    /** 降级编辑器：没有高亮 API，就把那一行选中，学生能直接改 */
    flashLine: (n) => {
      const lines = ta.value.split('\n');
      const idx = Math.max(0, Math.min(lines.length - 1, Number(n) - 1));
      const start = lines.slice(0, idx).reduce((sum, l) => sum + l.length + 1, 0);
      ta.focus();
      ta.setSelectionRange(start, start + lines[idx].length);
    },
    gotoLine: (n) => {
      const lines = ta.value.split('\n');
      const idx = Math.max(0, Math.min(lines.length - 1, Number(n) - 1));
      const pos = lines.slice(0, idx).reduce((sum, l) => sum + l.length + 1, 0);
      ta.selectionStart = ta.selectionEnd = pos;
      ta.focus();
      ta.blur(); ta.focus();
      return idx + 1;
    },
    cursorInfo: () => {
      const before = ta.value.slice(0, ta.selectionStart);
      const lines = before.split('\n');
      return {
        line: lines.length,
        col: lines[lines.length - 1].length + 1,
        selLen: ta.selectionEnd - ta.selectionStart,
        lines: ta.value.split('\n').length,
      };
    },
    setValue: (v) => { ta.value = v; emit(); },
    /** 在光标处插入符号（手机快捷条用） */
    insert: (t) => {
      if (composing) {
        pending.push(t);
        paintPending();
        return;
      }
      insertNow(t);
    },
    focus: () => ta.focus(),
    destroy: () => { host.innerHTML = ''; },
    markErrorLine: () => {},
    clearMarks: () => {},
  };
}

/* ------------------------------------------------------------ 主入口 */

/**
 * @param {HTMLElement} host  挂载点（.editor-host）
 * @param {object} opts
 * @param {string} opts.value         初始代码
 * @param {(code:string, lines:number)=>void} opts.onChange  每次修改
 * @returns {Promise<object>} 控制器
 */

/* ------------------------------------------------------------ 文本操作工具
   全部以 cm 为参数、返回布尔表示是否发生改动，方便测试与降级复用 */

function moveLine(cm, dir) {
  const cur = cm.getCursor();
  const line = cur.line;
  const target = line + dir;
  if (target < 0 || target > cm.lastLine()) return false;
  const a = cm.getLine(line);
  const b = cm.getLine(target);
  cm.operation(() => {
    cm.replaceRange(b, { line, ch: 0 }, { line, ch: a.length });
    cm.replaceRange(a, { line: target, ch: 0 }, { line: target, ch: b.length });
  });
  cm.setCursor({ line: target, ch: Math.min(cur.ch, a.length) });
  return true;
}

function duplicateLine(cm) {
  const line = cm.getCursor().line;
  const text = cm.getLine(line);
  const end = { line, ch: text.length };
  cm.replaceRange('\n' + text, end);
  cm.setCursor({ line: line + 1, ch: cm.getCursor().ch });
  return true;
}

function deleteLine(cm) {
  const line = cm.getCursor().line;
  if (cm.lastLine() === 0) { cm.setValue(''); return true; }
  if (line === cm.lastLine()) {
    const prev = cm.getLine(line - 1);
    cm.replaceRange('', { line: line - 1, ch: prev.length }, { line, ch: cm.getLine(line).length });
    cm.setCursor({ line: line - 1, ch: prev.length });
    return true;
  }
  cm.replaceRange('', { line, ch: 0 }, { line: line + 1, ch: 0 });
  return true;
}

/** 选中下一个相同单词（Ctrl+D），支持多光标批量改名 */
function selectNextOccurrence(cm) {
  const ranges = cm.listSelections().slice();
  const last = ranges[ranges.length - 1];
  let word = cm.getSelection();
  if (!word) {
    const cur = cm.getCursor();
    const lineText = cm.getLine(cur.line);
    const re = /[A-Za-z_][A-Za-z0-9_]*/g;
    let m;
    while ((m = re.exec(lineText))) {
      if (m.index <= cur.ch && m.index + m[0].length >= cur.ch) { word = m[0]; break; }
    }
  }
  if (!word || /\s/.test(word)) return false;
  const cursor = cm.getSearchCursor(word, last.to());
  let next = null;
  if (cursor.findNext()) {
    next = { anchor: cursor.from(), head: cursor.to() };
  } else {
    const wrap = cm.getSearchCursor(word, { line: 0, ch: 0 });
    if (!wrap.findNext()) return false;
    next = { anchor: wrap.from(), head: wrap.to() };
  }
  ranges.push(next);
  cm.setSelections(ranges);
  return true;
}

/** 选中行排序 / 去重（只处理整行文本，不碰未选中的部分） */
function sortSelection(cm, desc) {
  const r = cm.listSelections()[0];
  if (!r || r.empty()) return false;
  const text = cm.getRange(r.from(), r.to());
  const lines = text.split('\n');
  lines.sort((a, b) => (desc ? b.localeCompare(a, 'zh') : a.localeCompare(b, 'zh')));
  cm.replaceRange(lines.join('\n'), r.from(), r.to());
  return true;
}

function dedupeSelection(cm) {
  const r = cm.listSelections()[0];
  if (!r || r.empty()) return false;
  const text = cm.getRange(r.from(), r.to());
  const seen = new Set();
  const out = [];
  text.split('\n').forEach((l) => {
    if (seen.has(l)) return;
    seen.add(l);
    out.push(l);
  });
  cm.replaceRange(out.join('\n'), r.from(), r.to());
  return true;
}

function changeCase(cm, upper) {
  const sel = cm.getSelection();
  if (!sel) return false;
  cm.replaceSelection(upper ? sel.toUpperCase() : sel.toLowerCase());
  return true;
}

/**
 * 代码体检（启发式）：
 * 只报「一定错」和「很可能错」的，不猜逻辑。
 * 全角标点是初中生最高频的隐形错误——肉眼几乎看不出来。
 */
function stripCommentsAndStrings(code, lang = 'cpp') {
  if (lang === 'python') {
    return String(code || '')
      .replace(/"""[\s\S]*?"""/g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/'''[\s\S]*?'''/g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/'(?:\\.|[^'\\])*'/g, "''")
      .replace(/#[^\n]*/g, '');
  }
  return String(code || '')
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");
}

function lintCode(code, lang = 'cpp') {
  const issues = [];
  const isPy = lang === 'python';
  const clean = stripCommentsAndStrings(code, isPy ? 'python' : 'cpp');
  const fullWidth = clean.match(/[\u3000，。；：！？（）【】《》“”‘’、｛｝＝＋－＜＞]/g) || [];
  if (fullWidth.length) {
    const uniq = Array.from(new Set(fullWidth.map((c) => (c === '\u3000' ? '全角空格' : c)))).slice(0, 6).join(' ');
    issues.push({ level: 'error', text: '有 ' + fullWidth.length + ' 个中文/全角符号（' + uniq + '），' + (isPy ? 'Python 解释器不认识' : '编译器不认识') });
  }
  const count = (re) => (clean.match(re) || []).length;
  if (count(/\{/g) !== count(/\}/g)) issues.push({ level: 'error', text: '大括号不成对：{ ' + count(/\{/g) + ' 个，} ' + count(/\}/g) + ' 个' });
  if (count(/\(/g) !== count(/\)/g)) issues.push({ level: 'error', text: '小括号不成对：( ' + count(/\(/g) + ' 个，) ' + count(/\)/g) + ' 个' });
  if (count(/\[/g) !== count(/\]/g)) issues.push({ level: 'error', text: '中括号不成对：[ ' + count(/\[/g) + ' 个，] ' + count(/\]/g) + ' 个' });
  if (isPy) {
    if (/^\t+ /m.test(String(code || '')) || /^ +\t/m.test(String(code || '')) || (/\t/.test(String(code || '')) && /^ {2,}/m.test(String(code || '')))) {
      issues.push({ level: 'warn', text: '检测到混用 Tab 与空格缩进，Python 容易报 TabError，建议统一使用 4 个空格' });
    }
  } else {
    if (!/int\s+main\s*\(/.test(code)) issues.push({ level: 'warn', text: '没找到 int main()，判题系统找不到程序入口' });
    if (!/#include\s*(?:<[^>]+>|"[^"]+")/.test(code)) issues.push({ level: 'warn', text: '没有 #include，cin/cout 可能用不了' });
    if (/using\s+namespace\s+std\s*[^\s;]/.test(code)) issues.push({ level: 'warn', text: 'using namespace std 后面可能少了分号' });
    if (/\t/.test(code)) issues.push({ level: 'warn', text: '代码里有 Tab，和空格混用容易缩进错乱（可点「整理缩进」）' });
  }
  return issues;
}


/* ------------------------------------------------------------ 第三批工具 */

/** C++ 课堂常用词：不够智能，但足够让初中生少敲一半字母 */
const CPP_HINTS = [
  'int', 'long', 'long long', 'double', 'char', 'bool', 'void', 'string',
  'cin', 'cout', 'endl', 'swap', 'sort', 'max', 'min', 'abs', 'sqrt',
  'for', 'while', 'if', 'else', 'return', 'break', 'continue',
  'struct', 'const', 'true', 'false', 'NULL',
  'vector', 'queue', 'stack', 'map', 'pair', 'push_back', 'size', 'empty',
  'ios::sync_with_stdio', 'using namespace std', '#include <iostream>',
];

const PY_HINTS = [
  'print', 'input', 'int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple',
  'range', 'len', 'sum', 'max', 'min', 'abs', 'sorted', 'reversed', 'enumerate',
  'map', 'split', 'strip', 'join', 'append', 'pop', 'ord', 'chr', 'pow', 'divmod',
  'def', 'return', 'if', 'elif', 'else', 'for', 'while', 'break', 'continue', 'pass',
  'and', 'or', 'not', 'in', 'is', 'True', 'False', 'None', 'import', 'from', 'sys', 'math',
];

function hintSource(cm) {
  const cur = cm.getCursor();
  const line = cm.getLine(cur.line);
  const start = cur.ch;
  let begin = start;
  while (begin > 0 && /[A-Za-z0-9_#:]/.test(line.charAt(begin - 1))) begin -= 1;
  const word = line.slice(begin, start);
  const mode = cm.getOption('mode');
  const pool = new Set(mode === 'python' ? PY_HINTS : CPP_HINTS);
  // 文档里出现过的标识符也进候选（函数名、变量名）
  const text = cm.getValue();
  (text.match(/[A-Za-z_][A-Za-z0-9_]{2,}/g) || []).slice(0, 400).forEach((w) => pool.add(w));
  const list = Array.from(pool)
    .filter((w) => w.toLowerCase().startsWith(word.toLowerCase()))
    .slice(0, 30)
    .map((w) => ({ text: w, displayText: w }));
  return { list, from: { line: cur.line, ch: begin }, to: { line: cur.line, ch: start } };
}

/** 行级差异（LCS）。代码上限 400 行，DP 16 万格，主线程可接受 */
function diffLines(oldText, newText) {
  const a = oldText.split('\n');
  const b = newText.split('\n');
  const n = Math.min(a.length, 400);
  const m = Math.min(b.length, 400);
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ops.push({ type: 'same', text: a[i] }); i += 1; j += 1; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ type: 'del', text: a[i] }); i += 1; }
    else { ops.push({ type: 'add', text: b[j] }); j += 1; }
  }
  while (i < n) { ops.push({ type: 'del', text: a[i] }); i += 1; }
  while (j < m) { ops.push({ type: 'add', text: b[j] }); j += 1; }
  return ops;
}

/** 函数大纲：抓返回类型 + 函数名，行号从 1 起 */
function outlineOf(code) {
  const out = [];
  const re = /^[ \t]*(?:int|void|long\s+long|long|double|float|bool|char|string|auto)\s+([A-Za-z_]\w*)\s*\(/gm;
  let m;
  while ((m = re.exec(code))) {
    const line = code.slice(0, m.index).split('\n').length;
    out.push({ name: m[1], line });
  }
  return out;
}

const FULL_WIDTH_RE = /[，。；：！？（）【】《》“”‘’、]/g;

export async function createEditor(host, { value = '', language = 'cpp', onChange = null, onSave = null, onGoto = null, onCursor = null, onFont = null, onEscape = null, examMode = false, onPasteBlocked = null } = {}) {
  let CM = null;
  try {
    CM = await withTimeout(loadCodeMirror(), 12000);
  } catch (err) {
    console.warn('[编辑器] CodeMirror 不可用，降级为 textarea：', err.message);
    const fallback = createTextareaEditor(host, { value, language, onChange, onSave, onGoto, onEscape, examMode, onPasteBlocked });
    fallback.degraded = true;
    return fallback;
  }

  let curLang = language === 'python' ? 'python' : 'cpp';

  let composing = false;
  const pending = [];
  // 事件绑在挂载点上抓冒泡：CM 内部那个隐藏 textarea 的 composition 事件
  // 会冒到这里，不用去翻 CM 的私有 DOM
  host.addEventListener('compositionstart', () => { composing = true; }, true);
  const endCmCompose = () => {
    composing = false;
    while (pending.length) cm.replaceSelection(pending.shift());
    if (pending.length === 0) {
      const tip = host.querySelector('.ed-sym-pending');
      if (tip) tip.remove();
    }
  };
  host.addEventListener('compositionend', endCmCompose, true);
  host.addEventListener('compositioncancel', endCmCompose, true);
  host.addEventListener('blur', () => { composing = false; }, true);

  const cm = new CM(host, {
    value,
    mode: language === 'python' ? 'python' : 'text/x-c++src',
    theme: 'cyber',
    lineNumbers: true,
    lineWrapping: false,
    autoCloseBrackets: true,
    matchBrackets: true,
    foldGutter: true,
    gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
    indentUnit: 4,
    tabSize: 4,
    indentWithTabs: false,
    smartIndent: true,
    viewportMargin: 30,       // 只渲染可视区附近，长代码不卡
    cursorBlinkRate: 530,
    extraKeys: {
      Tab: (instance) => {
        // 中文输入中：直接放行，绝不插入缩进
        if (composing) return;
        const range = instance.listSelections()[0];
        if (range && (range.anchor.line !== range.head.line || range.anchor.ch !== range.head.ch)) {
          instance.indentSelection('add');
          return;
        }
        // C++ 高频缩写一键展开（fori / for1 / forj / ll / vi / fastio / pb / all）
        const cur = instance.getCursor();
        const lineTxt = instance.getLine(cur.line) || "";
        const before = lineTxt.slice(0, cur.ch);
        const m = before.match(/(?:^|[^A-Za-z0-9_])(fori|for1|forj|ll|vi|fastio|pb|all)$/);
        if (m) {
          const kw = m[1];
          const indent = (lineTxt.match(/^[ \t]*/) || [""])[0];
          const from = { line: cur.line, ch: cur.ch - kw.length };
          const SNIPS = {
            fori: { text: `for (int i = 0; i < n; ++i) {\n${indent}    \n${indent}}`, dl: 1, ch: indent.length + 4 },
            for1: { text: `for (int i = 1; i <= n; ++i) {\n${indent}    \n${indent}}`, dl: 1, ch: indent.length + 4 },
            forj: { text: `for (int j = 0; j < m; ++j) {\n${indent}    \n${indent}}`, dl: 1, ch: indent.length + 4 },
            ll: { text: "long long ", dl: 0, ch: from.ch + 10 },
            vi: { text: "vector<int> ", dl: 0, ch: from.ch + 12 },
            fastio: { text: `ios::sync_with_stdio(false);\n${indent}cin.tie(nullptr);`, dl: 1, ch: indent.length + 17 },
            pb: { text: "push_back()", dl: 0, ch: from.ch + 10 },
            all: { text: ".begin(), .end()", dl: 0, ch: from.ch + 16 },
          };
          const sp = SNIPS[kw];
          if (sp) {
            instance.replaceRange(sp.text, from, cur);
            instance.setCursor({ line: cur.line + sp.dl, ch: sp.ch });
            return;
          }
        }
        instance.replaceSelection('    ', 'end');
      },
      Enter: (instance) => {
        if (composing) return CM.Pass;
        const cur = instance.getCursor();
        const lineTxt = instance.getLine(cur.line) || "";
        const left = lineTxt[cur.ch - 1];
        const right = lineTxt[cur.ch];
        if (left === "{" && right === "}") {
          const indent = (lineTxt.match(/^[ \t]*/) || [""])[0];
          instance.replaceSelection(`\n${indent}    \n${indent}`, "start");
          instance.setCursor({ line: cur.line + 1, ch: indent.length + 4 });
          return;
        }
        return CM.Pass;
      },
      Backspace: (instance) => {
        if (composing || instance.somethingSelected()) return CM.Pass;
        const cur = instance.getCursor();
        const lineTxt = instance.getLine(cur.line) || "";
        const pair = (lineTxt[cur.ch - 1] || "") + (lineTxt[cur.ch] || "");
        if (pair === "()" || pair === "[]" || pair === "{}" || pair === '""' || pair === "''") {
          instance.replaceRange("", { line: cur.line, ch: cur.ch - 1 }, { line: cur.line, ch: cur.ch + 1 });
          return;
        }
        return CM.Pass;
      },
      'Shift-Tab': (instance) => {
        if (composing) return;
        instance.indentSelection('subtract');
      },
      'Ctrl-F': 'find',
      'Cmd-F': 'find',
      'Ctrl-H': 'replace',
      'Cmd-Alt-F': 'replace',
      'Ctrl-/': 'toggleComment',
      'Cmd-/': 'toggleComment',
      // Ctrl+S 必须拦下，否则浏览器弹出"网页另存为"
      'Ctrl-S': () => { if (onSave) onSave(); },
      'Cmd-S': () => { if (onSave) onSave(); },
      'Ctrl-G': () => { if (onGoto) onGoto(); },
      'Cmd-G': () => { if (onGoto) onGoto(); },
      // 行操作 / 选中同词 / 字号 / 专注模式
      'Alt-Up': (instance) => moveLine(instance, -1),
      'Alt-Down': (instance) => moveLine(instance, 1),
      'Ctrl-Shift-D': duplicateLine,
      'Ctrl-Shift-K': deleteLine,
      'Ctrl-D': selectNextOccurrence,
      'Ctrl-=': () => { if (onFont) onFont(1); },
      'Ctrl--': () => { if (onFont) onFont(-1); },
      'Ctrl-Space': (instance) => { instance.showHint({ hint: hintSource, completeSingle: false }); },
      'Ctrl-V': (instance) => {
        if (examMode) { if (onPasteBlocked) onPasteBlocked(); return; }
        return CM.Pass;
      },
      'Cmd-V': (instance) => {
        if (examMode) { if (onPasteBlocked) onPasteBlocked(); return; }
        return CM.Pass;
      },
      'Shift-Insert': (instance) => {
        if (examMode) { if (onPasteBlocked) onPasteBlocked(); return; }
        return CM.Pass;
      },
      'Esc': (instance) => {
        // 搜索/替换对话框开着时，Esc 归对话框自己处理
        if (document.querySelector('.CodeMirror-dialog')) return;
        if (onEscape) onEscape();
      },
    },
  });

  let marks = [];
  const clearMarks = () => {
    marks.forEach((line) => {
      cm.removeLineClass(line, 'background', 'err-line');
      cm.removeLineClass(line, 'gutter', 'err-gutter');
    });
    marks = [];
  };

  let fwTimer = null;
  let fwOn = false;
  let pasteIndent = false;

  if (examMode) {
    const denyPaste = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (onPasteBlocked) onPasteBlocked();
    };
    host.addEventListener('paste', denyPaste, true);
    host.addEventListener('drop', denyPaste, true);
    host.addEventListener('contextmenu', denyPaste, true);
    host.addEventListener('keydown', (ev) => {
      if (((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'v') || (ev.shiftKey && ev.key === 'Insert')) {
        denyPaste(ev);
      }
    }, true);
    cm.on('beforeChange', (_instance, change) => {
      if (change && change.origin === 'paste') {
        change.cancel();
        if (onPasteBlocked) onPasteBlocked();
      }
    });
  }

  cm.on('change', (instance, change) => {
    if (onChange) onChange(cm.getValue(), cm.lineCount());

    // 粘贴后按上下文重新缩进粘贴块的每一行
    if (pasteIndent && change.origin === 'paste' && change.text.length > 1) {
      const start = change.from.line;
      const end = start + change.text.length - 1;
      for (let i = start; i <= end; i += 1) instance.indentLine(i, 'smart');
    }

    // 标点检查做 400ms 防抖：打字过程中不反复全量扫描
    if (fwOn) {
      clearTimeout(fwTimer);
      fwTimer = setTimeout(() => {
        if (cm.__fwMarks) cm.__fwMarks.forEach((mk) => mk.clear());
        cm.__fwMarks = [];
        const text = cm.getValue();
        const marks = [];
        FULL_WIDTH_RE.lastIndex = 0;
        let m;
        while ((m = FULL_WIDTH_RE.exec(text)) && marks.length < 60) {
          const before = text.slice(0, m.index);
          const line = before.split('\n').length - 1;
          const ch = m.index - before.lastIndexOf('\n') - 1;
          marks.push(cm.markText({ line, ch }, { line, ch: ch + 1 }, { className: 'cm-fullwidth' }));
        }
        cm.__fwMarks = marks;
      }, 400);
    }
  });

  // 供页面切换「粘贴自动缩进 / 实时标点」两个开关
  cm.__setPasteIndent = (on) => { pasteIndent = Boolean(on); };
  cm.__setFullWidthCheck = (on) => {
    fwOn = Boolean(on);
    if (!fwOn && cm.__fwMarks) { cm.__fwMarks.forEach((mk) => mk.clear()); cm.__fwMarks = []; }
  };
  cm.on('cursorActivity', () => { if (onCursor) onCursor(cm); });

  // 指针落在编辑器上时滚轮不要穿透去滚页面（手机上尤其明显）
  return {
    mode: 'codemirror',
    setLanguage: (lang) => {
      curLang = lang === 'python' ? 'python' : 'cpp';
      const nextMode = curLang === 'python' ? 'python' : 'text/x-c++src';
      cm.setOption('mode', nextMode);
    },
    getValue: () => cm.getValue(),
    setValue: (v) => cm.setValue(v),
    focus: () => cm.focus(),
    refresh: () => cm.refresh(),
    /** 在光标处插入符号（手机快捷条用）。CodeMirror 自带选区替换，插完保持焦点 */
    insert: (t) => {
      if (composing) {
        pending.push(t);
        let tip = host.querySelector('.ed-sym-pending');
        if (!tip) {
          tip = document.createElement('span');
          tip.className = 'ed-sym-pending';
          host.appendChild(tip);
        }
        tip.textContent = pending.length > 1
          ? `打了 ${pending.length} 个符号，等拼音上屏一起放进去。`
          : `拼音打完就插入${t}`;
        return;
      }
      cm.replaceSelection(t);
      cm.focus();
    },
    getSelection: () => cm.getSelection(),
    rich: true,
    undo: () => cm.undo(),
    redo: () => cm.redo(),
    /* ---- 第二批：文本操作与体验 ---- */
    moveLineUp: () => moveLine(cm, -1),
    moveLineDown: () => moveLine(cm, 1),
    duplicateLine: () => duplicateLine(cm),
    deleteLine: () => deleteLine(cm),
    selectNextOccurrence: () => selectNextOccurrence(cm),
    sortSelection: (desc) => sortSelection(cm, desc),
    dedupeSelection: () => dedupeSelection(cm),
    upperSelection: () => changeCase(cm, true),
    lowerSelection: () => changeCase(cm, false),
    lint: () => lintCode(cm.getValue(), curLang),
    getWrap: () => cm.getOption('lineWrapping') === true,
    setWrap: (on) => { cm.setOption('lineWrapping', Boolean(on)); return Boolean(on); },
    /* ---- 第三批：提示 / 折叠 / 标点 / 大纲 / 多光标 / Tab ---- */
    showHint: () => cm.showHint({ hint: hintSource, completeSingle: false }),
    foldAll: () => cm.execCommand('foldAll'),
    unfoldAll: () => cm.execCommand('unfoldAll'),
    outline: () => outlineOf(cm.getValue()),
    diffWith: (oldText) => diffLines(oldText, cm.getValue()),
    /** 行尾多光标：选中多行后，每行末尾放一个光标，可批量输入/粘贴 */
    multiCursorLineEnds: () => {
      const r = cm.listSelections()[0];
      if (!r) return 0;
      const from = r.from().line;
      const to = r.to().line;
      if (from === to) return 0;
      const sels = [];
      for (let i = from; i <= to; i += 1) {
        const end = cm.getLine(i).length;
        sels.push({ anchor: { line: i, ch: end }, head: { line: i, ch: end } });
      }
      cm.setSelections(sels);
      return sels.length;
    },
    /**
     * 实时标点检查：把全角标点标红。返回命中个数。
     * 每次重扫先清旧标记，最多 60 处，避免长代码拖慢输入。
     */
    markFullWidth: (on) => {
      if (cm.__fwMarks) { cm.__fwMarks.forEach((mk) => mk.clear()); cm.__fwMarks = []; }
      if (!on) return 0;
      const text = cm.getValue();
      const marks = [];
      FULL_WIDTH_RE.lastIndex = 0;
      let m;
      while ((m = FULL_WIDTH_RE.exec(text)) && marks.length < 60) {
        const before = text.slice(0, m.index);
        const line = before.split(String.fromCharCode(10)).length - 1;
        const ch = m.index - before.lastIndexOf(String.fromCharCode(10)) - 1;
        marks.push(cm.markText({ line, ch }, { line, ch: ch + 1 }, { className: 'cm-fullwidth' }));
      }
      cm.__fwMarks = marks;
      return marks.length;
    },
    setPasteIndent: (on) => { cm.__setPasteIndent(on); return Boolean(on); },
    setFullWidthCheck: (on) => { cm.__setFullWidthCheck(on); return Boolean(on); },
    getTabWidth: () => Number(cm.getOption('tabSize') || 4),
    setTabWidth: (n) => {
      const w = [2, 4, 8].includes(Number(n)) ? Number(n) : 4;
      cm.setOption('tabSize', w);
      cm.setOption('indentUnit', w);
      return w;
    },
    getFontSize: () => Number(cm.getWrapperElement().dataset.fs || 17),
    setFontSize: (px) => {
      const size = Math.max(13, Math.min(26, Number(px) || 17));
      cm.getWrapperElement().dataset.fs = String(size);
      cm.getWrapperElement().style.fontSize = size + 'px';
      cm.refresh();
      return size;
    },
    canUndo: () => cm.historySize().undo > 0,
    canRedo: () => cm.historySize().redo > 0,
    exec: (cmd) => { try { cm.execCommand(cmd); } catch { /* addon 未加载 */ } },
    /** 整理缩进：按大括号层级重排（启发式，不动字符串内的括号含义） */
    format: () => {
      const src = cm.getValue().split('\n');
      let depth = 0;
      const out = src.map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return '';
        const leadingClose = (trimmed.match(/^[}\]]+/) || [''])[0].length;
        if (leadingClose > 0) depth = Math.max(0, depth - leadingClose);
        const text = '    '.repeat(depth) + trimmed.replace(/\s+$/, '');
        const rest = trimmed.slice(leadingClose);
        const open = (rest.match(/[{\[]/g) || []).length;
        const close = (rest.match(/[}\]]/g) || []).length;
        depth = Math.max(0, depth + open - close);
        return text;
      });
      // 用 replaceRange 而不是 setValue：保留撤销历史
      cm.operation(() => {
        cm.replaceRange(out.join('\n'), { line: 0, ch: 0 },
          { line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length });
      });
      cm.focus();
      return out.join('\n');
    },
    /** 跳行（1 起）。返回是否命中 */
    /** 编译错误「第 N 行」点过来时闪一下：只改背景色，不动布局与光标位置之外的东西 */
    flashLine: (n) => {
      const line = Math.max(0, Math.min(cm.lineCount() - 1, Number(n) - 1));
      cm.setCursor({ line, ch: 0 });
      cm.scrollIntoView({ line, ch: 0 }, 80);
      const text = cm.getLine(line);
      const mk = cm.markText({ line, ch: 0 }, { line, ch: Math.max(1, text.length) }, { className: 'cm-flash-line' });
      setTimeout(() => { try { mk.clear(); } catch { /* 文档可能已换 */ } }, 900);
      cm.focus();
    },
    gotoLine: (n) => {
      const line = Math.max(0, Math.min(cm.lineCount() - 1, Number(n) - 1));
      cm.setCursor({ line, ch: 0 });
      cm.scrollIntoView({ line, ch: 0 }, 80);
      cm.focus();
      return line + 1;
    },
    /** 光标状态：行/列（1 起）、选区字符数、总行数 */
    cursorInfo: () => {
      const c = cm.getCursor();
      const sel = cm.getSelection();
      return { line: c.line + 1, col: c.ch + 1, selLen: sel.length, lines: cm.lineCount() };
    },
    destroy: () => {
      const wrapper = cm.getWrapperElement();
      if (wrapper && wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
      host.innerHTML = '';
    },
    /** 编译错误定位：把第 line 行（1 起）标红 */
    markErrorLine(line) {
      clearMarks();
      const total = cm.lineCount();
      if (!line || line < 1 || line > total) return;
      const idx = line - 1;
      cm.addLineClass(idx, 'background', 'err-line');
      cm.addLineClass(idx, 'gutter', 'err-gutter');
      marks.push(idx);
      cm.scrollIntoView({ line: idx, ch: 0 }, 120);
    },
    clearMarks,
  };
}

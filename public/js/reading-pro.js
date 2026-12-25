'use strict';
/**
 * reading-pro.js —— 阅读体验 + 读题界面 + 代码编辑器手感 综合增强（v11）
 *
 * 1. 知识库文章 (#/knowledge/:slug)：
 *    · 吸顶阅读伴侣条：阅读字号微调 (A−/A+)、书刊行宽 (62ch/70ch/82ch)、行距 (标准/舒展)、
 *      专注沉浸阅读模式、文章书签收藏、实时剩余阅读时长 ETA
 *    · 自动提取章节小标题生成吸顶速跳目录
 * 2. 读题界面 (#/level/:slug)：
 *    · 吸顶读题控制条：描述/输入/输出/样例/提示 一键平滑定位并自动展开
 *    · 「🔍 标亮约束」高亮数字范围、10^n、long long、取模等核心审题关键词
 *    · 分栏比例预设 (均衡 / 宽读题 / 宽写码) + 审题 3 步核对勾选
 *    · 每组样例自动挂载「⚖️ 带入 Diff」按钮，一键将期望输出送入工具箱 Diff 对比器
 * 3. 代码编辑器 (.pane-work / .CodeMirror)：
 *    · 底部实时 IDE 状态栏：行/列/选区字数、括号平衡与中文全角标点实时体检灯（点击定位并一键修复）
 *    · 快捷「✨ 整理缩进」、编辑器字号微调与「⛶ 专注写码」全宽切换
 *    · 严格遵守 .pane-work / .CodeMirror 零 backdrop-filter 约束
 */
(function () {
  if (window.__cqReadingProBooted) return;
  window.__cqReadingProBooted = true;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isAdmin = () => !!(document.body && (document.body.classList.contains('admin') || document.body.classList.contains('admin-mode')));
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* ignore */ } };

  function toast(msg) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  // ── 1. 知识库阅读伴侣增强 ────────────────────────────────────────────────
  const BM_KEY = 'cq:read:bookmarks';
  const LEGACY_BM_KEY = 'cq:kb:bookmarks:v1';
  const getBookmarks = () => {
    const out = new Set();
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_BM_KEY) || '[]');
      if (Array.isArray(legacy)) legacy.forEach((s) => { if (s) out.add(String(s)); });
    } catch {}
    try {
      const cur = JSON.parse(localStorage.getItem(BM_KEY) || '[]');
      if (Array.isArray(cur)) cur.forEach((s) => { if (s) out.add(String(s)); });
    } catch {}
    return Array.from(out);
  };

  function enhanceKnowledgeArticle() {
    const art = $('#view .kb-read');
    if (!art || art.dataset.proRead === '1') return;
    art.dataset.proRead = '1';

    const head = art.querySelector('.kb-read-head');
    const story = art.querySelector('.kb-story');
    if (!head || !story) return;

    // 恢复保存的阅读字号、行宽与行距
    let rFs = Math.max(0.85, Math.min(1.3, Number(lsGet('cq:read:fs', '1')) || 1));
    let measure = lsGet('cq:read:measure', 'std');
    let lh = lsGet('cq:read:lh', 'std');
    const applyPrefs = () => {
      art.style.setProperty('--kb-read-fs', rFs.toFixed(2));
      art.dataset.measure = measure;
      art.dataset.lh = lh;
      const lbl = bar.querySelector('[data-rfs-val]');
      if (lbl) lbl.textContent = `${Math.round(rFs * 100)}%`;
      bar.querySelectorAll('[data-rm]').forEach((b) => b.classList.toggle('is-on', b.dataset.rm === measure));
      const lhBtn = bar.querySelector('[data-rlh]');
      if (lhBtn) lhBtn.classList.toggle('is-on', lh === 'airy');
    };

    const slug = (location.hash || '').replace(/^#\/knowledge\//, '').split('?')[0];
    const totalChars = (art.textContent || '').replace(/\s+/g, '').length;
    const attrMins = Number(art.dataset.estMins);
    const estTotalMins = Number.isFinite(attrMins) && attrMins > 0
      ? Math.round(attrMins)
      : Math.max(1, Math.round(totalChars / 550));

    const bar = document.createElement('div');
    bar.className = 'kb-pro-bar';
    bar.innerHTML = `
      <div class="kb-pro-group" role="group" aria-label="阅读排版控制">
        <button type="button" class="kb-pro-btn" data-rfs="-0.06" title="缩小正文">A−</button>
        <span class="kb-pro-eta" data-rfs-val>100%</span>
        <button type="button" class="kb-pro-btn" data-rfs="0.06" title="放大正文">A+</button>
        <button type="button" class="kb-pro-btn" data-rsettings aria-expanded="false" aria-controls="kbProExtra">阅读设置 ▾</button>
      </div>
      <div class="kb-pro-group">
        <span class="kb-pro-eta" data-eta>预计 ${estTotalMins} 分钟</span>
        <button type="button" class="kb-pro-btn" data-zen>🎯 专注阅读</button>
        <button type="button" class="kb-pro-btn" data-bm>☆ 收藏本篇</button>
      </div>
      <div class="kb-pro-extra" id="kbProExtra" hidden>
        <span class="kb-pro-extra-lbl">栏宽</span>
        <button type="button" class="kb-pro-btn" data-rm="compact">紧凑</button>
        <button type="button" class="kb-pro-btn" data-rm="std">标准</button>
        <button type="button" class="kb-pro-btn" data-rm="wide">宽屏</button>
        <span class="kb-pro-extra-sep" aria-hidden="true"></span>
        <button type="button" class="kb-pro-btn" data-rlh title="切换舒展行距">舒展行距</button>
      </div>`;
    head.insertAdjacentElement('afterend', bar);

    // 提取章节小标题生成快捷目录条
    const headings = $$('h2, h3', art).filter((h) => (h.textContent || '').trim().length > 0).slice(0, 10);
    if (headings.length >= 2) {
      const toc = document.createElement('nav');
      toc.className = 'kb-pro-toc';
      toc.setAttribute('aria-label', '本篇目录');
      const lbl = document.createElement('span');
      lbl.className = 'kb-pro-toc-lbl';
      lbl.textContent = '本篇速览';
      toc.appendChild(lbl);
      headings.forEach((h, idx) => {
        if (!h.id) h.id = `kb-sec-${idx}`;
        const a = document.createElement('a');
        a.href = `#${h.id}`;
        a.textContent = (h.textContent || '').trim().slice(0, 18);
        a.addEventListener('click', (e) => {
          e.preventDefault();
          h.scrollIntoView({ behavior: 'smooth', block: 'start' });
          toc.querySelectorAll('a').forEach((x) => x.classList.toggle('is-cur', x === a));
        });
        toc.appendChild(a);
      });
      bar.insertAdjacentElement('afterend', toc);
    }

    const syncBm = () => {
      const list = getBookmarks();
      const on = list.includes(slug);
      const b = bar.querySelector('[data-bm]');
      if (b) { b.textContent = on ? '★ 已收藏' : '☆ 收藏本篇'; b.classList.toggle('is-on', on); }
    };

    bar.addEventListener('click', (e) => {
      const setBtn = e.target.closest('[data-rsettings]');
      if (setBtn) {
        const extra = bar.querySelector('.kb-pro-extra');
        if (extra) {
          const open = extra.hidden;
          extra.hidden = !open;
          setBtn.setAttribute('aria-expanded', String(open));
          setBtn.textContent = open ? '阅读设置 ▴' : '阅读设置 ▾';
        }
        return;
      }
      const fsBtn = e.target.closest('[data-rfs]');
      if (fsBtn) {
        rFs = Math.max(0.85, Math.min(1.3, rFs + Number(fsBtn.dataset.rfs)));
        lsSet('cq:read:fs', rFs.toFixed(2));
        applyPrefs(); return;
      }
      const mBtn = e.target.closest('[data-rm]');
      if (mBtn) { measure = mBtn.dataset.rm; lsSet('cq:read:measure', measure); applyPrefs(); return; }
      if (e.target.closest('[data-rlh]')) {
        lh = lh === 'airy' ? 'std' : 'airy';
        lsSet('cq:read:lh', lh); applyPrefs(); return;
      }
      if (e.target.closest('[data-zen]')) {
        const on = document.body.classList.toggle('kb-zen-read');
        e.target.closest('[data-zen]').classList.toggle('is-on', on);
        toast(on ? '已进入专注阅读（按 Esc 或再点按钮即可退出）' : '已退出专注阅读模式');
        return;
      }
      if (e.target.closest('[data-bm]')) {
        const set = new Set(getBookmarks());
        if (set.has(slug)) { set.delete(slug); toast('已取消本篇收藏'); }
        else { set.add(slug); toast('★ 已加入阅读收藏夹'); }
        lsSet(BM_KEY, JSON.stringify(Array.from(set)));
        syncBm();
      }
    });

    const updateEta = () => {
      if (!document.body.contains(bar)) return;
      const rect = art.getBoundingClientRect();
      const scrolled = Math.max(0, -rect.top);
      const total = Math.max(1, art.scrollHeight - window.innerHeight * 0.7);
      const pct = Math.min(100, Math.round((scrolled / total) * 100));
      const rem = Math.max(0, Math.ceil(estTotalMins * (1 - pct / 100)));
      const eta = bar.querySelector('[data-eta]');
      if (eta) eta.textContent = pct >= 95 ? '✓ 已读完' : `约剩 ${rem} 分钟 · ${pct}%`;
    };
    window.addEventListener('scroll', updateEta, { passive: true });
    document.getElementById('view')?.addEventListener('scroll', updateEta, { passive: true });
    bar.addEventListener('focusin', () => {
      bar.classList.remove('is-auto-hidden');
      document.body.classList.remove('kb-bar-hidden');
    });
    applyPrefs();
    syncBm();
    updateEta();
  }

  /* ── 1b. 阅读设置条下滑自动隐藏（HIG Auto-Hide Dock） ─────────────────────
   * 向下滚动时平滑上滑收起，绝不遮挡正文；向上滚动、回到顶部、
   * 指针自下向上移入顶部唤出带、或键盘聚焦时立即唤出。
   * 仅在知识库阅读页生效；全局监听只绑定一次，路由切换自动适配。 */
  function wireKbProBarAutoHide() {
    if (window.__cqKbBarHideBound) return;
    window.__cqKbBarHideBound = true;
    const view = document.getElementById('view');
    let lastWinY = window.scrollY || 0;
    let lastViewY = view ? view.scrollTop || 0 : 0;
    let lastPointerY = -1;

    const setHidden = (next) => {
      const bar = $('#view .kb-read .kb-pro-bar');
      if (!bar) return;
      bar.classList.toggle('is-auto-hidden', !!next);
      document.body.classList.toggle('kb-bar-hidden', !!next);
    };

    const onScroll = () => {
      const bar = $('#view .kb-read .kb-pro-bar');
      if (!bar) return;
      const wy = window.scrollY || 0;
      const vy = view ? view.scrollTop || 0 : 0;
      const dWin = wy - lastWinY;
      const dView = vy - lastViewY;
      lastWinY = wy;
      lastViewY = vy;
      const delta = Math.abs(dView) >= Math.abs(dWin) ? dView : dWin;
      if (bar.matches(':hover') || bar.contains(document.activeElement)) return;
      if (wy <= 48 && vy <= 48) { setHidden(false); return; }
      if (delta > 6) setHidden(true);
      else if (delta < -6) setHidden(false);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    view?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', (e) => {
      /* 指针自下而上进入顶部唤出带才唤出，避免滚轮下滑时鼠标停在顶部反复显隐 */
      if (lastPointerY > 132 && e.clientY <= 132) setHidden(false);
      lastPointerY = e.clientY;
    }, { passive: true });
    window.addEventListener('hashchange', () => {
      lastWinY = window.scrollY || 0;
      lastViewY = view ? view.scrollTop || 0 : 0;
      setHidden(false);
    });
  }

  // ── 2. 读题界面大幅优化 (#/level/:slug) ──────────────────────────────────
  const NUM_CONSTRAINT_RE = /(-?\b\d+\s*(?:<=|>=|!=|[≤<>=≥])\s*[a-zA-Z_]\w*(?:\s*(?:<=|>=|!=|[≤<>=≥])\s*-?\d+(?:\^\{?\d+\}?|e\d+)?)?|-?\b10\^\{?\d+\}?|-?\b1e\d+|\b\d{4,}\b|\blong\s+long\b|\bMOD\b|取模|取余|正整数|非负整数|不超过|最多|至少)/gi;

  function toggleConstraintHighlight(pane, enable) {
    if (!enable) {
      const parents = new Set();
      pane.querySelectorAll('mark.lv-num-hl').forEach((m) => {
        if (m.parentNode) parents.add(m.parentNode);
        m.replaceWith(document.createTextNode(m.textContent || ''));
      });
      parents.forEach((p) => { try { p.normalize(); } catch {} });
      return;
    }
    const walker = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || p.closest('pre, code, script, style, mark, button, .lv-pro-bar, .lv-spec-strip, .sample')) return NodeFilter.FILTER_REJECT;
        return NUM_CONSTRAINT_RE.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((txt) => {
      NUM_CONSTRAINT_RE.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0, m;
      const val = txt.nodeValue;
      while ((m = NUM_CONSTRAINT_RE.exec(val)) !== null) {
        if (m.index > last) frag.appendChild(document.createTextNode(val.slice(last, m.index)));
        const mk = document.createElement('mark');
        mk.className = 'lv-num-hl';
        mk.textContent = m[0];
        frag.appendChild(mk);
        last = m.index + m[0].length;
      }
      if (last < val.length) frag.appendChild(document.createTextNode(val.slice(last)));
      txt.parentNode.replaceChild(frag, txt);
    });
  }

  function enhanceLevelProblem() {
    const lvPage = $('#view .level-page');
    const prob = lvPage && lvPage.querySelector('.pane-problem');
    if (!lvPage || !prob || prob.dataset.proLv === '1') return;
    prob.dataset.proLv = '1';

    const body = prob.querySelector('.panel-body') || prob.querySelector('.pane-body') || prob;
    const accs = $$('details.acc', body);
    const findAcc = (kw) => accs.find((d) => (d.querySelector('summary')?.textContent || '').includes(kw));

    const hasInputAcc = !!findAcc('输入');
    const hasOutputAcc = !!findAcc('输出');
    const hasSampleAcc = !!findAcc('样例');
    const hasHintAcc = !!findAcc('提示');

    const bar = document.createElement('div');
    bar.className = 'lv-pro-bar';
    bar.innerHTML = `
      <div class="lv-jump-pills" role="navigation" aria-label="题面分区直达">
        <button type="button" class="lv-pill-btn" data-jump="desc">描述</button>
        ${hasInputAcc ? '<button type="button" class="lv-pill-btn" data-jump="输入">输入</button>' : ''}
        ${hasOutputAcc ? '<button type="button" class="lv-pill-btn" data-jump="输出">输出</button>' : ''}
        ${hasSampleAcc ? '<button type="button" class="lv-pill-btn" data-jump="样例">样例</button>' : ''}
        ${hasHintAcc ? '<button type="button" class="lv-pill-btn" data-jump="提示">提示</button>' : ''}
      </div>
      <div class="lv-pro-actions">
        <button type="button" class="lv-pill-btn" data-hl title="高亮数字范围与关键词">🔍 标亮约束</button>
        <button type="button" class="lv-pill-btn" data-split="read" title="读题区加宽 56%">宽读题</button>
        <button type="button" class="lv-pill-btn is-on" data-split="bal" title="均衡分栏">均衡</button>
        <button type="button" class="lv-pill-btn" data-split="code" title="写码区加宽 64%">宽写码</button>
      </div>`;

    const lvSlug = (location.hash.split('?')[0].replace(/^#\/level\//, '') || 'cur');
    const chkKey = 'cq:readchk:' + lvSlug;
    let savedChk = [];
    try { savedChk = JSON.parse(lsGet(chkKey, '[]')) || []; } catch { savedChk = []; }

    const spec = document.createElement('div');
    spec.className = 'lv-spec-strip';
    /* #26 题面顶部固定三行：输入 / 输出 / 限制 —— 从「输入格式与数据范围」「输出格式」提取 */
    const accText = (el, max = 120) => {
      if (!el) return '';
      const t = (el.querySelector('.acc-body')?.textContent || '').replace(/\s+/g, ' ').trim();
      return t.length > max ? t.slice(0, max) + '…' : t;
    };
    const inTxt = accText(findAcc('输入格式'));
    const outTxt = accText(findAcc('输出格式'));
    spec.innerHTML = `
      <div class="lv-spec-row"><b>输入</b><span>${escHtml(inTxt || '见题面描述')}</span></div>
      <div class="lv-spec-row"><b>输出</b><span>${escHtml(outTxt || '见题面描述')}</span></div>
      <div class="lv-spec-row"><b>限制</b><span>时限 1000 ms · 内存 128 MB · C++17</span></div>
      <div class="lv-read-check">
        <label><input type="checkbox" data-rchk="0"${savedChk[0] ? ' checked' : ''}> 审清题意</label>
        <label><input type="checkbox" data-rchk="1"${savedChk[1] ? ' checked' : ''}> 看数据范围</label>
        <label><input type="checkbox" data-rchk="2"${savedChk[2] ? ' checked' : ''}> 核对样例</label>
      </div>`;

    spec.addEventListener('change', (e) => {
      if (!e.target.matches('[data-rchk]')) return;
      const arr = Array.from(spec.querySelectorAll('[data-rchk]')).map((c) => c.checked);
      lsSet(chkKey, JSON.stringify(arr));
      if (arr.every(Boolean)) toast('✓ 审题三步全部就绪，开始写代码吧！');
    });

    body.insertBefore(spec, body.firstChild);
    body.insertBefore(bar, body.firstChild);

    let hlOn = false;
    bar.addEventListener('click', (e) => {
      const jp = e.target.closest('[data-jump]');
      if (jp) {
        const key = jp.dataset.jump;
        if (key === 'desc') {
          const prose = body.querySelector('.prose');
          if (prose) prose.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        const det = findAcc(key);
        if (det) { det.open = true; det.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        return;
      }
      const hlBtn = e.target.closest('[data-hl]');
      if (hlBtn) {
        hlOn = !hlOn;
        hlBtn.classList.toggle('is-on', hlOn);
        toggleConstraintHighlight(body, hlOn);
        toast(hlOn ? '已标亮题目数据范围与关键约束' : '已取消约束高亮');
        return;
      }
      const spBtn = e.target.closest('[data-split]');
      if (spBtn) {
        const mode = spBtn.dataset.split;
        if (mode === 'bal') delete lvPage.dataset.splitPreset;
        else lvPage.dataset.splitPreset = mode;
        bar.querySelectorAll('[data-split]').forEach((b) => b.classList.toggle('is-on', b === spBtn));
      }
    });

    // 样例卡片增加「⚖️ 带入 Diff」按钮
    $$('.sample-grid', body).forEach((grid) => {
      const outBox = grid.querySelectorAll('.sample')[1];
      if (!outBox || outBox.dataset.diffWired === '1') return;
      outBox.dataset.diffWired = '1';
      const h4 = outBox.querySelector('h4');
      const pre = outBox.querySelector('pre');
      if (!h4 || !pre) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lv-sample-diff-btn';
      btn.textContent = '⚖️ 带入 Diff';
      btn.title = '把此期望输出一键填进工具箱 Diff 对比器';
      btn.addEventListener('click', () => {
        const clone = pre.cloneNode(true);
        clone.querySelectorAll('.st-copy-btn, .sample-copy').forEach((n) => n.remove());
        const expText = (clone.textContent || '').replace(/^\n+|\n+$/g, '');
        if (window.CQStudentTools && window.CQStudentTools.openTool) {
          window.CQStudentTools.openTool('text', 'diff');
          setTimeout(() => {
            const ta = document.querySelector('.st-pane[data-st-pane="text"] textarea[data-f="e"]');
            if (ta) { ta.value = expText; ta.dispatchEvent(new Event('input', { bubbles: true })); }
            toast('已将样例期望输出带入 Diff 对比器');
          }, 90);
        }
      });
      h4.appendChild(btn);
    });
  }

  // ── 3. 代码编辑器 IDE 实时状态栏 & 标点体检灯 ────────────────────────────
  const FW_MAP = { '\u3000': ' ', '；': ';', '，': ',', '（': '(', '）': ')', '“': '"', '”': '"', '‘': "'", '’': "'", '：': ':', '！': '!', '【': '[', '】': ']', '｛': '{', '｝': '}', '＝': '=', '＋': '+', '－': '-', '＜': '<', '＞': '>' };
  const FW_RE = /[\u3000；，（）“”‘’：！【】｛｝＝＋－＜＞]/;

  function inspectCodeHealth(code) {
    const lines = code.split('\n');
    let inBlock = false;
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      if (inBlock) {
        const endIdx = line.indexOf('*/');
        if (endIdx < 0) continue;
        line = line.slice(endIdx + 2);
        inBlock = false;
      }
      line = line.replace(/\/\*[\s\S]*?\*\//g, '');
      const blkIdx = line.indexOf('/*');
      if (blkIdx >= 0) { line = line.slice(0, blkIdx); inBlock = true; }
      const noComment = line.replace(/\/\/.*$/, '').replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/'(?:\\.|[^'\\])*'/g, "''");
      const m = noComment.match(FW_RE);
      if (m) {
        const sym = m[0] === '\u3000' ? '全角空格' : m[0];
        return { ok: false, kind: 'fw', line: i, ch: m[0], text: `⚠ 第 ${i + 1} 行发现中文/全角符号「${sym}」（点击一键修复）` };
      }
    }
    let balP = 0, balB = 0, balS = 0;
    let inStr = false, inChar = false;
    for (let i = 0; i < code.length; i++) {
      const c = code[i], prev = code[i - 1];
      if (c === '"' && !inChar && prev !== '\\') inStr = !inStr;
      else if (c === "'" && !inStr && prev !== '\\') inChar = !inChar;
      if (inStr || inChar) continue;
      if (c === '(') balP++; else if (c === ')') balP--;
      else if (c === '{') balB++; else if (c === '}') balB--;
      else if (c === '[') balS++; else if (c === ']') balS--;
    }
    if (balB !== 0) return { ok: false, kind: 'brace', line: 0, text: `⚠ 大括号 { } 不平衡（差 ${balB > 0 ? '+' + balB : balB}）` };
    if (balP !== 0) return { ok: false, kind: 'paren', line: 0, text: `⚠ 小括号 ( ) 不平衡（差 ${balP > 0 ? '+' + balP : balP}）` };
    if (balS !== 0) return { ok: false, kind: 'brack', line: 0, text: `⚠ 方括号 [ ] 不平衡（差 ${balS > 0 ? '+' + balS : balS}）` };
    return { ok: true, text: '✓ 括号平衡 · 标点纯净' };
  }

  function enhanceEditorStatusBar() {
    const work = $('#view .pane-work');
    const host = work && work.querySelector('.editor-host');
    if (!work || !host || host.dataset.proEd === '1') return;
    const cmWrap = host.querySelector('.CodeMirror');
    const cm = cmWrap && cmWrap.CodeMirror;
    if (!cm) return;
    host.dataset.proEd = '1';

    const bar = document.createElement('div');
    bar.className = 'ed-pro-status';
    bar.innerHTML = `
      <div class="ed-pro-status-left">
        <span data-pos>行 1, 列 1</span>
        <span data-sel></span>
        <span>C++17 · UTF-8</span>
        <button type="button" class="ed-health-pill is-ok" data-health>✓ 括号平衡 · 标点纯净</button>
      </div>
      <div class="ed-pro-status-right">
        <button type="button" class="ed-pro-mini-btn" data-ed-fmt title="智能整理缩进与空行">✨ 整理缩进</button>
        <button type="button" class="ed-pro-mini-btn" data-ed-fs="-1" title="缩小代码字号">A−</button>
        <button type="button" class="ed-pro-mini-btn" data-ed-fs="1" title="放大代码字号">A+</button>
        <button type="button" class="ed-pro-mini-btn" data-ed-zen title="全宽专注写码">⛶ 专注写码</button>
      </div>`;
    host.insertAdjacentElement('afterend', bar);

    let activeLineHandle = null;
    let lastHealth = { ok: true };
    let edFontPx = Number(lsGet('cq:ed:fs', '16')) || 16;
    cmWrap.style.fontSize = `${edFontPx}px`;

    const syncCursor = () => {
      const cur = cm.getCursor();
      const posEl = bar.querySelector('[data-pos]');
      if (posEl) posEl.textContent = `行 ${cur.line + 1}, 列 ${cur.ch + 1}`;
      const sel = cm.getSelection() || '';
      const selEl = bar.querySelector('[data-sel]');
      if (selEl) selEl.textContent = sel.length ? `已选 ${sel.length} 字` : '';

      if (activeLineHandle) cm.removeLineClass(activeLineHandle, 'background', 'ed-active-line');
      activeLineHandle = cm.getLineHandle(cur.line);
      if (activeLineHandle) cm.addLineClass(activeLineHandle, 'background', 'ed-active-line');
    };

    let healthTimer = 0;
    const syncHealth = () => {
      clearTimeout(healthTimer);
      healthTimer = setTimeout(() => {
        lastHealth = inspectCodeHealth(cm.getValue());
        const pill = bar.querySelector('[data-health]');
        if (!pill) return;
        pill.textContent = lastHealth.text;
        pill.className = `ed-health-pill ${lastHealth.ok ? 'is-ok' : 'is-warn'}`;
      }, 220);
    };

    cm.on('cursorActivity', syncCursor);
    cm.on('change', syncHealth);

    bar.addEventListener('click', (e) => {
      if (e.target.closest('[data-health]')) {
        if (!lastHealth.ok && lastHealth.kind === 'fw') {
          let code = cm.getValue();
          code = code.split('\n').map((line) => {
            const idx = line.indexOf('//');
            const head = idx >= 0 ? line.slice(0, idx) : line;
            const tail = idx >= 0 ? line.slice(idx) : '';
            let fixed = head;
            Object.entries(FW_MAP).forEach(([k, v]) => { fixed = fixed.split(k).join(v); });
            return fixed + tail;
          }).join('\n');
          const lastLn = cm.lastLine();
          cm.replaceRange(code, { line: 0, ch: 0 }, { line: lastLn, ch: cm.getLine(lastLn).length });
          cm.setCursor({ line: lastHealth.line, ch: 0 });
          cm.focus();
          toast('已自动修复代码中的中文/全角标点（支持 Ctrl+Z 撤销）');
          syncHealth();
        }
        return;
      }
      if (e.target.closest('[data-ed-fmt]')) {
        const lines = cm.getValue().split('\n');
        let depth = 0;
        const formatted = lines.map((l) => {
          const tr = l.trim();
          if (!tr) return '';
          if (/^[}\])]/.test(tr)) depth = Math.max(0, depth - 1);
          const out = '    '.repeat(depth) + tr;
          const open = (tr.match(/\{/g) || []).length;
          const close = (tr.match(/\}/g) || []).length;
          if (open > close) depth += (open - close);
          else if (close > open && !/^\}/.test(tr)) depth = Math.max(0, depth - (close - open));
          return out;
        }).join('\n');
        const lastLn = cm.lastLine();
        cm.replaceRange(formatted, { line: 0, ch: 0 }, { line: lastLn, ch: cm.getLine(lastLn).length });
        cm.focus();
        toast('✨ 已自动整理 C++ 缩进（支持 Ctrl+Z 撤销）');
        return;
      }
      const fsBtn = e.target.closest('[data-ed-fs]');
      if (fsBtn) {
        edFontPx = Math.max(13, Math.min(24, edFontPx + Number(fsBtn.dataset.edFs)));
        lsSet('cq:ed:fs', String(edFontPx));
        cmWrap.style.fontSize = `${edFontPx}px`;
        cm.refresh();
        return;
      }
      const zenBtn = e.target.closest('[data-ed-zen]');
      if (zenBtn) {
        const lvPage = $('#view .level-page');
        if (!lvPage) return;
        const on = lvPage.dataset.zenCode !== '1';
        if (on) lvPage.dataset.zenCode = '1'; else delete lvPage.dataset.zenCode;
        zenBtn.classList.toggle('is-on', on);
        zenBtn.textContent = on ? '↙ 退出全宽' : '⛶ 专注写码';
        setTimeout(() => cm.refresh(), 60);
      }
    });

    syncCursor();
    syncHealth();
    setTimeout(() => cm.refresh(), 50);
  }

  // ── 4. 答题极简模式开关（「⚙ 辅助」） ────────────────────────────────────
  let lastLevelSlug = '';
  function wireLevelCleanMode() {
    const hash = location.hash || '';
    if (!hash.startsWith('#/level/')) {
      lastLevelSlug = '';
      document.body.classList.remove('lv-aux-on');
      return;
    }
    if (hash !== lastLevelSlug) {
      lastLevelSlug = hash;
      const savedAux = lsGet('cq:lv-aux-on', '0') === '1';
      document.body.classList.toggle('lv-aux-on', savedAux);
    }
    const head = $('#view .level-head');
    if (!head || head.dataset.auxWired === '1') return;
    head.dataset.auxWired = '1';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'lvAuxToggle';
    btn.className = 'btn btn-ghost btn-sm lv-aux-toggle';
    const syncLabel = () => {
      const on = document.body.classList.contains('lv-aux-on');
      btn.textContent = on ? '✕ 收起辅助' : '⚙ 辅助';
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? '收起辅助栏，只保留题目和答题框' : '展开读题工具、编辑栏与右侧工具箱';
    };
    syncLabel();
    btn.addEventListener('click', () => {
      const nextOn = document.body.classList.toggle('lv-aux-on');
      lsSet('cq:lv-aux-on', nextOn ? '1' : '0');
      syncLabel();
      setTimeout(() => {
        const cm = document.querySelector('#view .editor-host .CodeMirror')?.CodeMirror;
        if (cm) cm.refresh();
      }, 50);
    });
    head.appendChild(btn);
  }

  // ── 5. 路由与视图变更自动挂载 ────────────────────────────────────────────
  function scan() {
    if (isAdmin()) return;
    if (!(location.hash || '').startsWith('#/knowledge/')) {
      document.body.classList.remove('kb-zen-read');
    }
    wireLevelCleanMode();
    enhanceKnowledgeArticle();
    enhanceLevelProblem();
    enhanceEditorStatusBar();
  }

  function boot() {
    if (!document.body || isAdmin()) return;
    wireKbProBarAutoHide();
    const view = document.getElementById('view');
    if (view) {
      new MutationObserver(() => setTimeout(scan, 60)).observe(view, { childList: true, subtree: true });
    }
    window.addEventListener('hashchange', () => setTimeout(scan, 150));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('kb-zen-read')) {
        document.body.classList.remove('kb-zen-read');
        const zb = document.querySelector('[data-zen]');
        if (zb) zb.classList.remove('is-on');
        toast('已退出专注阅读模式');
      }
    });
    setTimeout(scan, 160);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

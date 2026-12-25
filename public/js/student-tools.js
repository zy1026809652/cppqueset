'use strict';
/**
 * student-tools.js —— 全站学生工具栏与 2 栏液态玻璃工作台宿主（全皮肤通用）
 *
 * 汇总挂载：
 *   · 全皮肤右侧悬浮学生工具栏 (.st-edge-bar，支持一键折叠胶囊)
 *   · ⌘K 全站 Spotlight 搜索（覆盖页面、80 模板、128 工具、关卡、考级真题、皮肤、错题）
 *   · 80 个 C++ 竞赛与课程实战代码模板（CQCppTemplates）
 *   · 4 大工具版块 × 32 个实用工具 = 128 个实时交互工具（CQToolsMath/Text/Visual/Study）
 *   · 阅读进度条 / 返回顶部 / 左下角番茄迷你胶囊 / <pre> 代码块一键复制
 */
(function () {
  if (window.__cqStudentToolsBooted) return;
  window.__cqStudentToolsBooted = true;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const isAdmin = () => !!(document.body && (document.body.classList.contains('admin') || document.body.classList.contains('admin-mode')));
  const isAuthPage = () => {
    const h = location.hash || '';
    return h.startsWith('#/login') || h.startsWith('#/password');
  };
  const reduceMotion = () => {
    try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  };

  function lsGet(k, fb) {
    try { const raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : fb; } catch { return fb; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 隐私模式忽略 */ }
  }
  function showToast(msg) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }
  function fallbackCopy(text, okMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(okMsg);
    } catch { showToast('复制失败，请手动选中复制'); }
  }
  function copyText(text, okMsg = '已复制到剪贴板') {
    const s = String(text ?? '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(s).then(() => showToast(okMsg)).catch(() => fallbackCopy(s, okMsg));
    } else fallbackCopy(s, okMsg);
  }
  function kv(rows) {
    return rows.map(([k, v]) => `<div class="st-bit-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  }

  // ── 汇总 4 大工具版块（每版块 32 个，共 128 个） ─────────────────────────
  const SECTION_KEYS = ['math', 'text', 'visual', 'study'];
  function getSectionTools(tabKey) {
    if (tabKey === 'math') return Array.isArray(window.CQToolsMath) ? window.CQToolsMath : [];
    if (tabKey === 'text') return Array.isArray(window.CQToolsText) ? window.CQToolsText : [];
    if (tabKey === 'visual') return Array.isArray(window.CQToolsVisual) ? window.CQToolsVisual : [];
    if (tabKey === 'study') return Array.isArray(window.CQToolsStudy) ? window.CQToolsStudy : [];
    return [];
  }
  function getAllTools() {
    return SECTION_KEYS.flatMap((k) => getSectionTools(k));
  }
  function getTemplates() {
    return Array.isArray(window.CQCppTemplates) ? window.CQCppTemplates : [];
  }

  // ── 持久化与全局番茄钟引擎（跨工具/关窗后台持续运行） ────────────────────
  const POMO_KEY = 'cq:pomo:v1';
  const NOTES_KEY = 'cq:notes:v1';
  const TPL_FAV_KEY = 'cq:tpl:favs:v1';
  const TOOL_FAV_KEY = 'cq:tool:favs:v1';
  const EDGE_COLLAPSE_KEY = 'cq:stbar:collapsed';
  const todayIso = () => new Date().toISOString().slice(0, 10);

  const POMO_RUN_KEY = 'cq:pomo:run:v1';
  let pomoSec = 25 * 60;
  let pomoTotalSec = 25 * 60;
  let pomoRunning = false;
  let pomoEndAt = 0;
  let pomoIv = 0;
  const pomoSubs = new Set();

  function savePomoRun() {
    try {
      sessionStorage.setItem(POMO_RUN_KEY, JSON.stringify({
        running: pomoRunning, endAt: pomoEndAt, sec: pomoSec, total: pomoTotalSec,
      }));
    } catch {}
  }
  function tickPomo() {
    if (!pomoRunning || !pomoEndAt) return;
    pomoSec = Math.max(0, Math.ceil((pomoEndAt - Date.now()) / 1000));
    if (pomoSec <= 0) {
      clearInterval(pomoIv); pomoRunning = false; pomoEndAt = 0;
      const minsDone = Math.max(1, Math.round(pomoTotalSec / 60));
      const st = loadPomoStats();
      lsSet(POMO_KEY, { date: todayIso(), count: st.count + 1, mins: st.mins + minsDone });
      playGentleBell();
      showToast(`🍅 完成一轮 ${minsDone} 分钟专注学习！`);
    }
    savePomoRun();
    notifyPomo();
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(POMO_RUN_KEY) || 'null');
    if (saved && saved.total > 0) {
      pomoTotalSec = saved.total;
      if (saved.running && saved.endAt > Date.now()) {
        pomoRunning = true;
        pomoEndAt = saved.endAt;
        pomoSec = Math.max(1, Math.ceil((pomoEndAt - Date.now()) / 1000));
        pomoIv = setInterval(tickPomo, 1000);
      } else if (saved.sec > 0 && saved.sec < saved.total) {
        pomoSec = saved.sec;
      }
    }
  } catch {}
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pomoRunning) tickPomo(); });

  function loadPomoStats() {
    const d = lsGet(POMO_KEY, { date: todayIso(), count: 0, mins: 0 });
    return d.date !== todayIso() ? { date: todayIso(), count: 0, mins: 0 } : d;
  }
  function playGentleBell() {
    return; // 2026-12-18 全站永久静音
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      [587.33, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = freq;
        const t = ctx.currentTime + i * 0.14;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.11, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.48);
      });
    } catch { /* ignore */ }
  }
  function fmtClock(sec) {
    const m = Math.floor(Math.max(0, sec) / 60), s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  let progBar = null, topBtn = null, pomoPill = null, edgeBar = null, modalVeil = null;
  function notifyPomo() {
    if (pomoPill) {
      const show = !isAdmin() && (pomoRunning || (pomoSec > 0 && pomoSec < pomoTotalSec));
      pomoPill.hidden = !show;
      if (show) pomoPill.textContent = `🍅 ${fmtClock(pomoSec)}`;
    }
    pomoSubs.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  }
  const pomoEngine = {
    getState: () => ({ sec: pomoSec, total: pomoTotalSec, running: pomoRunning, clock: fmtClock(pomoSec), stats: loadPomoStats() }),
    subscribe: (fn) => { pomoSubs.add(fn); return () => pomoSubs.delete(fn); },
    setMinutes: (mins) => { clearInterval(pomoIv); pomoRunning = false; pomoEndAt = 0; pomoTotalSec = mins * 60; pomoSec = pomoTotalSec; savePomoRun(); notifyPomo(); },
    reset: () => { clearInterval(pomoIv); pomoRunning = false; pomoEndAt = 0; pomoSec = pomoTotalSec; savePomoRun(); notifyPomo(); },
    toggle: () => {
      if (pomoRunning) {
        tickPomo();
        clearInterval(pomoIv); pomoRunning = false; pomoEndAt = 0; savePomoRun(); notifyPomo(); return;
      }
      if (pomoSec <= 0) pomoSec = pomoTotalSec;
      pomoRunning = true;
      pomoEndAt = Date.now() + pomoSec * 1000;
      savePomoRun();
      notifyPomo();
      pomoIv = setInterval(tickPomo, 1000);
    },
  };

  // 工具套件共享上下文
  const kit = { esc, copyText, showToast, lsGet, lsSet, kv, pomo: pomoEngine, closeModal: () => closeModal() };

  // ── 缓存站内关卡与考级数据 ────────────────────────────────────────────────
  let cachedLevels = null, cachedGesp = null, loadingCatalog = false;
  async function ensureCatalog() {
    if ((cachedLevels && cachedGesp) || loadingCatalog) return;
    loadingCatalog = true;
    try {
      const [lv, gp] = await Promise.all([
        fetch('/api/levels', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/gesp', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (lv && Array.isArray(lv.levels)) cachedLevels = lv.levels;
      if (gp && Array.isArray(gp.grades)) {
        const list = [];
        gp.grades.forEach((g) => (g.problems || []).forEach((p) => list.push({ ...p, gradeTitle: g.title })));
        cachedGesp = list;
      }
    } finally {
      loadingCatalog = false;
      renderSearchResults();
    }
  }

  // ── 1. 阅读进度、回顶、代码块复制、右侧悬浮学生工具栏 ───────────────────
  function activeScroller() {
    if (document.documentElement.dataset.skin === 'sk-desktop'
      && document.documentElement.classList.contains('dsk-shell-on')) {
      const v = document.getElementById('view');
      if (v && v.scrollHeight > v.clientHeight + 20) return v;
    }
    return null;
  }
  function updateScrollUi() {
    if (isAdmin()) {
      if (progBar) progBar.style.width = '0%';
      if (topBtn) topBtn.hidden = true;
      return;
    }
    const sc = activeScroller();
    let st = 0, max = 0;
    if (sc) { st = sc.scrollTop; max = Math.max(0, sc.scrollHeight - sc.clientHeight); }
    else { const doc = document.documentElement; st = window.scrollY || doc.scrollTop || 0; max = Math.max(0, doc.scrollHeight - window.innerHeight); }
    const pct = max > 20 ? Math.min(100, Math.max(0, (st / max) * 100)) : 0;
    if (progBar) progBar.style.width = pct.toFixed(1) + '%';
    if (topBtn) topBtn.hidden = st < 260;
  }
  function scrollBackTop() {
    const sc = activeScroller(), beh = reduceMotion() ? 'auto' : 'smooth';
    if (sc) sc.scrollTo({ top: 0, behavior: beh }); else window.scrollTo({ top: 0, behavior: beh });
  }
  function syncEdgeBarVisibility() {
    if (!edgeBar) return;
    const czOpen = !!document.querySelector('.cz.is-open, .cz-panel.is-open');
    const topbar = document.getElementById('topbar');
    const deskOn = document.documentElement.classList.contains('dsk-shell-on');
    const loggedIn = deskOn || (topbar && !topbar.hidden) || !!document.body.dataset.role;
    edgeBar.hidden = isAdmin() || isAuthPage() || !loggedIn || czOpen;
    if (!edgeBar.hidden && document.body.classList.contains('is-level') && window.innerWidth < 1480 && !edgeBar.dataset.userToggled) {
      edgeBar.classList.add('is-collapsed');
    }
  }
  function setEdgeCollapsed(collapsed) {
    if (!edgeBar) return;
    edgeBar.classList.toggle('is-collapsed', !!collapsed);
    lsSet(EDGE_COLLAPSE_KEY, !!collapsed);
    const tgl = edgeBar.querySelector('[data-edge-toggle]');
    if (tgl) {
      tgl.setAttribute('aria-expanded', String(!collapsed));
      tgl.title = collapsed ? `展开学生工具栏 (80模板+${getAllTools().length}工具)` : '收起工具栏为迷你胶囊';
    }
  }
  function mountEdgeBar() {
    if (edgeBar) return;
    edgeBar = document.createElement('aside');
    edgeBar.id = 'stEdgeBar';
    edgeBar.className = 'st-edge-bar';
    edgeBar.setAttribute('role', 'toolbar');
    edgeBar.setAttribute('aria-label', '学生快捷工具栏');
    edgeBar.innerHTML = `
      <button type="button" class="st-edge-toggle" data-edge-toggle aria-label="展开或收起学生工具栏">
        <span class="st-edge-pill-ico" aria-hidden="true">🧰</span>
        <span class="st-edge-arrow" aria-hidden="true">›</span>
      </button>
      <div class="st-edge-list">
        <button type="button" class="st-edge-btn" data-edge-tab="search" title="⌘K 全站搜索">
          <span class="st-edge-ico" aria-hidden="true">⌘</span><span>搜索</span>
        </button>
        <button type="button" class="st-edge-btn" data-edge-tab="templates" title="80 个 C++ 竞赛与课程代码模板">
          <span class="st-edge-ico" aria-hidden="true">{}</span><span>80模板</span>
        </button>
        <button type="button" class="st-edge-btn" data-edge-tab="math" title="32 个计算与数论工具">
          <span class="st-edge-ico" aria-hidden="true">∑</span><span>数论32</span>
        </button>
        <button type="button" class="st-edge-btn" data-edge-tab="text" title="32 个调试与文本工具">
          <span class="st-edge-ico" aria-hidden="true">⚙</span><span>调试32</span>
        </button>
        <button type="button" class="st-edge-btn" data-edge-tab="visual" title="32 个算法可视化模拟器">
          <span class="st-edge-ico" aria-hidden="true">◈</span><span>可视32</span>
        </button>
        <button type="button" class="st-edge-btn" data-edge-tab="study" title="32 个效率与考前备考工具">
          <span class="st-edge-ico" aria-hidden="true">🍅</span><span>备考32</span>
        </button>
      </div>`;
    document.body.appendChild(edgeBar);
    const saved = lsGet(EDGE_COLLAPSE_KEY, null);
    setEdgeCollapsed(saved === null ? window.innerWidth <= 960 : Boolean(saved));
    edgeBar.addEventListener('click', (e) => {
      if (e.target.closest('[data-edge-toggle]')) { edgeBar.dataset.userToggled = '1'; setEdgeCollapsed(!edgeBar.classList.contains('is-collapsed')); return; }
      const btn = e.target.closest('[data-edge-tab]');
      if (btn) openModal(btn.dataset.edgeTab);
    });
    syncEdgeBarVisibility();
  }
  function enhancePreCopyButtons() {
    if (isAdmin()) return;
    const view = document.getElementById('view');
    if (!view) return;
    view.querySelectorAll('pre').forEach((pre) => {
      if (pre.dataset.stCopy === '1' || pre.closest('.CodeMirror, .cm-editor, .ad-code-viewer, .sub-card')) return;
      if (!(pre.textContent || '').trim()) return;
      pre.dataset.stCopy = '1';
      if (getComputedStyle(pre).position === 'static') pre.style.position = 'relative';
      const btn = document.createElement('button');
      if (pre.closest('.kb-code-wrap')) return;
      btn.type = 'button'; btn.className = 'st-copy-btn'; btn.textContent = '复制'; btn.title = '复制代码 / 样例文本';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const clone = pre.cloneNode(true);
        clone.querySelectorAll('.st-copy-btn, .sample-copy').forEach((n) => n.remove());
        const rawText = (clone.textContent || '').replace(/^\n+|\n+$/g, '');
        copyText(rawText, '已复制代码块');
        btn.textContent = '已复制'; clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = '复制'; }, 1200);
      });
      pre.appendChild(btn);
    });
  }

  // ── 2. 模态工作台状态（2 栏结构：左侧 32 工具目录 + 右侧实时工作区） ─────
  let activeTab = 'search';
  let activeTplCat = '全部';
  const activeToolByTab = { math: 'radix', text: 'ascii', visual: 'graph', study: 'pomo' };
  let activeCleanup = null;
  let cursorIdx = 0;
  let currentSearchMatches = [];

  function runCleanup() {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch { /* ignore */ }
    }
    activeCleanup = null;
  }

  let mainDupArm = '';
  let mainDupTimer = 0;
  function insertCodeIntoEditor(code) {
    if (document.body.classList.contains('is-hw-exam')) {
      showToast('作业模式下已禁用模板插入，请手动编写代码');
      return false;
    }
    const cmWrap = document.querySelector('.pane-work .CodeMirror, .CodeMirror');
    const ta = document.querySelector('.pane-work .editor-host textarea, .pane-work .editor-fallback textarea, #codeEditor');
    const curVal = (cmWrap && cmWrap.CodeMirror && typeof cmWrap.CodeMirror.getValue === 'function')
      ? cmWrap.CodeMirror.getValue()
      : (ta ? ta.value : '');
    if (/\bint\s+main\s*\(/.test(code) && /\bint\s+main\s*\(/.test(curVal)) {
      const sig = code.slice(0, 48);
      if (mainDupArm !== sig) {
        mainDupArm = sig;
        clearTimeout(mainDupTimer);
        mainDupTimer = setTimeout(() => { mainDupArm = ''; }, 4000);
        showToast('当前编辑器里已经有 int main()，直接插入会导致编译重定义！再点一次确认插入，或点「复制」按需粘贴');
        return false;
      }
      clearTimeout(mainDupTimer);
      mainDupArm = '';
    }
    if (cmWrap && cmWrap.CodeMirror && typeof cmWrap.CodeMirror.replaceSelection === 'function') {
      cmWrap.CodeMirror.replaceSelection(code + '\n');
      cmWrap.CodeMirror.focus();
      closeModal();
      showToast('已插入到当前代码编辑器');
      return true;
    }
    if (ta) {
      const s = ta.selectionStart || 0, e = ta.selectionEnd || 0;
      ta.value = ta.value.slice(0, s) + code + '\n' + ta.value.slice(e);
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      closeModal();
      showToast('已插入到当前代码编辑器');
      return true;
    }
    copyText(code, '未处于做题页，已复制代码到剪贴板');
    return false;
  }

  function renderTemplatesPane(focusId) {
    const tpls = getTemplates();
    const catsWrap = $('#stTplCats'), grid = $('#stTplGrid'), countEl = $('#stTplCount');
    if (!grid) return;
    const favs = new Set(lsGet(TPL_FAV_KEY, []));
    const cats = ['全部', '⭐ 收藏'];
    tpls.forEach((t) => { if (!cats.includes(t.cat)) cats.push(t.cat); });
    if (catsWrap) {
      catsWrap.innerHTML = cats.map((c) => {
        const cnt = c === '全部' ? tpls.length : (c === '⭐ 收藏' ? favs.size : tpls.filter((x) => x.cat === c).length);
        return `<button type="button" class="st-tab${activeTplCat === c ? ' is-on' : ''}" data-tpl-cat="${esc(c)}">${esc(c)} <em>${cnt}</em></button>`;
      }).join('');
    }
    if (focusId) {
      const inp = $('#stTplSearch');
      if (inp && inp.value) inp.value = '';
    }
    const q = String($('#stTplSearch')?.value || '').trim().toLowerCase();
    const isHwExam = document.body.classList.contains('is-hw-exam');
    const shown = tpls.filter((t) => {
      if (activeTplCat === '⭐ 收藏' && !favs.has(t.id)) return false;
      if (activeTplCat !== '全部' && activeTplCat !== '⭐ 收藏' && t.cat !== activeTplCat) return false;
      return !q || (`${t.title} ${t.cat} ${t.level} ${t.note} ${t.code}`).toLowerCase().includes(q);
    });
    if (countEl) countEl.textContent = `共 ${tpls.length} 个模板 · 当前显示 ${shown.length} 个`;
    grid.innerHTML = shown.length
      ? shown.map((it) => {
        const fav = favs.has(it.id);
        return `<article class="st-snippet" data-tpl-id="${esc(it.id)}">
          <div class="st-snippet-head">
            <div class="st-snippet-title"><b>${esc(it.title)}</b><div class="st-badges"><span class="st-tag">${esc(it.cat)}</span><span class="st-tag st-tag-lvl">${esc(it.level)}</span></div></div>
            <div class="st-snippet-acts">
              <button type="button" class="btn btn-sm btn-ghost${fav ? ' is-fav' : ''}" data-tpl-fav="${esc(it.id)}" title="收藏">${fav ? '★' : '☆'}</button>
              <button type="button" class="btn btn-sm" data-tpl-copy="${esc(it.id)}">复制</button>
              <button type="button" class="btn btn-sm btn-primary" data-tpl-ins="${esc(it.id)}"${isHwExam ? ' disabled title="作业模式下已禁用模板插入"' : ''}>${isHwExam ? '作业禁用' : '插入编辑器'}</button>
            </div>
          </div>
          <p>${esc(it.note)}</p>
          <pre><code>${esc(it.code)}</code></pre>
        </article>`;
      }).join('')
      : '<p class="st-empty">没有符合条件的代码模板，试试清空搜索词。</p>';
    if (focusId) {
      const target = grid.querySelector(`[data-tpl-id="${CSS.escape(focusId)}"]`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // ── 2 栏工具版块渲染（math / text / visual / study） ──────────────────────
  function renderWorkbench(tabKey, toolId) {
    const pane = modalVeil?.querySelector(`.st-pane[data-st-pane="${tabKey}"]`);
    if (!pane) return;
    const tools = getSectionTools(tabKey);
    if (!tools.length) return;
    const chosenId = (toolId && tools.some((t) => t.id === toolId)) ? toolId : (tools.some((t) => t.id === activeToolByTab[tabKey]) ? activeToolByTab[tabKey] : tools[0].id);
    activeToolByTab[tabKey] = chosenId;

    const railList = pane.querySelector('[data-rail-list]');
    const railInp = pane.querySelector('[data-rail-q]');
    if (toolId && railInp && railInp.value) railInp.value = '';
    const q = String(railInp?.value || '').trim().toLowerCase();
    const favs = new Set(lsGet(TOOL_FAV_KEY, []));
    const filtered = q ? tools.filter((t) => (`${t.label} ${t.group} ${t.desc} ${t.id}`).toLowerCase().includes(q)) : tools;

    // 按 group 分组渲染左侧目录
    const groups = [];
    const byGroup = new Map();
    filtered.forEach((t) => {
      const g = t.group || '常用工具';
      if (!byGroup.has(g)) { byGroup.set(g, []); groups.push(g); }
      byGroup.get(g).push(t);
    });
    if (railList) {
      railList.innerHTML = groups.length
        ? groups.map((g) => `<div class="st-rail-group">${esc(g)} (${byGroup.get(g).length})</div>`
          + byGroup.get(g).map((t) => {
            const on = t.id === chosenId;
            return `<button type="button" class="st-rail-item${on ? ' is-on' : ''}" data-pick-tool="${esc(t.id)}" data-pick-tab="${esc(tabKey)}">
              <span class="st-rail-label">${esc(t.label)}</span>
              ${favs.has(t.id) ? '<i class="st-rail-star" aria-hidden="true">★</i>' : ''}
            </button>`;
          }).join('')).join('')
        : '<p class="st-empty" style="padding:14px 6px;font-size:12px;">未找到匹配工具</p>';
    }

    const tool = tools.find((t) => t.id === chosenId) || tools[0];
    const head = pane.querySelector('[data-stage-head]');
    const body = pane.querySelector('[data-stage-body]');
    if (!tool || !body) return;

    runCleanup();
    if (head) {
      const isFav = favs.has(tool.id);
      head.innerHTML = `
        <div class="st-stage-meta">
          <div class="st-inline-row" style="gap:8px;">
            <h3>${esc(tool.label)}</h3>
            <span class="st-tag">${esc(tool.group || '')}</span>
          </div>
          <p>${esc(tool.desc || '')}</p>
        </div>
        <button type="button" class="btn btn-sm btn-ghost${isFav ? ' is-fav' : ''}" data-tool-fav="${esc(tool.id)}" data-fav-tab="${esc(tabKey)}">${isFav ? '★ 已收藏' : '☆ 收藏'}</button>`;
    }
    body.innerHTML = '';
    try {
      const clean = tool.render(body, kit);
      if (typeof clean === 'function') activeCleanup = clean;
    } catch (err) {
      body.innerHTML = `<div class="st-card"><b>工具加载异常</b><p class="st-muted">${esc(err.message)}</p></div>`;
    }
  }

  function applyQuickSkin(skinId) {
    document.documentElement.dataset.skin = skinId;
    try {
      const raw = JSON.parse(localStorage.getItem('cq:custom') || '{}');
      raw.skin = skinId;
      localStorage.setItem('cq:custom', JSON.stringify(raw));
    } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('skinchanged', { detail: { skin: skinId } }));
    window.dispatchEvent(new CustomEvent('themechange', { detail: { skin: skinId } }));
    showToast(`已切换外观皮肤：${skinId}`);
    closeModal();
  }

  function buildSearchItems() {
    const items = [
      { title: '知识库', desc: '分章节阅读故事与算法原理', tag: '页面', act: () => { location.hash = '#/knowledge'; closeModal(); } },
      { title: '关卡地图', desc: '一课一关，逐关编写 C++ 代码点亮进度', tag: '页面', act: () => { location.hash = '#/map'; closeModal(); } },
      { title: '考级刷题', desc: 'CCF GESP C++ 1–8 级历年真题', tag: '页面', act: () => { location.hash = '#/gesp'; closeModal(); } },
      { title: '我的进度', desc: '查看个人通关统计、成就徽章与报告', tag: '页面', act: () => { location.hash = '#/progress'; closeModal(); } },
      { title: '老师留言箱', desc: '查看老师发来的留言与批改反馈', tag: '沟通', act: () => { closeModal(); window.CQStudentInbox?.open?.('messages'); } },
      { title: '班级作业', desc: '查看作业截止日期、选择题与阅读计时任务', tag: '作业', act: () => { closeModal(); window.CQStudentInbox?.open?.('homework'); } },
      { title: '趣味娱乐菜单', desc: '礼花、小彩蛋等趣味功能', tag: '趣味', act: () => { closeModal(); document.getElementById('btn-fun-menu')?.click(); } },
      { title: '积分商城', desc: '兑换皮肤外观、光标与拖尾特效', tag: '外观', act: () => { closeModal(); (document.getElementById('dskMbPoints') || document.getElementById('btn-customize'))?.click(); } },
      { title: '80 个 C++ 实战代码模板库', desc: '10 大算法与 STL 分类 · 搜索、收藏与一键插入编辑器', tag: '模板库', act: () => switchModalTab('templates') },
      { title: '切换皮肤：桌面 Desktop (桌面玻璃)', desc: '全像素液态玻璃窗口 + 菜单栏 + 程序坞', tag: '皮肤', act: () => applyQuickSkin('sk-desktop') },
      { title: '切换皮肤：洞窟飞天 (敦煌壁画)', desc: '暖金洞窟天光束 + 飞天丝带琉璃', tag: '皮肤', act: () => applyQuickSkin('sk-dunhuang') },
      { title: '切换皮肤：极光帷幕 (北境极光)', desc: '翡翠极紫光幕 + 冰晶微星棱镜', tag: '皮肤', act: () => applyQuickSkin('sk-aurora-veil') },
      { title: '切换浅色 / 深色主题', desc: '立即翻转全局明亮与暗夜模式', tag: '主题', act: () => { document.getElementById('btn-theme')?.click(); closeModal(); } },
    ];
    getAllTools().forEach((t) => {
      items.push({ title: t.label, desc: `${t.group} · ${t.desc}`, tag: '工具', act: () => openTool(t.tab, t.id) });
    });
    getTemplates().forEach((t) => {
      items.push({ title: `模板 · ${t.title}`, desc: `${t.cat} (${t.level}) · ${t.note}`, tag: '模板', act: () => { activeTplCat = '全部'; switchModalTab('templates', t.id); } });
    });
    if (Array.isArray(cachedLevels)) {
      cachedLevels.forEach((l) => items.push({ title: `#${String(l.orderIndex || '').padStart(2, '0')} · ${l.title}`, desc: `${l.section || '主线关卡'} · 前往写代码`, tag: '关卡', act: () => { location.hash = `#/level/${l.slug}`; closeModal(); } }));
    }
    if (Array.isArray(cachedGesp)) {
      cachedGesp.forEach((p) => items.push({ title: `${p.gradeTitle || 'GESP'} · ${p.title}`, desc: `${p.examSession || '真题'} · ${p.topic || '考级真题'}`, tag: '考级', act: () => { location.hash = `#/level/${p.slug}`; closeModal(); } }));
    }
    lsGet(NOTES_KEY, []).forEach((n) => items.push({ title: `📝 ${n.title}`, desc: `${n.tag} · ${String(n.content || '').slice(0, 48)}`, tag: '错题本', act: () => openTool('study', 'notes') }));
    return items;
  }

  function renderSearchResults() {
    const box = $('#stResults');
    if (!box) return;
    const q = String($('#stSearchInp')?.value || '').trim().toLowerCase();
    const all = buildSearchItems();
    const matched = q ? all.filter((x) => (`${x.title} ${x.desc} ${x.tag}`).toLowerCase().includes(q)) : all;
    const list = matched.slice(0, 20);
    currentSearchMatches = list;
    cursorIdx = Math.min(cursorIdx, Math.max(0, list.length - 1));
    const moreFoot = matched.length > 20
      ? `<p class="st-empty" style="padding:8px 4px;font-size:12px;">已显示前 20 / 共 ${matched.length} 条结果，输入更具体的关键词可快速缩小范围</p>`
      : '';
    box.innerHTML = list.length
      ? list.map((x, idx) => `<button type="button" class="st-item${idx === cursorIdx ? ' is-cur' : ''}" data-st-res="${idx}"><div class="st-item-main"><b>${esc(x.title)}</b><span>${esc(x.desc)}</span></div><span class="st-tag">${esc(x.tag)}</span></button>`).join('') + moreFoot
      : '<p class="st-empty">没有找到匹配的关卡、模板、工具或笔记</p>';
  }

  function workbenchPaneHtml(tabKey, ph) {
    return `<section class="st-pane st-pane-wb" data-st-pane="${tabKey}" hidden>
      <div class="st-wb">
        <aside class="st-rail" aria-label="本版块工具列表">
          <input class="st-rail-search" data-rail-q data-rail-tab="${tabKey}" type="search" placeholder="${esc(ph)}">
          <div class="st-rail-list" data-rail-list></div>
        </aside>
        <div class="st-stage">
          <div class="st-stage-head" data-stage-head></div>
          <div class="st-stage-body" data-stage-body></div>
        </div>
      </div>
    </section>`;
  }

  function refreshModalCounts() {
    if (!modalVeil) return { totalTools: 0, tplCount: 0, ready: false };
    const mc = getSectionTools('math').length;
    const tc = getSectionTools('text').length;
    const vc = getSectionTools('visual').length;
    const sc = getSectionTools('study').length;
    const totalTools = mc + tc + vc + sc;
    const tplCount = getTemplates().length;
    const loading = totalTools === 0 && tplCount === 0;
    const sub = modalVeil.querySelector('[data-st-subtitle]');
    if (sub) {
      sub.textContent = loading
        ? '正在加载学习工具…'
        : `全皮肤通用 · ${totalTools} 个实用工具 · ${tplCount} 个 C++ 模板`;
    }
    const setTab = (k, label) => {
      const btn = modalVeil.querySelector(`.st-tab[data-st-tab="${k}"]`);
      if (btn) btn.textContent = label;
    };
    setTab('templates', loading ? 'C++ 模板 (加载中…)' : `${tplCount} 个 C++ 模板`);
    setTab('math', loading ? '∑ 计算与数论 (…)' : `∑ 计算与数论 (${mc})`);
    setTab('text', loading ? '⚙ 调试与文本 (…)' : `⚙ 调试与文本 (${tc})`);
    setTab('visual', loading ? '◈ 算法可视化 (…)' : `◈ 算法可视化 (${vc})`);
    setTab('study', loading ? '🍅 效率与考前 (…)' : `🍅 效率与考前 (${sc})`);
    const searchInp = modalVeil.querySelector('#stSearchInp');
    if (searchInp) {
      searchInp.placeholder = loading
        ? '正在加载工具与模板，已可先搜索页面与关卡…'
        : `搜索 ${tplCount} 个模板、${totalTools} 个工具、关卡、考级真题、皮肤或错题…`;
    }
    const tplCountEl = modalVeil.querySelector('#stTplCount');
    if (tplCountEl) tplCountEl.textContent = loading ? '正在加载模板…' : `共 ${tplCount} 个模板`;
    const allReady = mc > 0 && tc > 0 && vc > 0 && sc > 0 && tplCount > 0;
    return { totalTools, tplCount, ready: allReady };
  }

  const TOOLBOX_VER = '20261224g';
  const PARALLEL_BUNDLES = [
    `/js/cpp-templates.js?v=${TOOLBOX_VER}`,
    `/js/tools-math.js?v=${TOOLBOX_VER}`,
    `/js/tools-text.js?v=${TOOLBOX_VER}`,
    `/js/tools-study.js?v=${TOOLBOX_VER}`,
  ];
  const VISUAL_CORE_BUNDLE = `/js/tools-visual-core.js?v=${TOOLBOX_VER}`;
  const VISUAL_BUNDLE = `/js/tools-visual.js?v=${TOOLBOX_VER}`;
  const loadedScripts = new Map();
  let bundlePromise = null;

  function rerenderActivePane() {
    refreshModalCounts();
    if (!modalVeil || modalVeil.hidden) return;
    if (activeTab === 'search') renderSearchResults();
    else if (activeTab === 'templates') renderTemplatesPane();
    else if (SECTION_KEYS.includes(activeTab)) renderWorkbench(activeTab);
  }

  function loadScriptOnce(src) {
    if (loadedScripts.has(src)) return loadedScripts.get(src);
    const existing = document.querySelector(`script[data-st-bundle="${src}"]`);
    if (existing && existing.dataset.loaded === '1') {
      const done = Promise.resolve();
      loadedScripts.set(src, done);
      return done;
    }
    const p = new Promise((resolve, reject) => {
      const s = existing || document.createElement('script');
      s.src = src;
      s.async = false;
      s.dataset.stBundle = src;
      s.onload = () => {
        s.dataset.loaded = '1';
        rerenderActivePane();
        resolve();
      };
      s.onerror = () => {
        loadedScripts.delete(src);
        try { s.remove(); } catch { /* ignore */ }
        reject(new Error(`脚本加载失败: ${src}`));
      };
      if (!existing) document.head.appendChild(s);
    });
    loadedScripts.set(src, p);
    return p;
  }

  function ensureToolboxBundles() {
    if (bundlePromise) return bundlePromise;
    const visualChain = loadScriptOnce(VISUAL_CORE_BUNDLE).then(() => loadScriptOnce(VISUAL_BUNDLE));
    bundlePromise = Promise.all([
      ...PARALLEL_BUNDLES.map((src) => loadScriptOnce(src)),
      visualChain,
    ]).then(() => {
      rerenderActivePane();
    }).catch((err) => {
      bundlePromise = null;
      const sub = modalVeil && modalVeil.querySelector('[data-st-subtitle]');
      if (sub) sub.textContent = '部分工具加载失败，关闭后重新打开可重试';
      console.warn('[student-tools]', err);
    });
    return bundlePromise;
  }

  function ensureModal() {
    if (modalVeil) return;
    const mc = getSectionTools('math').length, tc = getSectionTools('text').length, vc = getSectionTools('visual').length, sc = getSectionTools('study').length;
    const totalTools = mc + tc + vc + sc;
    const tplCount = getTemplates().length;
    const loading = totalTools === 0 && tplCount === 0;

    modalVeil = document.createElement('div');
    modalVeil.id = 'stToolboxVeil';
    modalVeil.className = 'st-veil';
    modalVeil.hidden = true;
    modalVeil.innerHTML = `
      <div class="st-modal" role="dialog" aria-modal="true" aria-label="学生学习工具箱">
        <div class="st-head">
          <div class="st-title-wrap">
            <h2>学生学习工具箱</h2>
            <span data-st-subtitle>${loading ? '正在加载学习工具…' : `全皮肤通用 · ${totalTools} 个实用工具 · ${tplCount} 个 C++ 模板`}</span>
          </div>
          <button type="button" class="btn btn-sm btn-ghost" data-st-close>关闭 (Esc)</button>
        </div>
        <div class="st-tabs" role="tablist">
          <button type="button" class="st-tab is-on" data-st-tab="search">⌘K 全站搜索</button>
          <button type="button" class="st-tab" data-st-tab="templates">${loading ? 'C++ 模板 (加载中…)' : `${tplCount} 个 C++ 模板`}</button>
          <button type="button" class="st-tab" data-st-tab="math">${loading ? '∑ 计算与数论 (…)' : `∑ 计算与数论 (${mc})`}</button>
          <button type="button" class="st-tab" data-st-tab="text">${loading ? '⚙ 调试与文本 (…)' : `⚙ 调试与文本 (${tc})`}</button>
          <button type="button" class="st-tab" data-st-tab="visual">${loading ? '◈ 算法可视化 (…)' : `◈ 算法可视化 (${vc})`}</button>
          <button type="button" class="st-tab" data-st-tab="study">${loading ? '🍅 效率与考前 (…)' : `🍅 效率与考前 (${sc})`}</button>
        </div>
        <div class="st-body">
          <section class="st-pane" data-st-pane="search">
            <input id="stSearchInp" class="st-search-box" type="search" placeholder="${loading ? '正在加载工具与模板，已可先搜索页面与关卡…' : `搜索 ${tplCount} 个模板、${totalTools} 个工具、关卡、考级真题、皮肤或错题…`}">
            <div class="st-results" id="stResults"></div>
          </section>
          <section class="st-pane" data-st-pane="templates" hidden>
            <div class="st-tpl-bar">
              <input id="stTplSearch" class="st-search-box" type="search" placeholder="搜索模板关键词，如 Dijkstra / 线段树 / 高精度 / 背包 / KMP…">
              <span class="st-tpl-count" id="stTplCount">${loading ? '正在加载模板…' : `共 ${tplCount} 个模板`}</span>
            </div>
            <div class="st-cs-cats" id="stTplCats"></div>
            <div class="st-cs-grid" id="stTplGrid"></div>
          </section>
          ${workbenchPaneHtml('math', `筛选 ${mc || '…'} 个数论/计算工具…`)}
          ${workbenchPaneHtml('text', `筛选 ${tc || '…'} 个调试/文本工具…`)}
          ${workbenchPaneHtml('visual', `筛选 ${vc || '…'} 个算法可视化…`)}
          ${workbenchPaneHtml('study', `筛选 ${sc || '…'} 个效率/考前工具…`)}
        </div>
      </div>`;
    document.body.appendChild(modalVeil);

    modalVeil.addEventListener('click', (e) => {
      if (e.target === modalVeil || e.target.closest('[data-st-close]')) { closeModal(); return; }
      const tab = e.target.closest('[data-st-tab]');
      if (tab) { switchModalTab(tab.dataset.stTab); return; }
      const pick = e.target.closest('[data-pick-tool]');
      if (pick) { renderWorkbench(pick.dataset.pickTab, pick.dataset.pickTool); return; }
      const tfav = e.target.closest('[data-tool-fav]');
      if (tfav) {
        const id = tfav.dataset.toolFav, tabK = tfav.dataset.favTab;
        const favs = new Set(lsGet(TOOL_FAV_KEY, []));
        if (favs.has(id)) favs.delete(id); else favs.add(id);
        lsSet(TOOL_FAV_KEY, Array.from(favs));
        renderWorkbench(tabK, id);
        return;
      }
      const res = e.target.closest('[data-st-res]');
      if (res) { const item = currentSearchMatches[Number(res.dataset.stRes)]; if (item && item.act) item.act(); return; }
      const tplCat = e.target.closest('[data-tpl-cat]');
      if (tplCat) { activeTplCat = tplCat.dataset.tplCat; renderTemplatesPane(); return; }
      const tplFav = e.target.closest('[data-tpl-fav]');
      if (tplFav) {
        const id = tplFav.dataset.tplFav;
        const favs = new Set(lsGet(TPL_FAV_KEY, []));
        if (favs.has(id)) favs.delete(id); else favs.add(id);
        lsSet(TPL_FAV_KEY, Array.from(favs));
        renderTemplatesPane(); return;
      }
      const tplCopy = e.target.closest('[data-tpl-copy]');
      if (tplCopy) {
        const it = getTemplates().find((x) => x.id === tplCopy.dataset.tplCopy);
        if (it) { copyText(it.code, `已复制模板：${it.title}`); tplCopy.textContent = '已复制'; setTimeout(() => { tplCopy.textContent = '复制'; }, 1200); }
        return;
      }
      const tplIns = e.target.closest('[data-tpl-ins]');
      if (tplIns) {
        const it = getTemplates().find((x) => x.id === tplIns.dataset.tplIns);
        if (it) insertCodeIntoEditor(it.code);
      }
    });

    modalVeil.addEventListener('input', (e) => {
      if (e.target.id === 'stSearchInp') { cursorIdx = 0; renderSearchResults(); return; }
      if (e.target.id === 'stTplSearch') { renderTemplatesPane(); return; }
      if (e.target.matches('[data-rail-q]')) {
        const tabK = e.target.dataset.railTab;
        const tools = getSectionTools(tabK);
        const q = e.target.value.trim().toLowerCase();
        const pane = e.target.closest('.st-pane');
        const railList = pane.querySelector('[data-rail-list]');
        const favs = new Set(lsGet(TOOL_FAV_KEY, []));
        const filtered = q ? tools.filter((t) => (`${t.label} ${t.group} ${t.desc} ${t.id}`).toLowerCase().includes(q)) : tools;
        const groups = [], byGroup = new Map();
        filtered.forEach((t) => { const g = t.group || '常用'; if (!byGroup.has(g)) { byGroup.set(g, []); groups.push(g); } byGroup.get(g).push(t); });
        railList.innerHTML = groups.length
          ? groups.map((g) => `<div class="st-rail-group">${esc(g)} (${byGroup.get(g).length})</div>`
            + byGroup.get(g).map((t) => `<button type="button" class="st-rail-item${t.id === activeToolByTab[tabK] ? ' is-on' : ''}" data-pick-tool="${esc(t.id)}" data-pick-tab="${esc(tabK)}"><span class="st-rail-label">${esc(t.label)}</span>${favs.has(t.id) ? '<i class="st-rail-star" aria-hidden="true">★</i>' : ''}</button>`).join('')).join('')
          : '<p class="st-empty" style="padding:14px 6px;font-size:12px;">未找到匹配工具</p>';
      }
    });

    $('#stSearchInp')?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); cursorIdx = Math.min(Math.max(0, currentSearchMatches.length - 1), cursorIdx + 1); renderSearchResults(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cursorIdx = Math.max(0, cursorIdx - 1); renderSearchResults(); }
      else if (e.key === 'Enter' && currentSearchMatches[cursorIdx]) { e.preventDefault(); currentSearchMatches[cursorIdx].act(); }
    });
  }

  function switchModalTab(tab, focusId) {
    const compat = { cheatsheet: 'templates', radix: 'math', pomo: 'study', notes: 'study' };
    if (compat[tab]) {
      if (tab === 'pomo') activeToolByTab.study = 'pomo';
      if (tab === 'notes') activeToolByTab.study = 'notes';
      tab = compat[tab];
    }
    activeTab = tab || 'search';
    if (!modalVeil) return;
    $$('.st-tab[data-st-tab]', modalVeil).forEach((b) => b.classList.toggle('is-on', b.dataset.stTab === activeTab));
    $$('.st-pane[data-st-pane]', modalVeil).forEach((p) => { p.hidden = p.dataset.stPane !== activeTab; });

    if (activeTab === 'search') {
      runCleanup();
      ensureCatalog();
      renderSearchResults();
      setTimeout(() => $('#stSearchInp')?.focus(), 20);
    } else if (activeTab === 'templates') {
      runCleanup();
      renderTemplatesPane(focusId);
    } else if (SECTION_KEYS.includes(activeTab)) {
      renderWorkbench(activeTab, focusId);
    }
  }

  function openModal(tab) {
    if (isAdmin()) return;
    ensureModal();
    modalVeil.hidden = false;
    ensureToolboxBundles();
    switchModalTab(tab || activeTab || 'search');
  }
  function openTool(tab, toolId) {
    if (isAdmin()) return;
    ensureModal();
    if (tab && toolId && SECTION_KEYS.includes(tab)) activeToolByTab[tab] = toolId;
    modalVeil.hidden = false;
    ensureToolboxBundles();
    switchModalTab(tab || 'math', toolId);
  }
  function closeModal() {
    runCleanup();
    if (modalVeil) modalVeil.hidden = true;
  }

  function boot() {
    if (!document.body || isAdmin()) return;

    progBar = document.createElement('div');
    progBar.className = 'st-read-prog';
    progBar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progBar);

    topBtn = document.createElement('button');
    topBtn.type = 'button'; topBtn.className = 'st-top-btn'; topBtn.hidden = true;
    topBtn.title = '回到顶部'; topBtn.setAttribute('aria-label', '回到页面顶部'); topBtn.textContent = '↑';
    topBtn.addEventListener('click', scrollBackTop);
    document.body.appendChild(topBtn);

    pomoPill = document.createElement('button');
    pomoPill.type = 'button'; pomoPill.className = 'st-pomo-pill'; pomoPill.hidden = true;
    pomoPill.title = '点击打开番茄专注钟';
    pomoPill.addEventListener('click', () => openTool('study', 'pomo'));
    document.body.appendChild(pomoPill);

    mountEdgeBar();
    document.addEventListener('click', (e) => {
      if (e.target.closest('#btn-toolbox')) {
        e.preventDefault();
        openModal('search');
      }
    });

    window.addEventListener('scroll', updateScrollUi, { passive: true });
    document.getElementById('view')?.addEventListener('scroll', updateScrollUi, { passive: true });
    window.addEventListener('hashchange', () => setTimeout(() => { updateScrollUi(); enhancePreCopyButtons(); syncEdgeBarVisibility(); }, 120));
    window.addEventListener('skinchanged', () => setTimeout(syncEdgeBarVisibility, 60));

    const czObs = new MutationObserver(syncEdgeBarVisibility);
    let czWatched = null;
    const checkCz = () => {
      const cz = document.querySelector('.cz');
      if (cz && cz !== czWatched) { czWatched = cz; czObs.observe(cz, { attributes: true, attributeFilter: ['class', 'hidden'] }); }
      syncEdgeBarVisibility();
    };
    new MutationObserver(checkCz).observe(document.body, { childList: true, attributes: true, attributeFilter: ['class', 'data-role'] });
    const topbarEl = document.getElementById('topbar');
    if (topbarEl) new MutationObserver(syncEdgeBarVisibility).observe(topbarEl, { attributes: true, attributeFilter: ['hidden'] });
    checkCz();

    const viewEl = document.getElementById('view');
    if (viewEl) new MutationObserver(() => { enhancePreCopyButtons(); updateScrollUi(); }).observe(viewEl, { childList: true, subtree: true });

    document.addEventListener('keydown', (e) => {
      if (isAdmin() || e.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (modalVeil && !modalVeil.hidden) {
          if (activeTab !== 'search') {
            openModal('search');
          } else {
            closeModal();
          }
        } else {
          openModal('search');
        }
        return;
      }
      if (e.key === 'Escape' && modalVeil && !modalVeil.hidden) { e.preventDefault(); closeModal(); }
    });

    enhancePreCopyButtons();
    updateScrollUi();
    notifyPomo();
  }

  window.CQStudentTools = {
    open: (tab) => openModal(tab),
    close: closeModal,
    openTab: (tab) => openModal(tab),
    openTool,
    get templateCount() { return getTemplates().length; },
    get toolCount() { return getAllTools().length; },
    get sectionCounts() {
      return {
        math: getSectionTools('math').length,
        text: getSectionTools('text').length,
        visual: getSectionTools('visual').length,
        study: getSectionTools('study').length,
      };
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

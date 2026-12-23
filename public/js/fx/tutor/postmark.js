/**
 * postmark.js —— ux-postmark 邮戳零号
 *
 * 交互：你一存草稿（window 的 cq:draft-saved，detail.slug），零号掏出圆戳往肚子上一压
 *       （scale 1.2→1、下坠 1px），同时编辑器里**最下面那两行可见代码**被「咚」地盖上
 *       一枚紫戳印（overlay，不插进 CodeMirror 文档），行底留一层淡紫 1.8s 后淡出；
 *       编辑器状态条打一次盖章色 box-shadow。戳记按「slug+日期」存 localStorage（≤6 条），
 *       悬停零号能翻一次护照页。
 * 关卡页：body.is-level 下 .tutor-fab 是 display:none，改由 FXU.stage 自绘 56px 迷你零号
 *       贴在右下原位兜底，戳印照常盖在代码行上。
 * 还原：行底色 / 状态条 box-shadow 都走 pulseStyle，到点自动回滚；戳印节点 2s 后移除；
 *       unmount 里全量回滚 + 删注入节点 + 摘监听。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;          // 舞台
  var mini = null;       // 关卡页兜底迷你零号
  var alive = false;
  var live = [];         // 正在生效的行内样式 { el, prop, old, pri, t }
  var poll = 0;          // 等零号挂上的短轮询
  var obs = null;        // 盯 body class，切页时换 mini / fab
  var lastSlug = '';
  var passEl = null;
  var passTimer = 0;
  var stampSeq = 0;

  var CSS = [
    /* 关卡页兜底：56px 迷你零号，贴右下原位置（.tutor 的 right/bottom 都是 16px） */
    '.ux-pmk-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-pmk-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-pmk-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-pmk-mini>i:nth-child(2){left:33px;top:22px;}',
    '.ux-pmk-mini.ux-pmk-press{animation:ux-pmk-dump .26s ease-out;}',
    '.tutor-fab.ux-pmk-fab.ux-pmk-press .tutor-face{animation:ux-pmk-dump .26s ease-out;}',
    '@keyframes ux-pmk-dump{0%{scale:1.2;translate:0 -3px}55%{scale:1.05;translate:0 1px}100%{scale:1;translate:0 0}}',

    /* 戳印：纯 overlay，16px 圆戳 */
    '.ux-pmk-seal{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;',
    '  display:grid;place-items:center;border:1.6px solid #a97bd8;color:#a97bd8;',
    '  background:rgba(169,123,216,.10);font:700 10px/1 var(--font-mono,monospace);',
    '  pointer-events:none;opacity:0;transform:rotate(-14deg);',
    '  animation:ux-pmk-stamp .3s cubic-bezier(.34,1.56,.64,1) forwards;}',
    '@keyframes ux-pmk-stamp{0%{opacity:0;scale:1.9}70%{opacity:.95;scale:.96}100%{opacity:.9;scale:1}}',

    /* 护照页 */
    '.ux-pmk-pass{position:absolute;width:152px;padding:7px 9px;',
    '  background:var(--panel,#0f0d1e);border:2px solid #a97bd8;',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.4);color:var(--ink,#ecebff);',
    '  font:600 10px/1.6 var(--font-mono,monospace);letter-spacing:.02em;',
    '  opacity:0;transition:opacity .16s ease-out;pointer-events:none;}',
    '.ux-pmk-pass.on{opacity:1;}',
    '.ux-pmk-pass b{display:block;color:#c9a7ff;font-size:10px;letter-spacing:.14em;margin-bottom:3px;}',
    '.ux-pmk-pass span{display:block;color:var(--ink-3,#716a9c);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.ux-pmk-pass i{display:block;margin-top:4px;font-style:normal;color:#a97bd8;}'
  ].join('\n');

  /* ── 行内样式脉冲：到点必回滚 ───────────────────────────── */
  function pulseStyle(el, prop, val, ms) {
    if (!el || !el.isConnected) return;
    var rec = { el: el, prop: prop, old: el.style.getPropertyValue(prop), pri: el.style.getPropertyPriority(prop), t: 0 };
    live.push(rec);
    try { el.style.setProperty(prop, val, rec.pri); } catch (e) { return; }
    rec.t = setTimeout(function () {
      var i = live.indexOf(rec);
      if (i >= 0) live.splice(i, 1);
      putBack(rec);
    }, ms);
  }

  function putBack(rec) {
    if (!rec || !rec.el || !rec.el.isConnected) return;
    try {
      if (rec.old) rec.el.style.setProperty(rec.prop, rec.old, rec.pri);
      else rec.el.style.removeProperty(rec.prop);
    } catch (e) { /* 元素已换掉，忽略 */ }
  }

  function revertAll() {
    while (live.length) {
      var rec = live.pop();
      if (rec.t) clearTimeout(rec.t);
      putBack(rec);
    }
  }

  /* ── 零号位置：fab 在就用 fab，隐藏就退到迷你零号 ────────── */
  function fabBox() {
    var f = document.querySelector('.tutor-fab');
    if (!f) return null;
    var r = f.getBoundingClientRect();
    return r.width > 24 && r.height > 24 ? { el: f, box: r } : null;
  }

  function needMini() { return !fabBox(); }

  function ensureMini() {
    if (mini || !S) return;
    mini = document.createElement('div');
    mini.className = 'ux-pmk-mini';
    mini.innerHTML = '<i></i><i></i>';
    S.add(mini);
  }

  function syncHost() {
    if (!alive) return;
    if (needMini()) {
      ensureMini();
      if (mini) mini.style.display = '';
    } else if (mini) {
      mini.style.display = 'none';
    }
  }

  function holder() {
    var f = fabBox();
    if (f) return f;
    if (mini) {
      var m = mini.getBoundingClientRect();
      if (m.width > 24) return { el: mini, box: m };
    }
    return null;
  }

  /* ── 压戳 ─────────────────────────────────────────────── */
  function press() {
    var h = holder();
    if (!h) return;
    var el = h.el;
    var cls = 'ux-pmk-press';
    if (el !== mini) el.classList.add('ux-pmk-fab');
    el.classList.remove(cls);
    /* 强制重排再挂，保证同一秒连按两次也看得见 */
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(function () { if (el) el.classList.remove(cls); }, 300);
  }

  /* ── 可见代码行 ───────────────────────────────────────── */
  function visibleLines() {
    var out = [];
    var all = document.querySelectorAll('.CodeMirror-line');
    var H = window.innerHeight;
    for (var i = 0; i < all.length; i += 1) {
      var r = all[i].getBoundingClientRect();
      if (r.height < 4 || r.width < 20) continue;
      if (r.bottom < 72 || r.top > H - 6) continue;
      out.push({ el: all[i], r: r });
    }
    return out;
  }

  /** 视口内第一张能盖的卡片（地图页的关卡卡常在很下面，必须挑可见的那张） */
  function pickCard() {
    var H = window.innerHeight;
    var list = document.querySelectorAll('#view .level-card, #view .panel, #view .kb-card');
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      if (!el.isConnected) continue;
      if (el.querySelector && el.querySelector('.CodeMirror')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 60 || r.height < 30) continue;
      if (r.bottom < 90 || r.top > H - 24) continue;
      return { el: el, r: r };
    }
    return null;
  }

  function sealAt(x, y) {    if (!S) return;
    var d = document.createElement('div');
    d.className = 'ux-pmk-seal';
    stampSeq = (stampSeq % 9) + 1;
    d.textContent = String(stampSeq);
    d.style.left = Math.round(x) + 'px';
    d.style.top = Math.round(y) + 'px';
    S.add(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2000);
  }

  /* ── localStorage 戳册（≤6 条，全程 try/catch）─────────── */
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function readBook() {
    var list = [];
    try {
      var raw = localStorage.getItem('cq:tutor:stamps');
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) list = parsed;
    } catch (e) { list = []; }
    return list;
  }

  function writeBook(list) {
    try { localStorage.setItem('cq:tutor:stamps', JSON.stringify(list.slice(-6))); }
    catch (e) { /* 无痕模式存不了，忽略 */ }
  }

  /** 同关同日只回弹不新增；返回 { list, repeat } */
  function remember(slug) {
    var day = todayKey();
    var key = slug + '@' + day;
    var list = readBook();
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === key) return { list: list, repeat: true };
    }
    list.push({ id: key, slug: slug, d: day });
    while (list.length > 6) list.shift();
    writeBook(list);
    return { list: list, repeat: false };
  }

  /* ── 护照页 ───────────────────────────────────────────── */
  function showPassport() {
    if (!S) return;
    var list = readBook();
    if (!passEl) {
      passEl = document.createElement('div');
      passEl.className = 'ux-pmk-pass';
      S.add(passEl);
    }
    var h = holder();
    var rows = ['<b>护照 · 邮戳册</b>'];
    if (!list.length) {
      rows.push('<span>还没盖过戳。</span>');
    } else {
      for (var i = list.length - 1; i >= 0 && i >= list.length - 3; i -= 1) {
        rows.push('<span>' + list[i].d + ' · ' + String(list[i].slug || '').slice(0, 10) + '</span>');
      }
      rows.push('<i>共 ' + list.length + ' 枚（上限 6）</i>');
    }
    passEl.innerHTML = rows.join('');
    if (h) {
      var r = h.box;
      var left = Math.max(8, r.left - 164);
      var top = Math.max(8, r.top - 16);
      passEl.style.left = Math.round(left) + 'px';
      passEl.style.top = Math.round(top) + 'px';
    }
    passEl.classList.add('on');
    if (passTimer) clearTimeout(passTimer);
    passTimer = setTimeout(function () {
      passTimer = 0;
      if (passEl) passEl.classList.remove('on');
    }, 1800);
  }

  /* ── 主交互 ───────────────────────────────────────────── */
  function onSaved(ev) {
    if (!alive) return;
    syncHost();
    var slug = '';
    try { slug = (ev && ev.detail && ev.detail.slug) || ''; } catch (e) { slug = ''; }
    if (!slug) slug = (location.hash.match(/^#\/level\/([a-z0-9-]+)/) || [])[1] || '';
    lastSlug = slug || lastSlug;

    press();

    var rec = remember(lastSlug || 'unknown');

    var lines = visibleLines();
    if (lines.length) {
      /* 最下面两行 */
      var take = lines.slice(-2);
      for (var i = 0; i < take.length; i += 1) {
        var it = take[i];
        sealAt(it.r.right - 12, it.r.top + it.r.height / 2);
        pulseStyle(it.el, 'background-color', 'rgba(169,123,216,.13)', 1800);
      }
    } else {
      /* 没有编辑器（地图 / 知识库）：盖在**视口内**那张卡片的右上角 */
      var card = pickCard();
      if (card) {
        sealAt(card.r.right - 14, card.r.top + 14);
        pulseStyle(card.el, 'box-shadow', 'inset 0 0 0 2px rgba(169,123,216,.55)', 1800);
      }
    }

    /* 编辑器状态条：打一次盖章色 */
    var st = document.querySelector('[data-save-state]') || document.querySelector('.ed-save') || document.querySelector('.ed-status');
    if (st) pulseStyle(st, 'box-shadow', '0 0 0 2px rgba(169,123,216,.75)', 1000);

    if (rec.repeat) {
      /* 同关同日：只回弹，再翻一次护照提醒「这枚盖过了」 */
      showPassport();
    }
  }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-pmk-stage' });
    var st = document.createElement('style');
    st.id = 'ux-pmk-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;

    window.addEventListener('cq:draft-saved', onSaved);

    /* 零号可能还没挂上（或这页根本不是关卡）—— 短轮询兜底一次 */
    var tries = 0;
    poll = setInterval(function () {
      tries += 1;
      syncHost();
      if ((fabBox() && tries > 2) || tries > 24) {
        clearInterval(poll);
        poll = 0;
      }
    }, 150);
    syncHost();

    /* 换页时 body 的 is-level 会变，fab 的可见性跟着变 */
    obs = new MutationObserver(function () { syncHost(); });
    try { obs.observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* 忽略 */ }

    /* 悬停零号 → 翻一页护照 */
    document.addEventListener('pointerover', onHover, true);
  }

  function onHover(ev) {
    if (!alive) return;
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('.tutor-fab') || t.closest('.ux-pmk-mini')) showPassport();
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (passTimer) { clearTimeout(passTimer); passTimer = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    window.removeEventListener('cq:draft-saved', onSaved);
    document.removeEventListener('pointerover', onHover, true);
    revertAll();
    var f = document.querySelector('.tutor-fab');
    if (f) f.classList.remove('ux-pmk-fab', 'ux-pmk-press');
    var st = document.getElementById('ux-pmk-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
    passEl = null;
  }

  window.FX.register('tutor', 'ux-postmark', {
    name: '邮戳',
    note: '一存草稿，它就在你最后写的两行上盖一枚紫戳',
    icon: '✉'
  }, { mount: mount, unmount: unmount });
})();

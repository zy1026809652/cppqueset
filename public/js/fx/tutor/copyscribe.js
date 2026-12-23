/**
 * copyscribe.js —— ux-copyscribe 抄书吏
 *
 * 交互：你按 Ctrl+C（document 的 copy 事件），它抽出自绘毛笔，在右侧纸条上
 *       按 min(选区字数, 9) 画竖线墨迹（每笔 55ms），写完吹一下把纸卷起塞袖；
 *       同时**选区覆盖的那几段文字**先 filter:grayscale(.45) 褪色 0.45s 再复原，
 *       随后加一圈 1px 虚线表示「抄毕」。3 秒内第二次复制 → 它摆手摇头，元素只闪一次。
 * 隐私：只取 getSelection() 的**字数**与 Range 命中的元素，绝不读、不存、不外传正文。
 * 还原：褪色 / 虚线都走 pulseStyle，到点必回滚；纸条与墨迹全在 FXU.stage 里，2s 后移除。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var mini = null;
  var alive = false;
  var live = [];
  var timers = [];
  var paper = null;
  var lastCopy = 0;
  var poll = 0;
  var obs = null;

  var CSS = [
    '.ux-cps-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-cps-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-cps-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-cps-mini>i:nth-child(2){left:33px;top:22px;}',

    /* 摇头 / 摆手 */
    '.tutor-fab.ux-cps-fab.ux-cps-no .tutor-face{animation:ux-cps-no .5s ease-in-out;}',
    '.ux-cps-mini.ux-cps-no{animation:ux-cps-no .5s ease-in-out;}',
    '@keyframes ux-cps-no{0%,100%{rotate:0}20%{rotate:-7deg}50%{rotate:7deg}80%{rotate:-4deg}}',

    /* 纸条 */
    '.ux-cps-paper{position:absolute;width:38px;height:50px;pointer-events:none;',
    '  background:linear-gradient(#f6efdc,#efe4c8);border:1px solid #bfae86;',
    '  box-shadow:2px 2px 0 0 rgba(0,0,0,.3);opacity:0;',
    '  animation:ux-cps-in .22s ease-out forwards;transform-origin:50% 100%;}',
    '@keyframes ux-cps-in{from{opacity:0;translate:0 6px}to{opacity:1;translate:0 0}}',
    '.ux-cps-paper.is-roll{animation:ux-cps-roll .38s ease-in forwards;}',
    '@keyframes ux-cps-roll{0%{opacity:1;scale:1 1}60%{opacity:.9;scale:1 .5}100%{opacity:0;scale:.2 .1}}',
    /* 墨迹：一笔竖线 */
    '.ux-cps-ink{position:absolute;width:2px;background:#2b2b3a;border-radius:1px;',
    '  opacity:0;animation:ux-cps-wet .18s ease-out forwards;}',
    '@keyframes ux-cps-wet{from{opacity:0;scale:1 .2}to{opacity:.88;scale:1 1}}',
    /* 笔 */
    '.ux-cps-brush{position:absolute;width:3px;height:22px;border-radius:2px 2px 0 0;',
    '  background:linear-gradient(#8a6a3a,#3a2a18);pointer-events:none;opacity:0;',
    '  animation:ux-cps-brush .5s ease-out forwards;}',
    '@keyframes ux-cps-brush{0%{opacity:0;translate:0 -8px}30%{opacity:1}100%{opacity:0;translate:0 6px}}'
  ].join('\n');

  function later(fn, ms) {
    var id = setTimeout(function () {
      var i = timers.indexOf(id);
      if (i >= 0) timers.splice(i, 1);
      if (alive) fn();
    }, ms);
    timers.push(id);
    return id;
  }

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
    } catch (e) { /* 忽略 */ }
  }

  function revertAll() {
    while (live.length) {
      var rec = live.pop();
      if (rec.t) clearTimeout(rec.t);
      putBack(rec);
    }
    while (timers.length) clearTimeout(timers.pop());
  }

  function fabBox() {
    var f = document.querySelector('.tutor-fab');
    if (!f) return null;
    var r = f.getBoundingClientRect();
    return r.width > 24 ? { el: f, box: r } : null;
  }

  function ensureMini() {
    if (mini || !S) return;
    mini = document.createElement('div');
    mini.className = 'ux-cps-mini';
    mini.innerHTML = '<i></i><i></i>';
    S.add(mini);
  }

  function syncHost() {
    if (!alive) return;
    if (!fabBox()) {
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

  /* ── 选区命中的段落（只取元素，不取文本）──────────────────── */
  var BLOCK_SEL = 'p, li, blockquote, h1, h2, h3, h4, dt, dd';

  function collect(scope, range) {
    var out = [];
    if (!scope || scope.nodeType !== 1) return out;
    /* scope 自己就是段落时也算 */
    var pool = [];
    try {
      if (scope.matches && scope.matches(BLOCK_SEL)) pool.push(scope);
      var kids = scope.querySelectorAll(BLOCK_SEL);
      for (var i = 0; i < kids.length; i += 1) pool.push(kids[i]);
    } catch (e) { return out; }

    for (var k = 0; k < pool.length && out.length < 8; k += 1) {
      var el = pool[k];
      if (!el.isConnected) continue;
      /* 编辑器 / 输入框一律跳过 */
      if (el.closest('.CodeMirror') || el.closest('input, textarea, select, [contenteditable]')) continue;
      var hit = false;
      try { hit = range.intersectsNode(el); } catch (e) { hit = false; }
      if (!hit) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 4) continue;
      out.push(el);
    }
    return out;
  }

  /** 选区可能只落在一个段落里；往上找一层，直到能覆盖 2 个以上的块 */
  function selBlocks(sel) {
    var range;
    try { range = sel.getRangeAt(0); } catch (e) { return []; }
    var anc = range.commonAncestorContainer;
    if (anc && anc.nodeType === 3) anc = anc.parentNode;
    if (!anc || !anc.nodeType) return [];

    var scope = anc;
    var best = [];
    var guard = 0;
    while (scope && scope.nodeType === 1 && guard < 10) {
      guard += 1;
      var hits = collect(scope, range);
      if (hits.length > best.length) best = hits;
      if (best.length >= 2) break;
      if (scope === document.body) break;
      scope = scope.parentNode;
    }
    return best.slice(0, 8);
  }

  /** 只数长度，字符串用完即丢 */
  function selLength(sel) {
    var n = 0;
    try {
      for (var i = 0; i < sel.rangeCount; i += 1) {
        var r = sel.getRangeAt(i);
        n += String(r.toString() || '').length;
      }
    } catch (e) { n = 0; }
    return n;
  }

  /* ── 毛笔 + 纸条 ──────────────────────────────────────── */
  function scribe(n) {
    if (!S) return;
    var h = holder();
    var bx = 0;
    var by = 0;
    if (h) {
      bx = Math.max(8, h.box.left - 54);
      by = Math.max(72, h.box.top - 4);
    } else {
      bx = window.innerWidth - 100;
      by = window.innerHeight - 120;
    }

    if (paper && paper.parentNode) paper.parentNode.removeChild(paper);
    paper = document.createElement('div');
    paper.className = 'ux-cps-paper';
    paper.style.left = Math.round(bx) + 'px';
    paper.style.top = Math.round(by) + 'px';
    S.add(paper);

    /* 毛笔：从纸条上沿扫下来 */
    var brush = document.createElement('div');
    brush.className = 'ux-cps-brush';
    brush.style.left = Math.round(bx + 6) + 'px';
    brush.style.top = Math.round(by - 18) + 'px';
    S.add(brush);
    later(function () { if (brush.parentNode) brush.parentNode.removeChild(brush); }, 620);

    var strokes = Math.max(1, Math.min(n || 1, 9));
    for (var i = 0; i < strokes; i += 1) {
      (function (idx) {
        later(function () {
          var ink = document.createElement('div');
          ink.className = 'ux-cps-ink';
          ink.style.left = Math.round(6 + (idx % 3) * 10) + 'px';
          ink.style.top = Math.round(8 + Math.floor(idx / 3) * 13) + 'px';
          ink.style.height = Math.round(8 + (idx % 2) * 3) + 'px';
          if (paper) paper.appendChild(ink);
        }, 60 + idx * 55);
      })(i);
    }

    /* 吹一下，卷起塞袖 */
    later(function () {
      if (paper) paper.classList.add('is-roll');
      later(function () {
        if (paper && paper.parentNode) paper.parentNode.removeChild(paper);
        paper = null;
      }, 420);
    }, 60 + strokes * 55 + 260);
  }

  /* ── 摇头 ─────────────────────────────────────────────── */
  function shake() {
    var h = holder();
    if (!h) return;
    var el = h.el;
    if (el !== mini) el.classList.add('ux-cps-fab');
    el.classList.remove('ux-cps-no');
    void el.offsetWidth;
    el.classList.add('ux-cps-no');
    setTimeout(function () { if (el) el.classList.remove('ux-cps-no'); }, 520);
  }

  /* ── 主交互 ───────────────────────────────────────────── */
  var SEL_COLOR = 'rgba(120,96,180,.6)';

  function onCopy() {
    if (!alive) return;
    syncHost();
    var sel = null;
    try { sel = window.getSelection(); } catch (e) { sel = null; }
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;

    var now = performance.now();
    var again = now - lastCopy < 3000;
    lastCopy = now;

    var n = selLength(sel);
    if (!n) return;

    if (again) {
      /* 3 秒内抄第二次：摆手摇头，元素只闪一下，不褪色 */
      shake();
      var quick = selBlocks(sel);
      for (var q = 0; q < quick.length; q += 1) {
        pulseStyle(quick[q], 'filter', 'brightness(1.12)', 220);
      }
      return;
    }

    scribe(n);

    var blocks = selBlocks(sel);
    for (var i = 0; i < blocks.length; i += 1) {
      (function (el, idx) {
        /* 褪色 0.45s（只改颜色，不改字宽） */
        pulseStyle(el, 'filter', 'grayscale(.45)', 450);
        /* 抄毕：一圈 1px 虚线，1.4s 后撤 */
        later(function () {
          pulseStyle(el, 'outline', '1px dashed ' + SEL_COLOR, 1400);
          pulseStyle(el, 'outline-offset', '3px', 1400);
        }, 460 + idx * 20);
      })(blocks[i], i);
    }
  }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-cps-stage' });
    var st = document.createElement('style');
    st.id = 'ux-cps-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;
    document.addEventListener('copy', onCopy);

    var tries = 0;
    poll = setInterval(function () {
      tries += 1;
      syncHost();
      if ((fabBox() && tries > 2) || tries > 24) { clearInterval(poll); poll = 0; }
    }, 150);
    syncHost();

    obs = new MutationObserver(function () { syncHost(); });
    try { obs.observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* 忽略 */ }
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    document.removeEventListener('copy', onCopy);
    revertAll();
    var f = document.querySelector('.tutor-fab');
    if (f) f.classList.remove('ux-cps-fab', 'ux-cps-no');
    var st = document.getElementById('ux-cps-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
    paper = null;
  }

  window.FX.register('tutor', 'ux-copyscribe', {
    name: '抄书吏',
    note: '你一复制，它蘸墨抄字，那几段字先褪一层色',
    icon: '✒'
  }, { mount: mount, unmount: unmount });
})();

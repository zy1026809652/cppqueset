/**
 * indexcard.js —— ux-indexcard 索引卡
 *
 * 交互：hashchange 命中 #/level/<slug> 或 #/knowledge/<slug> → 读 #view 的 h1 文本，
 *       标题元素 opacity .35 闪 0.9s（表示被「剪」走一份）；零号抽出一张 108×64 的索引卡，
 *       逐字打上标题（每字 40ms、最多 14 字，textContent 写入，超长截断），
 *       右下角盖本关序号；同时把 .map-toc-item 里对应的那一项点亮 1.8s。
 *       2.2s 后卡片翻（scale 1 1 → 1 0）塞回。同一 slug 反复切不重播。
 * 关卡页：body.is-level 下 fab 是 display:none，用 FXU.stage 自绘 56px 迷你零号兜底。
 * 还原：标题 opacity 用 pulse 回滚；卡片是 stage 内的临时节点，到点删除。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var mini = null;
  var card = null;
  var alive = false;
  var poll = 0;
  var obs = null;
  var live = [];
  var timers = [];
  var lastSlug = '';
  var busy = false;

  var CSS = [
    '.ux-idx-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-idx-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-idx-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-idx-mini>i:nth-child(2){left:33px;top:22px;}',

    /* 索引卡 */
    '.ux-idx-card{position:absolute;width:108px;height:64px;padding:7px 8px 8px;',
    '  background:linear-gradient(#f7f1e1,#efe6cf);color:#2f2b24;',
    '  border:1px solid #b9a67c;box-shadow:3px 3px 0 0 rgba(0,0,0,.36);',
    '  font:600 10px/1.35 var(--font-mono,monospace);letter-spacing:.01em;',
    '  pointer-events:none;overflow:hidden;transform-origin:50% 100%;',
    '  animation:ux-idx-out .26s cubic-bezier(.34,1.56,.64,1) forwards;}',
    '@keyframes ux-idx-out{0%{opacity:0;scale:1 .2}60%{opacity:1;scale:1 1.04}100%{opacity:1;scale:1 1}}',
    '.ux-idx-card.is-back{animation:ux-idx-in .34s cubic-bezier(.5,-.4,.7,.4) forwards;}',
    '@keyframes ux-idx-in{0%{opacity:1;scale:1 1}100%{opacity:0;scale:1 .04}}',
    '.ux-idx-card .ux-idx-rule{display:block;height:1px;background:#c9b894;margin:3px 0 4px;}',
    '.ux-idx-card .ux-idx-t{display:block;max-height:34px;overflow:hidden;word-break:break-all;}',
    '.ux-idx-card .ux-idx-caret{display:inline-block;width:4px;height:8px;background:#8a7a52;',
    '  vertical-align:-1px;animation:ux-idx-blink .5s steps(1) infinite;}',
    '@keyframes ux-idx-blink{0%,49%{opacity:1}50%,100%{opacity:0}}',
    '.ux-idx-card .ux-idx-no{position:absolute;right:5px;bottom:3px;width:15px;height:15px;',
    '  display:grid;place-items:center;border:1px solid #a8472f;color:#a8472f;',
    '  font:700 9px/1 var(--font-mono,monospace);border-radius:50%;',
    '  opacity:0;animation:ux-idx-pop .3s ease-out forwards;}',
    '@keyframes ux-idx-pop{0%{opacity:0;scale:1.9}100%{opacity:.92;scale:1}}'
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
    mini.className = 'ux-idx-mini';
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

  function home() {
    var f = fabBox();
    if (f) return { x: f.box.left + f.box.width / 2, y: f.box.top + f.box.height / 2 };
    if (mini) {
      var m = mini.getBoundingClientRect();
      if (m.width > 24) return { x: m.left + m.width / 2, y: m.top + m.height / 2 };
    }
    return { x: window.innerWidth - 44, y: window.innerHeight - 44 };
  }

  function currentSlug() {
    var m = /^#\/(level|knowledge)\/([a-z0-9-]+)/.exec(location.hash);
    return m ? { kind: m[1], slug: m[2] } : null;
  }

  function levelNo() {
    var chip = document.querySelector('.level-head-meta .chip');
    var t = chip ? chip.textContent : '';
    var m = /LV\.?\s*(\d+)/i.exec(t || '');
    return m ? parseInt(m[1], 10) : 0;
  }

  /* ── 目录项点亮 ───────────────────────────────────────── */
  function lightToc(no) {
    var items = document.querySelectorAll('.map-toc-item');
    if (!items.length) return;
    var pick = null;
    if (no > 0) {
      for (var i = 0; i < items.length; i += 1) {
        var from = parseInt(items[i].dataset.toc || '0', 10);
        if (from > 0 && from <= no) pick = items[i];
      }
    }
    if (!pick) pick = items[0];
    if (!pick) return;
    pulseStyle(pick, 'background-color', 'rgba(0,240,255,.16)', 1800);
    pulseStyle(pick, 'border-left', '2px solid #00f0ff', 1800);
  }

  /* ── 卡片 ─────────────────────────────────────────────── */
  function cardIn(title, no) {
    if (!S) return;
    var hm = home();
    var left = Math.round(Math.min(window.innerWidth - 124, Math.max(8, hm.x - 54)));
    var top = Math.round(hm.y - 104);
    if (top < 64) top = Math.round(hm.y + 40);

    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = document.createElement('div');
    card.className = 'ux-idx-card';
    card.style.left = left + 'px';
    card.style.top = top + 'px';
    card.innerHTML = '<span class="ux-idx-t"></span><span class="ux-idx-rule"></span>' +
      '<span class="ux-idx-caret"></span><span class="ux-idx-no">' + (no > 0 ? no : '·') + '</span>';
    S.add(card);

    var tEl = card.querySelector('.ux-idx-t');
    var caret = card.querySelector('.ux-idx-caret');
    var txt = String(title || '').replace(/\s+/g, ' ').trim();
    if (txt.length > 14) txt = txt.slice(0, 13) + '…';
    var i = 0;
    function type() {
      if (!alive || !card) return;
      if (i >= txt.length) {
        if (caret && caret.parentNode) caret.parentNode.removeChild(caret);
        return;
      }
      tEl.textContent = txt.slice(0, i + 1);
      i += 1;
      later(type, 40);
    }
    type();

    /* 2.2s 后翻回去塞进袖子里 */
    later(function () {
      if (!card) return;
      card.classList.add('is-back');
      later(function () {
        if (card && card.parentNode) card.parentNode.removeChild(card);
        card = null;
      }, 360);
    }, 2200);
  }

  /* ── 主交互 ───────────────────────────────────────────── */
  function tryStart(attempt) {
    if (!alive) return;
    var route = currentSlug();
    if (!route) { busy = false; return; }
    var h1 = document.querySelector('#view h1');
    var title = h1 ? (h1.textContent || '').trim() : '';
    if (!title && attempt < 6) {
      later(function () { tryStart(attempt + 1); }, 120);
      return;
    }
    if (!title) { busy = false; return; }

    var key = route.kind + '/' + route.slug;
    if (key === lastSlug) { busy = false; return; }
    lastSlug = key;
    busy = false;
    syncHost();

    /* 标题被「剪」走一份：只改 opacity，不动文本 */
    pulseStyle(h1, 'opacity', '.35', 900);

    var no = levelNo();
    cardIn(title, no);
    lightToc(no);
  }

  function onHash() {
    if (!alive) return;
    syncHost();
    if (busy) return;
    busy = true;
    later(function () { tryStart(0); }, 80);
  }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-idx-stage' });
    var st = document.createElement('style');
    st.id = 'ux-idx-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;
    window.addEventListener('hashchange', onHash);

    var tries = 0;
    poll = setInterval(function () {
      tries += 1;
      syncHost();
      if ((fabBox() && tries > 2) || tries > 24) { clearInterval(poll); poll = 0; }
    }, 150);
    syncHost();

    obs = new MutationObserver(function () { syncHost(); });
    try { obs.observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* 忽略 */ }

    /* 挂载时如果已经在某一关，也做一张（但记下 slug，避免反复） */
    var r = currentSlug();
    if (r) { lastSlug = r.kind + '/' + r.slug; }
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    window.removeEventListener('hashchange', onHash);
    revertAll();
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null;
    var st = document.getElementById('ux-idx-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
    busy = false;
  }

  window.FX.register('tutor', 'ux-indexcard', {
    name: '索引卡',
    note: '每换一关，它把标题剪下来做成一张索引卡，目录那项同时点亮',
    icon: '▤'
  }, { mount: mount, unmount: unmount });
})();

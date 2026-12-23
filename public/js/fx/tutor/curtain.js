/**
 * curtain.js —— ux-curtain 报幕员
 *
 * 交互：MutationObserver 盯 .tutor 的 class。is-open 出现 → 零号两耳间降下幕布
 *       （两片红绒 scaleX 0→1，0.35s）、举牌「请讲」；同时 #view 里 2–5 个 .panel
 *       被「台下压灯」（opacity .82 + filter brightness(.86)，0.2s），并加一圈暖色下边光。
 *       关闭时幕布卷起、面板全部亮回、光边消失。面板开 6s 无输入 → 木牌换「我等你想」。
 *       只对开关跳变触发。
 * 位置：面板一开 .tutor-fab 立刻 display:none，所以幕布画在 FXU.stage 里、贴 .tutor-panel 下沿。
 * 还原：面板的 opacity / filter / border-color 全量存原值，关闭或卸载立刻写回。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var alive = false;
  var obs = null;
  var poll = 0;
  var wasOpen = null;      // null = 还没同步过
  var cloth = null;
  var sign = null;
  var dims = [];           // { el, opacity, opri, filter, fpri, border, bpri }
  var idleTimer = 0;
  var relayout = 0;

  var WARM = 'rgba(255,170,90,.55)';

  var CSS = [
    /* 幕布：两片红绒，从中间往两边拉开 */
    '.ux-ctn-cloth{position:absolute;overflow:hidden;pointer-events:none;',
    '  filter:drop-shadow(0 3px 6px rgba(0,0,0,.4));}',
    '.ux-ctn-cloth>i{position:absolute;top:0;height:100%;width:51%;display:block;',
    '  background:linear-gradient(180deg,#b8262f 0%,#951a24 55%,#6d1119 100%);',
    '  transition:scale .35s cubic-bezier(.34,1.4,.64,1);}',
    '.ux-ctn-cloth>i::after{content:"";position:absolute;inset:0;',
    '  background:repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 3px,rgba(0,0,0,.10) 3px 7px);}',
    '.ux-ctn-cloth>i.a{left:0;transform-origin:0 0;scale:0 1;}',
    '.ux-ctn-cloth>i.b{right:0;transform-origin:100% 0;scale:0 1;}',
    '.ux-ctn-cloth.is-on>i.a,.ux-ctn-cloth.is-on>i.b{scale:1 1;}',
    /* 绯色下摆 */
    '.ux-ctn-cloth>u{position:absolute;left:0;right:0;bottom:0;height:3px;display:block;',
    '  background:#e6b96a;opacity:.85;}',

    /* 木牌 */
    '.ux-ctn-sign{position:absolute;min-width:46px;padding:3px 7px;pointer-events:none;',
    '  background:#6b4a25;border:1px solid #c8a468;color:#ffe9c0;',
    '  font:700 10px/1.5 var(--font-mono,monospace);letter-spacing:.1em;text-align:center;',
    '  box-shadow:2px 2px 0 0 rgba(0,0,0,.4);opacity:0;transition:opacity .2s;}',
    '.ux-ctn-sign.on{opacity:1;}'
  ].join('\n');

  function tutorRoot() { return document.querySelector('.tutor'); }
  function panelEl() { return document.querySelector('.tutor-panel'); }

  /* ── 面板压灯 ─────────────────────────────────────────── */
  function dimTargets() {
    var out = [];
    var all = document.querySelectorAll('#view .panel');
    for (var i = 0; i < all.length && out.length < 5; i += 1) {
      var el = all[i];
      if (!el.isConnected) continue;
      /* 代码区不压：读数会变难 */
      if (el.querySelector('.CodeMirror') || el.querySelector('[data-editor]')) continue;
      if (el.classList.contains('pane-code')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 60 || r.height < 60) continue;
      out.push(el);
    }
    return out;
  }

  function dimOn() {
    var list = dimTargets();
    dims = [];
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      var rec = {
        el: el,
        opacity: el.style.getPropertyValue('opacity'), opri: el.style.getPropertyPriority('opacity'),
        filter: el.style.getPropertyValue('filter'), fpri: el.style.getPropertyPriority('filter'),
        border: el.style.getPropertyValue('border-bottom'), bpri: el.style.getPropertyPriority('border-bottom')
      };
      dims.push(rec);
      try {
        el.style.setProperty('opacity', '.82');
        var f = el.style.getPropertyValue('filter');
        el.style.setProperty('filter', (f ? f + ' ' : '') + 'brightness(.86)');
        el.style.setProperty('border-bottom', '1px solid ' + WARM);
        el.style.transition = 'opacity .2s, filter .2s, border-color .2s';
      } catch (e) { /* 忽略 */ }
    }
  }

  function dimOff() {
    for (var i = 0; i < dims.length; i += 1) {
      var rec = dims[i];
      if (!rec.el || !rec.el.isConnected) continue;
      try {
        if (rec.opacity) rec.el.style.setProperty('opacity', rec.opacity, rec.opri);
        else rec.el.style.removeProperty('opacity');
        if (rec.filter) rec.el.style.setProperty('filter', rec.filter, rec.fpri);
        else rec.el.style.removeProperty('filter');
        if (rec.border) rec.el.style.setProperty('border-bottom', rec.border, rec.bpri);
        else rec.el.style.removeProperty('border-bottom');
        rec.el.style.transition = '';
      } catch (e) { /* 忽略 */ }
    }
    dims = [];
  }

  /* ── 幕布定位 ─────────────────────────────────────────── */
  function layoutCloth() {
    if (!cloth) return;
    var p = panelEl();
    var r = p ? p.getBoundingClientRect() : null;
    if (!r || r.width < 40) {
      /* 面板还没量出来：先贴右下角 */
      cloth.style.left = Math.round(window.innerWidth - 356) + 'px';
      cloth.style.top = Math.round(window.innerHeight - 200) + 'px';
      cloth.style.width = '340px';
      cloth.style.height = '20px';
      return;
    }
    cloth.style.left = Math.round(r.left) + 'px';
    cloth.style.width = Math.round(r.width) + 'px';
    cloth.style.height = '18px';
    cloth.style.top = Math.round(r.bottom - 4) + 'px';
  }

  function layoutSign() {
    if (!sign) return;
    var p = panelEl();
    var r = p ? p.getBoundingClientRect() : null;
    if (!r || r.width < 40) {
      sign.style.left = Math.round(window.innerWidth - 190) + 'px';
      sign.style.top = Math.round(window.innerHeight - 236) + 'px';
      return;
    }
    sign.style.left = Math.round(r.left + r.width / 2 - 22) + 'px';
    sign.style.top = Math.round(r.top - 26) + 'px';
  }

  function ensureCloth() {
    if (!S || cloth) return;
    cloth = document.createElement('div');
    cloth.className = 'ux-ctn-cloth';
    cloth.innerHTML = '<i class="a"></i><i class="b"></i><u></u>';
    S.add(cloth);
    layoutCloth();
  }

  function ensureSign() {
    if (!S || sign) return;
    sign = document.createElement('div');
    sign.className = 'ux-ctn-sign';
    sign.textContent = '请讲';
    S.add(sign);
    layoutSign();
  }

  /* ── 开 / 关 ──────────────────────────────────────────── */
  function curtainIn() {
    ensureCloth();
    ensureSign();
    layoutCloth();
    layoutSign();
    if (cloth) cloth.classList.add('is-on');
    if (sign) {
      sign.textContent = '请讲';
      sign.classList.add('on');
    }
    dimOn();
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      idleTimer = 0;
      if (sign && sign.classList.contains('on')) sign.textContent = '我等你想';
    }, 6000);
  }

  function curtainOut() {
    if (cloth) cloth.classList.remove('is-on');
    if (sign) sign.classList.remove('on');
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
    dimOff();
  }

  function sync() {
    if (!alive) return;
    var root = tutorRoot();
    if (!root) return;
    var open = root.classList.contains('is-open');
    if (wasOpen === open) {
      if (open) { layoutCloth(); layoutSign(); }
      return;
    }
    var first = wasOpen === null;
    wasOpen = open;
    if (first) {
      /* 挂载时就开着：只摆好，不表演 */
      if (open) { curtainIn(); }
      return;
    }
    if (open) curtainIn();
    else curtainOut();
  }

  function onInput() {
    if (!alive) return;
    if (sign && sign.classList.contains('on') && sign.textContent !== '请讲') sign.textContent = '请讲';
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      idleTimer = 0;
      if (sign && sign.classList.contains('on')) sign.textContent = '我等你想';
    }, 6000);
  }

  function onResize() { layoutCloth(); layoutSign(); }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-ctn-stage' });
    var st = document.createElement('style');
    st.id = 'ux-ctn-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;

    /* 盯 .tutor 的 class 变化 */
    function attach() {
      var root = tutorRoot();
      if (!root) return false;
      obs = new MutationObserver(sync);
      try { obs.observe(root, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* 忽略 */ }
      sync();
      return true;
    }
    if (!attach()) {
      var tries = 0;
      poll = setInterval(function () {
        tries += 1;
        if (attach() || tries > 40) { clearInterval(poll); poll = 0; }
      }, 150);
    }

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('input', onInput, true);
    relayout = setInterval(function () {
      if (alive && wasOpen) { layoutCloth(); layoutSign(); }
    }, 900);
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (relayout) { clearInterval(relayout); relayout = 0; }
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    window.removeEventListener('resize', onResize);
    document.removeEventListener('input', onInput, true);
    dimOff();
    var st = document.getElementById('ux-ctn-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    cloth = null;
    sign = null;
    wasOpen = null;
  }

  window.FX.register('tutor', 'ux-curtain', {
    name: '报幕员',
    note: '你一开提问框，它降幕鞠躬，台下那几块灯就暗一层',
    icon: '❖'
  }, { mount: mount, unmount: unmount });
})();

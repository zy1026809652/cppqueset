/**
 * prism.js —— ux-prism 棱镜光彩
 *
 * 交互：你一换主题（window 的 themechange，兜底再盯 html[data-theme] 的 MutationObserver），
 *       零号举棱镜，从胸口展开一把七色扇形光带（0.9s 张 + 0.5s 收），
 *       同时页面里最多 8 块 .panel/.level-card/.kb-card/.btn 按顺序各「过一遍色散」
 *       （filter: hue-rotate(i*7deg) saturate(1.2)，每块错 70ms、持续 420ms 后清空），
 *       最后一帧落下一次性的极淡彩虹 sweep（1.4s 后移除）。
 * 还原：块上的 filter 用旧值拼接后 pulse 回滚；sweep 与 canvas 都在 stage 里，到点移除。
 * 连续切换只重播一次（1.6s 内合并）。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var mini = null;
  var canvas = null;
  var ctx = null;
  var raf = 0;
  var alive = false;
  var live = [];
  var timers = [];
  var obs = null;
  var poll = 0;
  var sweep = null;
  var startAt = 0;
  var lastRun = 0;

  var DUR = 1400;

  var CSS = [
    '.ux-prm-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-prm-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-prm-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-prm-mini>i:nth-child(2){left:33px;top:22px;}',
    /* 棱镜本体：一个三角 */
    '.ux-prm-glass{position:absolute;width:0;height:0;pointer-events:none;opacity:0;',
    '  border-left:9px solid transparent;border-right:9px solid transparent;',
    '  border-bottom:16px solid rgba(200,235,255,.55);',
    '  filter:drop-shadow(0 0 6px rgba(160,220,255,.6));',
    '  animation:ux-prm-lift .5s ease-out forwards;}',
    '@keyframes ux-prm-lift{0%{opacity:0;translate:0 8px}40%{opacity:1}100%{opacity:1;translate:0 0}}',
    '.ux-prm-sweep{position:absolute;inset:0;pointer-events:none;opacity:0;',
    '  background:linear-gradient(102deg, rgba(255,60,60,0) 0%, rgba(255,80,60,.05) 18%,',
    '    rgba(255,190,60,.06) 34%, rgba(240,255,90,.055) 48%, rgba(70,235,140,.055) 62%,',
    '    rgba(80,150,255,.06) 78%, rgba(190,90,255,0) 100%);',
    '  animation:ux-prm-fade 1.4s ease-out forwards;}',
    '@keyframes ux-prm-fade{0%{opacity:0}22%{opacity:1}70%{opacity:.7}100%{opacity:0}}'
  ].join('\n');

  var BANDS = ['#ff3b3b', '#ff9f3b', '#ffe23b', '#5bff8f', '#3bd4ff', '#5b7bff', '#c46bff'];

  function later(fn, ms) {
    var id = setTimeout(function () {
      var i = timers.indexOf(id);
      if (i >= 0) timers.splice(i, 1);
      if (alive) fn();
    }, ms);
    timers.push(id);
    return id;
  }

  function pulseFilter(el, extra, ms) {
    if (!el || !el.isConnected) return;
    var old = el.style.getPropertyValue('filter');
    var pri = el.style.getPropertyPriority('filter');
    var rec = { el: el, old: old, pri: pri, t: 0 };
    live.push(rec);
    try { el.style.setProperty('filter', (old ? old + ' ' : '') + extra, pri); } catch (e) { return; }
    rec.t = setTimeout(function () {
      var i = live.indexOf(rec);
      if (i >= 0) live.splice(i, 1);
      putBack(rec);
    }, ms);
  }

  function putBack(rec) {
    if (!rec || !rec.el || !rec.el.isConnected) return;
    try {
      if (rec.old) rec.el.style.setProperty('filter', rec.old, rec.pri);
      else rec.el.style.removeProperty('filter');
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
    mini.className = 'ux-prm-mini';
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

  function anchor() {
    var f = fabBox();
    if (f) return { x: f.box.left + f.box.width / 2, y: f.box.top + f.box.height / 2 };
    if (mini) {
      var m = mini.getBoundingClientRect();
      if (m.width > 24) return { x: m.left + m.width / 2, y: m.top + m.height / 2 };
    }
    return { x: window.innerWidth - 44, y: window.innerHeight - 44 };
  }

  /* ── 页面里的候选块（最多 8）────────────────────────── */
  function blocks() {
    var out = [];
    var H = window.innerHeight;
    var all = document.querySelectorAll('#view .panel, #view .level-card, #view .kb-card, #view .btn');
    for (var i = 0; i < all.length && out.length < 8; i += 1) {
      var el = all[i];
      if (!el.isConnected) continue;
      if (el.closest('.cz') || el.closest('.tutor') || el.closest('.fxu-stage')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 30 || r.height < 16) continue;
      if (r.bottom < 60 || r.top > H - 8) continue;
      out.push(el);
    }
    return out;
  }

  /* ── 扇形七色带 ───────────────────────────────────────── */
  function fitCanvas() {
    if (!canvas) return;
    var d = Math.min(2, window.devicePixelRatio || 1);
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function draw(now) {
    if (!alive || !ctx || !canvas) { raf = 0; return; }
    var t = (now - startAt) / DUR;   // 0..1
    if (t >= 1) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      canvas = null; ctx = null; raf = 0;
      return;
    }
    var ap = anchor();
    var W = window.innerWidth;
    var H = window.innerHeight;
    ctx.clearRect(0, 0, W, H);

    /* 0→0.64 张开，0.64→1 收回 */
    var grow = t < 0.64 ? easeOut(t / 0.64) : 1 - easeIn((t - 0.64) / 0.36);
    var R = 170 * grow;
    var base = -0.35;                 // 扇形中心角（弧度）
    var span = 0.70 * (0.35 + 0.65 * grow);  // ≈40°
    var n = 7;
    for (var i = 0; i < n; i += 1) {
      var a0 = base + span * (i / n - 0.5);
      var a1 = base + span * ((i + 1) / n - 0.5);
      ctx.beginPath();
      ctx.moveTo(ap.x, ap.y);
      ctx.arc(ap.x, ap.y, Math.max(1, R), a0, a1);
      ctx.closePath();
      ctx.fillStyle = hexA(BANDS[i], 0.20 * grow);
      ctx.fill();
    }
    /* 棱镜高光 */
    ctx.beginPath();
    ctx.arc(ap.x, ap.y, Math.max(1, R * 0.12), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * grow) + ')';
    ctx.fill();

    raf = requestAnimationFrame(draw);
  }

  function easeOut(v) { return 1 - Math.pow(1 - v, 3); }
  function easeIn(v) { return v * v * v; }

  function hexA(hex, a) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ── 主交互 ───────────────────────────────────────────── */
  function burst() {
    if (!alive || !S) return;
    var now = performance.now();
    if (now - lastRun < 1600) return;   // 连续切换只重播一次
    lastRun = now;
    syncHost();

    /* 一次当帧：全部写操作集中在同一批 */
    var list = blocks();
    for (var i = 0; i < list.length; i += 1) {
      (function (el, idx) {
        later(function () {
          pulseFilter(el, 'hue-rotate(' + (idx * 7) + 'deg) saturate(1.2)', 420);
        }, idx * 70);
      })(list[i], i);
    }

    /* 棱镜本体（三角），贴在零号上方 */
    var ap = anchor();
    var g = document.createElement('div');
    g.className = 'ux-prm-glass';
    g.style.left = Math.round(ap.x + 8) + 'px';
    g.style.top = Math.round(ap.y - 40) + 'px';
    S.add(g);
    later(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 900);

    /* 扇形光带 */
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;';
    ctx = canvas.getContext('2d');
    S.add(canvas);
    fitCanvas();
    startAt = performance.now();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);

    /* 一次性的页面级彩虹 sweep */
    if (sweep && sweep.parentNode) sweep.parentNode.removeChild(sweep);
    sweep = document.createElement('div');
    sweep.className = 'ux-prm-sweep';
    S.add(sweep);
    later(function () {
      if (sweep && sweep.parentNode) sweep.parentNode.removeChild(sweep);
      sweep = null;
    }, 1450);
  }

  function onResize() { fitCanvas(); }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-prm-stage' });
    var st = document.createElement('style');
    st.id = 'ux-prm-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;
    window.addEventListener('themechange', burst);
    window.addEventListener('resize', onResize, { passive: true });

    /* 兜底：直接改 data-theme 的场景 */
    obs = new MutationObserver(function () { syncHost(); burst(); });
    try { obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { /* 忽略 */ }

    var tries = 0;
    poll = setInterval(function () {
      tries += 1;
      syncHost();
      if ((fabBox() && tries > 2) || tries > 24) { clearInterval(poll); poll = 0; }
    }, 150);
    syncHost();
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    window.removeEventListener('themechange', burst);
    window.removeEventListener('resize', onResize);
    revertAll();
    var st = document.getElementById('ux-prm-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
    canvas = null;
    ctx = null;
    sweep = null;
  }

  window.FX.register('tutor', 'ux-prism', {
    name: '棱镜',
    note: '一换主题，它把光拆成七色，页面跟着过一遍色散',
    icon: '◭'
  }, { mount: mount, unmount: unmount });
})();

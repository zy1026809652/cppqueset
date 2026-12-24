/**
 * waggle.js —— ux-waggle 蜂摆舞
 *
 * 交互：pointermove 取最近轨迹的累计转角（三点叉乘，2s 窗口）；2 秒内转过 >300°
 *       判定「你在画圈」→ 零号落地绕 8 字跑 3 圈（每圈 0.9s），腹部 rotate ±22°、翅膀高频抖；
 *       同时 #view 里最多 6 个 .chip / .map-toc-item 按页面顺序各占 1/6 相位，
 *       沿同一条 8 字轨迹做 translate 位移（幅度 ≤10px），一圈结束全部回位；
 *       头顶浮出「蜜源 120°」。停手 1s 收翅，轨迹 0.8s 淡出。
 * 还原：标签只用独立的 translate 属性（不动 transform），一圈后清空；0.9s 内必归零。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var mini = null;
  var sprite = null;
  var label = null;
  var alive = false;
  var poll = 0;
  var obs = null;
  var raf = 0;

  var pts = [];
  var lastCheck = 0;
  var lastDance = 0;
  var dancing = false;
  var danceStart = 0;
  var moveStart = 0;
  var tags = [];      // { el, phase }
  var lastAngle = 0;
  var lastDraw = 0;
  var danceHome = null;

  var LOOP = 900;     // 一圈 0.9s
  var LOOPS = 3;

  var CSS = [
    '.ux-wgl-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-wgl-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-wgl-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-wgl-mini>i:nth-child(2){left:33px;top:22px;}',

    /* 起舞的小蜂零号 */
    '.ux-wgl-bee{position:absolute;width:26px;height:26px;pointer-events:none;',
    '  border:2px solid var(--amber,#ffd166);background:rgba(255,209,102,.18);',
    '  border-radius:50%;opacity:0;transition:opacity .2s;}',
    '.ux-wgl-bee.on{opacity:1;}',
    '.ux-wgl-bee>i{position:absolute;top:8px;width:5px;height:8px;background:var(--amber,#ffd166);}',
    '.ux-wgl-bee>i:nth-child(1){left:5px;}',
    '.ux-wgl-bee>i:nth-child(2){right:5px;}',
    /* 两对翅膀 */
    '.ux-wgl-bee>b{position:absolute;width:12px;height:6px;top:-2px;left:-3px;',
    '  background:rgba(230,245,255,.55);border-radius:50% 50% 40% 40%;',
    '  transform-origin:0 60%;}',
    '.ux-wgl-bee>b:nth-of-type(2){left:auto;right:-3px;transform-origin:100% 60%;}',
    '.ux-wgl-bee.dance>b{animation:ux-wgl-flap .05s linear infinite alternate;}',
    '@keyframes ux-wgl-flap{from{rotate:-16deg}to{rotate:16deg}}',
    /* 腹部摆动挂在真零号身上（独立 rotate 属性，不碰 transform） */
    '.ux-wgl-fab.ux-wgl-dance .tutor-face{animation:ux-wgl-abe .9s ease-in-out infinite;}',
    '.ux-wgl-mini.ux-wgl-dance{animation:ux-wgl-abe .9s ease-in-out infinite;}',
    '@keyframes ux-wgl-abe{0%,100%{rotate:-4deg}50%{rotate:4deg}}',

    /* 蜜源小牌 */
    '.ux-wgl-tag{position:absolute;padding:2px 6px;pointer-events:none;opacity:0;',
    '  background:var(--panel,#0f0d1e);border:1px solid var(--amber,#ffd166);',
    '  color:var(--amber,#ffd166);font:700 10px/1.4 var(--font-mono,monospace);',
    '  letter-spacing:.06em;transition:opacity .18s;white-space:nowrap;}',
    '.ux-wgl-tag.on{opacity:1;}',

    /* 8 字残迹 */
    '.ux-wgl-trail{position:absolute;width:120px;height:56px;pointer-events:none;opacity:0;',
    '  border:1px dashed rgba(255,209,102,.5);border-radius:50% 50% 50% 50%;',
    '  transition:opacity .8s ease-out;}',
    '.ux-wgl-trail.on{opacity:1;transition:opacity .2s;}'
  ].join('\n');

  function fabBox() {
    var f = document.querySelector('.tutor-fab');
    if (!f) return null;
    var r = f.getBoundingClientRect();
    return r.width > 24 ? { el: f, box: r } : null;
  }

  function ensureMini() {
    if (mini || !S) return;
    mini = document.createElement('div');
    mini.className = 'ux-wgl-mini';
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

  /* ── 候选标签（最多 6）────────────────────────────────── */
  function collectTags() {
    var out = [];
    var H = window.innerHeight;
    var all = document.querySelectorAll('#view .chip, #view .map-toc-item');
    for (var i = 0; i < all.length && out.length < 6; i += 1) {
      var el = all[i];
      if (!el.isConnected) continue;
      if (el.closest('.CodeMirror') || el.closest('input,textarea')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 12 || r.height < 8) continue;
      if (r.bottom < 56 || r.top > H - 4) continue;
      out.push(el);
    }
    return out;
  }

  function setTag(el, dx, dy) {
    try { el.style.setProperty('translate', dx.toFixed(2) + 'px ' + dy.toFixed(2) + 'px'); }
    catch (e) { /* 忽略 */ }
  }

  function clearTag(el) {
    try { el.style.removeProperty('translate'); } catch (e) { /* 忽略 */ }
  }

  function clearTags() {
    for (var i = 0; i < tags.length; i += 1) clearTag(tags[i].el);
    tags = [];
  }

  /* ── 8 字轨迹 ────────────────────────────────────────── */
  function lemniscate(t, A, B) {
    return { x: A * Math.cos(t), y: B * Math.sin(t) * Math.cos(t) };
  }

  function frame(now) {
    raf = 0;
    if (!alive || !dancing || document.hidden) return;
    var minGap = (window.FXCursorUtil && window.FXCursorUtil.frameIntervalMs) ? window.FXCursorUtil.frameIntervalMs(40) : 25;
    if (lastDraw && now - lastDraw < minGap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastDraw = now;

    var el = (now - danceStart) / LOOP;    // 已跑圈数
    if (el >= LOOPS) {
      endDance();
      return;
    }
    var A = 46;
    var B = 26;
    var pos = lemniscate(el * Math.PI * 2, A, B);

    if (sprite) {
      sprite.style.setProperty('translate', (pos.x).toFixed(1) + 'px ' + (pos.y).toFixed(1) + 'px');
    }

    /* 标签：同一轨迹的 1/6 相位，幅度压到 10px 以内 */
    if (el < 1) {
      for (var i = 0; i < tags.length; i += 1) {
        var ph = el * Math.PI * 2 + (i / Math.max(1, tags.length)) * Math.PI * 2;
        var p = lemniscate(ph, 10, 7);
        setTag(tags[i].el, p.x, p.y);
      }
    } else if (tags.length) {
      clearTags();
    }

    raf = requestAnimationFrame(frame);
  }

  function endDance() {
    dancing = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    clearTags();
    if (sprite) {
      sprite.classList.remove('on', 'dance');
      sprite.style.removeProperty('translate');
    }
    var f = fabBox();
    if (f) f.el.classList.remove('ux-wgl-fab', 'ux-wgl-dance');
    if (mini) mini.classList.remove('ux-wgl-dance');
    if (label) label.classList.remove('on');
    var tr = S && S.el ? S.el.querySelector('.ux-wgl-trail') : null;
    if (tr) tr.classList.remove('on');
  }

  function dance() {
    if (!alive || dancing || !S) return;
    var now = performance.now();
    if (now - lastDance < 2200) return;
    lastDance = now;
    syncHost();

    dancing = true;
    danceStart = now;

    var hm = home();
    if (!sprite) {
      sprite = document.createElement('div');
      sprite.className = 'ux-wgl-bee';
      sprite.innerHTML = '<b></b><b></b><i></i><i></i>';
      S.add(sprite);
    }
    sprite.style.left = Math.round(hm.x - 13) + 'px';
    sprite.style.top = Math.round(hm.y - 13) + 'px';
    sprite.classList.add('on', 'dance');

    var f = fabBox();
    if (f) f.el.classList.add('ux-wgl-fab', 'ux-wgl-dance');
    if (mini) mini.classList.add('ux-wgl-dance');

    /* 8 字残迹 */
    if (!S.el.querySelector('.ux-wgl-trail')) {
      var tr = document.createElement('div');
      tr.className = 'ux-wgl-trail';
      S.add(tr);
    }
    var trail = S.el.querySelector('.ux-wgl-trail');
    if (trail) {
      trail.style.left = Math.round(hm.x - 60) + 'px';
      trail.style.top = Math.round(hm.y - 28) + 'px';
      trail.classList.add('on');
    }

    /* 蜜源小牌 */
    if (!label) {
      label = document.createElement('div');
      label.className = 'ux-wgl-tag';
      S.add(label);
    }
    var deg = Math.round((lastAngle * 180 / Math.PI) / 15) * 15;
    if (!isFinite(deg) || deg === 0) deg = 120;
    label.textContent = '蜜源 ' + ((deg + 360) % 360) + '°';
    label.style.left = Math.round(hm.x - 34) + 'px';
    label.style.top = Math.round(hm.y - 52) + 'px';
    label.classList.add('on');

    /* 标签排队 */
    tags = [];
    var list = collectTags();
    for (var i = 0; i < list.length; i += 1) tags.push({ el: list[i], phase: i / list.length });

    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);

    /* 3 圈跑完 + 余量后再收 */
    setTimeout(function () { if (alive && dancing) endDance(); }, LOOP * LOOPS + 60);
    /* 停手 1s 收翅：label 与 trail 0.8s 淡出 */
    setTimeout(function () {
      if (!alive) return;
      if (label) label.classList.remove('on');
      if (trail) trail.classList.remove('on');
    }, LOOP * LOOPS + 200);
  }

  /* ── 转角累计 ────────────────────────────────────────── */
  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    pts.push({ x: e.clientX, y: e.clientY, t: now });
    while (pts.length && now - pts[0].t > 2000) pts.shift();
    if (pts.length > 70) pts.shift();

    if (now - lastCheck < 80) return;
    lastCheck = now;
    if (pts.length < 4) return;

    var turn = 0;
    for (var i = 1; i < pts.length - 1; i += 1) {
      var a1 = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
      var a2 = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
      var d = a2 - a1;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      turn += d;
    }
    var last = pts[pts.length - 1];
    var prev = pts[pts.length - 2];
    lastAngle = Math.atan2(last.y - prev.y, last.x - prev.x);

    if (Math.abs(turn) > Math.PI * 300 / 180) {
      pts.length = 0;
      dance();
    }
  }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-wgl-stage' });
    var st = document.createElement('style');
    st.id = 'ux-wgl-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });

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
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    document.removeEventListener('pointermove', onMove);
    clearTags();
    dancing = false;
    var f = document.querySelector('.tutor-fab');
    if (f) f.classList.remove('ux-wgl-fab', 'ux-wgl-dance');
    var st = document.getElementById('ux-wgl-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    sprite = null;
    label = null;
    mini = null;
  }

  window.FX.register('tutor', 'ux-waggle', {
    name: '蜂摆舞',
    note: '你在页面上画圈，它跳 8 字舞，标签跟着排一遍',
    icon: '⬡'
  }, { mount: mount, unmount: unmount });
})();

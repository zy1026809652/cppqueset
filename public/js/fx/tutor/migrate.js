/**
 * migrate.js —— ux-migrate 候鸟迁徙
 *
 * 交互：document 的 visibilitychange。隐藏时**只记时刻**（sessionStorage，不落库、不播动画）。
 *       回来时按离开时长分档：
 *         < 3s   → 只眨两下；
 *         3–20s  → 歪头看一眼；
 *         > 20s  → 零号化纸鸟从屏幕右上沿贝塞尔飞回（0.7s，两帧扇翅），落地变回零号、
 *                  脚边放一根草 3s；同时 #view 里最多 6 个块按右上→左下顺序
 *                  translate(6px,-4px) + opacity .94，每块错 60ms 落回原位（像被风放回来）；
 *                  顶栏 #user-points 闪一粒绿光；
 *         > 2h   → 换成落叶并写「迁徙 N 天」。
 * 还原：块的 translate / opacity 与积分绿光全部记原值，0.7s 内写回；临时节点在 stage 里。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var mini = null;
  var alive = false;
  var poll = 0;
  var obs = null;
  var raf = 0;

  var bird = null;
  var grass = null;
  var label = null;
  var timers = [];
  var live = [];

  var AWAY_KEY = 'cq:tutor:away';

  var CSS = [
    '.ux-mgr-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-mgr-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-mgr-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-mgr-mini>i:nth-child(2){left:33px;top:22px;}',

    /* 纸鸟 */
    '.ux-mgr-bird{position:absolute;width:34px;height:20px;pointer-events:none;}',
    '.ux-mgr-bird .b-body{position:absolute;left:6px;top:7px;width:22px;height:7px;',
    '  background:#d8e6f2;clip-path:polygon(0 50%,100% 0,78% 50%,100% 100%);}',
    '.ux-mgr-bird .b-w{position:absolute;left:10px;top:2px;width:14px;height:6px;',
    '  background:#f2f8ff;transform-origin:20% 100%;animation:ux-mgr-flap .16s linear infinite alternate;}',
    '@keyframes ux-mgr-flap{from{rotate:-26deg}to{rotate:20deg}}',
    /* 草 / 落叶 */
    '.ux-mgr-grass{position:absolute;width:22px;height:12px;pointer-events:none;',
    '  opacity:0;animation:ux-mgr-drop .4s ease-out forwards;}',
    '@keyframes ux-mgr-drop{0%{opacity:0;translate:0 -10px}100%{opacity:1;translate:0 0}}',
    '.ux-mgr-grass>i{position:absolute;bottom:0;left:2px;width:2px;height:11px;',
    '  background:#7fc46a;transform-origin:50% 100%;}',
    '.ux-mgr-grass>i:nth-child(2){left:6px;height:9px;rotate:-12deg;}',
    '.ux-mgr-grass>i:nth-child(3){left:10px;height:12px;rotate:8deg;}',
    '.ux-mgr-grass>i:nth-child(4){left:14px;height:8px;rotate:-6deg;}',
    '.ux-mgr-grass>i:nth-child(5){left:18px;height:10px;rotate:14deg;}',
    '.ux-mgr-grass.is-leaf>i{background:#d08a3a;}',
    '.ux-mgr-grass.is-leaf>i:nth-child(n+3){display:none;}',

    /* 小标签 */
    '.ux-mgr-tag{position:absolute;padding:2px 7px;pointer-events:none;opacity:0;',
    '  background:var(--panel,#0f0d1e);border:1px solid rgba(140,220,255,.6);',
    '  color:#a9e6ff;font:700 10px/1.5 var(--font-mono,monospace);letter-spacing:.06em;',
    '  transition:opacity .2s;white-space:nowrap;}',
    '.ux-mgr-tag.on{opacity:1;}',

    /* 眨眼 / 歪头（独立变换属性，不碰 .tutor-eye 的 transform 动画） */
    '.tutor-fab.ux-mgr-fab.ux-mgr-blink .tutor-face{animation:ux-mgr-blink .3s ease-in-out 2;}',
    '.ux-mgr-mini.ux-mgr-blink{animation:ux-mgr-blink .3s ease-in-out 2;}',
    '@keyframes ux-mgr-blink{0%,100%{scale:1 1}50%{scale:1 .3}}',
    '.tutor-fab.ux-mgr-fab.ux-mgr-tilt .tutor-face{animation:ux-mgr-tilt .8s ease-in-out;}',
    '.ux-mgr-mini.ux-mgr-tilt{animation:ux-mgr-tilt .8s ease-in-out;}',
    '@keyframes ux-mgr-tilt{0%,100%{rotate:0}40%{rotate:-9deg}70%{rotate:5deg}}'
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
    /* 同一元素同一属性上有多段脉冲时只留一条，原值不会被自己覆盖 */
    for (var i = 0; i < live.length; i += 1) {
      var r = live[i];
      if (r.el === el && r.prop === prop) {
        if (r.t) clearTimeout(r.t);
        try { el.style.setProperty(prop, val, r.pri); } catch (e) { /* 忽略 */ }
        r.t = setTimeout(function () { dropRec(r); }, ms);
        return;
      }
    }
    var rec = { el: el, prop: prop, old: el.style.getPropertyValue(prop), pri: el.style.getPropertyPriority(prop), t: 0 };
    live.push(rec);
    try { el.style.setProperty(prop, val, rec.pri); } catch (e) { return; }
    rec.t = setTimeout(function () { dropRec(rec); }, ms);
  }

  function dropRec(rec) {
    var i = live.indexOf(rec);
    if (i >= 0) live.splice(i, 1);
    putBack(rec);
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
    mini.className = 'ux-mgr-mini';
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
    if (f) return { x: f.box.left + f.box.width / 2, y: f.box.top + f.box.height / 2, el: f.el };
    if (mini) {
      var m = mini.getBoundingClientRect();
      if (m.width > 24) return { x: m.left + m.width / 2, y: m.top + m.height / 2, el: mini };
    }
    return { x: window.innerWidth - 44, y: window.innerHeight - 44, el: null };
  }

  function store(ts) {
    try { sessionStorage.setItem(AWAY_KEY, String(ts)); } catch (e) { /* 无痕模式 */ }
  }

  function stored() {
    try {
      var v = Number(sessionStorage.getItem(AWAY_KEY) || 0);
      return isFinite(v) ? v : 0;
    } catch (e) { return 0; }
  }

  /* ── 眨眼 / 歪头 ──────────────────────────────────────── */
  function blinkOrTilt(cls) {
    var h = home();
    if (!h.el) return;
    if (h.el !== mini) h.el.classList.add('ux-mgr-fab');
    h.el.classList.remove(cls);
    void h.el.offsetWidth;
    h.el.classList.add(cls);
    setTimeout(function () { if (h.el) h.el.classList.remove(cls); }, 900);
  }

  /* ── 页面上被风放回来的块 ─────────────────────────────── */
  function blocks() {
    var view = document.getElementById('view');
    var out = [];
    if (!view) return out;
    var H = window.innerHeight;
    function ok(el) {
      if (!el || !el.isConnected) return false;
      if (el.querySelector && el.querySelector('.CodeMirror')) return false;
      if (el.closest('.tutor') || el.closest('.fxu-stage')) return false;
      var r = el.getBoundingClientRect();
      if (r.width < 48 || r.height < 22) return false;
      if (r.bottom < 60 || r.top > H - 10) return false;
      return true;
    }
    var kids = view.querySelectorAll('.panel, .level-card, .kb-card, .chip, .map-toc-item, section, article');
    for (var i = 0; i < kids.length && out.length < 6; i += 1) if (ok(kids[i])) out.push(kids[i]);
    /* 一个都没命中（纯文字页）：退到 #view 的直属块 */
    if (!out.length) {
      var direct = view.children;
      for (var j = 0; j < direct.length && out.length < 6; j += 1) if (ok(direct[j])) out.push(direct[j]);
    }
    return out;
  }

  function windBack() {
    var list = blocks();
    for (var i = 0; i < list.length; i += 1) {
      (function (el, idx) {
        later(function () {
          pulseStyle(el, 'translate', '6px -4px', 260);
          pulseStyle(el, 'opacity', '.94', 260);
          later(function () {
            /* 落回：过渡一下更像被风放回来 */
            try { el.style.transition = 'translate .28s ease-out, opacity .28s ease-out'; } catch (e) { /* 忽略 */ }
            pulseStyle(el, 'translate', '0 0', 40);
            later(function () {
              if (!el || !el.isConnected) return;
              try { el.style.removeProperty('transition'); } catch (e) { /* 忽略 */ }
            }, 320);
          }, 300);
        }, idx * 60);
      })(list[i], i);
    }
  }

  /* ── 纸鸟飞回 ─────────────────────────────────────────── */
  function flyHome() {
    if (!S) return;
    var h = home();
    if (!bird) {
      bird = document.createElement('div');
      bird.className = 'ux-mgr-bird';
      bird.innerHTML = '<span class="b-w"></span><span class="b-body"></span>';
      S.add(bird);
    }
    var sx = window.innerWidth + 30;
    var sy = -30;
    var cx = window.innerWidth - 140;
    var cy = 60;
    var ex = h.x;
    var ey = h.y;
    var t0 = performance.now();
    var DUR = 700;

    if (raf) cancelAnimationFrame(raf);
    function step(now) {
      if (!alive || !bird) { raf = 0; return; }
      var t = Math.min(1, (now - t0) / DUR);
      var u = 1 - t;
      var x = u * u * sx + 2 * u * t * cx + t * t * ex;
      var y = u * u * sy + 2 * u * t * cy + t * t * ey;
      bird.style.left = Math.round(x - 17) + 'px';
      bird.style.top = Math.round(y - 10) + 'px';
      bird.style.opacity = t > 0.88 ? String((1 - t) / 0.12) : '1';
      if (t >= 1) {
        if (bird.parentNode) bird.parentNode.removeChild(bird);
        bird = null;
        raf = 0;
        land();
        return;
      }
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }

  function land() {
    var h = home();
    /* 脚边放一根草 */
    if (!grass) {
      grass = document.createElement('div');
      grass.className = 'ux-mgr-grass';
      grass.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
      S.add(grass);
    }
    grass.style.left = Math.round(h.x - 2) + 'px';
    grass.style.top = Math.round(h.y + 22) + 'px';
    blinkOrTilt('ux-mgr-tilt');
    later(function () {
      if (grass && grass.parentNode) grass.parentNode.removeChild(grass);
      grass = null;
    }, 3000);
  }

  function leaf(days) {
    var h = home();
    if (!S) return;
    if (grass && grass.parentNode) grass.parentNode.removeChild(grass);
    grass = document.createElement('div');
    grass.className = 'ux-mgr-grass is-leaf';
    grass.innerHTML = '<i></i><i></i>';
    grass.style.left = Math.round(h.x) + 'px';
    grass.style.top = Math.round(h.y + 22) + 'px';
    S.add(grass);
    later(function () {
      if (grass && grass.parentNode) grass.parentNode.removeChild(grass);
      grass = null;
    }, 4000);

    if (!label) {
      label = document.createElement('div');
      label.className = 'ux-mgr-tag';
      S.add(label);
    }
    label.textContent = '迁徙 ' + days + ' 天';
    label.style.left = Math.round(Math.max(8, h.x - 90)) + 'px';
    label.style.top = Math.round(h.y - 46) + 'px';
    label.classList.add('on');
    later(function () { if (label) label.classList.remove('on'); }, 2600);
  }

  function pointsFlash() {
    var p = document.getElementById('user-points');
    if (!p) return;
    pulseStyle(p, 'box-shadow', '0 0 0 2px rgba(80,230,140,.85), 0 0 12px rgba(80,230,140,.4)', 900);
  }

  /* ── 主交互 ───────────────────────────────────────────── */
  function onVis() {
    if (!alive) return;
    if (document.visibilityState === 'hidden') {
      store(Date.now());
      return;
    }
    var at = stored();
    if (!at) return;
    store(0);
    var away = Date.now() - at;
    if (away < 1000) return;
    syncHost();

    if (away < 3000) {
      blinkOrTilt('ux-mgr-blink');
      return;
    }
    if (away < 20000) {
      blinkOrTilt('ux-mgr-tilt');
      return;
    }
    if (away > 2 * 3600 * 1000) {
      leaf(Math.max(1, Math.round(away / 86400000)));
      return;
    }
    flyHome();
    windBack();
    pointsFlash();
  }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-mgr-stage' });
    var st = document.createElement('style');
    st.id = 'ux-mgr-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;
    document.addEventListener('visibilitychange', onVis);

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
    document.removeEventListener('visibilitychange', onVis);
    revertAll();
    var f = document.querySelector('.tutor-fab');
    if (f) f.classList.remove('ux-mgr-fab', 'ux-mgr-blink', 'ux-mgr-tilt');
    var st = document.getElementById('ux-mgr-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
    bird = null;
    grass = null;
    label = null;
  }

  window.FX.register('tutor', 'ux-migrate', {
    name: '候鸟迁徙',
    note: '你切走标签它就飞走，回来时叼根草落下，页面像刚被风吹回来',
    icon: '⌁'
  }, { mount: mount, unmount: unmount });
})();

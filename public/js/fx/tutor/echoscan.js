/**
 * echoscan.js —— ux-echoscan 声呐回声
 *
 * （原名 sonar，因与光标通道的 ux-sonar 撞 id，主控统一改名为 echoscan）
 * 交互：悬停零号 600ms，或每 9s 自触发一次：从嘴部发出一圈声呐波（canvas 圆环
 *       0→240px，0.55s）。波扫过时按 30° 采一次 document.elementFromPoint，
 *       命中 a/button/input/.panel 就记下元素与距离——**单次脉冲最多 12 次采样，绝不常驻扫描**。
 *       按距离由近到远，给命中元素加 1px 青色 outline + filter:brightness(1.15)，
 *       每 45ms 一个；全部亮起后停 0.4s，再按同样顺序逐个熄灭。命中 >6 时耳朵抖一下并显示「回声 7 处」。
 * 注意：页面滚动中暂停触发（采样坐标会漂）。
 * 还原：outline / filter 全部记原值，熄灭时写回；卸载强制全量还原。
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
  var poll = 0;
  var obs = null;
  var autoTimer = 0;

  var firing = false;
  var lastFire = 0;
  var lastScroll = 0;
  var hoverFrom = 0;
  var hoverTimer = 0;
  var pulseStart = 0;
  var sampled = 0;
  var hits = [];
  var lights = [];
  var label = null;
  var labelTimer = 0;

  var RING = 240;
  var DUR = 550;

  var CSS = [
    '.ux-snr-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-snr-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-snr-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-snr-mini>i:nth-child(2){left:33px;top:22px;}',
    '.ux-snr-ears .tf-ear{animation:ux-snr-twitch .4s ease-in-out 2;}',
    '.ux-snr-mini.ux-snr-ears{animation:ux-snr-twitch .4s ease-in-out 2;}',
    '@keyframes ux-snr-twitch{0%,100%{rotate:0}30%{rotate:-11deg}70%{rotate:9deg}}',
    '.ux-snr-tag{position:absolute;padding:2px 7px;pointer-events:none;opacity:0;',
    '  background:rgba(4,18,22,.9);border:1px solid rgba(0,240,255,.7);',
    '  color:#8ff4ff;font:700 10px/1.5 var(--font-mono,monospace);letter-spacing:.08em;',
    '  transition:opacity .2s;white-space:nowrap;}',
    '.ux-snr-tag.on{opacity:1;}'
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
    mini.className = 'ux-snr-mini';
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

  /* ── 回声点：亮 / 灭 ──────────────────────────────────── */
  function lightOn(el) {
    if (!el || !el.isConnected) return null;
    var rec = {
      el: el,
      outline: el.style.getPropertyValue('outline'), orpri: el.style.getPropertyPriority('outline'),
      offset: el.style.getPropertyValue('outline-offset'), offpri: el.style.getPropertyPriority('outline-offset'),
      filter: el.style.getPropertyValue('filter'), fpri: el.style.getPropertyPriority('filter')
    };
    try {
      el.style.setProperty('outline', '1px solid rgba(0,240,255,.85)');
      el.style.setProperty('outline-offset', '2px');
      var f = el.style.getPropertyValue('filter');
      el.style.setProperty('filter', (f ? f + ' ' : '') + 'brightness(1.15)');
    } catch (e) { return null; }
    lights.push(rec);
    return rec;
  }

  function lightOff(rec) {
    if (!rec || !rec.el || !rec.el.isConnected) return;
    var i = lights.indexOf(rec);
    if (i >= 0) lights.splice(i, 1);
    try {
      if (rec.outline) rec.el.style.setProperty('outline', rec.outline, rec.orpri);
      else rec.el.style.removeProperty('outline');
      if (rec.offset) rec.el.style.setProperty('outline-offset', rec.offset, rec.offpri);
      else rec.el.style.removeProperty('outline-offset');
      if (rec.filter) rec.el.style.setProperty('filter', rec.filter, rec.fpri);
      else rec.el.style.removeProperty('filter');
    } catch (e) { /* 忽略 */ }
  }

  function lightsOffAll() {
    for (var i = lights.length - 1; i >= 0; i -= 1) lightOff(lights[i]);
    lights = [];
  }

  /* ── 单次采样：12 次封顶 ──────────────────────────────── */
  function sample(angle, radius, cx, cy) {
    if (sampled >= 12) return;
    sampled += 1;
    /* 零号贴着右下角，采样点常常落在视口外：夹回边界里，仍然算「波扫到的那一圈」 */
    var x = cx + Math.cos(angle) * radius;
    var y = cy + Math.sin(angle) * radius;
    var W = window.innerWidth;
    var H = window.innerHeight;
    x = x < 10 ? 10 : x > W - 10 ? W - 10 : x;
    y = y < 10 ? 10 : y > H - 10 ? H - 10 : y;
    var el = null;
    try { el = document.elementFromPoint(x, y); } catch (e) { return; }
    if (!el || !el.closest) return;
    var box = el.closest('a, button, input, .panel');
    if (!box) return;
    if (box.closest('.tutor') || box.closest('.fxu-stage') || box.closest('.cz')) return;
    for (var i = 0; i < hits.length; i += 1) if (hits[i].el === box) return;
    var r = box.getBoundingClientRect();
    var dx = (r.left + r.width / 2) - cx;
    var dy = (r.top + r.height / 2) - cy;
    hits.push({ el: box, d: Math.sqrt(dx * dx + dy * dy) });
  }

  /* ── 圆环 ─────────────────────────────────────────────── */
  function fitCanvas() {
    if (!canvas) return;
    var d = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * d);
    canvas.height = Math.round(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function draw(now) {
    if (!alive || !ctx) { raf = 0; return; }
    var p = (now - pulseStart) / DUR;

    var hm = home();
    var W = window.innerWidth;
    var H = window.innerHeight;
    ctx.clearRect(0, 0, W, H);

    if (p >= 1) {
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      canvas = null; ctx = null; raf = 0;
      return;
    }

    var r = RING * (1 - Math.pow(1 - p, 2));
    /* 波扫过时按 30° 采一次，单次脉冲一共 12 次。
       半径 70px 以内基本还在零号自己身上（会被排除，等于白花一次采样），
       所以从 70px 起才开记，把 12 次铺在剩下的大半圈上。 */
    while (sampled < 12 && r >= 70 + (sampled + 1) * 14) {
      sample(-Math.PI / 2 + sampled * (Math.PI / 6), r * 0.88, hm.x, hm.y);
    }

    var fade = 1 - p;
    ctx.beginPath();
    ctx.arc(hm.x, hm.y, Math.max(1, r), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,240,255,' + (0.55 * fade).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hm.x, hm.y, Math.max(1, r * 0.72), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120,255,255,' + (0.22 * fade).toFixed(3) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();

    raf = requestAnimationFrame(draw);
  }

  /* ── 触发 ─────────────────────────────────────────────── */
  function showTag(n, hm) {
    if (!S) return;
    if (!label) {
      label = document.createElement('div');
      label.className = 'ux-snr-tag';
      S.add(label);
    }
    label.textContent = '回声 ' + n + ' 处';
    label.style.left = Math.round(hm.x - 34) + 'px';
    label.style.top = Math.round(hm.y - 50) + 'px';
    label.classList.add('on');
    if (labelTimer) clearTimeout(labelTimer);
    labelTimer = setTimeout(function () {
      labelTimer = 0;
      if (label) label.classList.remove('on');
    }, 1800);
  }

  function twitchEars() {
    var f = fabBox();
    if (f) {
      f.el.classList.add('ux-snr-ears');
      setTimeout(function () { if (f.el) f.el.classList.remove('ux-snr-ears'); }, 860);
    }
    if (mini) {
      mini.classList.add('ux-snr-ears');
      setTimeout(function () { if (mini) mini.classList.remove('ux-snr-ears'); }, 860);
    }
  }

  function fire(reason) {
    if (!alive || !S) return;
    if (firing) return;
    var now = performance.now();
    if (now - lastFire < 2200) return;
    /* 页面滚动中暂停：坐标会漂 */
    if (now - lastScroll < 420) return;
    lastFire = now;
    firing = true;
    syncHost();

    hits = [];
    sampled = 0;

    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;';
    ctx = canvas.getContext('2d');
    S.add(canvas);
    fitCanvas();

    pulseStart = performance.now();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);

    setTimeout(function () {
      if (!alive) return;
      finish();
    }, DUR + 30);
  }

  function finish() {
    firing = false;
    var list = hits.slice().sort(function (a, b) { return a.d - b.d; });
    hits = [];
    if (!list.length) return;

    if (list.length > 6) {
      twitchEars();
      showTag(list.length, home());
    }

    for (var i = 0; i < list.length; i += 1) {
      (function (el, idx) {
        setTimeout(function () {
          if (!alive) return;
          var rec = lightOn(el);
          if (!rec) return;
          setTimeout(function () { lightOff(rec); }, 400);
        }, idx * 45);
      })(list[i].el, i);
    }
  }

  /* ── 悬停零号 600ms ───────────────────────────────────── */
  function onOver(e) {
    if (!alive) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('.tutor-fab') && !t.closest('.ux-snr-mini')) return;
    hoverFrom = performance.now();
    if (hoverTimer) clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function () {
      hoverTimer = 0;
      if (alive && performance.now() - hoverFrom >= 580) fire('hover');
    }, 620);
  }

  function onOut(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('.tutor-fab') && !t.closest('.ux-snr-mini')) return;
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = 0; }
  }

  function onScroll() { lastScroll = performance.now(); }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-snr-stage' });
    var st = document.createElement('style');
    st.id = 'ux-snr-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;

    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('pointerout', onOut, true);
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });

    var tries = 0;
    poll = setInterval(function () {
      tries += 1;
      syncHost();
      if ((fabBox() && tries > 2) || tries > 24) { clearInterval(poll); poll = 0; }
    }, 150);
    syncHost();

    obs = new MutationObserver(function () { syncHost(); });
    try { obs.observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* 忽略 */ }

    autoTimer = setInterval(function () { fire('auto'); }, 9000);
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (autoTimer) { clearInterval(autoTimer); autoTimer = 0; }
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = 0; }
    if (labelTimer) { clearTimeout(labelTimer); labelTimer = 0; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (obs) { obs.disconnect(); obs = null; }
    document.removeEventListener('pointerover', onOver, true);
    document.removeEventListener('pointerout', onOut, true);
    window.removeEventListener('scroll', onScroll, true);
    lightsOffAll();
    var f = document.querySelector('.tutor-fab');
    if (f) f.classList.remove('ux-snr-ears');
    var st = document.getElementById('ux-snr-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
    label = null;
    canvas = null;
    ctx = null;
  }

  window.FX.register('tutor', 'ux-echoscan', {
    name: '声呐回声',
    note: '它喊一声，能点的地方一个个亮起来，再按顺序熄灭',
    icon: '☍'
  }, { mount: mount, unmount: unmount });
})();

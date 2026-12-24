/**
 * gravityflip.js —— 反重力
 *
 * 点一下，页面的卡片/按钮/标题挣脱地心引力：按从下往上的顺序依次飞起，
 * 旋转着贴到天花板上挤成一团（越靠下的飞得越晚），同时有尘埃向上飘。
 * 再点一下，重力恢复，所有东西落回原位。所有位移只用 transform，随时可还原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = '.card,.lv-card,.lv-node,.tile,.panel,.stat,.shop-item,.badge,.kb-card,.btn,button,h1,h2,h3,p,li,img';
  var CSS = [
    '.fxc-gf-hud{position:absolute;left:50%;top:14px;transform:translateX(-50%);',
    'display:flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;',
    'border:1px solid rgba(255,180,120,.45);background:rgba(28,12,6,.62);backdrop-filter:blur(6px);',
    'font:600 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.22em;color:rgba(255,214,170,.92);',
    'text-shadow:0 0 12px rgba(255,150,60,.8);box-shadow:0 0 24px rgba(255,140,50,.18);',
    'opacity:0;transition:opacity .25s;}',
    '.fxc-gf-hud.on{opacity:1;}',
    '.fxc-gf-dot{width:6px;height:6px;border-radius:50%;background:#ffb066;box-shadow:0 0 10px #ff8a2b;',
    'animation:fxcGfBlink 1.1s ease-in-out infinite;}',
    '@keyframes fxcGfBlink{0%,100%{opacity:.35;}50%{opacity:1;}}',
  ].join('');

  var layer = null;
  var hud = null;
  var dot = null;
  var label = null;
  var canvas = null;
  var ctx = null;
  var raf = 0;
  var alive = false;
  var on = false;
  var records = [];
  var dust = [];
  var lastT = 0;
  var t0 = 0;
  var restoreTimers = [];

  function resize() {
    if (!canvas) return;
    var d = U.dpr();
    canvas.width = Math.floor(window.innerWidth * d);
    canvas.height = Math.floor(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function lifts() {
    var nodes = document.querySelectorAll(SEL);
    var out = [];
    for (var i = 0; i < nodes.length && out.length < 130; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      if (el.closest('.fxc-gf-hud')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 30 || r.height < 16) continue;
      if (r.width > window.innerWidth * 0.94) continue;
      if (r.width * r.height > 460000) continue;
      if (r.bottom < -40 || r.top > window.innerHeight + 40) continue;
      out.push({ el: el, r: r });
    }
    // 越靠下的先飞（视觉上像被天花板吸上去的连锁反应）
    out.sort(function (a, b) { return b.r.top - a.r.top; });
    return out;
  }

  function up() {
    var items = lifts();
    records = [];
    items.forEach(function (item, i) {
      var el = item.el;
      var r = item.r;
      var saved = U.grab(el, ['transform', 'transition', 'willChange', 'transformOrigin', 'zIndex']);
      var row = i % 9;
      var targetY = 8 + row * 5 - r.top;       // 贴到视口顶部（挤成几层）
      var targetX = (i % 2 ? 1 : -1) * ((i % 7) * 5);
      var rot = ((i * 37) % 26) - 13;
      var delay = U.clamp((window.innerHeight - r.top) / window.innerHeight, 0, 1) * 420;
      var rec = { el: el, saved: saved, timer: 0 };
      records.push(rec);

      el.style.transformOrigin = '50% 100%';
      el.style.willChange = 'transform';
      el.style.transition = 'transform .95s cubic-bezier(.18,.86,.28,1.24) ' + delay.toFixed(0) + 'ms';
      el.style.transform = 'translate3d(' + targetX + 'px,' + targetY.toFixed(1) + 'px,0) rotate(' + rot + 'deg) scale(.72)';
    });
    spawnDust(46);
  }

  function down() {
    for (var i = 0; i < records.length; i += 1) {
      (function (rec) {
        rec.el.style.transition = 'transform .8s cubic-bezier(.3,1.1,.4,1)';
        rec.el.style.transform = 'translate3d(0,0,0) rotate(0deg) scale(1)';
        rec.timer = setTimeout(function () {
          U.put(rec.el, rec.saved);
        }, 820);
        restoreTimers.push(rec.timer);
      }(records[i]));
    }
    records = [];
    dust = [];
  }

  function spawnDust(n) {
    for (var i = 0; i < n; i += 1) {
      dust.push({
        x: U.rand(0, window.innerWidth),
        y: U.rand(0, window.innerHeight),
        v: U.rand(26, 110),
        s: U.rand(0.8, 2.4),
        a: U.rand(0.2, 0.7),
        sway: U.rand(0, 6.28),
      });
    }
  }

  var hadGlow = false;
  function kick() {
    if (!alive || raf || document.hidden) return;
    lastT = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var dt = Math.min(44, now - (lastT || now)) / 1000;
    lastT = now;
    var w = window.innerWidth;
    var h = window.innerHeight;
    if (!on && !dust.length) {
      if (hadGlow) { ctx.clearRect(0, 0, w, h); hadGlow = false; }
      return;
    }
    hadGlow = true;
    ctx.clearRect(0, 0, w, h);

    if (on && dust.length < 90 && Math.random() < 0.6) {
      dust.push({
        x: U.rand(0, w),
        y: h + 10,
        v: U.rand(40, 150),
        s: U.rand(0.8, 2.6),
        a: U.rand(0.15, 0.6),
        sway: U.rand(0, 6.28),
      });
    }

    for (var i = dust.length - 1; i >= 0; i -= 1) {
      var d = dust[i];
      d.y -= d.v * dt;
      d.x += Math.sin(now / 700 + d.sway) * 12 * dt;
      if (d.y < -20) {
        dust.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,196,140,' + d.a.toFixed(2) + ')';
      ctx.fill();
    }

    // 天花板附近的引力辉光
    if (on) {
      var g = ctx.createLinearGradient(0, 0, 0, 140);
      g.addColorStop(0, 'rgba(255,140,60,.10)');
      g.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, 140);
    }

    if (on || dust.length) raf = requestAnimationFrame(tick);
  }

  function onVis() {
    if (!document.hidden && (on || dust.length)) kick();
  }

  function toggle() {
    on = !on;
    hud.classList.toggle('on', on);
    label.textContent = on ? '反重力  ON' : '反重力  OFF';
    if (on) { up(); kick(); } else { down(); kick(); }
  }

  function onClick(e) {
    if (!alive || e.button !== 0) return;
    if (!e.target || !e.target.closest) return;
    if (e.target.closest('.cz, .cz-panel, input, textarea, select, label, a, button, [role="button"]')) return;
    if (e.detail > 1) return;        // 双击不重复触发
    toggle();
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-gf-css', CSS);
    layer = U.layer('gravityflip');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();

    hud = document.createElement('div');
    hud.className = 'fxc-gf-hud';
    dot = document.createElement('i');
    dot.className = 'fxc-gf-dot';
    label = document.createElement('span');
    label.textContent = '反重力  OFF';
    hud.appendChild(dot);
    hud.appendChild(label);
    layer.appendChild(hud);

    alive = true;
    on = false;
    records = [];
    dust = [];
    t0 = performance.now();
    lastT = 0;
    document.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', resize);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    for (var i = 0; i < restoreTimers.length; i += 1) clearTimeout(restoreTimers[i]);
    restoreTimers = [];
    for (var j = 0; j < records.length; j += 1) U.put(records[j].el, records[j].saved);
    records = [];
    dust = [];
    on = false;
    document.removeEventListener('click', onClick);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('resize', resize);
    U.dropStyle('fxc-gf-css');
    ctx = null;
    canvas = null;
    hud = null;
    dot = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'gravityflip', {
    name: '反重力',
    note: '点一下，页面元素飞起来贴到天花板，再点落回去',
    free: false,
    icon: '⇡',
  }, { mount: mount, unmount: unmount });
})();

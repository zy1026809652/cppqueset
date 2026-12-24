/**
 * seismograph.js —— ux-seismograph 地动仪
 *
 * 交互：聚合 1.5s 内的「震感」：滚动 >900px、按键 >12 次、指针位移 >1800px，任一达线就算一次地震。
 * 零号头顶浮出自绘八龙小樽，按最近的滚动/光标方向定方位（0–7 号），对应龙口张开，
 * 铜珠沿抛物线 0.5s 落入下方蟾蜍口，落定抖 0.2s 发一圈微光；2.5s 后樽缩回。
 * 触发间隔 ≥6s，正常打字不触发。平时樽只露出一角，提醒你它在听。
 *
 * 挂载：樽挂在 fab 上方（fab 内装饰，pointer-events:none），关卡页用 stage 迷你零号兜底。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-seismo-css';

  var CSS = [
    '.ux-seismo-vessel{position:absolute;right:-18px;bottom:calc(100% - 6px);width:96px;height:66px;pointer-events:none;',
    '  opacity:.35;translate:0 14px;transition:opacity .3s,translate .3s;filter:drop-shadow(0 3px 5px rgba(0,0,0,.4));}',
    '.ux-seismo-vessel.is-up{opacity:1;translate:0 0;}',
    '.ux-seismo-head{transform-box:view-box;transform-origin:0 0;transition:transform .2s ease-out;}',
    '.ux-seismo-head.is-on path{fill:var(--amber,#ffd166);}',
    '.ux-seismo-ball{position:absolute;left:0;top:0;width:6px;height:6px;border-radius:50%;background:var(--amber,#ffd166);',
    '  box-shadow:0 0 6px rgba(255,209,102,.9);pointer-events:none;opacity:0;}',
    '.ux-seismo-glow{position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;',
    '  border:1.5px solid var(--amber,#ffd166);pointer-events:none;opacity:0;}',
    '.ux-seismo-glow.is-on{animation:fxc-seismo-glow .55s ease-out;}',
    '@keyframes fxc-seismo-glow{0%{opacity:.8;scale:.4 .4}100%{opacity:0;scale:2 2}}',
    '.ux-seismo-toad{animation:none;}',
    '.ux-seismo-toad.is-shake{animation:fxc-seismo-shake .2s ease-in-out 3;}',
    '@keyframes fxc-seismo-shake{0%,100%{transform:translate(0,0)}50%{transform:translate(1px,-1px)}}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var vesselEl = null;
  var toadEl = null;
  var heads = [];
  var alive = false;
  var scrollPx = 0;
  var keys = 0;
  var ptrPx = 0;
  var winT = 0;
  var lastQuake = 0;
  var lastAng = 0;
  var lastX = 0;
  var lastY = 0;
  var retreat = 0;
  var raf = 0;

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M18 40h20" stroke="' + c.line + '" stroke-width="2"/></svg>';
  }

  function vesselSvg(c) {
    var out = ['<svg class="ux-seismo-vessel" viewBox="0 0 96 66" aria-hidden="true">'];
    out.push('<circle cx="48" cy="26" r="21" fill="' + c.panel2 + '" stroke="' + c.ink3 + '" stroke-width="1.6"/>');
    out.push('<circle cx="48" cy="26" r="13" fill="none" stroke="' + c.line + '" stroke-width="1" opacity=".7"/>');
    for (var i = 0; i < 8; i += 1) {
      var deg = i * 45;
      out.push('<g class="ux-seismo-head" data-i="' + i + '">' +
        '<path d="M20 -4.4l9 0 0 8.8 -9 0z" fill="' + c.ink3 + '" opacity=".9"/>' +
        '<circle cx="21" cy="0" r="1.6" fill="' + c.cyan + '"/></g>');
    }
    out.push('<path d="M24 26h48" stroke="' + c.line + '" stroke-width="1" opacity=".4"/>');
    out.push('<g class="ux-seismo-toad"><path d="M38 54q10 8 20 0" fill="none" stroke="' + c.ink3 +
      '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M34 58h28" stroke="' + c.ink3 + '" stroke-width="1.4" opacity=".6"/></g>');
    out.push('</svg>');
    return out.join('');
  }

  function buildHost() {
    var fab = document.querySelector('.tutor .tutor-fab');
    if (fab && fab.isConnected && fab.getBoundingClientRect().width > 2) {
      var prev = { pos: fab.style.position, ov: fab.style.overflow };
      fab.style.position = 'relative';
      fab.style.overflow = 'visible';
      HOST = { el: fab, mini: false, stage: null, prev: prev };
      return HOST;
    }
    var S = window.FXU.stage({ cls: 'ux-seismo-stage' });
    var box = window.FXU.el('div', 'ux-seismo-box');
    box.style.cssText = 'position:absolute;right:16px;bottom:16px;width:56px;height:56px;pointer-events:none;';
    box.innerHTML = miniZero(S.palette());
    S.add(box);
    HOST = { el: box, mini: true, stage: S, prev: null };
    return HOST;
  }

  function killHost() {
    if (!HOST) return;
    if (HOST.mini && HOST.stage) HOST.stage.destroy();
    else if (HOST.el && HOST.prev) {
      HOST.el.style.position = HOST.prev.pos;
      HOST.el.style.overflow = HOST.prev.ov;
    }
    HOST = null;
  }

  function clearNodes() {
    for (var i = 0; i < nodes.length; i += 1) {
      var n = nodes[i];
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    nodes = [];
    vesselEl = toadEl = null;
    heads = [];
  }

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    var holder = window.FXU.el('div', 'ux-seismo-holder');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    holder.innerHTML = vesselSvg(c);
    HOST.el.appendChild(holder);
    nodes.push(holder);
    vesselEl = holder.querySelector('.ux-seismo-vessel');
    toadEl = holder.querySelector('.ux-seismo-toad');
    heads = holder.querySelectorAll('.ux-seismo-head');
    for (var i = 0; i < heads.length; i += 1) {
      heads[i].style.transform = 'translate(48px,26px) rotate(' + (i * 45) + 'deg)';
    }
    if (vesselEl) vesselEl.style.transform = 'scale(.8)';
    if (vesselEl) vesselEl.style.transformOrigin = '100% 100%';
  }

  function ensureHost() {
    var wantMini = document.body.classList.contains('is-level');
    if (HOST && HOST.mini === wantMini) return true;
    clearNodes();
    killHost();
    if (!buildHost()) return false;
    decorate();
    return true;
  }

  /* ---------- 震感聚合 ---------- */
  function window2() {
    var now = performance.now();
    if (!winT || now - winT > 1500) {
      winT = now;
      scrollPx = 0;
      keys = 0;
      ptrPx = 0;
    }
  }

  function maybeQuake() {
    var now = performance.now();
    if (now - lastQuake < 6000) return;
    if (scrollPx < 900 && keys < 12 && ptrPx < 1800) return;
    lastQuake = now;
    scrollPx = 0; keys = 0; ptrPx = 0; winT = 0;
    quake();
  }

  function quake() {
    ensureHost();
    if (!vesselEl) return;
    var idx = ((Math.round((lastAng % 360 + 360) % 360 / 45)) % 8);
    var i;
    for (i = 0; i < heads.length; i += 1) {
      heads[i].classList.remove('is-on');
      heads[i].style.transform = 'translate(48px,26px) rotate(' + (i * 45) + 'deg)';
    }
    var head = heads[idx];
    if (head) {
      head.classList.add('is-on');
      head.style.transform = 'translate(48px,26px) rotate(' + (idx * 45 - 26) + 'deg)';
    }

    vesselEl.classList.add('is-up');
    clearTimeout(retreat);
    retreat = setTimeout(function () {
      if (vesselEl) vesselEl.classList.remove('is-up');
      for (var k = 0; k < heads.length; k += 1) {
        heads[k].classList.remove('is-on');
        heads[k].style.transform = 'translate(48px,26px) rotate(' + (k * 45) + 'deg)';
      }
    }, 2500);

    if (!head || !toadEl) return;
    var hb = head.getBoundingClientRect();
    var tb = toadEl.getBoundingClientRect();
    var hostBox = HOST.el.getBoundingClientRect();
    var x0 = hb.left + hb.width / 2 - hostBox.left;
    var y0 = hb.top + hb.height / 2 - hostBox.top;
    var x1 = tb.left + tb.width / 2 - hostBox.left;
    var y1 = tb.top + 4 - hostBox.top;

    var ball = window.FXU.el('div', 'ux-seismo-ball');
    ball.style.opacity = '1';
    HOST.el.appendChild(ball);
    nodes.push(ball);

    var t0 = performance.now();
    function fly(t) {
      if (!alive) return;
      var k = Math.min(1, (t - t0) / 500);
      var x = x0 + (x1 - x0) * k;
      var y = y0 + (y1 - y0) * k - 16 * Math.sin(Math.PI * k);
      ball.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      if (k < 1) { raf = requestAnimationFrame(fly); return; }
      ball.style.transform = 'translate(' + x1.toFixed(1) + 'px,' + y1.toFixed(1) + 'px)';
      if (toadEl) {
        toadEl.classList.remove('is-shake');
        void toadEl.offsetWidth;
        toadEl.classList.add('is-shake');
      }
      var glow = window.FXU.el('div', 'ux-seismo-glow');
      glow.style.left = x1 + 'px';
      glow.style.top = y1 + 'px';
      HOST.el.appendChild(glow);
      nodes.push(glow);
      setTimeout(function () { glow.classList.add('is-on'); }, 20);
      setTimeout(function () {
        if (ball.parentNode) ball.parentNode.removeChild(ball);
        if (glow.parentNode) glow.parentNode.removeChild(glow);
      }, 700);
    }
    raf = requestAnimationFrame(fly);
  }

  function add(ev) {
    if (!alive) return;
    window2();
    if (ev.type === 'scroll') scrollPx += Math.abs(ev.dy || 0);
    else if (ev.type === 'keydown') keys += 1;
    else ptrPx += ev.d || 0;
    maybeQuake();
  }

  var lastScrollPos = 0;
  function onScroll(e) {
    if (!alive) return;
    var pos;
    try {
      var t = e.target;
      pos = (t && t.nodeType === 1 && typeof t.scrollTop === 'number' && t !== document.body && t !== document.documentElement)
        ? t.scrollTop : (window.scrollY || 0);
    } catch (err) { return; }
    var dy = pos - lastScrollPos;
    lastScrollPos = pos;
    if (!dy) return;
    lastAng = dy > 0 ? 90 : 270;      // 下滚 = 南（屏幕坐标 y 向下）
    add({ type: 'scroll', dy: dy });
  }

  function onKey(e) {
    if (!alive) return;
    if (e && (e.isComposing || e.keyCode === 229)) return;
    add({ type: 'keydown' });
  }

  var lastMoveSample = 0;
  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    if (now - lastMoveSample < 55) return;
    lastMoveSample = now;
    var dx = e.clientX - lastX;
    var dy = e.clientY - lastY;
    if (lastX || lastY) {
      lastAng = Math.atan2(dy, dx) * 180 / Math.PI;
      add({ type: 'pointer', d: Math.sqrt(dx * dx + dy * dy) });
    }
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function mount() {
    if (!U.canRun()) return;
    if (!window.FXU) return;
    U.styleOnce(STYLE_ID, CSS);
    alive = true;
    var tries = 0;
    (function wait() {
      if (!alive) return;
      if (document.body.classList.contains('is-level') || document.querySelector('.tutor .tutor-fab')) {
        ensureHost();
        return;
      }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('hashchange', ensureHost);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('scroll', onScroll, { capture: true });
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('hashchange', ensureHost);
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(retreat);
    clearNodes();
    killHost();
    scrollPx = keys = ptrPx = 0;
    winT = 0;
    lastQuake = 0;
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-seismograph', {
    name: '地动仪',
    note: '页面一震它就吐珠，还告诉你震从哪个方向来',
    icon: '震'
  }, { mount: mount, unmount: unmount });
})();

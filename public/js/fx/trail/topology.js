/**
 * topology.js —— ux-topology 同胚变形
 *
 * 交互：划过一排卡片，被扫到的块**真的变形**——border-radius 从方角连续扭成
 * 圆角/胶囊（各自按长宽比决定拉伸方向），transform 沿长边方向轻微拉伸；
 * 同时沿 parentElement 上溯把祖先一层层套上虚线套环，标注「同胚 · ⊂ 3 层」。
 * 760ms 后按弹性曲线回弹，整串写回 borderRadius / transform / outline。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var hud = null;
  var label = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var px = -400;
  var py = -400;
  var recs = [];
  var rings = [];
  var MAX = 6;
  var MAXRING = 5;
  var lastDraw = 0;
  var lastHudDepth = -1;
  var lastHudOn = false;
  var COLORS = [
    'rgba(126,214,255,.8)',
    'rgba(150,246,206,.8)',
    'rgba(255,214,130,.8)',
    'rgba(255,158,188,.8)',
    'rgba(190,170,255,.8)',
    'rgba(140,255,236,.8)',
  ];

  var CSS = [
    '.fxc-tp-hud{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;opacity:0;',
    'transition:opacity .16s linear;}',
    '.fxc-tp-hud.on{opacity:1;}',
    '.fxc-tp-tag{position:absolute;left:18px;top:14px;white-space:nowrap;padding:3px 8px;border-radius:5px;',
    'font:700 10px/1.5 var(--font-mono,monospace);color:#08161a;background:rgba(150,246,206,.92);',
    'box-shadow:0 4px 14px rgba(0,0,0,.3);}',
    '.fxc-tp-tag i{font-style:normal;opacity:.6;margin-left:5px;}',
    '.fxc-tp-ring{position:absolute;left:0;top:0;border:1px dashed rgba(126,214,255,.7);',
    'border-radius:6px;pointer-events:none;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-tp-css', CSS);
    layer = U.layer('topology');
    hud = document.createElement('div');
    hud.className = 'fxc-tp-hud';
    hud.innerHTML = '<span class="fxc-tp-tag">同胚 · ⊂ 3 层<i>τ=0.4</i></span>';
    layer.appendChild(hud);
    label = hud.querySelector('.fxc-tp-tag');
  }

  function depthOf(el) {
    var d = 0;
    var n = el.parentElement;
    while (n && n !== document.body && d < 8) { d += 1; n = n.parentElement; }
    return d;
  }

  function usable(el) {
    if (!el || U.skip(el) || !el.getBoundingClientRect) return false;
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return false; }
    if (!cs || cs.display === 'inline' || cs.display === 'contents' || cs.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    if (r.width < 34 || r.height < 20) return false;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    if (r.width * r.height > vw * vh * 0.4) return false;
    return !U.isBackdrop(el);
  }

  function ringFor(el, color, alpha) {
    if (rings.length >= MAXRING) return;
    var r = el.getBoundingClientRect();
    var cs = getComputedStyle(el);
    var d = document.createElement('div');
    d.className = 'fxc-tp-ring';
    d.style.width = r.width + 'px';
    d.style.height = r.height + 'px';
    d.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
    d.style.borderColor = color;
    d.style.borderRadius = (cs.borderRadius && cs.borderRadius !== '0px') ? cs.borderRadius : '6px';
    d.style.opacity = String(alpha);
    layer.appendChild(d);
    rings.push({ node: d, t0: performance.now() });
  }

  function deform(el) {
    var r = el.getBoundingClientRect();
    var depth = depthOf(el);
    var ratio = r.width / Math.max(1, r.height);
    var color = COLORS[depth % COLORS.length];
    var rec = null;
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) rec = recs[i];
    if (!rec) {
      var snap = U.grab(el, ['borderRadius', 'transform', 'outline', 'outlineOffset', 'transition']);
      rec = { el: el, snap: snap, t0: performance.now(), reverted: false, clearAt: 0 };
      recs.push(rec);
      /* 先铺过渡，再写形变值，形状是「连续」扭过去的，不是跳变 */
      el.style.transition = 'border-radius .32s cubic-bezier(.34,1.56,.64,1),'
        + 'transform .32s cubic-bezier(.34,1.56,.64,1),outline-color .18s linear';
      el.style.borderRadius = depth % 2 === 0 ? '50% / 34%' : '22px 6px 22px 6px';
      el.style.transform = ratio > 1.15 ? 'scale(1.045,.955)' : (ratio < 0.87 ? 'scale(.955,1.045)' : 'scale(1.02,.985)');
      el.style.outline = '1px dashed ' + color;
      el.style.outlineOffset = '2px';
      ringFor(el, color, 0.9);
      var anc = el.parentElement;
      var k = 1;
      while (anc && anc !== document.body && k < 4) {
        if (!U.skip(anc)) ringFor(anc, COLORS[k % COLORS.length], 0.7 - k * 0.16);
        anc = anc.parentElement;
        k += 1;
      }
    } else {
      /* 同一元素重复命中：把回弹时间往后推，但绝不重存快照 */
      rec.t0 = performance.now();
      rec.reverted = false;
      rec.clearAt = 0;
      el.style.borderRadius = depth % 2 === 0 ? '50% / 34%' : '22px 6px 22px 6px';
      el.style.transform = ratio > 1.15 ? 'scale(1.045,.955)' : (ratio < 0.87 ? 'scale(.955,1.045)' : 'scale(1.02,.985)');
      el.style.outline = '1px dashed ' + color;
    }
  }

  function corridor(x, y) {
    var out = [];
    var stack = U.elementsAt ? U.elementsAt(x, y) : [];
    var host = null;
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      var ok = usable(el);
      if (ok && !host) host = el;
      if (ok) out.push(el);
      var anc = el.parentElement;
      while (anc && anc !== document.body && out.length < 7) {
        if (usable(anc) && out.indexOf(anc) < 0) out.push(anc);
        anc = anc.parentElement;
      }
      if (out.length >= 4) break;
    }
    /* 指针命中的常是卡片里的 span：上溯到「一整块」，一排兄弟才会成排变形 */
    var hs = host;
    var hop = 0;
    while (hs && hs !== document.body && hop < 5) {
      var hr = hs.getBoundingClientRect();
      if (hr.height >= 44 && hr.width >= 110) break;
      hs = hs.parentElement;
      hop += 1;
    }
    if (hs && hs !== document.body && usable(hs)) {
      host = hs;
      if (out.indexOf(hs) < 0) out.unshift(hs);
    }
    if (host && host.parentElement) {
      var kids = host.parentElement.children;
      for (var k = 0; k < kids.length && out.length < 10; k += 1) {
        if (usable(kids[k]) && out.indexOf(kids[k]) < 0) out.push(kids[k]);
      }
    }
    if (out.length < 6 && host) {
      var anc2 = host.parentElement;
      var lvl = 0;
      while (anc2 && anc2 !== document.body && lvl < 10) {
        if (usable(anc2) && out.indexOf(anc2) < 0 && out.length < 10) out.push(anc2);
        anc2 = anc2.parentElement;
        lvl += 1;
      }
    }
    return out;
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(36) : 28;
    if (lastDraw && now - lastDraw < minGap) {
      if (recs.length || rings.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) {
        recs.splice(i, 1);
        continue;
      }
      var age = now - rec.t0;
      if (age >= 760 && !rec.reverted) {
        rec.reverted = true;
        rec.clearAt = now + 420;
        rec.el.style.borderRadius = rec.snap.borderRadius;
        rec.el.style.transform = rec.snap.transform;
        rec.el.style.outline = rec.snap.outline;
        rec.el.style.outlineOffset = rec.snap.outlineOffset;
      }
      if (rec.reverted && now >= rec.clearAt) {
        U.put(rec.el, rec.snap);
        recs.splice(i, 1);
      }
    }
    for (var j = rings.length - 1; j >= 0; j -= 1) {
      var rg = rings[j];
      var ka = (now - rg.t0) / 900;
      if (ka >= 1) {
        if (rg.node.parentNode) rg.node.parentNode.removeChild(rg.node);
        rings.splice(j, 1);
        continue;
      }
      rg.node.style.opacity = ((1 - ka) * 0.9).toFixed(2);
    }
    if (hud) {
      var on = recs.length > 0;
      if (on !== lastHudOn) { hud.classList.toggle('on', on); lastHudOn = on; }
      if (on) {
        hud.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
        if (label) {
          var d = depthOf(recs[recs.length - 1].el);
          if (d !== lastHudDepth) {
            lastHudDepth = d;
            label.innerHTML = '同胚 · ⊂ ' + d + ' 层<i>τ=0.4</i>';
          }
        }
      }
    }
    if (recs.length || rings.length) raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 150) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    var list = corridor(e.clientX, e.clientY);
    for (var i = 0; i < list.length && i < 4; i += 1) deform(list[i]);
    while (recs.length > MAX) {
      var old = recs.shift();
      U.put(old.el, old.snap);
    }
    if (recs.length || rings.length) kick();
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) {
      U.put(recs[i].el, recs[i].snap);
      recs[i].reverted = true;
    }
    recs = [];
    for (var j = 0; j < rings.length; j += 1) {
      if (rings[j].node.parentNode) rings[j].node.parentNode.removeChild(rings[j].node);
    }
    rings = [];
    lastHudOn = false;
    lastHudDepth = -1;
    if (hud) hud.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    lastHudOn = false;
    lastHudDepth = -1;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flushAll, true);
    window.addEventListener('blur', flushAll);
    document.addEventListener('visibilitychange', flushAll);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flushAll, true);
    window.removeEventListener('blur', flushAll);
    document.removeEventListener('visibilitychange', flushAll);
    flushAll();
    U.dropStyle('fxc-tp-css');
    if (layer) { U.kill(layer); layer = null; }
    hud = label = null;
  }

  window.FX.register('trail', 'ux-topology', {
    name: '同胚变形',
    note: '扫过的块圆角与长宽连续变形，祖先套环标出嵌套层级',
    icon: '◌',
  }, { mount: mount, unmount: unmount });
})();

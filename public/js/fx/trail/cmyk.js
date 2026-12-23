/**
 * cmyk.js —— ux-cmyk 分色错版
 *
 * 交互：扫过一段，整段的字同时浮出青、品、黄三层错位描边——text-shadow **整串**
 * 被换成三色偏移（+1px 青 / -1px 品 / 0 1.2px 黄），字距同时微胀 0.01em；
 * 0.8s 内三色偏移缓缓套回原点，随后 textShadow / letterSpacing 整串写回（绝不拼串）。
 * 光标旁一枚套准十字随偏移摆动，报「套准偏差 1.2px」。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var cross = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var px = -400;
  var py = -400;
  var recs = [];
  var MAX = 18;

  var CSS = [
    '.fxc-cy-cross{position:absolute;left:0;top:0;width:26px;height:26px;pointer-events:none;opacity:0;',
    'transition:opacity .14s linear;}',
    '.fxc-cy-cross.on{opacity:1;}',
    '.fxc-cy-cross span{position:absolute;left:0;top:12px;width:26px;height:1px;background:rgba(0,174,239,.8);}',
    '.fxc-cy-cross span.v{left:12px;top:0;width:1px;height:26px;background:rgba(0,174,239,.8);}',
    '.fxc-cy-cross i{position:absolute;width:4px;height:4px;border-radius:50%;font-style:normal;}',
    '.fxc-cy-cross i.c{background:#00aeef;}',
    '.fxc-cy-cross i.m{background:#ec008c;}',
    '.fxc-cy-cross i.y{background:#ffdd00;}',
    '.fxc-cy-tag{position:absolute;left:0;top:0;white-space:nowrap;padding:2px 7px;border-radius:4px;',
    'pointer-events:none;font:700 10px/1.6 var(--font-mono,monospace);color:#04101a;',
    'background:rgba(210,238,255,.94);box-shadow:0 4px 12px rgba(0,0,0,.3);opacity:0;',
    'transition:opacity .14s linear;}',
    '.fxc-cy-tag.on{opacity:1;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-cy-css', CSS);
    layer = U.layer('cmyk');
    cross = document.createElement('div');
    cross.className = 'fxc-cy-cross';
    cross.innerHTML = '<span></span><span class="v"></span><i class="c"></i><i class="m"></i><i class="y"></i>'
      + '<b class="fxc-cy-tag">套准 +1.2px</b>';
    layer.appendChild(cross);
  }

  function parseRgb(str) {
    var m = String(str || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(',');
    return [
      parseFloat(p[0]) || 0,
      parseFloat(p[1]) || 0,
      parseFloat(p[2]) || 0,
      p.length > 3 ? parseFloat(p[3]) : 1,
    ];
  }

  function lum(c) {
    var a = [];
    for (var i = 0; i < 3; i += 1) {
      var v = c[i] / 255;
      a[i] = v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  }

  function bgOf(el) {
    var n = el;
    for (var i = 0; i < 6 && n && n !== document.documentElement; i += 1) {
      var c = null;
      try { c = parseRgb(getComputedStyle(n).backgroundColor); } catch (err) { c = null; }
      if (c && c[3] > 0.12) return c;
      n = n.parentElement;
    }
    return [18, 20, 30, 1];
  }

  function usable(el) {
    if (!el || U.skip(el) || !el.getBoundingClientRect) return false;
    if (el.isContentEditable) return false;
    if (el.closest && el.closest('input, textarea, select, [contenteditable]')) return false;
    var txt = (el.textContent || '').trim();
    if (txt.length < 2) return false;
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return false; }
    if (!cs || cs.display === 'inline' || cs.display === 'contents' || cs.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 16) return false;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    if (r.width * r.height > vw * vh * 0.45) return false;
    /* 浅底浅字不做分色：看不清错版就白改 */
    var fg = parseRgb(cs.color);
    if (!fg) return false;
    var bg = bgOf(el);
    var l1 = lum(fg) + 0.05;
    var l2 = lum(bg) + 0.05;
    var ratio = l1 > l2 ? l1 / l2 : l2 / l1;
    return ratio >= 1.7;
  }

  function misregister(el) {
    var now = performance.now();
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) { recs[i].t0 = now; recs[i].phase = 0; return false; }
    var snap = U.grab(el, ['textShadow', 'letterSpacing']);
    var heavy = (window.devicePixelRatio || 1) <= 1 && (window.innerWidth || 0) > 1400;
    var full = heavy
      ? '1px 0 0 rgba(0,174,239,.62), -1px 0 0 rgba(236,0,140,.58)'
      : '1.1px 0 0 rgba(0,174,239,.62), -1.1px 0 0 rgba(236,0,140,.58), 0 1.2px 0 rgba(255,221,0,.6)';
    var mid = heavy
      ? '0.4px 0 0 rgba(0,174,239,.55), -0.4px 0 0 rgba(236,0,140,.5)'
      : '0.5px 0 0 rgba(0,174,239,.55), -0.5px 0 0 rgba(236,0,140,.5), 0 0.5px 0 rgba(255,221,0,.5)';
    el.style.textShadow = full;
    el.style.letterSpacing = '0.01em';
    recs.push({ el: el, snap: snap, t0: now, phase: 0, full: full, mid: mid });
    while (recs.length > MAX) {
      var old = recs.shift();
      U.put(old.el, old.snap);
    }
    return true;
  }

  function corridor(x, y) {
    var out = [];
    var stack = [];
    try { stack = document.elementsFromPoint(x, y) || []; } catch (err) { stack = []; }
    var host = null;
    for (var i = 0; i < stack.length && out.length < 4; i += 1) {
      if (!usable(stack[i])) continue;
      out.push(stack[i]);
      if (!host) host = stack[i];
    }
    var hs = host;
    var hop = 0;
    while (hs && hs !== document.body && hop < 5) {
      var hr = hs.getBoundingClientRect();
      if (hr.height >= 40 && hr.width >= 100) break;
      hs = hs.parentElement;
      hop += 1;
    }
    if (hs && hs !== document.body && usable(hs)) {
      host = hs;
      if (out.indexOf(hs) < 0) out.unshift(hs);
    }
    if (host) {
      /* 祖先里的文本块（text-shadow 会继承下去，整段真的分色） */
      var anc = host.parentElement;
      var lvl = 0;
      while (anc && anc !== document.body && lvl < 4 && out.length < 8) {
        if (usable(anc) && out.indexOf(anc) < 0) out.push(anc);
        anc = anc.parentElement;
        lvl += 1;
      }
      if (host.parentElement) {
        var kids = host.parentElement.children;
        for (var k = 0; k < kids.length && out.length < 10; k += 1) {
          if (usable(kids[k]) && out.indexOf(kids[k]) < 0) out.push(kids[k]);
        }
      }
    }
    return out;
  }

  function loop(now) {
    if (!alive) return;
    var worst = 0;
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) { recs.splice(i, 1); continue; }
      var age = now - rec.t0;
      if (age > 880) {
        U.put(rec.el, rec.snap);
        recs.splice(i, 1);
        continue;
      }
      var k = age < 460 ? 1 : Math.max(0, 1 - (age - 460) / 380);
      var ph = k > 0.55 ? 0 : 1;
      if (ph !== rec.phase) {
        rec.phase = ph;
        rec.el.style.textShadow = ph === 0 ? rec.full : rec.mid;
      }
      if (k > worst) worst = k;
    }
    if (cross) {
      var on = recs.length > 0;
      cross.classList.toggle('on', on);
      var tagEl = cross.querySelector('.fxc-cy-tag');
      cross.style.transform = 'translate3d(' + U.clamp(px + 16, 4, (window.innerWidth || 800) - 120) + 'px,'
        + U.clamp(py - 40, 20, (window.innerHeight || 600) - 30) + 'px,0)';
      var off = (1.2 * worst).toFixed(1);
      var c = cross.querySelector('i.c');
      var m = cross.querySelector('i.m');
      var y = cross.querySelector('i.y');
      if (c) c.style.transform = 'translate(' + (11 + off) + 'px,' + (10 - off * 0.5) + 'px)';
      if (m) m.style.transform = 'translate(' + (10 - off) + 'px,' + (11 + off * 0.4) + 'px)';
      if (y) y.style.transform = 'translate(' + (12 + off * 0.3) + 'px,' + (12 + off) + 'px)';
      if (tagEl) {
        tagEl.textContent = off === '0.0' ? '套准 ✓' : '套准偏差 ' + off + 'px';
        tagEl.classList.toggle('on', on);
      }
    }
    raf = requestAnimationFrame(loop);
  }

  /* 走廊不够 8 个就就近补真实文本块（还是改它们的 textShadow） */
  function fill() {
    if (recs.length >= 8) return;
    var pool = [];
    try {
      pool = document.querySelectorAll('.kb-card, .kb-card-title, .kb-card-hook, .kb-module-sum, .level-card, h2, h3, p, pre, .badge');
    } catch (err) { return; }
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var near = [];
    for (var i = 0; i < pool.length && i < 60; i += 1) {
      var el = pool[i];
      if (!usable(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      var dup = false;
      for (var j = 0; j < recs.length; j += 1) if (recs[j].el === el) dup = true;
      if (dup) continue;
      var dx = r.left + r.width / 2 - px;
      var dy = r.top + r.height / 2 - py;
      near.push({ el: el, d2: dx * dx + dy * dy });
    }
    near.sort(function (a, b) { return a.d2 - b.d2; });
    for (var k = 0; k < near.length && recs.length < 10; k += 1) misregister(near[k].el);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 90) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    var list = corridor(e.clientX, e.clientY);
    for (var i = 0; i < list.length; i += 1) misregister(list[i]);
    fill();
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) U.put(recs[i].el, recs[i].snap);
    recs = [];
    if (cross) cross.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flushAll, true);
    window.addEventListener('blur', flushAll);
    document.addEventListener('visibilitychange', flushAll);
    raf = requestAnimationFrame(loop);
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
    U.dropStyle('fxc-cy-css');
    if (layer) { U.kill(layer); layer = null; }
    cross = null;
  }

  window.FX.register('trail', 'ux-cmyk', {
    name: '分色错版',
    note: '扫过的文字浮出青品黄三层错位描边，再慢慢套回原位',
    icon: '⧉',
  }, { mount: mount, unmount: unmount });
})();

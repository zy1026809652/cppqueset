/**
 * seal.js —— ux-seal 篆刻落印
 *
 * 交互：划过卡片/标题，那块元素的**真实文字**被取来当印文（前 4 字，无线索用
 * id/class 末段，仍没有就盖「封」），canvas 现场刻一枚朱文/白文印（毛边 + 印泥颗粒），
 * 「啪」地落在它的角上；宿主同时加 filter:contrast(1.04)，原地留一团印泥渍渗开。
 * 1.4s 后印、渍、filter、临时 class 全部收回。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var hud = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var px = -400;
  var py = -400;
  var recs = [];
  var MAX = 10;
  var RED = '#b7281f';
  var PAPER = '#f7efe1';
  var lastDraw = 0;
  var lastHudCount = -1;

  var CSS = [
    '.fxc-se-canvas{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;}',
    '.fxc-se-stain{position:absolute;left:0;top:0;pointer-events:none;border-radius:50%;',
    'background:radial-gradient(closest-side,rgba(183,40,31,.24),rgba(183,40,31,.08) 58%,rgba(183,40,31,0) 72%);}',
    '.fxc-se-held{--fxc-se:1;}',
    '.fxc-se-tag{position:absolute;left:0;top:0;white-space:nowrap;padding:2px 7px;border-radius:4px;',
    'font:700 10px/1.6 var(--font-mono,monospace);color:#f7efe1;background:rgba(150,26,20,.92);',
    'box-shadow:0 4px 12px rgba(0,0,0,.3);opacity:0;transition:opacity .14s linear;}',
    '.fxc-se-tag.on{opacity:1;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-se-css', CSS);
    layer = U.layer('seal');
    hud = document.createElement('div');
    hud.className = 'fxc-se-tag';
    hud.textContent = '落印';
    layer.appendChild(hud);
  }

  /** 取真实印文：元素自己的前 4 个字 */
  function mottoOf(el) {
    var raw = (el.textContent || '').replace(/\s+/g, '');
    if (raw) return raw.slice(0, 4);
    var id = el.id || '';
    if (id) return id.split('-').pop().slice(0, 4);
    var cls = (el.className && typeof el.className === 'string') ? el.className : '';
    if (cls) {
      var parts = cls.split(/\s+/);
      for (var i = 0; i < parts.length; i += 1) if (parts[i] && parts[i].indexOf('fxc-') !== 0) return parts[i].slice(0, 4);
    }
    return '封';
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /** canvas 刻印：朱文（红字透明底）/ 白文（白字红底），带毛边与颗粒 */
  function carve(text, size, yin) {
    var dpr = U.dpr();
    var cv = document.createElement('canvas');
    cv.className = 'fxc-se-canvas';
    cv.width = Math.max(2, Math.round(size * dpr));
    cv.height = cv.width;
    cv.style.width = size + 'px';
    cv.style.height = size + 'px';
    cv.setAttribute('aria-hidden', 'true');
    var ctx = cv.getContext('2d');
    if (!ctx) return cv;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var S = size;
    var pad = Math.max(2.5, S * 0.075);

    if (yin) {
      ctx.fillStyle = RED;
      roundRect(ctx, pad * 0.4, pad * 0.4, S - pad * 0.8, S - pad * 0.8, S * 0.1);
      ctx.fill();
    } else {
      ctx.strokeStyle = RED;
      ctx.lineWidth = Math.max(1.6, S * 0.055);
      roundRect(ctx, pad, pad, S - pad * 2, S - pad * 2, S * 0.08);
      ctx.stroke();
    }

    /* 印文：竖排，右列先（传统印面） */
    var chars = text.split('');
    var rows = chars.length > 2 ? 2 : chars.length;
    var cols = chars.length > 2 ? 2 : 1;
    var cell = (S - pad * 3) / 2;
    var fs = Math.min(cell * 0.86, S * 0.4);
    ctx.font = '700 ' + fs.toFixed(1) + 'px "Songti SC","SimSun",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = yin ? PAPER : RED;
    for (var i = 0; i < chars.length; i += 1) {
      var col = Math.floor(i / rows);
      var row = i % rows;
      var cx = S - pad * 1.4 - col * cell - cell * 0.36;
      var cy = pad * 1.4 + cell * 0.36 + row * cell;
      if (cols === 1) cx = S / 2;
      ctx.fillText(chars[i], cx, cy, cell * 0.95);
    }

    /* 印泥颗粒：印面里散布淡斑 */
    try {
      ctx.globalCompositeOperation = 'source-atop';
      for (var g = 0; g < 26; g += 1) {
        ctx.fillStyle = 'rgba(' + (yin ? '247,239,225' : '80,12,8') + ',' + U.rand(0.04, 0.12).toFixed(2) + ')';
        var gr = U.rand(0.6, 2.4);
        ctx.beginPath();
        ctx.arc(U.rand(pad, S - pad), U.rand(pad, S - pad), gr, 0, Math.PI * 2);
        ctx.fill();
      }
      /* 毛边：沿四边啃掉一些像素 */
      ctx.globalCompositeOperation = 'destination-out';
      for (var k = 0; k < 34; k += 1) {
        var edge = Math.floor(U.rand(0, 4));
        var ex = edge === 0 ? U.rand(0, S) : edge === 1 ? S - U.rand(0, 3) : U.rand(0, S);
        var ey = edge === 2 ? U.rand(0, S) : edge === 3 ? S - U.rand(0, 3) : U.rand(0, S);
        ctx.globalAlpha = U.rand(0.25, 0.7);
        ctx.fillRect(ex, ey, U.rand(0.6, 2.1), U.rand(0.6, 2.1));
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    } catch (err) { /* 老浏览器没有 composite，忽略 */ }
    return cv;
  }

  function hit(el) {
    if (!el || U.skip(el) || !el.isConnected) return false;
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return false; }
    if (!cs || cs.display === 'inline' || cs.display === 'contents' || cs.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    if (r.width < 52 || r.height < 22) return false;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    if (r.width * r.height > vw * vh * 0.45) return false;
    if (U.isBackdrop(el)) return false;
    return true;
  }

  function stamp(el) {
    var now = performance.now();
    for (var i = 0; i < recs.length; i += 1) {
      if (recs[i].el === el) {
        if (now - recs[i].t0 < 520) return;      /* 同一元素 520ms 内不重盖 */
        return;
      }
    }
    var r = el.getBoundingClientRect();
    var cs = getComputedStyle(el);
    var fs = parseFloat(cs.fontSize) || 14;
    var text = mottoOf(el);
    var size = U.clamp(fs * 2.2 + text.length * 3, 26, 84);
    var yin = Math.random() < 0.5;

    var cv = carve(text, size, yin);
    var cx = U.clamp(r.right - size * 0.5, 4, (window.innerWidth || 800) - size - 4);
    var cy = U.clamp(r.top - size * 0.22, 4, (window.innerHeight || 600) - size - 4);
    cv.style.transform = 'translate3d(' + cx + 'px,' + (cy - 6) + 'px,0) scale(1.55)';
    cv.style.opacity = '0.85';
    layer.appendChild(cv);

    if (el.classList) el.classList.add('fxc-se-held');

    var stain = document.createElement('div');
    stain.className = 'fxc-se-stain';
    stain.style.width = (size * 1.7) + 'px';
    stain.style.height = (size * 1.25) + 'px';
    stain.style.transform = 'translate3d(' + (cx - size * 0.35) + 'px,' + (cy + size * 0.55) + 'px,0)';
    stain.style.opacity = '0';
    layer.appendChild(stain);

    recs.push({
      el: el, node: cv, stain: stain,
      t0: now, cx: cx, cy: cy, size: size, held: true, gone: false,
    });

    while (recs.length > MAX) {
      var old = recs.shift();
      finish(old);
    }
    kick();
  }

  function finish(rec) {
    if (rec.gone) return;
    rec.gone = true;
    if (rec.node && rec.node.parentNode) rec.node.parentNode.removeChild(rec.node);
    if (rec.stain && rec.stain.parentNode) rec.stain.parentNode.removeChild(rec.stain);
    if (rec.el && rec.el.isConnected && rec.el.classList) {
      rec.el.classList.remove('fxc-se-held');
    }
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(40) : 25;
    if (lastDraw && now - lastDraw < minGap) {
      if (recs.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      var age = now - rec.t0;
      if (age > 1500) {
        finish(rec);
        recs.splice(i, 1);
        continue;
      }
      var k = age < 150 ? age / 150 : 1;
      var sc = 1 + (1 - k) * 0.55;
      rec.node.style.transform = 'translate3d(' + rec.cx + 'px,' + (rec.cy - (1 - k) * 7).toFixed(1) + 'px,0) scale(' + sc.toFixed(3) + ')';
      rec.node.style.opacity = (age > 1050 ? Math.max(0, 1 - (age - 1050) / 450) : (0.85 + k * 0.15)).toFixed(2);
      if (rec.stain) {
        var sk = U.clamp((age - 120) / 1200, 0, 1);
        rec.stain.style.opacity = (sk < 0.3 ? sk / 0.3 * 0.9 : (1 - (sk - 0.3) / 0.7) * 0.9).toFixed(2);
        rec.stain.style.transform = 'translate3d(' + (rec.cx - rec.size * (0.35 + sk * 0.1)).toFixed(1) + 'px,'
          + (rec.cy + rec.size * (0.5 + sk * 0.12)).toFixed(1) + 'px,0) scale(' + (1 + sk * 0.18).toFixed(3) + ')';
      }
    }
    if (hud) {
      var cnt = recs.length;
      if (cnt !== lastHudCount) {
        lastHudCount = cnt;
        hud.classList.toggle('on', cnt > 0);
        if (cnt > 0) hud.textContent = '已落印 ' + cnt + ' 枚';
      }
      if (cnt > 0) hud.style.transform = 'translate3d(' + (px + 16) + 'px,' + (py + 18) + 'px,0)';
    }
    if (recs.length) raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 150) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    var stack = U.elementsAt ? U.elementsAt(e.clientX, e.clientY) : [];
    var pickEl = null;
    for (var i = 0; i < stack.length; i += 1) {
      if (hit(stack[i])) { pickEl = stack[i]; break; }
    }
    if (!pickEl) return;
    var hs = pickEl;
    var hop = 0;
    while (hs && hs !== document.body && hop < 5) {
      var hr = hs.getBoundingClientRect();
      if (hr.height >= 44 && hr.width >= 110) break;
      hs = hs.parentElement;
      hop += 1;
    }
    if (hs && hs !== document.body && hit(hs)) pickEl = hs;
    stamp(pickEl);
    if (pickEl.parentElement) {
      var kids = pickEl.parentElement.children;
      var got = 0;
      for (var k = 0; k < kids.length && got < 1; k += 1) {
        if (kids[k] === pickEl || !hit(kids[k])) continue;
        stamp(kids[k]);
        got += 1;
      }
    }
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) finish(recs[i]);
    recs = [];
    lastHudCount = -1;
    if (hud) hud.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    lastHudCount = -1;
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
    U.dropStyle('fxc-se-css');
    if (layer) { U.kill(layer); layer = null; }
    hud = null;
  }

  window.FX.register('trail', 'ux-seal', {
    name: '篆刻落印',
    note: '扫过的卡片角上落一枚朱文/白文印，印文就是它的标题字',
    icon: '印',
  }, { mount: mount, unmount: unmount });
})();

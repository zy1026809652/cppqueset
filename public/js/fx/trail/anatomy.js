/**
 * anatomy.js —— ux-anatomy 解剖元素
 *
 * 交互：扫过一片，被扫到的块当场被「解剖」——outline 用 outline-offset:-padding
 * 把 padding 盒的骨架线画出来，box-shadow inset 把 border / padding 分层染色；
 * 光标旁浮一张解剖台，写着它**读到的真实像素数**（padding/margin/border/尺寸/子节点）。
 * 1s 后骨架与染色整串写回，解剖台销毁。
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
  var MAX = 8;
  var lastDraw = 0;
  var lastLeadEl = null;
  var lastHudOn = false;

  var CSS = [
    '.fxc-an-tag{position:absolute;left:0;top:0;width:max-content;max-width:320px;white-space:nowrap;',
    'pointer-events:none;padding:4px 8px 5px;border-radius:5px;opacity:0;transition:opacity .14s linear;',
    'font:700 10px/1.7 var(--font-mono,monospace);color:#ffe9df;background:rgba(38,14,10,.9);',
    'box-shadow:0 6px 18px rgba(0,0,0,.34),inset 0 0 0 1px rgba(255,120,90,.35);}',
    '.fxc-an-tag.on{opacity:1;}',
    '.fxc-an-tag b{color:#ffb27a;}',
    '.fxc-an-tag em{font-style:normal;color:#8fe0c0;}',
    '.fxc-an-tag s{text-decoration:none;color:#ff8d6b;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-an-css', CSS);
    layer = U.layer('anatomy');
    hud = document.createElement('div');
    hud.className = 'fxc-an-tag';
    hud.textContent = '解剖台';
    layer.appendChild(hud);
  }

  function px4(cs, name) {
    var v = [cs[name + 'Top'], cs[name + 'Right'], cs[name + 'Bottom'], cs[name + 'Left']];
    var out = [];
    for (var i = 0; i < 4; i += 1) out.push(Math.round(parseFloat(v[i]) || 0));
    return out;
  }

  function usable(el) {
    if (!el || U.skip(el) || !el.getBoundingClientRect) return false;
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return false; }
    if (!cs || cs.display === 'inline' || cs.display === 'contents' || cs.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 26) return false;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    if (r.width * r.height > vw * vh * 0.45) return false;
    return !U.isBackdrop(el);
  }

  function dissect(el) {
    var now = performance.now();
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) { recs[i].t0 = now; return recs[i]; }
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return null; }
    var pad = px4(cs, 'padding');
    var mar = px4(cs, 'margin');
    var bw = px4(cs, 'borderWidth');
    var snap = U.grab(el, ['outline', 'outlineOffset', 'boxShadow']);
    var inner = bw[0] + pad[0];
    var band = 'inset 0 0 0 ' + bw[0] + 'px rgba(214,69,56,.55),'
      + 'inset 0 0 0 ' + inner + 'px rgba(232,168,58,.17),'
      + 'inset 0 0 0 ' + (inner + 2) + 'px rgba(120,208,170,.10)';
    el.style.outline = '1px solid rgba(255,128,96,.85)';
    el.style.outlineOffset = '-' + (pad[0] > 0 ? pad[0] : 1) + 'px';
    el.style.boxShadow = band;
    var rec = {
      el: el, snap: snap, t0: now,
      info: {
        pad: pad, mar: mar, bw: bw,
        w: el.clientWidth, h: el.clientHeight, kids: el.childElementCount,
        tag: el.tagName.toLowerCase(), cls: (typeof el.className === 'string' ? el.className : '').split(/\s+/)[0] || '',
      },
    };
    recs.push(rec);
    while (recs.length > MAX) {
      var old = recs.shift();
      U.put(old.el, old.snap);
    }
    return rec;
  }

  function corridor(x, y) {
    var out = [];
    var stack = U.elementsAt ? U.elementsAt(x, y) : [];
    var host = null;
    for (var i = 0; i < stack.length && out.length < 4; i += 1) {
      if (!usable(stack[i])) continue;
      out.push(stack[i]);
      if (!host) host = stack[i];
    }
    /* 解剖要一整块才有 padding 结构：从命中的 span 上溯到高度像样的块 */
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
      var hi = out.indexOf(hs);
      if (hi >= 0) out.splice(hi, 1);
      out.unshift(hs);
    }
    if (host) {
      var anc = host.parentElement;
      var lvl = 0;
      while (anc && anc !== document.body && lvl < 5 && out.length < 9) {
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

  function label(rec) {
    if (!hud || !rec) return;
    var i = rec.info;
    var p = i.pad;
    var m = i.mar;
    var b = i.bw;
    hud.innerHTML = '<s>' + i.tag + (i.cls ? '.' + i.cls : '') + '</s> '
      + '皮 mar <b>' + m[1] + '/' + m[3] + '</b> · '
      + '肉 pad <em>' + p[0] + '/' + p[1] + '/' + p[2] + '/' + p[3] + '</em> · '
      + '骨 bd <s>' + b[0] + '/' + b[1] + '</s> · '
      + i.w + '×' + i.h + ' · ' + i.kids + ' 子';
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(30) : 33;
    if (lastDraw && now - lastDraw < minGap) {
      if (recs.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    var lead = null;
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) { recs.splice(i, 1); continue; }
      if (now - rec.t0 > 1050) {
        U.put(rec.el, rec.snap);
        recs.splice(i, 1);
        continue;
      }
      lead = rec;
    }
    if (hud) {
      var on = !!lead;
      if (on !== lastHudOn) { hud.classList.toggle('on', on); lastHudOn = on; }
      if (on) {
        hud.style.transform = 'translate3d(' + U.clamp(px + 18, 4, (window.innerWidth || 800) - 300) + 'px,'
          + U.clamp(py + 16, 4, (window.innerHeight || 600) - 40) + 'px,0)';
        if (lead.el !== lastLeadEl) {
          lastLeadEl = lead.el;
          label(lead);
        }
      } else {
        lastLeadEl = null;
      }
    }
    if (recs.length) raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 140) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    var list = corridor(e.clientX, e.clientY);
    var lead = null;
    for (var i = 0; i < list.length && i < 5; i += 1) {
      var r = dissect(list[i]);
      if (!lead && r) lead = r;
    }
    if (lead && lead.el !== lastLeadEl) {
      lastLeadEl = lead.el;
      label(lead);
    }
    if (recs.length) kick();
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) U.put(recs[i].el, recs[i].snap);
    recs = [];
    lastLeadEl = null;
    lastHudOn = false;
    if (hud) hud.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    lastLeadEl = null;
    lastHudOn = false;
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
    U.dropStyle('fxc-an-css');
    if (layer) { U.kill(layer); layer = null; }
    hud = null;
  }

  window.FX.register('trail', 'ux-anatomy', {
    name: '解剖元素',
    note: '扫过的块亮出 padding 骨架，真实像素数写在解剖台上',
    icon: '✚',
  }, { mount: mount, unmount: unmount });
})();

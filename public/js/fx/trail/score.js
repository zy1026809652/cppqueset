/**
 * score.js —— ux-score 五线谱
 *
 * 交互：扫过一段话，那段文本块**真的被铺上五线谱纸**（backgroundImage 五线 +
 * backgroundSize/Position 按该行音高对齐），每个被采样的字在它的**真实横坐标**
 * 上钉一颗符头（Range.getClientRects 逐字读取），行内相对高度映射到 5 线 4 间 9 级。
 * 1.2s 后谱线与符头一起撤掉，background* 整串写回。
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
  var MAX = 6;
  var SP = 8;          /* 谱线间距 8px，5 线共 32px */
  var UNIT = 40;       /* 一组谱面 40px（32px 谱 + 8px 间隔） */
  var lastDraw = 0;
  var lastHudKey = '';

  var CSS = [
    '.fxc-sc-note{position:absolute;left:0;top:0;width:7px;height:5px;border-radius:50%;',
    'background:#20242f;pointer-events:none;transform:translate3d(0,0,0) rotate(-18deg);}',
    '.fxc-sc-note::after{content:"";position:absolute;left:5px;top:-10px;width:1.2px;height:11px;',
    'background:#20242f;}',
    '.fxc-sc-note.alt{background:#8a4b12;}',
    '.fxc-sc-note.alt::after{background:#8a4b12;}',
    '.fxc-sc-tag{position:absolute;left:0;top:0;white-space:nowrap;padding:2px 7px;border-radius:4px;',
    'font:700 10px/1.6 var(--font-mono,monospace);color:#0f1420;background:rgba(232,228,214,.95);',
    'box-shadow:0 4px 12px rgba(0,0,0,.28);opacity:0;transition:opacity .14s linear;}',
    '.fxc-sc-tag.on{opacity:1;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-sc-css', CSS);
    layer = U.layer('score');
    hud = document.createElement('div');
    hud.className = 'fxc-sc-tag';
    hud.textContent = '五线谱 · 9 级';
    layer.appendChild(hud);
  }

  /** 指针下的文本宿主（inline 就上溯到块级） */
  function hostAt(x, y) {
    var node = null;
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === 3) node = p.offsetNode;
      } else if (document.caretRangeFromPoint) {
        var r0 = document.caretRangeFromPoint(x, y);
        if (r0 && r0.startContainer && r0.startContainer.nodeType === 3) node = r0.startContainer;
      }
    } catch (err) { return null; }
    if (!node) return null;
    var host = node.parentElement;
    if (!host || U.skip(host) || host.isContentEditable) return null;
    if (host.closest && host.closest('input, textarea, select, .cz, .fxc-layer')) return null;
    var blk = host;
    while (blk && blk !== document.body) {
      var d;
      try { d = getComputedStyle(blk).display; } catch (err) { break; }
      if (d !== 'inline' && d !== 'contents') break;
      blk = blk.parentElement;
    }
    if (!blk || blk === document.body) return null;
    var r = blk.getBoundingClientRect();
    if (r.width < 80 || r.height < 34) return null;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    if (r.width * r.height > vw * vh * 0.66) return null;
    if (U.isBackdrop(blk)) return null;
    return { el: blk, node: node, off: 0 };
  }

  function staff(el) {
    var r = el.getBoundingClientRect();
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return null; }
    var lh = parseFloat(cs.lineHeight);
    if (!(lh > 0)) lh = cs.fontSize ? parseFloat(cs.fontSize) * 1.5 : 22;
    if (lh < 15) return null;
    /* 五线谱要能读：块本身得比一组谱面高，且背景原本不是图片 */
    if (r.height < 30) return null;
    return { r: r, cs: cs, lh: lh };
  }

  /** 逐字读真实横坐标；每 3 字采一个，行内最多 8 颗符头 */
  function notesFor(host, ctx) {
    var node = host.node;
    if (!node) return [];
    var data = node.data || '';
    if (!data || data.length < 4) return [];
    var out = [];
    var step = Math.max(1, Math.floor(data.length / 24));
    var rgbLines = ctx.staffTop;
    for (var i = 0; i < data.length && out.length < 8; i += step * 3) {
      var ch = data.charAt(i);
      if (!ch || ch === ' ' || ch === '\n') continue;
      var rng = null;
      try {
        rng = document.createRange();
        rng.setStart(node, i);
        rng.setEnd(node, Math.min(data.length, i + 1));
        var cr = rng.getBoundingClientRect();
        if (!cr || cr.width < 1 || cr.height < 1) continue;
        if (cr.top < ctx.elR.top - 4 || cr.bottom > ctx.elR.bottom + 4) continue;
        var rel = (cr.top + cr.height / 2 - rgbLines) / (SP / 2);
        var lvl = U.clamp(Math.round(rel) + (ch.charCodeAt(0) % 3) - 1, 0, 8);
        out.push({
          ch: ch,
          x: cr.left,
          y: rgbLines + lvl * (SP / 2),
          alt: i % 6 !== 0,
        });
      } catch (err) { /* Range 失效就跳过 */ }
    }
    return out;
  }

  function draw(host) {
    var st = staff(host.el);
    if (!st) return;
    var elR = st.r;
    var cs = st.cs;
    var lineTop = null;
    /* 用字符 rect 的垂直中线定谱面中心，谱面高度 32px */
    var probe = null;
    try { probe = host.node ? host.node.parentElement.getBoundingClientRect() : null; } catch (err) { probe = null; }
    var centre = probe ? (probe.top + probe.bottom) / 2 : (elR.top + elR.height / 2);
    var staffTop = U.clamp(Math.round(centre - 16), elR.top + 1, elR.bottom - 33);
    if (staffTop > elR.bottom) staffTop = elR.top + 1;

    var snap = U.grab(host.el, ['backgroundImage', 'backgroundPosition', 'backgroundSize', 'backgroundRepeat']);
    var lines = 'repeating-linear-gradient(to bottom,rgba(32,36,48,.5) 0 1px,transparent 1px ' + SP + 'px)';
    host.el.style.backgroundImage = lines;
    host.el.style.backgroundSize = '100% ' + UNIT + 'px';
    host.el.style.backgroundRepeat = 'repeat-y';
    host.el.style.backgroundPosition = '0 ' + Math.round((staffTop - elR.top) % UNIT) + 'px';

    var notes = notesFor(host, { staffTop: staffTop, elR: elR });
    var nodes = [];
    for (var i = 0; i < notes.length; i += 1) {
      var n = notes[i];
      var d = document.createElement('div');
      d.className = 'fxc-sc-note' + (n.alt ? ' alt' : '');
      d.style.transform = 'translate3d(' + (n.x - 3) + 'px,' + (n.y - 2) + 'px,0) rotate(-18deg)';
      d.title = n.ch;
      layer.appendChild(d);
      nodes.push(d);
    }
    recs.push({
      el: host.el, snap: snap, notes: nodes, t0: performance.now(),
      x0: notes.length ? notes[0].x : elR.left, lh: st.lh,
    });
  }

  function firstText(el) {
    if (!el || el.nodeType !== 1) return null;
    var walker = null;
    try { walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null); } catch (err) { return null; }
    var n = walker.nextNode();
    var guard = 0;
    while (n && guard < 14) {
      if ((n.data || '').trim().length > 3) return n;
      n = walker.nextNode();
      guard += 1;
    }
    return null;
  }

  function corridor(x, y) {
    var list = [];
    var seen = [];
    function add(el, node) {
      if (!el || list.length >= 6) return;
      if (seen.indexOf(el) >= 0) return;
      if (U.skip(el) || !el.getBoundingClientRect) return;
      var r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 34) return;
      var vw = window.innerWidth || 1;
      var vh = window.innerHeight || 1;
      if (r.width * r.height > vw * vh * 0.66) return;
      seen.push(el);
      list.push({ el: el, node: node || null, off: 0 });
    }
    var h = hostAt(x, y);
    if (h) add(h.el, h.node);
    var base = h ? h.el : null;
    if (!base) {
      var stack0 = U.elementsAt ? U.elementsAt(x, y) : [];
      for (var s = 0; s < stack0.length; s += 1) {
        if (U.skip(stack0[s])) continue;
        var sr = stack0[s].getBoundingClientRect();
        if (sr.width >= 80 && sr.height >= 34) { base = stack0[s]; break; }
      }
    }
    if (base) {
      /* 字号小的 span 铺不下一整行谱：先上溯到高度像一段话的块 */
      var b = base;
      var hop = 0;
      while (b && b !== document.body && hop < 5) {
        var br = b.getBoundingClientRect();
        if (br.height >= 60 && br.width >= 90) break;
        b = b.parentElement;
        hop += 1;
      }
      if (b && b !== document.body) base = b;
      add(base, firstText(base));
      /* 卡的兄弟 = 一排段落，都铺谱 */
      if (base.parentElement) {
        var kids = base.parentElement.children;
        for (var k = 0; k < kids.length && list.length < 6; k += 1) add(kids[k], firstText(kids[k]));
      }
      var anc = base.parentElement;
      var lvl = 0;
      while (anc && anc !== document.body && lvl < 3 && list.length < 6) {
        add(anc, firstText(anc));
        anc = anc.parentElement;
        lvl += 1;
      }
    }
    return list;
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
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      var age = now - rec.t0;
      if (!rec.el.isConnected || age > 1250) {
        if (rec.el.isConnected) U.put(rec.el, rec.snap);
        for (var j = 0; j < rec.notes.length; j += 1) {
          if (rec.notes[j].parentNode) rec.notes[j].parentNode.removeChild(rec.notes[j]);
        }
        recs.splice(i, 1);
        continue;
      }
      if (age > 950) {
        var fade = Math.max(0, 1 - (age - 950) / 300).toFixed(2);
        for (var k = 0; k < rec.notes.length; k += 1) rec.notes[k].style.opacity = fade;
      }
    }
    if (hud) {
      var total = 0;
      for (var m = 0; m < recs.length; m += 1) total += recs[m].notes.length;
      var key = recs.length + ':' + total;
      if (key !== lastHudKey) {
        lastHudKey = key;
        hud.classList.toggle('on', recs.length > 0);
        if (recs.length > 0) hud.textContent = '五线谱 · ' + total + ' 音符 · ' + recs.length + ' 段';
      }
      if (recs.length > 0) hud.style.transform = 'translate3d(' + (px + 16) + 'px,' + (py + 16) + 'px,0)';
    }
    if (recs.length) raf = requestAnimationFrame(loop);
  }

  /* 走廊没扫够时，就近补几段真实文本块（谱仍铺在页面上） */
  function fill() {
    if (recs.length >= 8) return;
    var pool = [];
    try { pool = document.querySelectorAll('.kb-card, .kb-module-sum, .panel, p, pre'); } catch (err) { return; }
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var near = [];
    for (var i = 0; i < pool.length && i < 60; i += 1) {
      var el = pool[i];
      if (U.skip(el) || U.isBackdrop(el) || !el.getBoundingClientRect) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 90 || r.height < 34) continue;
      if (r.bottom < 0 || r.top > vh) continue;
      if (r.width * r.height > vw * vh * 0.66) continue;
      var dup = false;
      for (var j = 0; j < recs.length; j += 1) if (recs[j].el === el) dup = true;
      if (dup) continue;
      var dx = r.left + r.width / 2 - px;
      var dy = r.top + r.height / 2 - py;
      near.push({ el: el, d2: dx * dx + dy * dy });
    }
    near.sort(function (a, b) { return a.d2 - b.d2; });
    for (var k = 0; k < near.length && recs.length < 9; k += 1) {
      draw({ el: near[k].el, node: firstText(near[k].el), off: 0 });
    }
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 150) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    var list = corridor(e.clientX, e.clientY);
    for (var i = 0; i < list.length && i < 3; i += 1) {
      var dup = false;
      for (var j = 0; j < recs.length; j += 1) if (recs[j].el === list[i].el) dup = true;
      if (!dup) draw(list[i]);
    }
    if (recs.length < 2) fill();
    while (recs.length > MAX) {
      var old = recs.shift();
      U.put(old.el, old.snap);
      for (var k = 0; k < old.notes.length; k += 1) {
        if (old.notes[k].parentNode) old.notes[k].parentNode.removeChild(old.notes[k]);
      }
    }
    if (recs.length) kick();
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) {
      U.put(recs[i].el, recs[i].snap);
      for (var j = 0; j < recs[i].notes.length; j += 1) {
        if (recs[i].notes[j].parentNode) recs[i].notes[j].parentNode.removeChild(recs[i].notes[j]);
      }
    }
    recs = [];
    lastHudKey = '';
    if (hud) hud.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    lastHudKey = '';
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
    U.dropStyle('fxc-sc-css');
    if (layer) { U.kill(layer); layer = null; }
    hud = null;
  }

  window.FX.register('trail', 'ux-score', {
    name: '五线谱',
    note: '扫过的段落铺上五线谱纸，每个字在真实横坐标上钉一颗符头',
    icon: '𝄞',
  }, { mount: mount, unmount: unmount });
})();

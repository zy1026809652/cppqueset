/**
 * rift.js —— ux-rift 断层带
 *
 * 交互：横扫一行卡片/条目，指针附近的同级兄弟元素被一条断层面斜切：
 * 它们**真的 translate 错开 2~5px**（页面布局跟着动），描边取自各自
 * getComputedStyle(backgroundColor) 的「岩层色」；覆盖层补一条发丝接缝线
 * 与错位标注。560ms 后按弹性曲线归零，unmount 全量写回原串。
 * 地质学：一次地震，断面擦过的地方岩层错位。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var recs = [];              // 被推过的元素还原表
  var seams = [];             // 覆盖层接缝
  var seen = new WeakMap();   // el -> 上次被推的时间
  var ptime = 0;
  var pvx = 0;
  var pvy = 0;
  var lastDraw = 0;

  var SHEET = [
    '.fxc-fl-cut{transition:transform .32s cubic-bezier(.34,1.4,.64,1),outline-color .3s linear;will-change:transform;}',
    '.fxc-fl-seam{position:absolute;left:0;top:0;height:0;border-top:1px solid rgba(216,152,88,.92);',
    'box-shadow:0 0 9px rgba(216,152,88,.5);pointer-events:none;}',
    '.fxc-fl-lab{position:absolute;left:0;top:0;font:700 9px/1 var(--font-mono,monospace);color:#f2c894;',
    'background:rgba(14,11,8,.8);border:1px solid rgba(216,152,88,.5);padding:2px 5px;border-radius:3px;',
    'white-space:pre;pointer-events:none;letter-spacing:.02em;}',
    '.fxc-fl-mark{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;',
    'border-left:1px dashed rgba(216,152,88,.55);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-fl-css', SHEET);
    layer = U.layer('faultline');
  }

  /* ---------------------------------------------------- 还原表 */
  function keep(el, life) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    var r = {
      el: el,
      life: life,
      snap: U.grab(el, ['transform', 'outline', 'outlineColor', 'outlineOffset', 'willChange', 'transition']),
      t0: performance.now(),
      done: false,
    };
    recs.push(r);
    /* 看门狗：到点必写回，不等 rAF，也不管 loop 是否已经停了 */
    r.timer = window.setTimeout(function () { settle(r); }, life + 60);
    r.hard = window.setTimeout(function () { hardRestore(r); }, life + 700);
    return r;
  }

  function release(r) {
    /* 只把位移归零（弹性回弹），描边留到 hardRestore 一起写回，肉眼能看到岩层线 */
    try {
      if (!r.el || !r.el.isConnected) return;
      r.el.style.transform = '';
    } catch (e) { /* 元素没了就算了 */ }
  }

  function settle(r) {
    if (r.done) return;
    r.done = true;
    if (r.timer) window.clearTimeout(r.timer);
    release(r);
  }

  function hardRestore(r) {
    if (r.hard) window.clearTimeout(r.hard);
    try {
      if (r.el && r.el.isConnected) {
        U.put(r.el, r.snap);
        r.el.classList.remove('fxc-fl-cut');
      }
    } catch (e) { /* 忽略 */ }
    var i = recs.indexOf(r);
    if (i >= 0) recs.splice(i, 1);
  }

  function restoreAll() {
    for (var i = recs.length - 1; i >= 0; i -= 1) hardRestore(recs[i]);
    recs = [];
  }

  /* ---------------------------------------------------- 接缝 */
  function seam(x, y, ang, amt) {
    var line = document.createElement('div');
    line.className = 'fxc-fl-seam';
    line.style.width = '440px';
    line.style.transform = 'translate3d(' + (x - 220).toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + ang.toFixed(2) + 'deg)';
    layer.appendChild(line);

    var lab = document.createElement('div');
    lab.className = 'fxc-fl-lab';
    lab.textContent = '断层 ' + amt.toFixed(1) + 'px ｜ 走向 ' + Math.round(90 - ang) + '°';
    lab.style.transform = 'translate3d(' + (x + 24).toFixed(1) + 'px,' + (y - 20).toFixed(1) + 'px,0)';
    layer.appendChild(lab);

    var tick = document.createElement('div');
    tick.className = 'fxc-fl-mark';
    tick.style.height = '26px';
    tick.style.transform = 'translate3d(' + (x + 12).toFixed(1) + 'px,' + (y - 13).toFixed(1) + 'px,0)';
    layer.appendChild(tick);

    seams.push({ a: line, b: lab, c: tick, t0: performance.now(), out: false });
    if (seams.length > 4) dropSeam(seams.shift());
    kick();
  }

  function dropSeam(s) {
    if (!s) return;
    if (s.a && s.a.parentNode) s.a.parentNode.removeChild(s.a);
    if (s.b && s.b.parentNode) s.b.parentNode.removeChild(s.b);
    if (s.c && s.c.parentNode) s.c.parentNode.removeChild(s.c);
  }

  /* ---------------------------------------------------- 主逻辑 */
  /** 找一个「有兄弟、父级不是整页大盘」的宿主：优先栈里最内层的合格元素 */
  function target(x, y) {
    var list = U.elementsAt ? U.elementsAt(x, y) : [];
    if (!list || !list.length) return null;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    for (var i = 0; i < list.length && i < 9; i += 1) {
      var el = list[i];
      if (!el || el.nodeType !== 1 || U.skip(el)) continue;
      var par = el.parentElement;
      if (!par || par === document.body || par === document.documentElement) continue;
      if (par.children.length < 2) continue;
      var pr;
      try { pr = par.getBoundingClientRect(); } catch (e) { continue; }
      if (pr.width * pr.height > vw * vh * 0.42) continue;
      return el;
    }
    return null;
  }

  function quake(x, y, speed) {
    var host = target(x, y);
    if (!host) return;
    var parent = host.parentElement;
    if (!parent || parent === document.body || parent === document.documentElement) return;

    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var pr = parent.getBoundingClientRect();
    if (pr.width * pr.height > vw * vh * 0.42) return;   // 大块（整页面板）不推
    if (pr.height < 20) return;

    var amt = U.clamp(1.4 + speed * 0.05, 1.6, 5);
    var ang = U.clamp(Math.atan2(pvy, pvx) * 57.2958 * 0.24, -26, 26);
    var nt = performance.now();
    var n = 0;

    n += cutGroup(parent, x, y, amt, nt, 6);
    var gp = parent.parentElement;
    for (var lvl = 0; lvl < 2 && n < 4 && gp && gp !== document.body && gp !== document.documentElement; lvl += 1) {
      if (gp.children.length > 1 && gp.children.length <= 40) {
        n += cutGroup(gp, x, y, amt, nt, 6 - n);
      }
      gp = gp.parentElement;
    }
    if (n) seam(x, y, ang, amt);
  }

  function cutGroup(parent, x, y, amt, nt, budget) {
    var n = 0;
    for (var i = 0; i < parent.children.length && n < budget; i += 1) {
      var el = parent.children[i];
      if (!el.getBoundingClientRect) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 24 || r.height < 9) continue;
      if (r.width * r.height > (window.innerWidth * window.innerHeight) * 0.34) continue;
      if (Math.abs(r.left + r.width / 2 - x) > 320) continue;
      if (Math.abs(r.top + r.height / 2 - y) > 140) continue;
      if ((seen.get(el) || 0) > nt - 700) continue;

      var cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.display === 'inline' || cs.display === 'contents') continue;
      if (cs.position === 'fixed' || cs.position === 'sticky') continue;
      if (parseFloat(cs.opacity) === 0) continue;

      seen.set(el, nt);
      var rec = keep(el, 560);
      if (!el.classList.contains('fxc-fl-cut')) el.classList.add('fxc-fl-cut');
      /* 法向位移：面左侧往左、右侧往右，速度越快错得越多 */
      var side = (r.left + r.width / 2) > x ? 1 : -1;
      var d = side * amt * (0.62 + Math.random() * 0.7);
      el.style.transform = 'translate(' + d.toFixed(1) + 'px,' + (d * 0.26).toFixed(1) + 'px)';
      /* 岩层色＝它自己的底色（先写 shorthand 再写 color，否则 shorthand 会把颜色重置） */
      el.style.outline = '1px solid';
      el.style.outlineColor = (cs.backgroundColor === 'rgba(0, 0, 0, 0)' || cs.backgroundColor === 'transparent')
        ? 'rgba(216,152,88,.75)' : cs.backgroundColor;
      el.style.outlineOffset = '0px';
      if (rec) rec.amt = amt;
      n += 1;
    }
    return n;
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = window.requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(36) : 28;
    if (lastDraw && now - lastDraw < minGap) {
      if (seams.length) raf = window.requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    for (var i = seams.length - 1; i >= 0; i -= 1) {
      var s = seams[i];
      var k = (now - s.t0) / 900;
      if (k >= 1) { dropSeam(s); seams.splice(i, 1); continue; }
      var o = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (s.a) s.a.style.opacity = o.toFixed(2);
      if (s.b) s.b.style.opacity = o.toFixed(2);
      if (s.c) s.c.style.opacity = o.toFixed(2);
    }
    if (seams.length) raf = window.requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    /* 速度：用前后两次事件的位移平滑估算 */
    if (onMove.lx != null) {
      var dx = e.clientX - onMove.lx;
      var dy = e.clientY - onMove.ly;
      var gap = Math.max(1, now - ptime);
      if (gap < 220) {
        pvx = pvx * 0.6 + (dx / gap * 16) * 0.4;
        pvy = pvy * 0.6 + (dy / gap * 16) * 0.4;
      }
    }
    onMove.lx = e.clientX;
    onMove.ly = e.clientY;
    ptime = now;

    if (now - last < 150) return;
    last = now;
    try { quake(e.clientX, e.clientY, Math.hypot(pvx, pvy)); } catch (err) { /* 单次失败不影响 */ }
  }

  function flush() {
    restoreAll();
    for (var i = seams.length - 1; i >= 0; i -= 1) dropSeam(seams[i]);
    seams = [];
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    ptime = 0;
    lastDraw = 0;
    pvx = 0;
    pvy = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    window.removeEventListener('blur', flush);
    flush();
    U.dropStyle('fxc-fl-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-rift', {
    name: '断层带',
    note: '扫过一行，同级卡片被断层面切错位，描边是它们自己的底色',
    icon: '⌇',
  }, { mount: mount, unmount: unmount });
})();

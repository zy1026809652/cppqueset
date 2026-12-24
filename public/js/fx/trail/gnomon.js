/**
 * gnomon.js —— ux-gnomon 日晷投影
 *
 * 交互：光标当太阳扫过一排卡片，被扫到的块按**当前真实时刻**（new Date 的时角）
 * 同时投下同一方向的影子——filter:drop-shadow 与 transform 真的写在元素上，
 * 页面上的块整体微移一两像素；晷针在光标旁指向影向并报「申时 · 影长 2.4」。
 * 1.6s 内影长沿缓动收回到 0，随后整串写回原 filter / transform。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var hud = null;
  var needle = null;
  var cast = null;
  var tag = null;
  var dial = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var px = -400;
  var py = -400;
  var recs = [];
  var MAX = 6;
  var lastDraw = 0;
  var lastTagKey = '';
  var lastHudOn = false;
  var sunCache = null;
  var sunCacheAt = 0;

  var CSS = [
    '.fxc-sd-hud{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;opacity:0;',
    'transition:opacity .18s linear;}',
    '.fxc-sd-hud.on{opacity:1;}',
    '.fxc-sd-dial{position:absolute;left:-27px;bottom:-27px;width:54px;height:54px;border-radius:50%;',
    'border:1px solid rgba(255,206,120,.5);box-shadow:inset 0 0 18px rgba(255,180,80,.14);}',
    '.fxc-sd-needle{position:absolute;left:-1px;bottom:0;width:2px;height:36px;transform-origin:50% 100%;',
    'background:linear-gradient(180deg,rgba(255,214,140,0),#ffd68c);box-shadow:0 0 8px rgba(255,190,90,.7);}',
    '.fxc-sd-cast{position:absolute;left:0;bottom:0;height:3px;transform-origin:0 50%;',
    'background:linear-gradient(90deg,rgba(24,16,6,.72),rgba(24,16,6,0));border-radius:2px;}',
    '.fxc-sd-tag{position:absolute;left:34px;bottom:16px;white-space:nowrap;padding:3px 8px;border-radius:5px;',
    'font:700 10px/1.5 var(--font-mono,monospace);color:#3a2608;background:rgba(255,226,168,.94);',
    'box-shadow:0 4px 14px rgba(0,0,0,.3);}',
    '.fxc-sd-tag i{font-style:normal;opacity:.62;margin-left:5px;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-sd-css', CSS);
    layer = U.layer('sundial');
    hud = document.createElement('div');
    hud.className = 'fxc-sd-hud';
    hud.innerHTML = '<span class="fxc-sd-dial"></span><span class="fxc-sd-needle"></span>'
      + '<span class="fxc-sd-cast"></span>'
      + '<span class="fxc-sd-tag">午时 · 影长 2.0<i>方位 180°</i></span>';
    layer.appendChild(hud);
    needle = hud.querySelector('.fxc-sd-needle');
    cast = hud.querySelector('.fxc-sd-cast');
    tag = hud.querySelector('.fxc-sd-tag');
    dial = hud.querySelector('.fxc-sd-dial');
  }

  /* 真实时间 → 太阳方位 / 影长（单位 px，影子最短也留 1.3px，所以白天夜里都有影） */
  function sunNow() {
    var d = new Date();
    var h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
    var day = h >= 6 && h < 18.2;
    var dayT = U.clamp((h - 6) / 12, 0.02, 0.98);
    var nightT = ((h < 6 ? h + 6 : h - 18) / 12) % 1;
    var t = day ? dayT : U.clamp(nightT, 0.02, 0.98);
    var elev = Math.sin(Math.PI * t);
    var len = day ? (1.3 + 3.9 * (1 - elev)) : 1.6;
    var dir = -Math.cos(Math.PI * t);          /* 6 时影朝西(-1)，18 时朝东(+1) */
    var dx = dir * len;
    var dy = 0.55 + Math.abs(dir) * len * 0.42;
    var names = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    var idx = Math.floor(((h + 1) % 24) / 2) % 12;
    return {
      dx: Math.round(dx * 10) / 10,
      dy: Math.round(dy * 10) / 10,
      len: Math.round(len * 10) / 10,
      name: names[idx] + '时',
      deg: Math.round(Math.atan2(dy, dx) * 180 / Math.PI),
      day: day,
      hh: Math.round(h * 100) / 100,
    };
  }

  function take(out, el) {
    if (!el || out.length >= 12) return;
    if (out.indexOf(el) >= 0) return;
    if (U.skip(el) || !el.getBoundingClientRect) return;
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return; }
    if (!cs || cs.display === 'inline' || cs.display === 'contents' || cs.visibility === 'hidden') return;
    var r = el.getBoundingClientRect();
    if (r.width < 28 || r.height < 18) return;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    if (r.width * r.height > vw * vh * 0.42) return;
    if (U.isBackdrop(el)) return;
    out.push(el);
  }

  function corridor(x, y) {
    var out = [];
    var stack = U.elementsAt ? U.elementsAt(x, y) : [];
    var host = null;
    for (var i = 0; i < stack.length && out.length < 4; i += 1) {
      if (U.skip(stack[i])) continue;
      take(out, stack[i]);
      if (!host && stack[i].getBoundingClientRect) host = stack[i];
    }
    if (host && host.parentElement) {
      var kids = host.parentElement.children;
      for (var k = 0; k < kids.length && out.length < 6; k += 1) take(out, kids[k]);
    }
    return out;
  }

  function getSun(now) {
    if (sunCache && now - sunCacheAt < 2000) return sunCache;
    sunCache = sunNow();
    sunCacheAt = now;
    return sunCache;
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }

  function stamp(list) {
    var now = performance.now();
    var sun = getSun(now);
    var born = 0;
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      var hit = null;
      for (var j = 0; j < recs.length; j += 1) if (recs[j].el === el) hit = recs[j];
      if (hit) { hit.t0 = now; hit.sun = sun; continue; }
      recs.push({ el: el, snap: U.grab(el, ['boxShadow', 'transform']), t0: now, sun: sun, f: '', tf: '' });
      born += 1;
      if (born >= 4) break;
    }
    while (recs.length > MAX) {
      var old = recs.shift();
      U.put(old.el, old.snap);
    }
    if (recs.length) kick();
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(24) : 42;
    if (lastDraw && now - lastDraw < minGap) {
      if (recs.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    var sun = getSun(now);
    var live = 0;
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) { recs.splice(i, 1); continue; }
      var age = now - rec.t0;
      if (age > 1700) {
        U.put(rec.el, rec.snap);
        recs.splice(i, 1);
        continue;
      }
      live += 1;
      var dx = Math.round(sun.dx * 2) / 2;
      var dy = Math.round(sun.dy * 2) / 2;
      var blur = Math.round(4 + sun.len * 1.8);
      // 仅在入场时写入一次静态阴影（避免 24Hz 重算 6 张卡片的 box-shadow），仅用 GPU transform 表达收影动画
      if (!rec.f) {
        var f = dx + 'px ' + dy + 'px ' + blur + 'px rgba(0,0,0,.38)';
        rec.el.style.boxShadow = f;
        rec.f = f;
      }
      var s = age < 620 ? 1 : Math.round((1 - (age - 620) / 1080) * 6) / 6;
      var tf = 'translate3d(' + (dx * s * 0.28).toFixed(1) + 'px,' + (dy * s * 0.28).toFixed(1) + 'px,0)';
      if (tf !== rec.tf) { rec.el.style.transform = tf; rec.tf = tf; }
    }
    if (hud) {
      var on = live > 0;
      if (on !== lastHudOn) { hud.classList.toggle('on', on); lastHudOn = on; }
      if (on) {
        hud.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
        var tKey = sun.name + ':' + sun.len + ':' + sun.deg;
        if (tKey !== lastTagKey) {
          lastTagKey = tKey;
          if (needle) needle.style.transform = 'rotate(' + (sun.deg - 90) + 'deg)';
          if (cast) {
            cast.style.width = (sun.len * 11).toFixed(1) + 'px';
            cast.style.transform = 'rotate(' + sun.deg + 'deg)';
          }
          if (dial) dial.style.transform = 'rotate(' + (-sun.deg) + 'deg)';
          if (tag) tag.innerHTML = sun.name + ' · 影长 ' + (sun.len * 1.8).toFixed(1)
            + '<i>方位 ' + ((sun.deg + 360) % 360) + '°</i>';
        }
      }
    }
    if (recs.length) raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 160) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    var list = corridor(e.clientX, e.clientY);
    if (list.length) stamp(list);
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) U.put(recs[i].el, recs[i].snap);
    recs = [];
    lastHudOn = false;
    if (hud) hud.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    lastTagKey = '';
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
    U.dropStyle('fxc-sd-css');
    if (layer) { U.kill(layer); layer = null; }
    hud = needle = cast = tag = dial = null;
  }

  window.FX.register('trail', 'ux-gnomon', {
    name: '日晷投影',
    note: '光标当太阳，扫过的块按当前真实时刻同时投下同向的影子',
    icon: '☀',
  }, { mount: mount, unmount: unmount });
})();

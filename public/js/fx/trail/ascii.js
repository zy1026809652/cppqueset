/**
 * ascii.js —— 字符溶解
 * 光标扫过的地方，背景被拆成一颗颗 ASCII 字符（颜色取自页面本身），
 * 字符先被打散、抖动，再慢慢落回原位、淡出复原。
 *
 * 取色两条路：
 *   1. 优先用页面里已有的 html2canvas 给整页拍一张 0.22 倍缩略图，读像素；
 *   2. 拍不了（没库 / 跨域污染 / 超时）就退回 elementFromPoint 读元素底色。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var CELL = 13;                 // 字符网格
  var SCALE = 0.22;              // 缩略图缩放
  var LIFE = 1250;               // 单个字符寿命
  var RAMP = ' .:-=+*#%@';       // 由暗到亮的字符梯度
  var MAX_CHAR = 1400;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9977);
    var ctx = L.ctx;
    var chars = new Map();       // key -> 字符粒子
    var order = [];              // 先进先出，控制总量
    var colorCache = new Map();
    var snap = null;             // { data, sw, sh }
    var snapping = false;
    var snapFail = 0;
    var lastSnap = 0;
    var snapScroll = 0;
    var elCache = new WeakMap();
    var lastMove = 0;

    /* ---------- 取色 ---------- */

    function parseRGB(str) {
      var s = String(str || '').trim();
      if (!s) return null;
      var m = s.match(/^rgba?\(([^)]+)\)$/i);
      if (m) {
        var p = m[1].split(/[,\s/]+/).map(parseFloat);
        if (p.length >= 3) {
          if (p.length > 3 && p[3] === 0) return null;
          return [p[0], p[1], p[2]];
        }
      }
      if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) {
        var hex = s.slice(1);
        if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        return [parseInt(hex.substr(0, 2), 16), parseInt(hex.substr(2, 2), 16), parseInt(hex.substr(4, 2), 16)];
      }
      return null;
    }

    /** 用 canvas 缩略图取色，失败返回 null */
    function sampleSnap(dx, dy) {
      if (!snap) return null;
      var sx = Math.floor(dx * SCALE);
      var sy = Math.floor(dy * SCALE);
      if (sx < 0 || sy < 0 || sx >= snap.sw || sy >= snap.sh) return null;
      var i = (sy * snap.sw + sx) * 4;
      if (snap.data[i + 3] < 8) return null;
      return [snap.data[i], snap.data[i + 1], snap.data[i + 2]];
    }

    /** 用 elementFromPoint 取色 */
    function sampleDom(x, y) {
      var el = null;
      try { el = document.elementFromPoint(x, y); } catch (e) { el = null; }
      var depth = 0;
      while (el && depth < 8) {
        var cached = elCache.get(el);
        if (cached) return cached;
        var bg = null;
        try { bg = getComputedStyle(el).backgroundColor; } catch (e) { bg = null; }
        var rgb = parseRGB(bg);
        if (rgb) { elCache.set(el, rgb); return rgb; }
        el = el.parentElement;
        depth++;
      }
      return parseRGB(C.cssVar('--bg', '#0d1020'));
    }

    function sample(x, y) {
      return sampleSnap(x + window.scrollX, y + window.scrollY) || sampleDom(x, y) || [20, 24, 40];
    }

    function snapshot() {
      if (snapping || snapFail > 2) return;
      var h2c = window.html2canvas;
      if (typeof h2c !== 'function') { snapFail = 3; return; }
      snapping = true;
      lastSnap = C.now();
      var hidden = [];
      // 拍之前把自己藏起来，免得把字符画进快照里
      var nodes = document.querySelectorAll('.fx-trail-canvas');
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].style.visibility !== 'hidden') {
          nodes[i].style.visibility = 'hidden';
          hidden.push(nodes[i]);
        }
      }
      var done = false;
      function restore() {
        for (var k = 0; k < hidden.length; k++) hidden[k].style.visibility = '';
      }
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        restore();
        snapping = false;
        snapFail += 2;
      }, 8000);

      try {
        h2c(document.documentElement, {
          scale: SCALE,
          logging: false,
          backgroundColor: null,
          useCORS: true,
          removeContainer: true,
        }).then(function (cv) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          restore();
          snapping = false;
          try {
            var c2 = document.createElement('canvas');
            c2.width = cv.width;
            c2.height = cv.height;
            var cx = c2.getContext('2d');
            cx.drawImage(cv, 0, 0);
            var img = cx.getImageData(0, 0, c2.width, c2.height);
            snap = { data: img.data, sw: c2.width, sh: c2.height };
            snapScroll = window.scrollY || 0;
            colorCache.clear();
          } catch (err) {
            snapFail += 2;
          }
        }).catch(function () {
          if (done) return;
          done = true;
          clearTimeout(timer);
          restore();
          snapping = false;
          snapFail += 2;
        });
      } catch (err) {
        done = true;
        clearTimeout(timer);
        restore();
        snapping = false;
        snapFail += 2;
      }
    }

    /* ---------- 字符粒子 ---------- */

    function contrast(rgb) {
      var lum = (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114) / 255;
      if (lum < 0.34) {
        // 深底：把字符提亮成冷白，才有「碎开」的对比
        return 'rgb(' + Math.round(190 + rgb[0] * 0.22) + ',' +
          Math.round(215 + rgb[1] * 0.16) + ',' +
          Math.round(230 + rgb[2] * 0.1) + ')';
      }
      return 'rgb(' + Math.round(rgb[0] * 0.42) + ',' +
        Math.round(rgb[1] * 0.42) + ',' + Math.round(rgb[2] * 0.45) + ')';
    }

    function colorOf(key, x, y) {
      var c = colorCache.get(key);
      if (c) return c;
      var rgb = sample(x, y);
      var lum = (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114) / 255;
      var ch = RAMP[C.clamp(Math.round(lum * (RAMP.length - 1)), 1, RAMP.length - 1)];
      c = { color: contrast(rgb), ch: ch };
      colorCache.set(key, c);
      return c;
    }

    function stamp(x, y, now) {
      var gx = Math.floor(x / CELL) * CELL;
      var gy = Math.floor(y / CELL) * CELL;
      var key = gx + '|' + gy;
      var exist = chars.get(key);
      if (exist) {
        exist.t = now;
        exist.ox = C.rnd(-3, 3);
        exist.oy = C.rnd(-3, 3);
        return;
      }
      var info = colorOf(key, gx + CELL / 2, gy + CELL / 2);
      var p = {
        ch: Math.random() < 0.18 ? C.pick('01{}[]<>/\\|'.split('')) : info.ch,
        color: info.color,
        gx: gx, gy: gy,
        ox: C.rnd(-7, 7),
        oy: C.rnd(-7, 7),
        rot: C.rnd(-0.35, 0.35),
        size: CELL * C.rnd(0.8, 1.02),
        t: now,
        life: LIFE * C.rnd(0.8, 1.15),
      };
      chars.set(key, p);
      order.push(key);
      if (order.length > MAX_CHAR) {
        var old = order.shift();
        chars.delete(old);
      }
    }

    var lastPt = null;

    function stampAround(cx, cy, now) {
      var R = 30;
      for (var gy = cy - R; gy <= cy + R; gy += CELL) {
        for (var gx = cx - R; gx <= cx + R; gx += CELL) {
          if (Math.hypot(gx - cx, gy - cy) > R) continue;
          if (Math.random() < 0.2) continue;
          stamp(gx, gy, now);
        }
      }
    }

    function onMove(x, y, e, d, now) {
      lastMove = now;
      if (!lastPt) { lastPt = [x, y]; return; }
      // 沿位移线段按 14px 补采样，快速划过时字符不会断成一串孤岛
      var dx = x - lastPt[0];
      var dy = y - lastPt[1];
      var len = Math.hypot(dx, dy);
      var steps = Math.max(1, Math.round(len / 14));
      for (var i = 1; i <= steps; i++) {
        stampAround(lastPt[0] + dx * (i / steps), lastPt[1] + dy * (i / steps), now);
      }
      lastPt = [x, y];
    }

    var hadAscii = false;
    var fontCache = Object.create(null);
    function getAsciiFont(sz) {
      var key = Math.round(sz);
      return fontCache[key] || (fontCache[key] = '700 ' + key + 'px ui-monospace,Menlo,Consolas,monospace');
    }

    function frame(dt, now) {
      if (!chars.size) {
        if (hadAscii) { L.clear(); hadAscii = false; }
        return;
      }
      hadAscii = true;
      L.clear();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var dead = [];
      var lastFont = '';

      chars.forEach(function (p, key) {
        var age = (now - p.t) / p.life;
        if (age >= 1) { dead.push(key); return; }
        var k = 1 - age;
        // 打散后再落回原位：偏移量指数收回
        p.ox *= 0.965;
        p.oy *= 0.965;
        var a = k * Math.sqrt(k);
        var jitter = age < 0.25 ? 1.6 : 0;
        var cx = p.gx + CELL / 2 + p.ox + (jitter ? C.rnd(-jitter, jitter) : 0);
        var cy = p.gy + CELL / 2 + p.oy + (jitter ? C.rnd(-jitter, jitter) : 0);
        var fnt = getAsciiFont(p.size);
        if (fnt !== lastFont) { ctx.font = fnt; lastFont = fnt; }
        var rot = p.rot * (1 - k);
        if (Math.abs(rot) > 0.025) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.globalAlpha = a * 0.28;
          ctx.fillStyle = 'rgba(140,220,255,0.85)';
          ctx.fillText(p.ch, 0.8, 0.8);
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillText(p.ch, 0, 0);
          ctx.restore();
        } else {
          ctx.globalAlpha = a * 0.28;
          ctx.fillStyle = 'rgba(140,220,255,0.85)';
          ctx.fillText(p.ch, cx + 0.8, cy + 0.8);
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillText(p.ch, cx, cy);
        }
      });

      for (var i = 0; i < dead.length; i++) {
        chars.delete(dead[i]);
        var idx = order.indexOf(dead[i]);
        if (idx >= 0) order.splice(idx, 1);
      }
      ctx.globalAlpha = 1;

      // 页面滚动一段距离后在空闲窗口重拍快照，不阻塞交互帧
      if (now - lastSnap > 4500 && !snapping && (!window.CQEnv || !window.CQEnv.scrolling)) {
        if (!snap || Math.abs((window.scrollY || 0) - snapScroll) > 260) {
          if (window.CQEnv && window.CQEnv.runBackground) window.CQEnv.runBackground(snapshot, 120);
          else snapshot();
        }
      }
    }

    function onScrollEnd() {
      if (!snapping) {
        if (window.CQEnv && window.CQEnv.runBackground) window.CQEnv.runBackground(snapshot, 120);
        else snapshot();
      }
    }

    var scrollTimer = 0;
    function onScroll() {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(onScrollEnd, 420);
    }

    if (window.CQEnv && window.CQEnv.runBackground) window.CQEnv.runBackground(snapshot, 260);
    else snapshot();
    window.addEventListener('scroll', onScroll, { passive: true });

    var untrack = C.track({ move: onMove, leave: function () {} });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (e) {}
      try { stopRaf(); } catch (e) {}
      try { untrack(); } catch (e) {}
      try { window.removeEventListener('scroll', onScroll); } catch (e) {}
      try { clearTimeout(scrollTimer); } catch (e) {}
      try { L.dispose(); } catch (e) {}
      chars.clear();
      order.length = 0;
      colorCache.clear();
      snap = null;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'ascii', {
    name: '字符溶解',
    note: '扫过的背景碎成 ASCII 字符，颜色取自页面本身',
    free: false,
    icon: '⌨',
  }, { mount: mount, unmount: unmount });
})();

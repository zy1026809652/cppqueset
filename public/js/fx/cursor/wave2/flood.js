/**
 * flood.js —— 灌水
 *
 * 光标是水源：移动得越勤，水位涨得越高（最多淹到屏幕 62%）；
 * 停手 1 秒后开始退水。卡片浮起来：随水位上下漂、轻微摇晃、压出一点倒影。
 * 水面用 canvas 画两层正弦波 + 泡沫 + 焦散 + 气泡，右下角挂一支水位计。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var MAX_RATIO = 0.62;
  var RISE = 38;         // px/s
  var FALL = 74;         // px/s
  var IDLE = 900;        // ms
  var SEL = '.card,.lv-card,.lv-node,.tile,.panel,.shop-item,.stat,.badge,.kb-card';

  var CSS = [
    '.fxc-fl-gauge{position:absolute;right:18px;bottom:18px;width:26px;height:150px;border-radius:13px;contain:layout style;',
    'border:1px solid rgba(120,220,255,.35);background:rgba(4,18,32,.45);overflow:hidden;',
    'box-shadow:0 0 20px rgba(0,180,255,.16);}',
    '.fxc-fl-fill{position:absolute;left:0;right:0;bottom:0;height:100%;transform-origin:50% 100%;transform:scaleY(0);will-change:transform;',
    'background:linear-gradient(180deg,rgba(140,240,255,.85),rgba(30,140,255,.75));',
    'box-shadow:0 0 14px rgba(90,220,255,.7);}',
    '.fxc-fl-txt{position:absolute;left:0;right:0;bottom:-20px;text-align:center;contain:layout style;',
    'font:600 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.08em;color:rgba(160,228,255,.8);}',
    '.fxc-fl-float{will-change:transform;}',
  ].join('');

  var layer = null;
  var canvas = null;
  var ctx = null;
  var gauge = null;
  var fill = null;
  var txt = null;
  var raf = 0;
  var alive = false;
  var level = 0;
  var lastAct = 0;
  var px = -9999;
  var py = -9999;
  var has = false;
  var t0 = 0;
  var floats = [];
  var ripples = [];
  var bubbles = [];
  var collectTimer = 0;
  var lastT = 0;

  /* ------------------------------------------------------------ 漂浮元素 */

  function collect() {
    var nodes = document.querySelectorAll(SEL);
    var next = [];
    var known = {};
    for (var k = 0; k < floats.length; k += 1) known[floats[k].key] = floats[k];
    var vw = window.innerWidth;
    for (var i = 0; i < nodes.length && next.length < 90; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      if (el.classList && el.classList.contains('kb-module')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 30) continue;
      if (r.width > vw * 0.92) continue;
      var key = (el.className || '') + '|' + Math.round(r.left) + '|' + Math.round(r.top);
      var rec = known[key];
      if (!rec) {
        rec = {
          el: el,
          key: key,
          saved: U.grab(el, ['transform', 'willChange', 'transition']),
          baseTop: r.top,
          baseBottom: r.bottom,
          ty: 0,
          rot: 0,
          lastTr: '',
          phase: Math.random() * 6.28,
          speed: U.rand(0.8, 1.5),
          amp: U.rand(2.5, 6.5),
        };
      } else {
        rec.baseTop = r.top - rec.ty;
        rec.baseBottom = r.bottom - rec.ty;
      }
      next.push(rec);
    }
    // 回收消失的
    for (var j = 0; j < floats.length; j += 1) {
      if (next.indexOf(floats[j]) < 0) U.put(floats[j].el, floats[j].saved);
    }
    floats = next;
  }

  function scheduleCollect() {
    clearTimeout(collectTimer);
    collectTimer = setTimeout(function () {
      if (alive) collect();
    }, 500);
  }

  /* ------------------------------------------------------------ 水面 */

  function resize() {
    var d = U.dpr();
    canvas.width = Math.floor(window.innerWidth * d);
    canvas.height = Math.floor(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function waveY(x, base, now, k, amp, speed) {
    return base
      + Math.sin(x * 0.011 + now / speed + k) * amp
      + Math.sin(x * 0.024 - now / (speed * 0.63) + k * 1.7) * amp * 0.45;
  }

  function drawWater(now) {
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    if (level <= 0.6) return;
    var surface = h - level;

    // 水体
    var body = ctx.createLinearGradient(0, surface, 0, h);
    body.addColorStop(0, 'rgba(96,214,255,.30)');
    body.addColorStop(0.35, 'rgba(30,150,240,.24)');
    body.addColorStop(1, 'rgba(6,50,110,.42)');
    ctx.beginPath();
    ctx.moveTo(0, surface);
    for (var x = 0; x <= w; x += 16) ctx.lineTo(x, waveY(x, surface, now, 0, 5, 1400));
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();

    // 第二层浪（更浅、更快）
    ctx.beginPath();
    for (var x2 = 0; x2 <= w; x2 += 16) {
      var y2 = waveY(x2, surface + 9, now, 2.1, 4, 900);
      if (x2 === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
    }
    ctx.strokeStyle = 'rgba(196,245,255,.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 泡沫线（双层柔光描边替代 shadowBlur=10，零模糊开销）
    ctx.beginPath();
    for (var x3 = 0; x3 <= w; x3 += 12) {
      var y3 = waveY(x3, surface, now, 0, 5, 1400) - 1.5;
      if (x3 === 0) ctx.moveTo(x3, y3); else ctx.lineTo(x3, y3);
    }
    ctx.strokeStyle = 'rgba(140,230,255,.24)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226,252,255,.60)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 焦散：几条缓慢移动的亮带
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, surface, w, level);
    ctx.clip();
    for (var c = 0; c < 5; c += 1) {
      var cx = ((now / (28 + c * 9) + c * 240) % (w + 260)) - 130;
      ctx.beginPath();
      ctx.moveTo(cx, surface);
      ctx.bezierCurveTo(cx + 40, surface + level * 0.3, cx - 30, surface + level * 0.66, cx + 16, h);
      ctx.strokeStyle = 'rgba(210,250,255,' + (0.05 + c * 0.012).toFixed(3) + ')';
      ctx.lineWidth = 8 + c * 3;
      ctx.stroke();
    }
    ctx.restore();

    // 气泡
    if (bubbles.length < 42 && Math.random() < 0.35) {
      bubbles.push({
        x: U.rand(0, w),
        y: surface + U.rand(6, Math.max(10, level * 0.5)),
        r: U.rand(1, 3.4),
        v: U.rand(14, 42),
        swing: U.rand(0, 6.28),
      });
    }
    for (var b = bubbles.length - 1; b >= 0; b -= 1) {
      var bb = bubbles[b];
      bb.y -= bb.v * 0.016;
      bb.x += Math.sin(now / 460 + bb.swing) * 0.35;
      if (bb.y < surface + 2) {
        bubbles.splice(b, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(220,250,255,.45)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // 光标处的涟漪
    for (var rp = ripples.length - 1; rp >= 0; rp -= 1) {
      var r = ripples[rp];
      var p = (now - r.born) / 900;
      if (p >= 1) { ripples.splice(rp, 1); continue; }
      var rr = 8 + p * 74;
      ctx.beginPath();
      ctx.ellipse(r.x, surface + 3, rr, rr * 0.24, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230,252,255,' + (0.42 * (1 - p)).toFixed(3) + ')';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // 水面倒映的天光
    var sheen = ctx.createLinearGradient(0, surface, 0, surface + 90);
    sheen.addColorStop(0, 'rgba(190,240,255,.18)');
    sheen.addColorStop(1, 'rgba(190,240,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, surface, w, Math.min(90, level));
  }

  /* ------------------------------------------------------------ 主循环 */

  var lastPct = -1;
  var hadWater = false;
  var lastDomStep = 0;
  function kick() {
    if (!alive || raf || document.hidden) return;
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function frame(ts) {
    raf = 0;
    if (!alive || document.hidden) return;
    var now = typeof ts === 'number' ? ts : performance.now();
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(48) : 20;
    if (lastT && now - lastT < minGap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    var dt = Math.min(60, now - (lastT || now));
    lastT = now;
    var h = window.innerHeight;
    var idle = now - lastAct > IDLE;

    if (!idle && has) level = Math.min(h * MAX_RATIO, level + (RISE * dt) / 1000);
    else level = Math.max(0, level - (FALL * dt) / 1000);

    var surface = h - level;
    var anyWet = false;
    var i;
    // 主线程 WAAPI 每 ~33ms 更新一次关键帧，中间由 GPU 合成器插值满 60-144 FPS
    var domInterval = 33;
    var doDom = (now - lastDomStep) >= domInterval;
    if (doDom) {
      lastDomStep = now;
      // 读取已缓存的 baseTop/baseBottom，彻底消除每帧 90× 交错读写强制同步布局
      for (i = 0; i < floats.length; i += 1) {
        var rec = floats[i];
        var el = rec.el;
        if (!el.isConnected) continue;
        var baseTop = rec.baseTop;
        var baseBottom = rec.baseBottom;
        var wet = level > 4 && baseBottom > surface - 8 && baseTop < h;
        var k = U.clamp((baseBottom - (surface - 8)) / 90, 0, 1);
        if (wet) {
          anyWet = true;
          var ty = Math.sin(now / 720 * rec.speed + rec.phase) * rec.amp * k - 3 * k;
          var rot = Math.sin(now / 980 * rec.speed + rec.phase) * 1.1 * k;
          rec.ty = ty;
          rec.rot = rot;
          var qty = Math.round(ty * 2) * 0.5;
          var qrot = Math.round(rot * 5) * 0.2;
          var nextTr = 'translate3d(0,' + qty + 'px,0) rotate(' + qrot + 'deg)';
          if (nextTr !== rec.lastTr) {
            rec.lastTr = nextTr;
            U.setTransform(el, nextTr, domInterval + 4);
          }
        } else if (rec.ty !== 0 || rec.rot !== 0 || rec.lastTr) {
          rec.ty = 0;
          rec.rot = 0;
          rec.lastTr = '';
          U.clearTransform(el);
        }
      }
    } else if (level > 4) {
      anyWet = true;
    }

    if (level > 0.6) {
      hadWater = true;
      if (has && Math.random() < 0.06) ripples.push({ x: px, born: now });
      if (ripples.length > 14) ripples.splice(0, ripples.length - 14);
      drawWater(now);
    } else {
      ripples = [];
      bubbles = [];
      if (hadWater) {
        hadWater = false;
        ctx.clearRect(0, 0, window.innerWidth, h);
      }
    }

    if (gauge) {
      var pct = Math.round((level / (h * MAX_RATIO)) * 100);
      if (pct !== lastPct && (pct === 0 || pct === 100 || Math.abs(pct - lastPct) >= 2)) {
        lastPct = pct;
        fill.style.transform = 'scaleY(' + Math.max(0, pct / 100).toFixed(3) + ')';
        txt.textContent = pct + '%';
      }
    }

    // 水位完全退去且静止时自动休眠（0.00ms 开销）
    if (level > 0 || anyWet || (!idle && has)) {
      raf = requestAnimationFrame(frame);
    }
  }

  /* ------------------------------------------------------------ 事件 */

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    has = true;
    lastAct = performance.now();
    kick();
  }

  function onLeave() {
    has = false;
  }

  function onVis() {
    if (!document.hidden && (level > 0 || has)) kick();
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-fl-css', CSS);
    layer = U.layer('flood');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: true });
    resize();
    collect();

    gauge = document.createElement('div');
    gauge.className = 'fxc-fl-gauge';
    fill = document.createElement('div');
    fill.className = 'fxc-fl-fill';
    txt = document.createElement('div');
    txt.className = 'fxc-fl-txt';
    txt.textContent = '0%';
    gauge.appendChild(fill);
    gauge.appendChild(txt);
    layer.appendChild(gauge);

    alive = true;
    level = 0;
    lastPct = 0;
    hadWater = false;
    lastAct = 0;
    t0 = performance.now();
    lastT = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', scheduleCollect, { passive: true });
    window.addEventListener('resize', onResize);
  }

  function onResize() {
    resize();
    scheduleCollect();
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(collectTimer);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', scheduleCollect);
    window.removeEventListener('resize', onResize);
    for (var i = 0; i < floats.length; i += 1) U.put(floats[i].el, floats[i].saved);
    floats = [];
    ripples = [];
    bubbles = [];
    level = 0;
    U.dropStyle('fxc-fl-css');
    ctx = null;
    canvas = null;
    gauge = null;
    fill = null;
    txt = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'flood', {
    name: '灌水',
    note: '光标是水源，水位上涨，卡片像漂浮物一样晃动',
    free: false,
    icon: '≈',
  }, { mount: mount, unmount: unmount });
})();

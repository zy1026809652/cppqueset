/**
 * meteor.js —— 流星雨（第二批 #10）
 *
 * 指针甩动的时候会把小流星「甩」出去：顺着你划动的方向飞，
 * 后面拖着一条越长越细的发光尾迹，沿途掉火星，几秒后烧尽。
 * 甩得越快流星越多、越大；轻轻移动只有零星几颗。
 * 单击是把一团流星从手心炸向四面八方。
 *
 * 每颗流星都记着自己最近十几个位置，用它们画渐变尾迹，
 * 所以转弯、加速时尾巴会自然弯一下。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var MAX_METEOR = 42;
  var MAX_SPARK = 240;
  var TAIL = 14;          // 尾迹保留几个采样点
  var TAIL_STEP = 2.4;    // 尾迹采样间隔（px）

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9970);
    var ctx = L.ctx;
    var meteors = [];
    var sparks = [];
    var last = null;

    function addSpark(x, y, vx, vy, now, hue) {
      if (sparks.length > MAX_SPARK) return;
      sparks.push({
        x: x, y: y,
        vx: vx, vy: vy,
        t: now,
        life: C.rnd(280, 760),
        r: C.rnd(0.6, 1.9),
        hue: hue,
      });
    }

    /** 甩一颗流星 */
    function shoot(x, y, dx, dy, speed, now) {
      if (meteors.length >= MAX_METEOR) meteors.shift();
      var ang = Math.atan2(dy, dx) + C.rnd(-0.26, 0.26);
      var v = C.clamp(speed, 120, 760) * C.rnd(0.7, 1.15);
      var hue = Math.random() < 0.16 ? C.rnd(180, 205) : C.rnd(8, 46);
      meteors.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * v,
        vy: Math.sin(ang) * v,
        t: now,
        life: C.rnd(620, 1150),
        hue: hue,
        w: C.rnd(1.6, 3.4),
        tail: [{ x: x, y: y }],
        spin: C.rnd(-1, 1),
      });
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();
      if (!meteors.length && !sparks.length) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (var i = meteors.length - 1; i >= 0; i--) {
        var m = meteors[i];
        var age = now - m.t;
        if (age > m.life) { meteors.splice(i, 1); continue; }
        var k = 1 - age / m.life;

        // 前进 + 一点重力与空气阻力
        m.vy += 58 * sec;
        m.vx *= 1 - 0.35 * sec;
        m.vy *= 1 - 0.12 * sec;
        m.x += m.vx * sec;
        m.y += m.vy * sec;

        // 记录尾迹（按距离采样，避免原地堆点）
        var tp = m.tail[m.tail.length - 1];
        if (!tp || Math.hypot(m.x - tp.x, m.y - tp.y) > TAIL_STEP) {
          m.tail.push({ x: m.x, y: m.y });
          if (m.tail.length > TAIL) m.tail.shift();
        }

        // 掉火星
        if (Math.random() < 0.42) {
          addSpark(
            m.x + C.rnd(-2, 2),
            m.y + C.rnd(-2, 2),
            -m.vx * 0.12 + C.rnd(-26, 26),
            -m.vy * 0.12 + C.rnd(-26, 26),
            now, m.hue
          );
        }

        // 尾迹：从尾到头逐段变粗变亮
        var tail = m.tail;
        for (var j = 1; j < tail.length; j++) {
          var f = j / tail.length;            // 0 尾 → 1 头
          var a = Math.pow(f, 1.15) * 0.95 * k;
          ctx.strokeStyle = C.hsla(
            C.lerp(m.hue - 12, m.hue + 18, f),
            100,
            C.lerp(38, 82, f),
            a
          );
          ctx.lineWidth = m.w * (0.5 + f * 1.9);
          ctx.beginPath();
          ctx.moveTo(tail[j - 1].x, tail[j - 1].y);
          ctx.lineTo(tail[j].x, tail[j].y);
          ctx.stroke();
        }

        // 头部光核
        var hr = m.w * (2.2 + k * 2.4);
        var g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, hr * 4);
        g.addColorStop(0, 'rgba(255,255,245,' + (0.95 * k) + ')');
        g.addColorStop(0.28, C.hsla(m.hue + 20, 100, 72, 0.75 * k));
        g.addColorStop(1, C.hsla(m.hue, 100, 58, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, hr * 4, 0, Math.PI * 2);
        ctx.fill();

        // 十字星芒
        if (k > 0.35) {
          ctx.strokeStyle = C.hsla(m.hue + 30, 100, 88, 0.55 * k);
          ctx.lineWidth = 1;
          var s = hr * 2.6;
          ctx.beginPath();
          ctx.moveTo(m.x - s, m.y);
          ctx.lineTo(m.x + s, m.y);
          ctx.moveTo(m.x, m.y - s);
          ctx.lineTo(m.x, m.y + s);
          ctx.stroke();
        }
      }

      // 火星
      for (var s2 = sparks.length - 1; s2 >= 0; s2--) {
        var sp = sparks[s2];
        var sage = now - sp.t;
        if (sage > sp.life) { sparks.splice(s2, 1); continue; }
        sp.x += sp.vx * sec;
        sp.y += sp.vy * sec;
        sp.vy += 70 * sec;
        var sk = 1 - sage / sp.life;
        ctx.fillStyle = C.hsla(sp.hue, 100, C.lerp(56, 86, sk), 0.85 * sk);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * (0.4 + sk), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    function onMove(x, y, e, d, now) {
      if (!last) {
        last = [x, y];
        return;
      }
      var dx = x - last[0];
      var dy = y - last[1];
      last = [x, y];

      // 甩动速度决定出星率：慢慢挪基本不出，猛甩一串
      var chance = C.clamp((d - 6) / 90, 0, 1);
      if (Math.random() < chance * 0.85) {
        shoot(x, y, dx, dy, 160 + d * 26, now);
        if (Math.random() < 0.4) {
          shoot(x + C.rnd(-8, 8), y + C.rnd(-8, 8), dx, dy, 140 + d * 20, now);
        }
      }
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝掌心炸开一团小流星
      var n = 12;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + C.rnd(-0.1, 0.1);
        shoot(x, y, Math.cos(a), Math.sin(a), C.rnd(240, 460), now);
      }
      for (var s = 0; s < 16; s++) {
        var sa = Math.random() * Math.PI * 2;
        var sv = C.rnd(40, 160);
        addSpark(x, y, Math.cos(sa) * sv, Math.sin(sa) * sv, now, C.rnd(20, 46));
      }
    }

    var untrack = C.track({ move: onMove, down: onDown, leave: function () { last = null; } });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      meteors.length = 0;
      sparks.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'meteor', {
    name: '流星雨',
    note: '甩动鼠标就撒出一串小流星，长尾带火星',
    free: true,
    icon: '☄',
  }, { mount: mount, unmount: unmount });
})();

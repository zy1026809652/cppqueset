/**
 * ghost.js —— 残影
 * 移动时拖出很淡的箭头残影；鼠标一停住，就在原地留下 3 个半透明「分身」，
 * 它们各自以不同速度向外漂、慢慢放大、逐渐散掉。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var PAUSE_AFTER = 240;   // 停多久算「停住」
  var PAUSE_COOL = 900;    // 两次留分身之间的冷却
  var MAX_GHOST = 26;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9976);
    var ctx = L.ctx;
    var ghosts = [];
    var last = null;
    var lastT = 0;
    var lastMove = 0;
    var pauseDone = false;
    var lastPause = -9999;
    var spawnAcc = 0;
    var speed = 0;
    var colors = [
      C.cssVar('--cyan', '#7af7ff'),
      C.cssVar('--magenta', '#ff6bcb'),
      C.cssVar('--violet', '#c9a7ff'),
    ];

    function push(x, y, opt) {
      if (ghosts.length >= MAX_GHOST) ghosts.shift();
      ghosts.push({
        x: x + C.rnd(-2, 2),
        y: y + C.rnd(-2, 2),
        vx: opt.vx,
        vy: opt.vy,
        s: opt.s,
        grow: opt.grow,
        a: opt.a,
        rot: C.rnd(-0.16, 0.16),
        spin: C.rnd(-0.25, 0.25),
        t: C.now(),
        delay: opt.delay || 0,
        life: opt.life,
        color: C.pick(colors),
      });
    }

    function onMove(x, y, e, d, now) {
      var dtp = Math.max(8, now - lastT);
      var inst = (d / dtp) * 1000;              // px/s
      speed += (inst - speed) * 0.3;
      lastT = now;
      lastMove = now;
      pauseDone = false;
      if (!last) { last = [x, y]; return; }

      // 移动中的残影：每走 26px 留一枚，很淡
      spawnAcc += d;
      if (spawnAcc > 22 && d > 2) {
        spawnAcc = 0;
        push(x, y, {
          vx: C.rnd(-10, 10),
          vy: C.rnd(-10, 10),
          s: 1,
          grow: 0.1,
          a: 0.2,
          life: 760,
        });
      }
      last = [x, y];
    }

    function arrowPath() {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 16.9);
      ctx.lineTo(4.1, 12.9);
      ctx.lineTo(6.6, 18.9);
      ctx.lineTo(9.4, 17.6);
      ctx.lineTo(6.9, 11.8);
      ctx.lineTo(12.1, 11.8);
      ctx.closePath();
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();

      // 停住了 → 一次性留下 3 个分身，出现时间错开
      if (last && !pauseDone && now - lastMove > PAUSE_AFTER && now - lastPause > PAUSE_COOL) {
        pauseDone = true;
        lastPause = now;
        var out = Math.random() * Math.PI * 2;
        for (var i = 0; i < 3; i++) {
          var ang = out + i * (Math.PI * 2 / 3) + C.rnd(-0.4, 0.4);
          push(last[0] + Math.cos(ang) * 11, last[1] + Math.sin(ang) * 11, {
            vx: Math.cos(ang) * C.rnd(46, 108),
            vy: Math.sin(ang) * C.rnd(46, 108),
            s: 1 + i * 0.05,
            grow: 0.26,
            a: 0.46 - i * 0.07,
            delay: i * 115,
            life: 1900,
          });
        }
      }

      for (var j = ghosts.length - 1; j >= 0; j--) {
        var g = ghosts[j];
        var born = now - g.t;
        if (born < g.delay) continue;          // 还没登场
        var age = (born - g.delay) / g.life;
        if (age >= 1) { ghosts.splice(j, 1); continue; }

        // 漂移 + 轻微上浮，速度衰减（像被空气拖住）
        g.vx *= 0.988;
        g.vy *= 0.988;
        g.vy -= 5 * sec;
        g.x += g.vx * sec;
        g.y += g.vy * sec;
        g.s += g.grow * sec;
        g.rot += g.spin * sec;

        var k = Math.pow(1 - age, 1.35);
        var alpha = g.a * k;

        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);
        ctx.scale(1.5 * g.s, 1.5 * g.s);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.22;
        ctx.strokeStyle = g.color;
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        arrowPath();
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = alpha * 0.7;
        ctx.fillStyle = g.color;
        arrowPath();
        ctx.fill();

        // 描一圈更亮的外轮廓，让分身像全息投影
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.5;
        arrowPath();
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalAlpha = 1;
    }

    var untrack = C.track({
      move: onMove,
      leave: function () { last = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (e) {}
      try { stopRaf(); } catch (e) {}
      try { untrack(); } catch (e) {}
      try { L.dispose(); } catch (e) {}
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'ghost', {
    name: '残影',
    note: '停下时留下 3 个半透明分身，缓缓漂开消散',
    free: false,
    icon: '👤',
  }, { mount: mount, unmount: unmount });
})();

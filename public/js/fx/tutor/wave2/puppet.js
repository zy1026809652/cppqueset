/**
 * puppet —— 提线木偶
 *
 * 零号被三根线吊着：一根系在头顶，两根系在手腕上，线的另一头拴在鼠标位置。
 * 鼠标一动，线就扯，木偶跟着摆——是个真的单摆（角加速度 + 阻尼），不是补间动画。
 * 鼠标静止时，线收向屏幕上方，木偶自己慢慢晃到停下。
 *
 * 木偶本体在右下角，线是 1px 虚线、透明度很低，只负责「有根线」的感觉，
 * 整个 svg 都是 pointer-events:none。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  window.FX.register('tutor', 'puppet', {
    name: '提线木偶',
    note: '零号被三根线吊着，鼠标一动它就跟着晃',
    free: true,
    icon: '🎭'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-puppet' });
      active = S;

      var c = S.palette();

      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:visible;';
      S.el.appendChild(svg);

      var NS = 'http://www.w3.org/2000/svg';
      function mk(tag, attrs, parent) {
        var n = document.createElementNS(NS, tag);
        if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
        (parent || svg).appendChild(n);
        return n;
      }

      /* 三根线 + 三个系扣 */
      var strings = [];
      for (var i = 0; i < 3; i += 1) {
        strings.push(mk('line', {
          stroke: c.amber, 'stroke-width': 1, 'stroke-dasharray': '3 5',
          opacity: '.38', 'stroke-linecap': 'round'
        }));
      }
      var handle = mk('g', { opacity: '.8' });
      mk('line', { x1: -9, y1: 0, x2: 9, y2: 0, stroke: c.amber, 'stroke-width': 2.4, 'stroke-linecap': 'round' }, handle);
      mk('line', { x1: 0, y1: -7, x2: 0, y2: 7, stroke: c.amber, 'stroke-width': 2.4, 'stroke-linecap': 'round' }, handle);
      mk('circle', { r: 2.6, fill: c.amber }, handle);

      /* 木偶本体：原点 = 头顶的系扣 */
      var rig = mk('g', {});
      var limbs = mk('g', { stroke: c.cyan, 'stroke-width': 3, 'stroke-linecap': 'round', fill: 'none' }, rig);
      mk('line', { x1: 0, y1: 4, x2: 0, y2: 22 }, limbs);                 /* 脖子 */
      mk('line', { x1: -7, y1: 46, x2: -26, y2: 68 }, limbs);             /* 左臂 */
      mk('line', { x1: 7, y1: 46, x2: 26, y2: 68 }, limbs);               /* 右臂 */
      mk('line', { x1: -8, y1: 84, x2: -11, y2: 108 }, limbs);            /* 左腿 */
      mk('line', { x1: 8, y1: 84, x2: 11, y2: 108 }, limbs);              /* 右腿 */

      mk('rect', {
        x: -13, y: 42, width: 26, height: 44, rx: 9,
        fill: c.panel2, stroke: c.cyan, 'stroke-width': 2
      }, rig);
      mk('rect', { x: -6, y: 76, width: 12, height: 6, fill: c.magenta, opacity: '.75' }, rig);

      /* 头 */
      var head = mk('g', {}, rig);
      mk('rect', {
        x: -16, y: 22, width: 32, height: 30, rx: 7,
        fill: c.panel, stroke: c.cyan, 'stroke-width': 2.5
      }, head);
      /* 天线 */
      mk('line', { x1: 0, y1: 22, x2: 0, y2: 8, stroke: c.cyan, 'stroke-width': 2 }, head);
      mk('rect', { x: -3, y: 2, width: 6, height: 6, fill: c.amber }, head);
      /* 眼睛 */
      var eyeL = mk('rect', { x: -9, y: 33, width: 5, height: 8, fill: c.cyan }, head);
      var eyeR = mk('rect', { x: 4, y: 33, width: 5, height: 8, fill: c.cyan }, head);
      var shineL = mk('rect', { x: -8, y: 34, width: 2, height: 2, fill: '#fff', opacity: '.9' }, head);
      var shineR = mk('rect', { x: 5, y: 34, width: 2, height: 2, fill: '#fff', opacity: '.9' }, head);
      var mouth = mk('path', {
        d: 'M-6 45 q6 5 12 0', fill: 'none', stroke: c.cyan,
        'stroke-width': 1.8, 'stroke-linecap': 'round'
      }, head);

      /* 木偶关节小球 */
      [[-26, 68], [26, 68], [-11, 108], [11, 108]].forEach(function (p) {
        mk('circle', { cx: p[0], cy: p[1], r: 3, fill: c.panel, stroke: c.cyan, 'stroke-width': 2 }, rig);
      });

      var bx = 0;
      var by = 0;
      var ang = 0.08;
      var vel = 0;
      var blink = 0;
      var t0 = performance.now();
      var tug = 0;
      var pc = c;
      var knot = rig.querySelector('line');
      var lastMouth = '';
      var lastEyeH = '';
      var lastHandleOp = '';

      S.onTheme(function () {
        pc = S.palette();
        for (var i = 0; i < 3; i += 1) strings[i].setAttribute('stroke', pc.amber);
        if (knot) knot.setAttribute('stroke', pc.cyan);
      });

      function layout() {
        bx = Math.max(90, window.innerWidth - 168);
        by = Math.max(120, window.innerHeight - 300);
      }
      layout();
      S.on(window, 'resize', layout, { passive: true });

      /* 点击木偶：扯一下线 */
      S.on(window, 'pointerdown', function (ev) {
        var dx = ev.clientX - bx;
        var dy = ev.clientY - by;
        if (dx * dx + dy * dy < 70 * 70) {
          var dir = dx >= 0 ? 1 : -1;
          vel += dir * 0.055;
          tug = 1;
          if (S.reduced) { ang = 0.28 * dir; paint(performance.now()); }
        }
      }, { passive: true });

      function handPos(lx, ly) {
        var cos = Math.cos(ang);
        var sin = Math.sin(ang);
        return { x: bx + lx * cos - ly * sin, y: by + lx * sin + ly * cos };
      }

      function paint(now) {
        var t = (now - t0) / 1000;

        rig.setAttribute('transform', 'translate(' + bx.toFixed(1) + ' ' + by.toFixed(1) + ') rotate(' +
          (ang * 57.2958).toFixed(1) + ')');

        var mo = window.FXU.mouse();
        var hx;
        var hy;
        if (mo.seen) {
          hx = mo.x;
          hy = mo.y;
        } else {
          hx = bx + 6;
          hy = by - 130;
        }

        var p0 = handPos(0, 0);
        var p1 = handPos(-26, 68);
        var p2 = handPos(26, 68);
        var pts = [p0, p1, p2];
        var hxS = hx.toFixed(1);
        var hyS = hy.toFixed(1);

        for (var i = 0; i < 3; i += 1) {
          strings[i].setAttribute('x1', pts[i].x.toFixed(1));
          strings[i].setAttribute('y1', pts[i].y.toFixed(1));
          strings[i].setAttribute('x2', hxS);
          strings[i].setAttribute('y2', hyS);
        }
        handle.setAttribute('transform', 'translate(' + hxS + ' ' + hyS + ')');
        var hop = mo.seen ? '.85' : '.4';
        if (hop !== lastHandleOp) { lastHandleOp = hop; handle.setAttribute('opacity', hop); }

        /* 眼神跟着鼠标 */
        var lookX = 0;
        var lookY = 0;
        if (mo.seen) {
          var dx = mo.x - bx;
          var dy = mo.y - (by + 37);
          var len = Math.sqrt(dx * dx + dy * dy) || 1;
          lookX = Math.max(-1.6, Math.min(1.6, dx / len * 1.6));
          lookY = Math.max(-1.2, Math.min(1.2, dy / len * 1.2));
        }
        var lx = lookX.toFixed(1);
        var ly = lookY.toFixed(1);
        eyeL.setAttribute('transform', 'translate(' + lx + ' ' + ly + ')');
        eyeR.setAttribute('transform', 'translate(' + lx + ' ' + ly + ')');
        shineL.setAttribute('transform', 'translate(' + lx + ' ' + ly + ')');
        shineR.setAttribute('transform', 'translate(' + lx + ' ' + ly + ')');

        var eh = blink > 2.8 ? '1.4' : '8';
        if (eh !== lastEyeH) {
          lastEyeH = eh;
          eyeL.setAttribute('height', eh);
          eyeR.setAttribute('height', eh);
        }

        var md = 'M-6 45 q6 ' + (Math.round((4 + Math.sin(t * 2.2) * 1.6) * 2) / 2).toFixed(1) + ' 12 0';
        if (md !== lastMouth) { lastMouth = md; mouth.setAttribute('d', md); }
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);
        var mo = window.FXU.mouse();

        var force = 0;
        if (mo.seen) {
          force += window.FXU.clamp(mo.vx, -90, 90) * 0.00042;
          force += window.FXU.clamp((mo.x - bx) * 0.000018, -0.02, 0.02);
        }
        force += tug * 0.02;
        tug *= 0.9;

        var acc = -17 * Math.sin(ang) - 2.1 * vel + force;
        vel += acc * s;
        ang += vel * s;
        ang = window.FXU.clamp(ang, -0.9, 0.9);

        blink += s;
        if (blink > 3.2) blink = 0;

        paint(t);
      }

      if (S.reduced) {
        ang = 0.14;
        paint(performance.now());
      } else {
        S.loop(step);
      }

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();

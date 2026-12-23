/**
 * gacha —— 扭蛋机
 *
 * 右下角蹲着一台扭蛋机，玻璃球里装着会晃的彩蛋。点一下机器：
 * 摇柄转半圈 → 一颗蛋从出货口滚进托盘 → 蛋壳裂开，蹦出一个随机表情。
 * 连点会排队，最多同时三颗，不会刷屏。
 *
 * 全部样式内联（只在挂载时写一次 <style>），机器本体是唯一接收点击的区域。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  var EMOJI = ['🐣', '👾', '🦄', '🍀', '💎', '🪐', '🧠', '🎈', '🐙', '🍥', '⚡', '🫧', '🐸', '🌙'];
  var BALL_COLORS = ['#00f0ff', '#ff2e97', '#ffd166', '#05ffa1', '#a78bfa'];

  var CSS = [
    '.fxg-machine{position:absolute;inset:0;pointer-events:auto;cursor:pointer;',
    '  filter:drop-shadow(0 12px 22px rgba(0,0,0,.45));transition:transform .16s ease;}',
    '.fxg-machine:active{transform:translateY(1px) scale(.985);}',
    '.fxg-dome{position:absolute;left:22px;bottom:100px;width:124px;height:108px;overflow:hidden;',
    '  border:2px solid var(--line-2,#3d3475);border-bottom:none;',
    '  border-radius:62px 62px 10px 10px;',
    '  background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(0,240,255,.05) 46%,rgba(0,0,0,.25));}',
    '.fxg-dome:after{content:"";position:absolute;left:14px;top:8px;width:26px;height:60px;border-radius:50%;',
    '  background:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0));transform:rotate(-14deg);}',
    '.fxg-ball{position:absolute;width:24px;height:24px;border-radius:50%;',
    '  box-shadow:inset -3px -4px 6px rgba(0,0,0,.35),inset 3px 3px 6px rgba(255,255,255,.5);',
    '  will-change:transform;}',
    '.fxg-body{position:absolute;left:16px;bottom:12px;width:136px;height:96px;',
    '  border:2px solid var(--line-2,#3d3475);border-radius:10px;',
    '  background:linear-gradient(180deg,var(--panel-2,#15122b),var(--panel,#0f0d1e));overflow:hidden;}',
    '.fxg-slot{position:absolute;left:56px;top:8px;width:24px;height:8px;border-radius:2px;background:#000;opacity:.55;}',
    '.fxg-knob{position:absolute;left:96px;top:18px;width:26px;height:26px;border-radius:50%;',
    '  border:2px solid var(--cyan,#00f0ff);background:radial-gradient(circle at 34% 30%,#233,var(--panel));}',
    '.fxg-knob i{position:absolute;left:11px;top:2px;width:2px;height:11px;background:var(--amber,#ffd166);}',
    '.fxg-tray{position:absolute;left:14px;bottom:20px;width:70px;height:34px;border:2px solid var(--line-2,#3d3475);',
    '  border-top:none;border-radius:0 0 6px 6px;background:rgba(0,0,0,.35);overflow:hidden;}',
    '.fxg-plate{position:absolute;left:26px;bottom:0;width:128px;height:10px;',
    '  border-top:2px solid var(--line-2,#3d3475);background:rgba(0,0,0,.25);}',
    '.fxg-tag{position:absolute;left:24px;bottom:112px;font:700 9px/1 var(--font-mono,monospace);',
    '  letter-spacing:.2em;color:var(--ink-3,#716a9c);opacity:.75;}',
    '.fxg-count{position:absolute;right:18px;bottom:30px;font:700 10px/1 var(--font-mono,monospace);',
    '  color:var(--amber,#ffd166);opacity:.8;}',
    '.fxg-cap{position:absolute;width:26px;height:26px;border-radius:50%;z-index:3;',
    '  box-shadow:inset -3px -4px 8px rgba(0,0,0,.4),inset 3px 3px 7px rgba(255,255,255,.55);}',
    '.fxg-cap:after{content:"";position:absolute;left:0;top:11px;width:26px;height:2px;background:rgba(0,0,0,.35);}',
    '.fxg-pop{position:absolute;z-index:4;font-size:26px;line-height:1;text-align:center;width:40px;',
    '  filter:drop-shadow(0 0 10px rgba(0,240,255,.75));}',
    '.fxg-spark{position:absolute;width:4px;height:4px;border-radius:50%;z-index:2;pointer-events:none;}'
  ].join('\n');

  function ensureCSS() {
    if (document.getElementById('fxg-gacha-css')) return;
    var st = document.createElement('style');
    st.id = 'fxg-gacha-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  window.FX.register('tutor', 'gacha', {
    name: '扭蛋机',
    note: '点一下掉一颗蛋，打开是随机表情',
    free: true,
    icon: '🎰'
  }, {
    mount: function () {
      ensureCSS();
      var S = window.FXU.stage({ cls: 'fxu-gacha' });
      active = S;

      var W = 168;
      var H = 232;
      var box = S.anchor(W, H, 8, 166);
      var c = S.palette();

      var root = document.createElement('div');
      root.className = 'fxg-machine';
      S.interactive(root);
      root.setAttribute('role', 'button');
      root.setAttribute('tabindex', '0');
      root.setAttribute('aria-label', '扭蛋机：点一下抽一颗蛋');
      root.innerHTML = [
        '<div class="fxg-tag">ZERO GACHA</div>',
        '<div class="fxg-dome"></div>',
        '<div class="fxg-body">',
        '  <div class="fxg-slot"></div>',
        '  <div class="fxg-knob"><i></i></div>',
        '  <div class="fxg-tray"></div>',
        '  <div class="fxg-plate"></div>',
        '</div>',
        '<div class="fxg-count">x0</div>'
      ].join('');
      box.appendChild(root);
      S.closeButton('关掉扭蛋机');

      var dome = root.querySelector('.fxg-dome');
      var tray = root.querySelector('.fxg-tray');
      var knob = root.querySelector('.fxg-knob');
      var countEl = root.querySelector('.fxg-count');
      var balls = [];

      /* 玻璃球里的彩蛋，先摆个近似六边形 */
      var layout = [
        [22, 62], [46, 54], [70, 54], [92, 62], [26, 82], [54, 78], [80, 80], [96, 84], [40, 34], [72, 32]
      ];
      layout.forEach(function (p, i) {
        var b = document.createElement('div');
        b.className = 'fxg-ball';
        b.style.cssText = 'left:' + p[0] + 'px;bottom:' + p[1] + 'px;background:radial-gradient(circle at 32% 28%,' +
          '#fff,' + BALL_COLORS[i % BALL_COLORS.length] + ' 62%,rgba(0,0,0,.45));';
        dome.appendChild(b);
        balls.push({ node: b, ph: Math.random() * 6.28, amp: 1.2 + Math.random() * 2 });
      });

      var dispensed = 0;
      var busy = 0;

      function spark(x, y, color) {
        var s = document.createElement('div');
        s.className = 'fxg-spark';
        s.style.cssText = 'left:' + x + 'px;bottom:' + y + 'px;background:' + color + ';box-shadow:0 0 6px ' + color + ';';
        box.appendChild(s);
        if (S.reduced || !s.animate) { S.timeout(function () { s.remove(); }, 400); return; }
        var a = s.animate([
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          {
            transform: 'translate(' + ((Math.random() - 0.5) * 80).toFixed(0) + 'px,' +
              (-30 - Math.random() * 50).toFixed(0) + 'px) scale(.2)', opacity: 0
          }
        ], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(.2,.7,.3,1)' });
        a.onfinish = function () { s.remove(); };
      }

      function dispense() {
        if (busy >= 3) return;
        busy += 1;
        dispensed += 1;
        countEl.textContent = 'x' + dispensed;

        var color = BALL_COLORS[Math.floor(Math.random() * BALL_COLORS.length)];
        var emoji = EMOJI[Math.floor(Math.random() * EMOJI.length)];

        /* 摇柄 */
        if (!S.reduced && knob.animate) {
          knob.animate([
            { transform: 'rotate(0deg)' },
            { transform: 'rotate(190deg)' },
            { transform: 'rotate(180deg)' }
          ], { duration: 380, easing: 'ease-in-out' });
        }

        var cap = document.createElement('div');
        cap.className = 'fxg-cap';
        cap.style.cssText += 'left:60px;bottom:86px;background:radial-gradient(circle at 32% 28%,#fff,' + color + ' 64%,rgba(0,0,0,.5));';
        box.appendChild(cap);

        function reveal() {
          var pop = document.createElement('div');
          pop.className = 'fxg-pop';
          pop.textContent = emoji;
          pop.style.left = '58px';
          pop.style.bottom = '104px';
          box.appendChild(pop);
          spark(78, 118, color);

          if (!S.reduced && pop.animate) {
            pop.animate([
              { transform: 'translateY(6px) scale(.2) rotate(-12deg)', opacity: 0 },
              { transform: 'translateY(-4px) scale(1.18) rotate(4deg)', opacity: 1, offset: 0.55 },
              { transform: 'translateY(-14px) scale(1) rotate(0deg)', opacity: 1 }
            ], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
          }

          S.timeout(function () {
            if (!S.reduced && pop.animate) {
              var out = pop.animate([
                { transform: 'translateY(-14px) scale(1)', opacity: 1 },
                { transform: 'translateY(-60px) scale(.6)', opacity: 0 }
              ], { duration: 620, easing: 'ease-in' });
              out.onfinish = function () { pop.remove(); };
            } else {
              pop.remove();
            }
            busy = Math.max(0, busy - 1);
          }, 1250);
        }

        if (!S.reduced && cap.animate) {
          var drop = cap.animate([
            { transform: 'translate(0,0) scale(.55)', opacity: 0 },
            { transform: 'translate(2px,26px) scale(1)', opacity: 1, offset: 0.45 },
            { transform: 'translate(6px,58px) rotate(24deg) scale(1)', opacity: 1, offset: 0.8 },
            { transform: 'translate(10px,62px) rotate(30deg) scale(.72)', opacity: 0 }
          ], { duration: 760, easing: 'cubic-bezier(.3,.9,.4,1)' });
          drop.onfinish = function () { cap.remove(); reveal(); };
        } else {
          cap.remove();
          reveal();
        }
      }

      root.addEventListener('click', function (ev) {
        ev.preventDefault();
        dispense();
      });
      root.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          dispense();
        }
      });

      /* 球堆轻微晃动 */
      function step(t) {
        var k = t / 1000;
        for (var i = 0; i < balls.length; i += 1) {
          var b = balls[i];
          var dx = Math.sin(k * 1.5 + b.ph) * b.amp;
          var dy = Math.cos(k * 1.9 + b.ph * 1.3) * b.amp * 0.6;
          b.node.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)';
        }
      }

      if (S.reduced) {
        step(0);
      } else {
        S.loop(step);
      }

      /* 鼠标悬停时机器亮一点 */
      S.on(root, 'pointerenter', function () { root.style.filter = 'drop-shadow(0 12px 26px ' + S.hexA(c.cyan, 0.35) + ')'; });
      S.on(root, 'pointerleave', function () { root.style.filter = ''; });

      return { stage: S, dispense: dispense };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();

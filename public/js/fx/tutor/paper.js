/**
 * paper —— 零号是一张折纸
 *
 * 一张折成猫头的纸片悬在右下角。鼠标在页面上移动，纸片会朝指针方向侧倾；
 * 鼠标快速掠过（起风）或直接点它，纸片会翻面，露出背面那行小字。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  var FRONT = [
    '<svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">',
    '<defs>',
    '<linearGradient id="fpA" x1="0" y1="0" x2="1" y2="1">',
    '<stop offset="0" stop-color="#fdf8ec"/><stop offset="1" stop-color="#e6dcc4"/>',
    '</linearGradient>',
    '<linearGradient id="fpB" x1="0" y1="0" x2="1" y2="1">',
    '<stop offset="0" stop-color="#efe6d0"/><stop offset="1" stop-color="#cfc2a4"/>',
    '</linearGradient>',
    '</defs>',
    '<polygon points="100,18 38,74 72,168 128,168 162,74" fill="url(#fpA)" stroke="#b8ab98" stroke-width="1.4"/>',
    '<polygon points="66,44 52,10 92,34" fill="url(#fpB)" stroke="#b8ab98" stroke-width="1.4"/>',
    '<polygon points="134,44 148,10 108,34" fill="url(#fpB)" stroke="#b8ab98" stroke-width="1.4"/>',
    '<polygon points="100,18 100,168 72,168 62,80" fill="rgba(0,0,0,.045)"/>',
    '<polygon points="100,18 100,168 128,168 138,80" fill="rgba(255,255,255,.35)"/>',
    '<polyline points="38,74 100,96 162,74" fill="none" stroke="#b8ab98" stroke-width="1" stroke-dasharray="3 3"/>',
    '<polyline points="100,96 100,168" fill="none" stroke="#b8ab98" stroke-width="1" stroke-dasharray="3 3"/>',
    '<polygon points="66,96 88,88 84,108" fill="#2a2438"/>',
    '<polygon points="134,96 112,88 116,108" fill="#2a2438"/>',
    '<polygon points="100,120 92,130 108,130" fill="#ff8fa3"/>',
    '<path d="M92 141 q8 7 16 0" fill="none" stroke="#2a2438" stroke-width="1.6" stroke-linecap="round"/>',
    '<path d="M52 122 l-16 -4 M52 130 l-16 4 M148 122 l16 -4 M148 130 l16 4" stroke="#b8ab98" stroke-width="1.2"/>',
    '</svg>'
  ].join('');

  var BACK = [
    '<svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">',
    '<polygon points="100,18 38,74 72,168 128,168 162,74" fill="#f4efe2" stroke="#b8ab98" stroke-width="1.4"/>',
    '<polygon points="66,44 52,10 92,34" fill="#eee7d6" stroke="#b8ab98" stroke-width="1.4"/>',
    '<polygon points="134,44 148,10 108,34" fill="#eee7d6" stroke="#b8ab98" stroke-width="1.4"/>',
    '<polyline points="38,74 100,60 162,74 128,168 100,120 72,168 38,74" fill="none" stroke="rgba(0,0,0,.10)" stroke-width="1"/>',
    '<text x="100" y="150" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11"',
    ' fill="rgba(60,50,80,.45)" letter-spacing="3">ZERO</text>',
    '<text x="100" y="166" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9"',
    ' fill="rgba(60,50,80,.28)">折错了，但很可爱</text>',
    '</svg>'
  ].join('');

  window.FX.register('tutor', 'paper', {
    name: '纸片', note: '一张折纸，风一吹就翻面', free: true, icon: '📄'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-paper' });
      active = S;

      var SIZE = 168;
      var anchor = S.anchor(SIZE, SIZE + 26, 18, 186);
      anchor.style.pointerEvents = 'auto';
      anchor.style.perspective = '760px';
      anchor.style.cursor = 'pointer';
      anchor.title = '点一下，或者拿鼠标扫过它';

      var shadow = window.FXU.el('div');
      shadow.style.cssText = 'position:absolute;left:26px;right:26px;bottom:0;height:14px;' +
        'background:radial-gradient(ellipse at center,rgba(0,0,0,.35),rgba(0,0,0,0) 70%);' +
        'filter:blur(1px);pointer-events:none;';
      anchor.appendChild(shadow);

      var flipper = window.FXU.el('div');
      flipper.style.cssText = 'position:absolute;inset:0 0 20px;transform-style:preserve-3d;' +
        'transition:transform .18s ease-out;will-change:transform;';
      anchor.appendChild(flipper);

      function face(html, back) {
        var d = window.FXU.el('div');
        d.style.cssText = 'position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;' +
          (back ? 'transform:rotateY(180deg);' : '');
        d.innerHTML = html;
        flipper.appendChild(d);
        return d;
      }
      face(FRONT, false);
      face(BACK, true);
      S.closeButton('关掉纸片');

      var flipped = false;
      var tiltX = 0;
      var tiltY = 0;
      var lastX = 0;
      var lastY = 0;
      var lastT = 0;
      var gust = null;

      function apply() {
        flipper.style.transform =
          'rotateX(' + tiltX.toFixed(2) + 'deg) rotateY(' + (tiltY + (flipped ? 180 : 0)).toFixed(2) + 'deg)';
      }

      function toggle() {
        flipped = !flipped;
        apply();
      }

      S.on(anchor, 'click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        toggle();
      });

      if (!S.reduced) {
        S.on(window, 'pointermove', function (ev) {
          var r = anchor.getBoundingClientRect();
          var cx = r.left + r.width / 2;
          var cy = r.top + r.height / 2;
          var dx = ev.clientX - cx;
          var dy = ev.clientY - cy;
          var dist = Math.hypot(dx, dy);

          // 朝指针一侧倾斜，越远越接近最大角度
          var k = Math.min(1, dist / 420);
          tiltY = Math.max(-26, Math.min(26, (dx / Math.max(1, dist)) * 26 * k));
          tiltX = Math.max(-20, Math.min(20, -(dy / Math.max(1, dist)) * 20 * k));
          apply();

          // 快速掠过的风：位移 / 时间 > 阈值就翻面
          var now = performance.now();
          if (lastT) {
            var dt = Math.max(8, now - lastT);
            var sp = Math.hypot(ev.clientX - lastX, ev.clientY - lastY) / dt * 1000;
            if (sp > 1500 && dist < 300 && !gust) {
              gust = S.timeout(function () {
                gust = null;
                toggle();
                anchor.animate && anchor.animate(
                  [{ transform: 'translateX(0)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }],
                  { duration: 260, easing: 'ease-out' }
                );
              }, 60);
            }
          }
          lastX = ev.clientX;
          lastY = ev.clientY;
          lastT = now;
        }, { passive: true });

        // 离开页面时慢慢回正
        S.on(document, 'pointerleave', function () {
          tiltX = 0;
          tiltY = 0;
          apply();
        });

        var floatT = 0;
        S.loop(function (t, dt) {
          floatT += dt;
          shadow.style.opacity = String(0.75 + Math.sin(floatT / 700) * 0.15);
        });
      } else {
        tiltX = 0;
        tiltY = 0;
        apply();
      }

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();

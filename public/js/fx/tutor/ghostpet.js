/**
 * ghostpet —— 跟宠小幽灵
 *
 * 一只半透明的小幽灵，用弹簧跟着鼠标飘：起步慢半拍，停下会自己荡两下。
 * 你甩鼠标甩得太快，它会害羞地缩到反方向，脸变红，过一会儿才敢回来。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  function svgGhost() {
    return [
      '<svg viewBox="0 0 100 118" width="100" height="118" aria-hidden="true">',
      '<defs>',
      '<radialGradient id="gpBody" cx="42%" cy="34%" r="70%">',
      '<stop offset="0" stop-color="rgba(255,255,255,.92)"/>',
      '<stop offset="0.55" stop-color="rgba(190,246,255,.62)"/>',
      '<stop offset="1" stop-color="rgba(0,240,255,.22)"/>',
      '</radialGradient>',
      '</defs>',
      '<ellipse cx="50" cy="110" rx="24" ry="5" fill="rgba(0,0,0,.25)"/>',
      '<path d="M50 6 C24 6 12 28 12 52 L12 96',
      ' C18 90 24 100 30 94 C36 88 42 100 50 94',
      ' C58 100 64 88 70 94 C76 100 82 90 88 96 L88 52 C88 28 76 6 50 6 Z"',
      ' fill="url(#gpBody)" stroke="rgba(150,240,255,.75)" stroke-width="2"/>',
      '<g class="gp-eyes">',
      '<ellipse cx="38" cy="52" rx="5" ry="7.5" fill="#0b1020"/>',
      '<ellipse cx="62" cy="52" rx="5" ry="7.5" fill="#0b1020"/>',
      '<circle cx="39.5" cy="49.5" r="1.6" fill="#eaffff"/>',
      '<circle cx="63.5" cy="49.5" r="1.6" fill="#eaffff"/>',
      '</g>',
      '<ellipse cx="28" cy="64" rx="6" ry="3.4" fill="rgba(255,120,170,.35)" class="gp-blush"/>',
      '<ellipse cx="72" cy="64" rx="6" ry="3.4" fill="rgba(255,120,170,.35)" class="gp-blush"/>',
      '<path class="gp-mouth" d="M45 66 q5 5 10 0" fill="none" stroke="#0b1020" stroke-width="2" stroke-linecap="round"/>',
      '<g class="gp-arms" stroke="rgba(150,240,255,.7)" stroke-width="4" stroke-linecap="round">',
      '<path d="M16 62 q-8 4 -10 12"/><path d="M84 62 q8 4 10 12"/>',
      '</g>',
      '</svg>'
    ].join('');
  }

  window.FX.register('tutor', 'ghostpet', {
    name: '跟宠', note: '一只害羞的小幽灵，跟着鼠标飘', free: true, icon: '👻'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-ghostpet' });
      active = S;

      var box = window.FXU.el('div');
      box.style.cssText = 'position:absolute;left:0;top:0;width:100px;height:118px;' +
        'will-change:transform;pointer-events:none;';
      box.innerHTML = svgGhost();
      S.add(box);
      S.closeButton('关掉跟宠');

      var eyes = box.querySelector('.gp-eyes');
      var mouth = box.querySelector('.gp-mouth');
      var blush = box.querySelectorAll('.gp-blush');
      var arms = box.querySelector('.gp-arms');

      var m = window.FXU.mouse();
      var W = window.innerWidth;
      var H = window.innerHeight;

      for (var bi = 0; bi < blush.length; bi++) blush[bi].style.opacity = '0';
      eyes.style.transformOrigin = '50px 52px';
      box.style.filter = 'drop-shadow(0 6px 14px rgba(0,240,255,.18))';

      var x = W - 180;
      var y = H - 300;
      var vx = 0;
      var vy = 0;
      var shy = 0;        // 害羞剩余时间（ms）
      var shyCool = 0;
      var wobble = 0;
      var prevScared = false;
      var prevEyeTr = '';
      var prevOp = '1';

      S.on(window, 'resize', function () {
        W = window.innerWidth;
        H = window.innerHeight;
      });

      // 快速甩动 → 害羞
      S.on(window, 'pointermove', function () {
        if (S.reduced) return;
        if (m.speed > 26 && shyCool <= 0) {
          shy = 1100;
          shyCool = 2600;
          wobble = 1;
        }
      }, { passive: true });

      function place() {
        var bob = S.reduced ? 0 : Math.sin(performance.now() / 820) * 4;
        var flip = vx > 0.6 ? -1 : 1;
        box.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + (y + bob).toFixed(1) + 'px,0) scaleX(' + flip + ')';
      }

      function frame(t, dt) {
        var now = t || performance.now();
        var step = Math.max(8, dt || 16);

        // 目标点：鼠标右上方一点，避免正好压在指针下面
        var tx = (m.seen ? m.x : W - 200) + 54;
        var ty = (m.seen ? m.y : H - 320) - 34;

        shyCool = Math.max(0, shyCool - step);
        if (shy > 0) {
          shy -= step;
          // 远离指针
          var ax = x - m.x;
          var ay = y - m.y;
          var len = Math.hypot(ax, ay) || 1;
          tx = m.x + (ax / len) * 150;
          ty = m.y + (ay / len) * 120;
        }

        // 如果指针就在附近又突然加速，再躲一下
        if (!S.reduced && m.seen) {
          var d = Math.hypot(x - m.x, y - m.y);
          if (d < 90 && m.speed > 22 && shy <= 0 && shyCool <= 0) {
            shy = 700;
            shyCool = 2000;
            wobble = 0.8;
          }
        }

        var k = 0.014;
        var damp = 0.90;
        vx = (vx + (tx - x) * k) * damp;
        vy = (vy + (ty - y) * k) * damp;
        x += vx;
        y += vy;
        x = S.clamp(x, 40, W - 120);
        y = S.clamp(y, 70, H - 140);

        var scared = shy > 0;
        var eyeTr = scared ? 'scaleY(.35) translateY(6px)' : (Math.sin(now / 2400) > 0.985 ? 'scaleY(.2)' : '');
        if (eyeTr !== prevEyeTr) {
          prevEyeTr = eyeTr;
          eyes.style.transform = eyeTr;
        }
        if (scared !== prevScared) {
          prevScared = scared;
          mouth.setAttribute('d', scared ? 'M44 66 q6 -4 12 0' : 'M45 66 q5 5 10 0');
          for (var i = 0; i < blush.length; i++) {
            blush[i].style.opacity = scared ? '1' : '0';
          }
          arms.style.transform = scared ? 'translateY(-3px)' : '';
          box.style.filter = scared ? 'drop-shadow(0 0 10px rgba(255,120,170,.45))' : 'drop-shadow(0 6px 14px rgba(0,240,255,.18))';
        }

        wobble = Math.max(0, wobble - 0.02);
        var nextOp = wobble > 0.01 ? (0.55 + (1 - wobble) * 0.45).toFixed(2) : (scared ? '0.55' : '1');
        if (nextOp !== prevOp) {
          prevOp = nextOp;
          box.style.opacity = nextOp;
        }

        // 速度是瞬时值，用完清零，否则站着不动也会一直「害羞」
        m.speed = 0;
        m.vx = 0;
        m.vy = 0;
        place();
      }

      if (S.reduced) {
        x = W - 210;
        y = H - 300;
        place();
        box.style.opacity = '0.85';
      } else {
        S.loop(frame);
      }

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();

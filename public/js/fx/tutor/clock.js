/**
 * clock —— 怀表零号
 *
 * 零号把自己折成一只会走针的怀表：秒针在走，表盘外圈的一圈刻度
 * 代表「还剩多少关」——过一关，就有一段刻度从青色变成暗色。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var CX = 85;
  var CY = 112;
  var RR = 60;

  function counts() {
    var total = document.querySelectorAll('.map-node').length;
    var passed = document.querySelectorAll('.map-node.is-passed').length;
    if (total > 0) return { left: Math.max(0, total - passed), total: total };
    // 关卡页没有地图节点时，退回读标题里的「第 N 关」
    var t = document.title || '';
    var m = /第\s*(\d+)\s*关/.exec(t);
    if (m) return { left: null, total: null, index: Number(m[1]) };
    return { left: null, total: null };
  }

  function buildTicks(c) {
    var out = [];
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      var x1 = CX + Math.cos(a) * (RR - 12);
      var y1 = CY + Math.sin(a) * (RR - 12);
      var x2 = CX + Math.cos(a) * (RR - 4);
      var y2 = CY + Math.sin(a) * (RR - 4);
      out.push('<line class="fxu-tick" data-i="' + i + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) +
        '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) +
        '" stroke="' + c.cyan + '" stroke-width="3" stroke-linecap="square" opacity=".9"/>');
    }
    return out.join('');
  }

  window.FX.register('tutor', 'clock', {
    name: '怀表', note: '一只会走针的怀表，表盘上写着还剩几关', free: true, icon: '⌚'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-clock' });
      active = S;

      var box = S.anchor(172, 224, 18, 180);
      var c = S.palette();
      box.innerHTML = [
        '<svg viewBox="0 0 172 224" width="172" height="224" aria-hidden="true">',
        '<defs>',
        '<radialGradient id="ckFace" cx="38%" cy="30%" r="76%">',
        '<stop offset="0" stop-color="' + c.panel2 + '"/>',
        '<stop offset="1" stop-color="' + c.panel + '"/>',
        '</radialGradient>',
        '</defs>',
        // 链子
        '<path d="M120 30 q26 4 30 26 q4 20 -14 24" fill="none" stroke="' + c.amber + '" stroke-width="2" stroke-dasharray="4 5" opacity=".55"/>',
        '<circle cx="136" cy="82" r="4" fill="none" stroke="' + c.amber + '" stroke-width="2" opacity=".6"/>',
        // 表冠
        '<rect x="77" y="34" width="16" height="10" fill="' + c.amber + '"/>',
        '<rect x="80" y="28" width="10" height="7" fill="none" stroke="' + c.amber + '" stroke-width="2"/>',
        // 表壳
        '<circle cx="' + CX + '" cy="' + CY + '" r="' + (RR + 8) + '" fill="' + c.panel + '" stroke="' + c.line + '" stroke-width="2"/>',
        '<circle cx="' + CX + '" cy="' + CY + '" r="' + RR + '" fill="url(#ckFace)" stroke="' + c.cyan + '" stroke-width="2"/>',
        '<circle cx="' + CX + '" cy="' + CY + '" r="' + (RR - 16) + '" fill="none" stroke="' + c.line + '" stroke-width="1" stroke-dasharray="2 4" opacity=".8"/>',
        buildTicks(c),
        '<text x="' + CX + '" y="' + (CY - 30) + '" text-anchor="middle" font-size="10" letter-spacing="2" fill="' + c.ink3 + '">ZERO</text>',
        // 指针
        '<line class="fxu-h" x1="' + CX + '" y1="' + (CY + 6) + '" x2="' + CX + '" y2="' + (CY - 26) + '" stroke="' + c.ink + '" stroke-width="4" stroke-linecap="square"/>',
        '<line class="fxu-m" x1="' + CX + '" y1="' + (CY + 8) + '" x2="' + CX + '" y2="' + (CY - 40) + '" stroke="' + c.ink + '" stroke-width="2.5" stroke-linecap="square"/>',
        '<line class="fxu-s" x1="' + CX + '" y1="' + (CY + 12) + '" x2="' + CX + '" y2="' + (CY - 44) + '" stroke="' + c.magenta + '" stroke-width="1.4"/>',
        '<circle cx="' + CX + '" cy="' + CY + '" r="4" fill="' + c.magenta + '"/>',
        // 剩余题量小窗
        '<rect x="' + (CX - 26) + '" y="' + (CY + 26) + '" width="52" height="20" fill="' + c.code + '" stroke="' + c.line + '" stroke-width="1"/>',
        '<text class="fxu-left" x="' + CX + '" y="' + (CY + 40) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + c.cyan + '">--</text>',
        '<text x="' + CX + '" y="' + (CY + 56) + '" text-anchor="middle" font-size="8" letter-spacing="2" fill="' + c.ink3 + '">REMAIN</text>',
        '</svg>'
      ].join('');

      S.closeButton('关掉怀表');

      var svg = box.querySelector('svg');
      var hHand = svg.querySelector('.fxu-h');
      var mHand = svg.querySelector('.fxu-m');
      var sHand = svg.querySelector('.fxu-s');
      var leftText = svg.querySelector('.fxu-left');
      var ticks = svg.querySelectorAll('.fxu-tick');
      var dial = svg.querySelectorAll('circle')[2];

      var left = null;
      var pc = c;
      var lastTickMs = 0;
      var lastS = '';
      var lastM = '';
      var lastH = '';
      var lastWarn = null;

      function refresh() {
        var n = counts();
        var c2 = S.palette();
        pc = c2;
        left = n.left;
        var show = left == null ? '--' : String(left);
        if (leftText.textContent !== show) leftText.textContent = show;
        leftText.setAttribute('fill', left == null ? c2.ink3 : c2.cyan);
        for (var i = 0; i < ticks.length; i++) {
          var lit = left == null ? true : i < Math.min(12, left);
          ticks[i].setAttribute('stroke', lit ? c2.cyan : c2.line);
          ticks[i].setAttribute('opacity', lit ? '.95' : '.45');
        }
        lastWarn = null;
      }

      S.onTheme(refresh);

      function frame(t) {
        var now = t || performance.now();
        // 怀表指针每 100ms 步进一次（10Hz 扫秒，视觉丝滑且 SVG 属性写入降 16×）
        if (!S.reduced && lastTickMs && now - lastTickMs < 100) return;
        lastTickMs = now;
        var d = new Date();
        var sec = d.getSeconds() + (S.reduced ? 0 : d.getMilliseconds() / 1000);
        var min = d.getMinutes() + sec / 60;
        var hr = (d.getHours() % 12) + min / 60;
        if (S.reduced) { hr = 10; min = 10; sec = 30; }

        var sA = (sec * 6).toFixed(1);
        var mA = (min * 6).toFixed(1);
        var hA = (hr * 30).toFixed(1);
        if (sA !== lastS) { lastS = sA; sHand.setAttribute('transform', 'rotate(' + sA + ' ' + CX + ' ' + CY + ')'); }
        if (mA !== lastM) { lastM = mA; mHand.setAttribute('transform', 'rotate(' + mA + ' ' + CX + ' ' + CY + ')'); }
        if (hA !== lastH) { lastH = hA; hHand.setAttribute('transform', 'rotate(' + hA + ' ' + CX + ' ' + CY + ')'); }

        if (!S.reduced && dial) {
          var warn = left != null && left <= 3;
          if (warn !== lastWarn) {
            lastWarn = warn;
            dial.setAttribute('stroke', warn ? pc.magenta : pc.cyan);
            if (!warn) dial.setAttribute('opacity', '1');
          }
          if (warn) dial.setAttribute('opacity', (0.75 + Math.sin(now / 260) * 0.25).toFixed(2));
        }
      }

      refresh();
      S.interval(refresh, 2600);

      if (S.reduced) frame();
      else S.loop(frame);

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();

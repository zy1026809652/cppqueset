/**
 * codebuddy —— 零号住进代码编辑器
 *
 * 一小块悬浮的 zero.cpp：零号沿代码行从左往右走，走到有语法错误的那一行
 * 会「蹦」一下，头上冒红色感叹号。全程 canvas，自绘语法高亮。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var LINES = [
    '#include <iostream>',
    'using namespace std;',
    'int main() {',
    '  int cats = 9;',
    '  cout << cats < endl;',
    '  return 0;',
    '}'
  ];
  var ERROR_LINE = 4;
  var LINE_H = 15;
  var CODE_TOP = 46;

  function tokenize(src, colors) {
    var out = [];
    var rest = src;
    while (rest.length) {
      var m = /^(\/\/[^\n]*)|^("(?:[^"\\]|\\.)*")|^(\b(?:int|return|using|namespace|include|cout|endl|main)\b)|^(\b\d+\b)|^([A-Za-z_]\w*)/.exec(rest);
      if (m) {
        var text = m[0];
        var color = m[1] ? colors.ink3
          : m[2] ? colors.amber
            : m[3] ? colors.magenta
              : m[4] ? colors.cyan
                : colors.ink;
        out.push({ t: text, c: color });
        rest = rest.slice(text.length);
      } else {
        out.push({ t: rest[0], c: colors.ink3 });
        rest = rest.slice(1);
      }
    }
    return out;
  }

  function drawPanel(ctx, W, H, c) {
    ctx.clearRect(0, 0, W, H);

    // 硬阴影
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(6, 6, W - 8, H - 8);

    // 窗体
    ctx.fillStyle = c.code;
    ctx.fillRect(0, 0, W - 6, H - 6);
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 8, H - 8);

    // 标题栏
    ctx.fillStyle = c.panel2;
    ctx.fillRect(2, 2, W - 10, 22);
    ctx.fillStyle = c.line;
    ctx.fillRect(2, 23, W - 10, 1);

    var dots = [c.magenta, c.amber, c.ok];
    for (var i = 0; i < 3; i++) {
      ctx.fillStyle = dots[i];
      ctx.fillRect(10 + i * 10, 10, 5, 5);
    }
    ctx.fillStyle = c.ink3;
    ctx.font = '600 10px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('zero.cpp', 52, 13);
    ctx.fillStyle = 'rgba(255,46,151,.85)';
    ctx.fillText('● 1 error', W - 74, 13);

    // 行号槽
    ctx.fillStyle = 'rgba(255,255,255,.03)';
    ctx.fillRect(2, 24, 26, H - 62);
    ctx.fillStyle = c.ink3;
    ctx.globalAlpha = 0.6;
    ctx.font = '10px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'right';
    for (var n = 0; n < LINES.length; n++) {
      ctx.fillText(String(n + 1), 22, CODE_TOP + n * LINE_H + 8);
    }
    ctx.globalAlpha = 1;

    // 错误行底纹
    ctx.fillStyle = 'rgba(255,46,151,.10)';
    ctx.fillRect(28, CODE_TOP + ERROR_LINE * LINE_H - 1, W - 38, LINE_H);

    // 代码
    ctx.textAlign = 'left';
    ctx.font = '11px ui-monospace, Consolas, monospace';
    for (var i2 = 0; i2 < LINES.length; i2++) {
      var x = 34;
      var y = CODE_TOP + i2 * LINE_H + 8;
      var toks = tokenize(LINES[i2], c);
      for (var j = 0; j < toks.length; j++) {
        ctx.fillStyle = toks[j].c;
        ctx.fillText(toks[j].t, x, y);
        x += ctx.measureText(toks[j].t).width;
      }
    }

    // 错误波浪线
    var ey = CODE_TOP + ERROR_LINE * LINE_H + 15;
    ctx.strokeStyle = c.magenta;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (var wx = 34; wx < W - 22; wx += 6) {
      ctx.lineTo(wx, ey + (Math.floor((wx - 34) / 6) % 2 ? -1.5 : 1.5));
    }
    ctx.stroke();

    // 状态栏
    ctx.fillStyle = c.panel2;
    ctx.fillRect(2, H - 36, W - 10, 16);
    ctx.fillStyle = c.ink3;
    ctx.font = '9.5px ui-monospace, Consolas, monospace';
    ctx.fillText('g++ -std=c++17 zero.cpp', 10, H - 27);
    ctx.fillStyle = c.magenta;
    ctx.textAlign = 'right';
    ctx.fillText('✕ 1', W - 14, H - 27);
    ctx.textAlign = 'left';
  }

  function drawZero(ctx, x, baseY, phase, jumping, jumpT, c) {
    var lift = jumping ? Math.sin(Math.PI * Math.min(1, jumpT)) * 26 : 0;
    var bob = jumping ? 0 : Math.sin(phase * 6) * 1.2;
    var y = baseY - lift + bob;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.58, 0.58);

    // 接触阴影
    if (!jumping) {
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 9, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 腿
    ctx.strokeStyle = c.cyan;
    ctx.lineWidth = 2;
    var swing = jumping ? 3 : Math.sin(phase * 12) * 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, -2); ctx.lineTo(-4 + swing, 2);
    ctx.moveTo(4, -2); ctx.lineTo(4 - swing, 2);
    ctx.stroke();

    // 身体
    ctx.fillStyle = c.panel2;
    ctx.strokeStyle = c.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-9, -18, 18, 17, 4) : ctx.rect(-9, -18, 18, 17);
    ctx.fill();
    ctx.stroke();

    // 天线
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(0, -23);
    ctx.stroke();
    ctx.fillStyle = c.amber;
    ctx.fillRect(-2, -27, 4, 4);

    // 眼睛
    var blink = !jumping && Math.sin(phase * 2.1) > 0.985;
    ctx.fillStyle = c.cyan;
    if (blink) {
      ctx.fillRect(-5, -11, 3, 1.5);
      ctx.fillRect(2, -11, 3, 1.5);
    } else {
      ctx.fillRect(-5, -12, 3, 4);
      ctx.fillRect(2, -12, 3, 4);
    }

    // 嘴
    ctx.strokeStyle = c.cyan;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, -6); ctx.lineTo(2, -6);
    ctx.stroke();

    // 蹦的时候冒感叹号
    if (jumping && jumpT > 0.15) {
      ctx.fillStyle = c.magenta;
      ctx.font = '700 15px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -34);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  var active = null;

  window.FX.register('tutor', 'codebuddy', {
    name: '代码精灵', note: '它住在 zero.cpp 里，踩到报错会跳', free: true, icon: '🖥'
  }, {
    mount: function () {
      var W = 252;
      var H = 194;
      var S = window.FXU.stage();
      active = S;
      var box = S.anchor(W, H, 16, 188);
      var cv = S.canvas(W - 6, H - 6);
      box.appendChild(cv.canvas);
      S.closeButton();

      var t0 = performance.now();

      function frame(t) {
        var phase = (t - t0) / 1000;
        var c2 = S.palette();
        drawPanel(cv.ctx, W, H, c2);

        var cycle = 7 * 1500;
        var local = ((t - t0) % cycle);
        var line = Math.floor(local / 1500);
        var p = (local % 1500) / 1500;
        var x = 40 + p * (W - 76);
        // 脚踩在行与行之间的空隙里，只压住字母下沿，不整行遮住代码
        var baseY = CODE_TOP + line * LINE_H + 15;

        var jumping = false;
        var jumpT = 0;
        if (line === ERROR_LINE) {
          var jp = (p - 0.55) / 0.35;
          if (jp > 0 && jp < 1) { jumping = true; jumpT = jp; }
        }
        drawZero(cv.ctx, x, baseY, phase, jumping, jumpT, c2);
      }

      // loop 在 reduced 模式下只画一帧，这里不要再补画，否则会把零号盖掉
      S.loop(frame);

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();

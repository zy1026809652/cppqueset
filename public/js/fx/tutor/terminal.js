/**
 * terminal —— 终端零号
 *
 * 一只住在终端里的 ASCII 猫。它会一行行敲命令，
 * 顺便把当前页面的关卡标题拆成关键字打出来（读不到就退化成一句通用提示）。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  var STOP = ['关卡', '练习', '题目', '第', '章', '节', '题', '的', '与', '和', '入门', '基础'];

  function pageTitle() {
    var nodes = ['.page-title', '.lv-head h1', '.ms-lv-title', '#topbar h1', 'h1'];
    for (var i = 0; i < nodes.length; i++) {
      var n = document.querySelector(nodes[i]);
      if (n && n.textContent && n.textContent.trim()) return n.textContent.trim();
    }
    return (document.title || '').replace(/[-|·].*$/, '').trim();
  }

  function keywords() {
    var t = pageTitle();
    if (!t) return ['指针', '循环', '边界'];
    // 去掉「第 3 关：」这种壳，只留真正的题目名
    var clean = t.replace(/^第\s*\d+\s*关\s*[:：]?\s*/, '').replace(/^\d+\s*[.、:：]\s*/, '').trim();
    var parts = clean.split(/[\s,，。·、:：()（）\[\]【】\/\\|]+/).filter(function (x) {
      if (x.length < 2) return false;
      for (var i = 0; i < STOP.length; i++) if (x === STOP[i]) return false;
      return true;
    });
    var out = [];
    parts.forEach(function (p) { if (out.indexOf(p) < 0) out.push(p); });
    if (!out.length) out.push(window.FXU.text(clean || t, 10));
    return out.slice(0, 3);
  }

  function catBlock() {
    return [
      '<span style="color:var(--cyan)"> /\\_/\\</span>',
      '<span style="color:var(--cyan)">( </span><span style="color:var(--amber)">o.o</span><span style="color:var(--cyan)"> )</span>',
      '<span style="color:var(--magenta)"> &gt; ^ &lt;</span>'
    ].join('<br>');
  }

  window.FX.register('tutor', 'terminal', {
    name: '终端零号', note: '一格终端里的 ASCII 猫，会敲当前题目的关键字', free: true, icon: '⌨'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-terminal' });
      active = S;

      var box = S.anchor(306, 186, 16, 190);
      S.interactive(box);
      box.style.cssText += 'border:2px solid var(--line-2,#3d3475);' +
        'background:var(--code-bg,#0a0817);box-shadow:4px 4px 0 rgba(0,0,0,.45);' +
        'font:11.5px/1.65 ui-monospace,Consolas,monospace;color:var(--ink,#ecebff);' +
        'overflow:hidden;cursor:pointer;';
      box.title = '点一下，让它重新敲一遍';

      var head = window.FXU.el('div');
      head.style.cssText = 'display:flex;align-items:center;gap:4px;padding:5px 8px;' +
        'background:var(--panel-2,#15122b);border-bottom:1px solid var(--line-2,#3d3475);';
      head.innerHTML =
        '<i style="width:5px;height:5px;background:var(--magenta,#ff2e97);display:block"></i>' +
        '<i style="width:5px;height:5px;background:var(--amber,#ffd166);display:block"></i>' +
        '<i style="width:5px;height:5px;background:var(--ok,#05ffa1);display:block"></i>' +
        '<span style="margin-left:6px;color:var(--ink-3,#716a9c);font-size:10px">zero@cpp-quest — 80×24</span>';
      box.appendChild(head);

      var body = window.FXU.el('div');
      body.style.cssText = 'padding:7px 9px;height:calc(100% - 22px);position:relative;overflow:hidden;';
      body.innerHTML =
        '<div class="fxu-term-lines" style="white-space:pre-wrap;word-break:break-all;"></div>' +
        '<div style="position:absolute;right:8px;bottom:5px;width:70px;text-align:right;font-size:11px;' +
        'opacity:.85;line-height:1.3;white-space:nowrap">' +
        catBlock() + '</div>';
      box.appendChild(body);
      S.closeButton('关掉终端');

      var lines = body.querySelector('.fxu-term-lines');

      var queue = [];
      var cur = null;
      var lastTitle = '';

      function build() {
        var kw = keywords();
        var title = pageTitle() || '未知关卡';
        lastTitle = title;
        return [
          { t: 'zero@cq:~$ ./look --at "$(pwd)"', c: 'var(--cyan,#00f0ff)' },
          { t: '> 位置: ' + window.FXU.text(title, 14), c: 'var(--ink,#ecebff)' },
          { t: '> 关键字: ' + kw.join(' / '), c: 'var(--amber,#ffd166)' },
          { t: '> 需要我讲讲 ' + (kw[0] || '这题') + ' 吗？', c: 'var(--ink-3,#716a9c)' }
        ];
      }

      function start(reset) {
        if (queue.length && !reset) return;
        queue = build();
        cur = null;
        lines.innerHTML = '';
        if (S.reduced) {
          // 降级：一次性把整段打出来，没有打字动画
          lines.innerHTML = queue.map(function (l) {
            return '<div style="color:' + l.c + '">' + l.t.replace(/</g, '&lt;') + '</div>';
          }).join('') + '<div style="color:var(--ink-3,#716a9c)">_</div>';
          return;
        }
        typeNext();
      }

      function typeNext() {
        if (!queue.length) {
          S.timeout(function () { start(true); }, 5200);
          return;
        }
        cur = queue.shift();
        var lineEl = window.FXU.el('div');
        lineEl.style.color = cur.c;
        lineEl.style.minHeight = '1.65em';
        lines.appendChild(lineEl);
        var i = 0;
        var text = cur.t;
        var cursor = window.FXU.el('span', '', '▌');
        cursor.style.color = 'var(--cyan,#00f0ff)';
        cursor.style.opacity = '.8';
        function tick() {
          i += 1;
          lineEl.textContent = text.slice(0, i);
          lineEl.appendChild(cursor);
          if (i < text.length) {
            S.timeout(tick, 16 + Math.random() * 26);
          } else {
            S.timeout(typeNext, 220);
          }
        }
        tick();
      }

      S.on(box, 'click', function (ev) {
        ev.preventDefault();
        start(true);
      });

      start(true);

      // 换关卡时重新取关键字（每 3 秒比一次标题，成本可以忽略）
      S.interval(function () {
        var t = pageTitle();
        if (t && t !== lastTitle) start(true);
      }, 3000);

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();

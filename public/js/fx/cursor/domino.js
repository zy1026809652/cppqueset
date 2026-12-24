/**
 * domino.js —— ux-domino 多米诺
 *
 * 交互：光标扫过一排东西（列表项、卡片、按钮、章节条目），它们像多米诺一样
 * 顺着方向依次倒下、再依次立起——一次动 20~40 个真实元素，不是画一层粒子。
 * 每张牌倒下时影子被拉长、边缘被压扁 1px，立起时回弹过冲。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = [
    'li', '.kb-toc-name', '.kb-card', '.lv-card', '.map-node', '.card', '.panel',
    'tr', '.shop-item', '.badge', '.chip', '.tag', 'button', '.btn',
  ].join(',');

  var RADIUS = 260;
  var MAX = 24;
  var alive = false;
  var raf = 0;
  var items = [];
  var px = -9999;
  var py = -9999;
  var lastWave = 0;
  var collectAt = 0;
  var waveDir = 1;
  var BLOCK_TAGS = { LI: 1, DIV: 1, ARTICLE: 1, SECTION: 1, BUTTON: 1, TR: 1, A: 1 };

  function collect() {
    var nodes = document.querySelectorAll(SEL);
    var next = [];
    for (var i = 0; i < nodes.length && next.length < MAX; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      if (el.getAttribute('data-fxc-dom') === '1') {
        for (var k = 0; k < items.length; k += 1) if (items[k].el === el) { next.push(items[k]); break; }
        continue;
      }
      var r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 12) continue;
      if (r.width * r.height > 260000) continue;
      if (!BLOCK_TAGS[el.tagName] && getComputedStyle(el).display === 'inline') continue;
      el.setAttribute('data-fxc-dom', '1');
      next.push({
        el: el,
        saved: U.grab(el, ['transform', 'transition', 'transformOrigin']),
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        down: false,
        timer: 0,
      });
    }
    items.forEach(function (it) {
      if (next.indexOf(it) < 0) {
        it.el.removeAttribute('data-fxc-dom');
        U.put(it.el, it.saved);
        clearTimeout(it.timer);
      }
    });
    items = next;
    collectAt = performance.now();
  }

  function lean(it, angle, lift, delay) {
    if (it.down) return;
    it.down = true;
    it.el.style.transformOrigin = angle > 0 ? '0% 92%' : '100% 92%';
    it.el.style.transition = 'transform .28s cubic-bezier(.34,1.4,.64,1) ' + delay + 'ms';
    it.el.style.transform = 'translate3d(0,' + lift + 'px,0) rotate(' + angle.toFixed(1) + 'deg) scaleY(.94)';
    clearTimeout(it.timer);
    it.timer = setTimeout(function () {
      it.el.style.transition = 'transform .32s cubic-bezier(.34,1.56,.64,1)';
      it.el.style.transform = '';
      it.down = false;
      clearTimeout(it.timer2);
      it.timer2 = setTimeout(function () { U.put(it.el, it.saved); }, 340);
    }, 280 + delay + 40);
  }

  function wave(cx, cy, dir) {
    var list = [];
    for (var i = 0; i < items.length; i += 1) {
      var it = items[i];
      var dx = it.cx - cx;
      var dy = it.cy - cy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > RADIUS) continue;
      it.d = d;
      list.push(it);
    }
    if (list.length < 3) return;
    list.sort(function (a, b) { return a.d - b.d; });
    for (var j = 0; j < list.length; j += 1) {
      var o = list[j];
      /* 距离越近倒得越狠；沿光标前进方向产生相位差 */
      var k = 1 - o.d / RADIUS;
      var strength = 5 + 10 * k;
      lean(o, dir * strength, 3 + 5 * k, Math.round(o.d * 0.45));
    }
  }

  function onMove(e) {
    var now = performance.now();
    if (now - collectAt > 2400) collect();
    var dx = e.clientX - px;
    px = e.clientX;
    py = e.clientY;
    if (Math.abs(dx) > 1.5) waveDir = dx > 0 ? 1 : -1;
    if (now - lastWave < 260) return;   // 一波没完不叠第二波
    lastWave = now;
    wave(px, py, waveDir);
  }

  var scrollTimer = 0;
  function onScroll() {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () { if (alive) collect(); }, 220);
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    collect();
    px = window.innerWidth / 2;
    py = window.innerHeight / 2;
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(scrollTimer);
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    items.forEach(function (it) {
      clearTimeout(it.timer);
      clearTimeout(it.timer2);
      it.el.removeAttribute('data-fxc-dom');
      U.put(it.el, it.saved);
    });
    items = [];
    /* 兜底：把全站残留的标记一起摘掉，避免后续特效把它们当「已被占用」跳过 */
    var leftover = document.querySelectorAll('[data-fxc-dom]');
    for (var i = 0; i < leftover.length; i += 1) leftover[i].removeAttribute('data-fxc-dom');
  }

  window.FX.register('cursor', 'ux-domino', {
    name: '多米诺',
    note: '扫过一排东西，它们顺着方向依次倒下再立起',
    icon: '▥',
  }, { mount: mount, unmount: unmount });
})();

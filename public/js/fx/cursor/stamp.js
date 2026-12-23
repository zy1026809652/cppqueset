/**
 * stamp.js —— 盖章
 *
 * 点一下就在页面上盖一个红色油印：双层圆环 + 中文批语 + 日期编号，
 * 边缘用 SVG feTurbulence 做油墨抖动，落章时有一次按压回弹和冲击波。
 * 印章留在 DOM 里（z-index 60，低于商城面板 75），刷新才消失；
 * 想要清空，按住 Shift 再点一下。
 *
 * 注意：卸载时不删除已经盖下的章 —— 这是特效语义的一部分（"永久记录"）。
 * 只解绑事件、停掉动画，层本身是惰性的，不会拦截点击。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var LAYER_ID = 'fxc-stamp-layer';
  var CSS = [
    '#fxc-stamp-layer{position:fixed;inset:0;z-index:60;pointer-events:none;overflow:hidden;}',
    '.fxc-stamp{position:absolute;pointer-events:none;mix-blend-mode:screen;',
    'filter:drop-shadow(0 0 6px rgba(255,40,60,.35));will-change:transform,opacity;}',
    '.fxc-stamp svg{display:block;overflow:visible;}',
    '.fxc-stamp-wave{position:absolute;border-radius:50%;border:2px solid rgba(255,46,80,.6);',
    'pointer-events:none;transform:translate(-50%,-50%);}',
  ].join('');

  var layer = null;
  var alive = false;
  var count = 0;
  var stamps = [];

  var WORDS = ['已通关', '已审核', 'C++ PASS', '再来一次', '优秀', '已阅'];
  var SUBS = ['QUEST · DONE', 'CODE · OK', 'RANK · A', 'TRY AGAIN', 'NICE · JOB', 'SEEN'];

  function ensureLayer() {
    var el = document.getElementById(LAYER_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = LAYER_ID;
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    }
    return el;
  }

  function svgMarkup(id, word, sub, size) {
    var c = size / 2;
    var r1 = c - 4;
    var r2 = c - 13;
    var dots = '';
    for (var i = 0; i < 34; i += 1) {
      var a = Math.random() * Math.PI * 2;
      var rr = r1 - Math.random() * (r1 - r2);
      var x = c + Math.cos(a) * rr;
      var y = c + Math.sin(a) * rr;
      dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="'
        + U.rand(0.4, 1.3).toFixed(2) + '" fill="#ff2b45" opacity="'
        + U.rand(0.25, 0.8).toFixed(2) + '"/>';
    }
    return [
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"',
      ' xmlns="http://www.w3.org/2000/svg">',
      '<defs><filter id="' + id + '" x="-20%" y="-20%" width="140%" height="140%">',
      '<feTurbulence type="fractalNoise" baseFrequency="0.075" numOctaves="3" seed="',
      String(1 + Math.floor(Math.random() * 90)),
      '" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6"',
      ' xChannelSelector="R" yChannelSelector="G"/></filter></defs>',
      '<g filter="url(#' + id + ')" fill="none" stroke="#ff2b45">',
      '<circle cx="' + c + '" cy="' + c + '" r="' + r1 + '" stroke-width="3.4" opacity=".92"/>',
      '<circle cx="' + c + '" cy="' + c + '" r="' + r2 + '" stroke-width="1.2" opacity=".8"',
      ' stroke-dasharray="3 4"/>',
      '<path d="M' + (c - r2 * 0.72) + ' ' + c + ' h' + (r2 * 1.44) + '" stroke-width=".8" opacity=".55"/>',
      '<g fill="#ff2b45" stroke="none" font-family="ui-monospace,Menlo,monospace">',
      '<text x="' + c + '" y="' + (c - 2) + '" text-anchor="middle" font-size="' + (size * 0.2)
        + '" font-weight="700" letter-spacing="1">' + word + '</text>',
      '<text x="' + c + '" y="' + (c + size * 0.19) + '" text-anchor="middle" font-size="'
        + (size * 0.105) + '" letter-spacing="2" opacity=".85">' + sub + '</text>',
      '<text x="' + c + '" y="' + (c + size * 0.33) + '" text-anchor="middle" font-size="'
        + (size * 0.075) + '" opacity=".7">NO.' + String(1000 + count).slice(1) + '</text>',
      '</g></g>', dots, '</svg>',
    ].join('');
  }

  function clearAll() {
    for (var i = 0; i < stamps.length; i += 1) U.kill(stamps[i]);
    stamps = [];
  }

  function stampAt(x, y) {
    var size = U.rand(96, 132) * (window.innerWidth < 720 ? 0.8 : 1);
    var word = WORDS[Math.floor(Math.random() * WORDS.length)];
    var sub = SUBS[Math.floor(Math.random() * SUBS.length)];
    var rot = U.rand(-16, 16);
    count += 1;

    var wrap = document.createElement('div');
    wrap.className = 'fxc-stamp';
    var px = U.clamp(x - size / 2 + U.rand(-6, 6), 4, Math.max(6, window.innerWidth - size - 4));
    var py = U.clamp(y - size / 2 + U.rand(-6, 6), 4, Math.max(6, window.innerHeight - size - 4));
    wrap.style.left = px + 'px';
    wrap.style.top = py + 'px';
    wrap.style.width = size + 'px';
    wrap.style.height = size + 'px';
    wrap.style.opacity = '0';
    wrap.style.transform = 'rotate(' + rot.toFixed(1) + 'deg) scale(1.9)';
    wrap.innerHTML = svgMarkup('fxc-ink-' + count, word, sub, size);

    /* 油墨不均：再叠一次，轻微错位、更淡 */
    var ghost = document.createElement('div');
    ghost.className = 'fxc-stamp';
    ghost.style.left = px + 'px';
    ghost.style.top = py + 'px';
    ghost.style.width = size + 'px';
    ghost.style.height = size + 'px';
    ghost.style.transform = 'rotate(' + (rot + U.rand(-2.5, 2.5)).toFixed(1) + 'deg) translate('
      + U.rand(-2.2, 2.2).toFixed(1) + 'px,' + U.rand(-2.2, 2.2).toFixed(1) + 'px)';
    ghost.style.opacity = '0';
    ghost.innerHTML = svgMarkup('fxc-ink-' + count + 'b', word, sub, size);
    layer.appendChild(wrap);
    layer.appendChild(ghost);

    var anim = wrap.animate([
      { opacity: 0, transform: 'rotate(' + rot + 'deg) scale(1.9)' },
      { opacity: 1, transform: 'rotate(' + rot + 'deg) scale(.94)', offset: 0.42 },
      { opacity: 1, transform: 'rotate(' + rot + 'deg) scale(1.02)', offset: 0.68 },
      { opacity: 0.92, transform: 'rotate(' + rot + 'deg) scale(1)' },
    ], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' });
    anim.onfinish = function () {
      wrap.style.opacity = '0.94';
      wrap.style.transform = 'rotate(' + rot.toFixed(1) + 'deg) scale(1)';
      anim.cancel();
    };

    ghost.animate([
      { opacity: 0 }, { opacity: 0.42, offset: 0.5 }, { opacity: 0.22 },
    ], { duration: 700, delay: 60, easing: 'ease-out', fill: 'forwards' });

    /* 冲击波 */
    var wave = document.createElement('i');
    wave.className = 'fxc-stamp-wave';
    wave.style.left = (px + size / 2) + 'px';
    wave.style.top = (py + size / 2) + 'px';
    wave.style.width = size + 'px';
    wave.style.height = size + 'px';
    layer.appendChild(wave);
    var w = wave.animate([
      { opacity: 0.8, transform: 'translate(-50%,-50%) scale(.55)' },
      { opacity: 0, transform: 'translate(-50%,-50%) scale(1.65)' },
    ], { duration: 620, easing: 'cubic-bezier(.2,.8,.3,1)' });
    w.onfinish = function () { U.kill(wave); };

    stamps.push(wrap);
    stamps.push(ghost);
    /* 只保留最近 40 枚，避免 DOM 无限涨 */
    while (stamps.length > 80) U.kill(stamps.shift());
  }

  function onUp(e) {
    if (!alive || e.button !== 0) return;
    if (e.target.closest && e.target.closest('.cz, #fxc-stamp-layer, input, textarea, select, [contenteditable]')) return;
    if (e.shiftKey) {
      clearAll();
      return;
    }
    stampAt(e.clientX, e.clientY);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-stamp-css', CSS);
    layer = ensureLayer();
    alive = true;
    document.addEventListener('pointerup', onUp, true);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointerup', onUp, true);
    /* 章保留：这是"永久记录"的语义。只停动画，节点本身惰性。 */
    for (var i = 0; i < stamps.length; i += 1) {
      if (stamps[i].getAnimations) {
        var list = stamps[i].getAnimations();
        for (var j = 0; j < list.length; j += 1) {
          try { list[j].finish(); } catch (err) { /* 无限动画忽略 */ }
        }
      }
    }
    layer = null;
  }

  if (window.FX) {
    window.FX.register('cursor', 'stamp', {
      name: '盖章',
      note: '点一下盖一个红章，Shift+点击清空',
      free: true,
      icon: '✓',
    }, { mount: mount, unmount: unmount });
  }
})();

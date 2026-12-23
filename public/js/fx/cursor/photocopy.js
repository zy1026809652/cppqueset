/**
 * photocopy.js —— 复印
 *
 * 鼠标快速划过时，沿途拍下指针下的元素，留一张半透明「复印件」在原地，
 * 复印件带纸纹、扫描亮条、去色和轻微错位，1.2s 内淡出并被回收。
 * 慢速移动不触发（否则满屏都是纸）。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CSS = [
    '@keyframes fxc-photo-in{0%{opacity:0;transform:scale(.985) rotate(var(--r,0deg));}',
    '12%{opacity:.62;}100%{opacity:0;transform:scale(1.012) rotate(var(--r,0deg)) translateY(-6px);}}',
    '.fxc-photo{position:fixed;pointer-events:none;z-index:61;overflow:hidden;',
    'mix-blend-mode:screen;filter:grayscale(.9) brightness(1.35) contrast(1.12);',
    'animation:fxc-photo-in 1.25s cubic-bezier(.2,.7,.3,1) forwards;}',
    '.fxc-photo::after{content:"";position:absolute;inset:0;',
    'background:repeating-linear-gradient(0deg,rgba(0,0,0,.05) 0 1px,rgba(255,255,255,.05) 1px 3px);}',
    '.fxc-photo-bar{position:absolute;left:0;right:0;height:22px;top:-24px;',
    'background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.55),rgba(0,240,255,.35),rgba(255,255,255,0));',
    'animation:fxc-photo-scan .5s linear;}',
    '@keyframes fxc-photo-scan{from{top:-24px;}to{top:100%;}}',
    '.fxc-photo-dust{position:fixed;width:2px;height:2px;background:#111;opacity:.35;z-index:61;pointer-events:none;}',
  ].join('');

  var layer = null;
  var alive = false;
  var copies = [];
  var lastX = 0;
  var lastY = 0;
  var lastT = 0;
  var lastSpawn = 0;
  var MAX = 14;

  function remove(rec) {
    U.kill(rec.node);
    var i = copies.indexOf(rec);
    if (i >= 0) copies.splice(i, 1);
  }

  function acceptance(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 26 || r.height < 18) return false;
    if (r.width * r.height < 1400) return false;
    if (r.width * r.height > 150000) return false;
    if (r.width > 620 || r.height > 460) return false;
    return true;
  }

  function spawn(x, y) {
    var el = U.pick(x, y, acceptance);
    if (!el) return;
    var r = el.getBoundingClientRect();

    while (copies.length >= MAX) remove(copies[0]);

    var node = el.cloneNode(true);
    node.removeAttribute('id');
    var ids = node.querySelectorAll('[id]');
    for (var i = 0; i < ids.length; i += 1) ids[i].removeAttribute('id');
    var inputs = node.querySelectorAll('input,textarea');
    for (var k = 0; k < inputs.length; k += 1) {
      inputs[k].setAttribute('value', inputs[k].value || '');
      if (inputs[k].tagName === 'TEXTAREA') inputs[k].textContent = inputs[k].value || '';
    }

    node.setAttribute('class', ((node.getAttribute('class') || '') + ' fxc-photo').trim());
    node.style.position = 'fixed';
    node.style.left = r.left + 'px';
    node.style.top = r.top + 'px';
    node.style.width = r.width + 'px';
    node.style.height = r.height + 'px';
    node.style.margin = '0';
    node.style.zIndex = '61';
    node.style.pointerEvents = 'none';
    node.style.opacity = '0';
    node.style.setProperty('--r', U.rand(-1.6, 1.6).toFixed(2) + 'deg');
    node.style.transform = 'rotate(var(--r,0deg))';

    var bar = document.createElement('i');
    bar.className = 'fxc-photo-bar';
    node.appendChild(bar);
    layer.appendChild(node);

    /* 纸屑：两三粒黑点，复印件才不像贴图 */
    var dust = [];
    for (var d = 0; d < 3; d += 1) {
      var dot = document.createElement('i');
      dot.className = 'fxc-photo-dust';
      dot.style.left = (r.left + Math.random() * r.width) + 'px';
      dot.style.top = (r.top + Math.random() * r.height) + 'px';
      dot.style.transform = 'rotate(' + U.rand(0, 180) + 'deg)';
      layer.appendChild(dot);
      dust.push(dot);
    }

    var rec = { node: node, dust: dust };
    copies.push(rec);
    setTimeout(function () {
      for (var j = 0; j < dust.length; j += 1) U.kill(dust[j]);
      remove(rec);
    }, 1320);
  }

  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    var x = e.clientX;
    var y = e.clientY;
    if (!lastT) {
      lastT = now;
      lastX = x;
      lastY = y;
      return;
    }
    var dt = Math.max(1, now - lastT);
    var dist = Math.abs(x - lastX) + Math.abs(y - lastY);
    var speed = dist / dt;               // px/ms
    lastX = x;
    lastY = y;
    lastT = now;
    if (speed < 0.52) return;
    if (dist < 20) return;
    if (now - lastSpawn < 65) return;
    lastSpawn = now;
    spawn(x, y);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-photocopy-css', CSS);
    layer = U.layer('photocopy');
    alive = true;
    lastT = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointermove', onMove);
    for (var i = 0; i < copies.length; i += 1) {
      U.kill(copies[i].node);
      for (var j = 0; j < copies[i].dust.length; j += 1) U.kill(copies[i].dust[j]);
    }
    copies = [];
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'photocopy', {
    name: '复印',
    note: '快速划过，沿途留下半透明复印件',
    free: false,
    icon: '⎘',
  }, { mount: mount, unmount: unmount });
})();

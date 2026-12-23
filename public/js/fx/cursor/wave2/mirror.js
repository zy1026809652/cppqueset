/**
 * mirror.js —— 镜像
 *
 * 页面上落下一面镜子：轴右侧显示轴左侧内容的实时镜像（scaleX(-1) + 玻璃滤镜）。
 * 鼠标靠近轴线（左右 30px）会亮起把手，按住即可左右拖动整面镜子。
 * 镜像内容由 .topbar / #view 的克隆实时刷新（MutationObserver + 滚动补偿），
 * 克隆体去掉 id / name / tabindex，避免污染原页面的查询与焦点。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var MIN_RATIO = 0.18;
  var MAX_RATIO = 0.88;
  var GRAB = 34;

  var CSS = [
    '.fxc-mir-panel{position:absolute;top:0;bottom:0;overflow:hidden;pointer-events:none;',
    'box-shadow:inset 26px 0 40px -28px rgba(0,0,0,.75);}',
    '.fxc-mir-inner{position:absolute;top:0;transform:scaleX(-1);will-change:transform;pointer-events:none;}',
    '.fxc-mir-copy{position:absolute;left:0;top:0;width:100%;pointer-events:none;',
    'filter:saturate(.9) contrast(1.04) brightness(1.02);}',
    '.fxc-mir-copy *{pointer-events:none !important;}',
    '.fxc-mir-sheen{position:absolute;inset:0;pointer-events:none;',
    'background:linear-gradient(112deg,rgba(190,230,255,.16) 0%,rgba(190,230,255,0) 26%,rgba(255,255,255,.05) 48%,rgba(160,220,255,0) 62%,rgba(180,225,255,.10) 100%);',
    'mix-blend-mode:screen;}',
    '.fxc-mir-scan{position:absolute;inset:0;pointer-events:none;opacity:.16;',
    'background:repeating-linear-gradient(180deg,rgba(170,225,255,.22) 0 1px,transparent 1px 3px);}',
    '.fxc-mir-axis{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;pointer-events:none;',
    'background:linear-gradient(180deg,rgba(150,230,255,0),rgba(190,245,255,.85) 12%,rgba(255,255,255,.95) 50%,rgba(190,245,255,.85) 88%,rgba(150,230,255,0));',
    'box-shadow:0 0 12px rgba(120,220,255,.85),0 0 42px rgba(80,180,255,.35);}',
    '.fxc-mir-handle{position:absolute;left:0;top:50%;width:26px;height:88px;margin:-44px 0 0 -13px;border-radius:13px;',
    'border:1px solid rgba(190,240,255,.55);background:rgba(6,20,34,.55);backdrop-filter:blur(4px);',
    'box-shadow:0 0 18px rgba(90,200,255,.35),inset 0 0 12px rgba(120,220,255,.2);',
    'transition:box-shadow .2s,background .2s,transform .2s;}',
    '.fxc-mir-handle::before,.fxc-mir-handle::after{content:"";position:absolute;left:50%;width:2px;height:22px;',
    'margin-left:-1px;border-radius:1px;background:rgba(210,245,255,.7);}',
    '.fxc-mir-handle::before{top:20px;} .fxc-mir-handle::after{bottom:20px;}',
    '.fxc-mir-handle.hot{background:rgba(18,52,76,.75);box-shadow:0 0 30px rgba(120,230,255,.75),inset 0 0 16px rgba(150,235,255,.35);transform:scale(1.06);}',
    '.fxc-mir-tag{position:absolute;top:16px;left:0;font:600 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.3em;',
    'color:rgba(200,242,255,.75);text-shadow:0 0 10px rgba(120,220,255,.8);transform:translateX(12px);}',
    'html.fxc-mir-dragging,html.fxc-mir-dragging *{cursor:col-resize !important;}',
  ].join('');

  var layer = null;
  var panel = null;
  var inner = null;
  var axisEl = null;
  var handle = null;
  var tag = null;
  var viewClone = null;
  var axis = 0;
  var dragging = false;
  var hot = false;
  var alive = false;
  var mo = null;
  var rebuildTimer = 0;
  var scrollRaf = 0;
  var t0 = 0;

  /* ------------------------------------------------------------ 克隆 */

  function strip(root) {
    if (root.removeAttribute) {
      root.removeAttribute('id');
      root.removeAttribute('name');
      root.removeAttribute('tabindex');
      root.removeAttribute('contenteditable');
      root.removeAttribute('autofocus');
    }
    var all = root.querySelectorAll ? root.querySelectorAll('[id], [name], [tabindex], [contenteditable]') : [];
    for (var i = 0; i < all.length; i += 1) {
      all[i].removeAttribute('id');
      all[i].removeAttribute('name');
      all[i].removeAttribute('tabindex');
      all[i].removeAttribute('contenteditable');
    }
    return root;
  }

  function buildCopy() {
    var host = document.createElement('div');
    host.className = 'fxc-mir-copy';
    host.setAttribute('aria-hidden', 'true');

    var bg = getComputedStyle(document.body).backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)') host.style.background = bg;

    var top = document.querySelector('.topbar');
    if (top) host.appendChild(strip(top.cloneNode(true)));

    var view = document.querySelector('#view');
    if (view) {
      var v = strip(view.cloneNode(true));
      v.style.position = 'absolute';
      v.style.left = '0';
      v.style.top = (-window.scrollY) + 'px';
      v.style.width = '100%';
      v.style.minHeight = (window.innerHeight + window.scrollY) + 'px';
      host.appendChild(v);
      viewClone = v;
    } else {
      viewClone = null;
    }
    return host;
  }

  function rebuild() {
    if (!alive || !inner) return;
    var old = inner.querySelector('.fxc-mir-copy');
    var copy = buildCopy();
    if (old) inner.replaceChild(copy, old);
    else inner.appendChild(copy);
  }

  function scheduleRebuild() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(rebuild, 240);
  }

  /* ------------------------------------------------------------ 布局 */

  function layout() {
    if (!panel) return;
    var vw = window.innerWidth;
    var x = Math.round(axis);
    panel.style.left = x + 'px';
    panel.style.right = '0';
    axisEl.style.left = x + 'px';
    handle.style.left = x + 'px';
    tag.style.left = (x + 10) + 'px';
    inner.style.left = (-x) + 'px';
    inner.style.width = vw + 'px';
    inner.style.height = window.innerHeight + 'px';
    inner.style.transformOrigin = x + 'px 0';
    inner.style.transform = 'scaleX(-1)';
    if (viewClone) viewClone.style.top = (-window.scrollY) + 'px';
  }

  /* ------------------------------------------------------------ 交互 */

  function onPointerDown(e) {
    if (!alive || e.button !== 0) return;
    if (!e.target || !e.target.closest) return;
    if (e.target.closest('.cz, .cz-panel, input, textarea, select')) return;
    if (Math.abs(e.clientX - axis) > GRAB) return;
    dragging = true;
    document.documentElement.classList.add('fxc-mir-dragging');
    handle.classList.add('hot');
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!alive) return;
    if (dragging) {
      var vw = window.innerWidth;
      axis = U.clamp(e.clientX, vw * MIN_RATIO, vw * MAX_RATIO);
      layout();
      return;
    }
    var near = Math.abs(e.clientX - axis) <= GRAB;
    if (near !== hot) {
      hot = near;
      handle.classList.toggle('hot', hot);
    }
  }

  function onPointerUp() {
    if (!dragging) return;
    dragging = false;
    document.documentElement.classList.remove('fxc-mir-dragging');
    if (!hot) handle.classList.remove('hot');
  }

  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(function () {
      scrollRaf = 0;
      if (viewClone && alive) viewClone.style.top = (-window.scrollY) + 'px';
    });
  }

  function onResize() {
    var vw = window.innerWidth;
    axis = U.clamp(axis || vw * 0.58, vw * MIN_RATIO, vw * MAX_RATIO);
    layout();
    scheduleRebuild();
  }

  /* ------------------------------------------------------------ 生命周期 */

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-mir-css', CSS);
    layer = U.layer('mirror');
    axis = Math.round(window.innerWidth * 0.58);

    panel = document.createElement('div');
    panel.className = 'fxc-mir-panel';
    inner = document.createElement('div');
    inner.className = 'fxc-mir-inner';
    panel.appendChild(inner);

    var sheen = document.createElement('div');
    sheen.className = 'fxc-mir-sheen';
    panel.appendChild(sheen);
    var scan = document.createElement('div');
    scan.className = 'fxc-mir-scan';
    panel.appendChild(scan);

    axisEl = document.createElement('div');
    axisEl.className = 'fxc-mir-axis';
    handle = document.createElement('div');
    handle.className = 'fxc-mir-handle';
    tag = document.createElement('div');
    tag.className = 'fxc-mir-tag';
    tag.textContent = 'MIRROR';

    layer.appendChild(panel);
    layer.appendChild(axisEl);
    layer.appendChild(handle);
    layer.appendChild(tag);

    alive = true;
    t0 = performance.now();
    layout();
    rebuild();

    var view = document.querySelector('#view');
    if (view && window.MutationObserver) {
      mo = new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i += 1) {
          // 忽略特效自己造成的属性抖动
          if (list[i].type === 'attributes') return;
        }
        scheduleRebuild();
      });
      mo.observe(view, { childList: true, subtree: true, characterData: true });
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerup', onPointerUp);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
  }

  function unmount() {
    alive = false;
    clearTimeout(rebuildTimer);
    if (scrollRaf) cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
    if (mo) mo.disconnect();
    mo = null;
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    document.documentElement.classList.remove('fxc-mir-dragging');
    dragging = false;
    hot = false;
    viewClone = null;
    inner = null;
    panel = null;
    axisEl = null;
    handle = null;
    tag = null;
    U.dropStyle('fxc-mir-css');
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'mirror', {
    name: '镜像',
    note: '拖一条镜面轴，右侧实时映出左侧的镜像世界',
    free: false,
    icon: '▯',
  }, { mount: mount, unmount: unmount });
})();
